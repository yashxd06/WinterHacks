# LIFELOG Health companion

The companion reads daily steps, distance, and **active calories burned** from Health Connect. Version 0.2.0 adds manual upload to the owner's authenticated LIFELOG API. It does not run in the background or send data until **Upload yesterday** or **Upload today so far** is tapped.

The app requests only `READ_STEPS`, `READ_DISTANCE`, `READ_ACTIVE_CALORIES_BURNED`, and network access. Each metric is aggregated for the `Asia/Kolkata` calendar day using Health Connect. Missing data and denied permissions remain distinct from a measured zero. Sign-in uses the existing Cognito public client with authorization code and PKCE through the device browser. Tokens are held in memory and are never included in the APK or logs. The privacy rationale is available from Health Connect's permission screen.

## Build and device check

The project uses Java 17, Gradle 8.11.1, Android Gradle Plugin 8.10.1, Android SDK 36, and the stable Health Connect client 1.1.0. From `android/`, run `gradlew.bat :app:assembleDebug` after installing the SDK. The debug APK is generated at `app/build/outputs/apk/debug/app-debug.apk` and is ignored by Git.

On the Samsung S25, install the debug APK, open LIFELOG Health, grant the three Health Connect permissions, and tap **Read yesterday** or **Read today**. The owner has verified real Today aggregates. Sign in to LIFELOG in the app, then tap the Upload button for the day you choose. The app refuses to upload an entirely empty day. A repeat upload replaces that day's totals. Today's partial values will appear in Yesterday only on the following day. Delete uploaded totals from the LIFELOG web app's Health Connect source settings.

The owner verified a real phone sign-in and current-day upload. The hosted site now has a Today summary for immediate feedback; Yesterday shows the prior calendar day. Repeat upload and deletion remain to be verified. See [the integration plan](../docs/HEALTH_CONNECT_PLAN.md).
