package dev.lifelog.health

import android.os.Bundle
import android.view.ViewGroup
import android.widget.Button
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import androidx.activity.ComponentActivity
import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.PermissionController
import androidx.health.connect.client.request.AggregateRequest
import androidx.health.connect.client.permission.HealthPermission
import androidx.health.connect.client.records.ActiveCaloriesBurnedRecord
import androidx.health.connect.client.records.DistanceRecord
import androidx.health.connect.client.records.StepsRecord
import androidx.health.connect.client.time.TimeRangeFilter
import androidx.lifecycle.lifecycleScope
import java.time.LocalDate
import java.time.ZoneId
import java.util.Locale
import kotlinx.coroutines.launch

class MainActivity : ComponentActivity() {
    private val zone = ZoneId.of("Asia/Kolkata")
    private val stepsPermission = HealthPermission.getReadPermission(StepsRecord::class)
    private val distancePermission = HealthPermission.getReadPermission(DistanceRecord::class)
    private val caloriesPermission = HealthPermission.getReadPermission(ActiveCaloriesBurnedRecord::class)
    private val requestedPermissions = setOf(stepsPermission, distancePermission, caloriesPermission)
    private lateinit var details: TextView
    private lateinit var grantButton: Button
    private var client: HealthConnectClient? = null

    private val permissionRequest = registerForActivityResult(
        PermissionController.createRequestPermissionResultContract()
    ) { readDay(LocalDate.now(zone).minusDays(1)) }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val content = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(32, 48, 32, 32)
        }
        val title = TextView(this).apply { text = "LIFELOG Health"; textSize = 26f }
        details = TextView(this).apply { textSize = 18f; setPadding(0, 24, 0, 24) }
        grantButton = Button(this).apply {
            text = "Grant Health Connect access"
            setOnClickListener { permissionRequest.launch(requestedPermissions) }
        }
        val refreshButton = Button(this).apply {
            text = "Read yesterday"
            setOnClickListener { readDay(LocalDate.now(zone).minusDays(1)) }
        }
        val todayButton = Button(this).apply {
            text = "Read today (diagnostic)"
            setOnClickListener { readDay(LocalDate.now(zone)) }
        }
        content.addView(title)
        content.addView(details)
        content.addView(grantButton)
        content.addView(refreshButton)
        content.addView(todayButton)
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
    }

    override fun onResume() {
        super.onResume()
        if (client != null) readDay(LocalDate.now(zone).minusDays(1))
    }

    private fun readDay(day: LocalDate) {
        val health = client ?: return
        lifecycleScope.launch {
            details.text = "Reading Health Connect permissions…"
            try {
                val granted = health.permissionController.getGrantedPermissions()
                grantButton.isEnabled = !granted.containsAll(requestedPermissions)
                val start = day.atStartOfDay(zone).toInstant()
                val end = day.plusDays(1).atStartOfDay(zone).toInstant()
                val range = TimeRangeFilter.between(start, end)
                val steps = if (stepsPermission in granted) {
                    health.aggregate(AggregateRequest(setOf(StepsRecord.COUNT_TOTAL), range))[StepsRecord.COUNT_TOTAL]
                        ?.toString() ?: "No data"
                } else "Permission not granted"
                val distance = if (distancePermission in granted) {
                    health.aggregate(AggregateRequest(setOf(DistanceRecord.DISTANCE_TOTAL), range))[DistanceRecord.DISTANCE_TOTAL]
                        ?.inMeters?.let { String.format(Locale.US, "%.2f m", it) } ?: "No data"
                } else "Permission not granted"
                val calories = if (caloriesPermission in granted) {
                    health.aggregate(AggregateRequest(setOf(ActiveCaloriesBurnedRecord.ACTIVE_CALORIES_TOTAL), range))[ActiveCaloriesBurnedRecord.ACTIVE_CALORIES_TOTAL]
                        ?.inKilocalories?.let { String.format(Locale.US, "%.2f kcal", it) } ?: "No data"
                } else "Permission not granted"
                val label = if (day == LocalDate.now(zone)) "Today so far" else "Yesterday"
                details.text = "$label ($day, Asia/Kolkata)\n\nSteps: $steps\nDistance: $distance\nActive calories burned: $calories\n\nNo data means Health Connect has no matching records for this day. Values stay on this phone."
            } catch (error: Exception) {
                details.text = "Health Connect read failed: ${error.javaClass.simpleName}. Check permissions and try again."
            }
        }
    }
}
