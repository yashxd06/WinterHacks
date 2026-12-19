package dev.lifelog.health

import android.app.Activity
import android.net.Uri
import android.os.Bundle
import android.view.ViewGroup
import android.widget.Button
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import androidx.activity.ComponentActivity
import androidx.activity.result.contract.ActivityResultContracts
import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.PermissionController
import androidx.health.connect.client.permission.HealthPermission
import androidx.health.connect.client.records.ActiveCaloriesBurnedRecord
import androidx.health.connect.client.records.DistanceRecord
import androidx.health.connect.client.records.StepsRecord
import androidx.health.connect.client.request.AggregateRequest
import androidx.health.connect.client.time.TimeRangeFilter
import androidx.lifecycle.lifecycleScope
import java.net.HttpURLConnection
import java.net.URL
import java.time.LocalDate
import java.time.ZoneId
import java.util.Locale
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import net.openid.appauth.AuthState
import net.openid.appauth.AuthorizationException
import net.openid.appauth.AuthorizationRequest
import net.openid.appauth.AuthorizationResponse
import net.openid.appauth.AuthorizationService
import net.openid.appauth.AuthorizationServiceConfiguration
import net.openid.appauth.ResponseTypeValues
import org.json.JSONObject

private data class DayTotals(val day: LocalDate, val steps: Long?, val distanceMeters: Double?, val activeCaloriesKcal: Double?)

class MainActivity : ComponentActivity() {
    private val zone = ZoneId.of("Asia/Kolkata")
    private val stepsPermission = HealthPermission.getReadPermission(StepsRecord::class)
    private val distancePermission = HealthPermission.getReadPermission(DistanceRecord::class)
    private val caloriesPermission = HealthPermission.getReadPermission(ActiveCaloriesBurnedRecord::class)
    private val permissions = setOf(stepsPermission, distancePermission, caloriesPermission)
    private val authService by lazy { AuthorizationService(this) }
    private var authState: AuthState? = null // Tokens are held in memory only.
    private var client: HealthConnectClient? = null
    private lateinit var details: TextView
    private lateinit var status: TextView
    private lateinit var grantButton: Button
    private lateinit var uploadYesterdayButton: Button
    private lateinit var uploadTodayButton: Button

    private val permissionRequest = registerForActivityResult(PermissionController.createRequestPermissionResultContract()) {
        readDay(LocalDate.now(zone).minusDays(1))
    }
    private val authorization = registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { result ->
        if (result.resultCode != Activity.RESULT_OK || result.data == null) {
            status.text = "Sign-in was cancelled."
            return@registerForActivityResult
        }
        val response = AuthorizationResponse.fromIntent(result.data!!)
        val exception = AuthorizationException.fromIntent(result.data!!)
        if (response == null) {
            status.text = "Sign-in failed. Please try again."
            return@registerForActivityResult
        }
        val state = AuthState()
        state.update(response, exception)
        authService.performTokenRequest(response.createTokenExchangeRequest()) { tokenResponse, tokenError ->
            state.update(tokenResponse, tokenError)
            if (tokenResponse?.accessToken == null) {
                status.text = "Sign-in token exchange failed. Please try again."
            } else {
                authState = state
                status.text = "Signed in. Choose a day to upload its Health Connect totals."
            }
            updateUploadButtons()
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val content = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; setPadding(32, 48, 32, 32) }
        val title = TextView(this).apply { text = "LIFELOG Health"; textSize = 26f }
        details = TextView(this).apply { textSize = 18f; setPadding(0, 24, 0, 24) }
        status = TextView(this).apply {
            textSize = 16f; setPadding(0, 24, 0, 24)
            text = "Health values stay on this phone until you sign in and tap Upload."
        }
        grantButton = Button(this).apply {
            text = "Grant Health Connect access"
            setOnClickListener { permissionRequest.launch(permissions) }
        }
        val readYesterdayButton = Button(this).apply {
            text = "Read yesterday"
            setOnClickListener { readDay(LocalDate.now(zone).minusDays(1)) }
        }
        val readTodayButton = Button(this).apply {
            text = "Read today"
            setOnClickListener { readDay(LocalDate.now(zone)) }
        }
        val signInButton = Button(this).apply {
            text = "Sign in to LIFELOG"
            setOnClickListener { signIn() }
        }
        uploadYesterdayButton = Button(this).apply {
            text = "Upload yesterday"
            setOnClickListener { uploadDay(LocalDate.now(zone).minusDays(1)) }
        }
        uploadTodayButton = Button(this).apply {
            text = "Upload today so far"
            setOnClickListener { uploadDay(LocalDate.now(zone)) }
        }
        listOf(title, details, grantButton, readYesterdayButton, readTodayButton, status,
            signInButton, uploadYesterdayButton, uploadTodayButton).forEach(content::addView)
        setContentView(ScrollView(this).apply {
            addView(content, ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT)
        })
        if (HealthConnectClient.getSdkStatus(this) == HealthConnectClient.SDK_AVAILABLE) {
            client = HealthConnectClient.getOrCreate(this)
            readDay(LocalDate.now(zone).minusDays(1))
        } else {
            grantButton.isEnabled = false
            details.text = "Health Connect is unavailable. Check Android Settings for Health Connect."
        }
        updateUploadButtons()
    }

