package dev.lifelog.health

// Public OAuth client and endpoints. There are no credentials in this app.
internal object CloudConfig {
    const val clientId = "61boaa49lneocho506epb0va8e"
    const val cognitoDomain = "https://lifelog-yashxd06-2026.auth.ap-southeast-2.amazoncognito.com"
    const val apiBase = "https://2w9zbqto91.execute-api.ap-southeast-2.amazonaws.com"
    const val redirectUri = "dev.lifelog.health:/oauth2redirect"
}
