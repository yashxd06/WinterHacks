# Health Connect companion plan

Status: app installed and read permissions verified on the Samsung S25, but no metric records were returned for 2026-12-18. Version 0.1.1 adds a Today diagnostic; real metric verification remains pending. Test device: Samsung S25, One UI 9.0, Android 17.

## Why an Android app is required

Health Connect stores data on the Android device. Only an Android app with the user's granted permissions can read it; the LIFELOG React website and AWS Lambda cannot read it directly. See the [Android setup guide](https://developer.android.com/health-and-fitness/health-connect/get-started).

## Smallest useful data contract

Read only daily aggregates for the owner's `Asia/Kolkata` calendar day:

| Field | Health Connect aggregate | Unit | Permission |
| --- | --- | --- | --- |
| Steps | `StepsRecord.COUNT_TOTAL` | steps | `READ_STEPS` |
| Distance | `DistanceRecord.DISTANCE_TOTAL` | metres | `READ_DISTANCE` |
| Active calories burned | `ActiveCaloriesBurnedRecord.ACTIVE_CALORIES_TOTAL` | kcal | `READ_ACTIVE_CALORIES_BURNED` |

Use Health Connect's aggregate API, which handles overlapping activity sources better than summing raw records. These are three separate measures; do not estimate missing distance or calories from steps. An unavailable or ungranted measure is `null`, not zero. Do not collect GPS tracks, raw records, or other health fields. See [aggregate data](https://developer.android.com/health-and-fitness/health-connect/aggregate-data) and [data types](https://developer.android.com/health-and-fitness/health-connect/data-types).

## Incremental implementation

1. Install the Android SDK command-line tools, Gradle wrapper, and ADB. Create a minimal Kotlin Android app under `android/` with one read-only screen. **Completed locally:** the debug APK builds and requests only the three Health Connect read permissions. The toolchain is in ignored `.tools/`; no phone is currently connected over ADB.
2. Request only the three read permissions. Show availability, granted permissions, and yesterday's three aggregate values on the device. **Permission flow verified on device.** Check Health Connect Data and access for source records and Samsung Health's separate write permissions; version 0.1.1 can also read Today to check data recorded after permission was granted. Verify actual values and day boundaries before network upload. The app handles denied permissions and missing data.
3. Add Cognito authorization code with PKCE for the existing owner. Register an Android callback URL on the existing Cognito app client; keep tokens out of the APK, Git, logs, and web frontend. Use a short-lived access token for API calls. Do not add a new AWS resource without owner approval.
4. Add a JWT-protected, owner-scoped upload endpoint in the existing API and table. Accept one dated aggregate with explicit units and optional metrics, validate the date and ranges, and replace the same owner's day on repeat uploads. Store only daily totals and sync status. Do not treat the aggregate as an individual `LifeEvent`.
5. Surface yesterday's health totals in the authenticated API and basic web UI. Verify a real phone read, an authenticated upload, an idempotent repeat, and the hosted Yesterday view. Only then mark Health Connect connected. Add a disconnect/delete path for these records before calling the integration complete.

No background sync is needed for the first device milestone; a manual on-device read keeps the behavior visible and testable. Real device permission and aggregate testing are the next blockers. Current source settings intentionally show Health Connect as unconnected.
