# LIFELOG Health companion

This first Android milestone reads yesterday's steps, distance, and **active calories burned** from Health Connect on the phone. It does not upload health data, authenticate with AWS, run in the background, or change the hosted LIFELOG app.

The app requests only `READ_STEPS`, `READ_DISTANCE`, and `READ_ACTIVE_CALORIES_BURNED`. Each metric is aggregated for the `Asia/Kolkata` calendar day using Health Connect. Missing data and denied permissions remain distinct from a measured zero. The privacy rationale is available from Health Connect's permission screen.

## Build and device check

The project uses Java 17, Gradle 8.11.1, Android Gradle Plugin 8.10.1, Android SDK 36, and the stable Health Connect client 1.1.0. From `android/`, run `gradlew.bat :app:assembleDebug` after installing the SDK. The debug APK is generated at `app/build/outputs/apk/debug/app-debug.apk` and is ignored by Git.

On the Samsung S25, install the debug APK, open LIFELOG Health, grant the three Health Connect permissions, and tap **Read yesterday**. If yesterday is empty, tap **Read today (diagnostic)** after the phone has recorded some movement. Compare each displayed value with Health Connect's underlying records for that day. An empty value is possible if no app or device has written that metric to Health Connect. Samsung Health's permission to **write** to Health Connect is separate from LIFELOG's read permission. The app contains no mock health values.

Only after this real device read works should we add Cognito sign-in and a daily aggregate upload route. See [the integration plan](../docs/HEALTH_CONNECT_PLAN.md).
