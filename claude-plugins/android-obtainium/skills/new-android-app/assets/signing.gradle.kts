// The parts of app/build.gradle.kts that sign a release. Replace SLUG.
import java.util.Properties

// The key comes from ~/.SLUG/signing.properties on the user's PC, or from environment
// variables in GitHub Actions. It never lives in the repository.
val signing = Properties().apply {
    val f = File(System.getProperty("user.home"), ".SLUG/signing.properties")
    if (f.exists()) f.inputStream().use { load(it) }
}
fun secret(name: String): String? = System.getenv(name)?.takeIf { it.isNotBlank() } ?: signing.getProperty(name)

android {
    defaultConfig {
        versionCode = System.getenv("VERSION_CODE")?.toIntOrNull() ?: 1
        versionName = System.getenv("VERSION_NAME")?.takeIf { it.isNotBlank() } ?: "1.0.0-local"
    }
    signingConfigs {
        if (secret("KEYSTORE_FILE") != null) create("release") {
            storeFile = file(secret("KEYSTORE_FILE")!!)
            storePassword = secret("KEYSTORE_PASSWORD")
            keyAlias = "SLUG"
            keyPassword = secret("KEYSTORE_PASSWORD")
        }
    }
    buildTypes {
        // Separate id, so a test build never collides with the installed release.
        debug { applicationIdSuffix = ".debug" }
        release { signingConfig = signingConfigs.findByName("release") }
    }
}
