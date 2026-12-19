package dev.lifelog.health

import android.app.Activity
import android.os.Bundle
import android.widget.TextView

class PrivacyActivity : Activity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(TextView(this).apply {
            text = "LIFELOG Health reads steps, distance, and active calories only after you grant permission. It displays daily totals on this phone. When you sign in and tap Upload, it sends only that day's three totals to your authenticated LIFELOG account. It does not send raw records or location. You can remove uploaded health data in LIFELOG and revoke read access in Android Health Connect settings."
            textSize = 18f
            setPadding(32, 48, 32, 32)
        })
    }
}
