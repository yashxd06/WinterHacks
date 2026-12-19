# Health Connect companion plan

Status: the Samsung S25 has read and uploaded real current-day aggregates. The hosted source settings show Health Connect connected. A Today summary is deployed for immediate feedback; Yesterday still shows the prior calendar day, which has no Health Connect records. Test device: Samsung S25, One UI 9.0, Android 17.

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
2. Request only the three read permissions. Show availability, granted permissions, and yesterday's three aggregate values on the device. **Completed on device:** the owner confirmed real Today values for all three metrics. The prior day has no Health Connect records. The app handles denied permissions and missing data.
3. Add Cognito authorization code with PKCE for the existing owner. Register an Android callback URL on the existing Cognito app client; keep tokens out of the APK, Git, logs, and web frontend. Use a short-lived access token for API calls. **Deployed and verified by the owner's real phone upload.**
4. Add a JWT-protected, owner-scoped upload endpoint in the existing API and table. Accept one dated aggregate with explicit units and optional metrics, validate the date and ranges, and replace the same owner's day on repeat uploads. Store only daily totals and sync status. Do not treat the aggregate as an individual `LifeEvent`. **Real phone upload succeeded; automated repeat upload verifies replacement. A second phone upload remains to be checked.**
5. Surface yesterday's health totals in the authenticated API and basic web UI. Verify a real phone read, an authenticated upload, an idempotent repeat, and the hosted Yesterday view. The integration becomes connected after its first authenticated upload. A web delete control removes uploaded daily records and resets connection status. **The owner verified connected status and the Today summary. A fixed-instant API test verifies the Today-to-Yesterday boundary. Live Yesterday display, repeat upload, and deletion remain unverified on device.**

No background sync is needed for the first device milestone; a manual on-device read keeps the behavior visible and testable. Current source settings intentionally show Health Connect as unconnected until the authenticated phone upload succeeds.