    override fun onDestroy() {
        authService.dispose()
        super.onDestroy()
    }

    private fun signIn() {
        val config = AuthorizationServiceConfiguration(
            Uri.parse("${CloudConfig.cognitoDomain}/oauth2/authorize"),
            Uri.parse("${CloudConfig.cognitoDomain}/oauth2/token"),
        )
        val request = AuthorizationRequest.Builder(config, CloudConfig.clientId, ResponseTypeValues.CODE,
            Uri.parse(CloudConfig.redirectUri)).setScope("openid email").build()
        status.text = "Opening Cognito sign-in…"
        authorization.launch(authService.getAuthorizationRequestIntent(request))
    }

    private fun updateUploadButtons() {
        val ready = client != null && authState?.accessToken != null
        uploadYesterdayButton.isEnabled = ready
        uploadTodayButton.isEnabled = ready
    }

    private suspend fun aggregate(day: LocalDate): DayTotals {
        val health = client ?: throw IllegalStateException("Health Connect unavailable")
        val granted = health.permissionController.getGrantedPermissions()
        grantButton.isEnabled = !granted.containsAll(permissions)
        val range = TimeRangeFilter.between(day.atStartOfDay(zone).toInstant(), day.plusDays(1).atStartOfDay(zone).toInstant())
        val steps = if (stepsPermission in granted) health.aggregate(AggregateRequest(setOf(StepsRecord.COUNT_TOTAL), range))[StepsRecord.COUNT_TOTAL] else null
        val distance = if (distancePermission in granted) health.aggregate(AggregateRequest(setOf(DistanceRecord.DISTANCE_TOTAL), range))[DistanceRecord.DISTANCE_TOTAL]?.inMeters else null
        val calories = if (caloriesPermission in granted) health.aggregate(AggregateRequest(setOf(ActiveCaloriesBurnedRecord.ACTIVE_CALORIES_TOTAL), range))[ActiveCaloriesBurnedRecord.ACTIVE_CALORIES_TOTAL]?.inKilocalories else null
        return DayTotals(day, steps, distance, calories)
    }

    private fun readDay(day: LocalDate) {
        if (client == null) return
        lifecycleScope.launch {
            details.text = "Reading Health Connect…"
            try {
                val totals = aggregate(day)
                val label = if (day == LocalDate.now(zone)) "Today so far" else "Yesterday"
                details.text = "$label ($day, Asia/Kolkata)\n\n" +
                    "Steps: ${totals.steps ?: "No data"}\n" +
                    "Distance: ${totals.distanceMeters?.let { String.format(Locale.US, "%.2f m", it) } ?: "No data"}\n" +
                    "Active calories burned: ${totals.activeCaloriesKcal?.let { String.format(Locale.US, "%.2f kcal", it) } ?: "No data"}\n\n" +
                    "No data means Health Connect has no matching records for this day."
            } catch (error: Exception) {
                details.text = "Health Connect read failed. Check permissions and try again."
            }
        }
    }

    private fun uploadDay(day: LocalDate) {
        val state = authState ?: return
        status.text = "Reading daily totals…"
        lifecycleScope.launch {
            try {
                val totals = aggregate(day)
                if (totals.steps == null && totals.distanceMeters == null && totals.activeCaloriesKcal == null) {
                    status.text = "No Health Connect records for $day. Nothing was uploaded."
                    return@launch
                }
                state.performActionWithFreshTokens(authService) { token, _, authError ->
                    if (authError != null || token == null) {
                        status.text = "Sign-in expired. Please sign in again."
                        return@performActionWithFreshTokens
                    }
                    lifecycleScope.launch {
                        try {
                            val code = withContext(Dispatchers.IO) { sendTotals(totals, token) }
                            status.text = if (code == 200) "Uploaded $day. Refresh the LIFELOG website to see saved totals."
                                          else "Upload failed (HTTP $code). Please try again."
                        } catch (error: Exception) {
                            status.text = "Upload failed. Check the connection and try again."
                        }
                    }
                }
            } catch (error: Exception) {
                status.text = "Could not read totals. Check permissions and try again."
            }
        }
    }

    private fun sendTotals(totals: DayTotals, token: String): Int {
        val body = JSONObject().apply {
            put("steps", totals.steps ?: JSONObject.NULL)
            put("distanceMeters", totals.distanceMeters?.let { Math.round(it * 100) / 100.0 } ?: JSONObject.NULL)
            put("activeCaloriesKcal", totals.activeCaloriesKcal?.let { Math.round(it * 100) / 100.0 } ?: JSONObject.NULL)
        }.toString()
        val url = URL("${CloudConfig.apiBase}/api/v1/integrations/health-connect/days/${totals.day}")
        val connection = url.openConnection() as HttpURLConnection
        return try {
            connection.requestMethod = "PUT"
            connection.connectTimeout = 10000
            connection.readTimeout = 10000
            connection.setRequestProperty("Authorization", "Bearer $token")
            connection.setRequestProperty("Content-Type", "application/json")
            connection.doOutput = true
            connection.outputStream.use { it.write(body.toByteArray(Charsets.UTF_8)) }
            connection.responseCode
        } finally {
            connection.disconnect()
        }
    }
}
