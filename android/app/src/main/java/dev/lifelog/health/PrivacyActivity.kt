package dev.lifelog.health

import android.app.Activity
import android.os.Bundle
import android.widget.TextView

class PrivacyActivity : Activity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(TextView(this).apply {
            text = "LIFELOG Health reads steps, distance, and active calories only after you grant permission. This first version shows yesterday's totals on this phone. It does not upload or share health data. You can revoke access in Android Health Connect settings."
            textSize = 18f
            setPadding(32, 48, 32, 32)
        })
    }
}
