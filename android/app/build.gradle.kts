plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "dev.lifelog.health"
    compileSdk = 36

    defaultConfig {
        applicationId = "dev.lifelog.health"
        minSdk = 34
        targetSdk = 36
        versionCode = 3
        versionName = "0.2.0"
        manifestPlaceholders["appAuthRedirectScheme"] = "dev.lifelog.health"
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }
}

dependencies {
    implementation("androidx.activity:activity-ktx:1.10.1")
    implementation("androidx.lifecycle:lifecycle-runtime-ktx:2.9.0")
    implementation("androidx.health.connect:connect-client:1.1.0")
    implementation("net.openid:appauth:0.11.1")
}
