import java.util.Properties

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

// Release signing comes from ~/.zutomayo/signing.properties on this PC, or from
// environment variables in GitHub Actions. The key itself never lives in the repository.
val signing = Properties().apply {
    val f = File(System.getProperty("user.home"), ".zutomayo/signing.properties")
    if (f.exists()) f.inputStream().use { load(it) }
}
fun secret(name: String): String? = System.getenv(name)?.takeIf { it.isNotBlank() } ?: signing.getProperty(name)

android {
    namespace = "com.zutomayodecks.app"
    compileSdk = 36
    defaultConfig {
        applicationId = "com.zutomayodecks.app"
        minSdk = 29
        targetSdk = 36
        versionCode = System.getenv("VERSION_CODE")?.toIntOrNull() ?: 1
        versionName = System.getenv("VERSION_NAME")?.takeIf { it.isNotBlank() } ?: "1.0.0-local"
        manifestPlaceholders["label"] = "ZTMY Decks"
    }
    signingConfigs {
        if (secret("KEYSTORE_FILE") != null) create("release") {
            storeFile = file(secret("KEYSTORE_FILE")!!)
            storePassword = secret("KEYSTORE_PASSWORD")
            keyAlias = "zutomayo"
            keyPassword = secret("KEYSTORE_PASSWORD")
        }
    }
    buildTypes {
        // Separate id, so a test build never collides with the installed release.
        debug { applicationIdSuffix = ".debug"; manifestPlaceholders["label"] = "ZTMY (test)" }
        release {
            signingConfig = signingConfigs.findByName("release")
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
        }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }
    buildFeatures { buildConfig = true }
}

// The screens live in web/ and are bundled into the assets by "npm run build".
tasks.named("preBuild") {
    val page = file("src/main/assets/web/index.html")
    doFirst { check(page.exists()) { "Build the screens first: cd web && npm ci && npm run build" } }
}

dependencies {
    implementation("androidx.activity:activity-ktx:1.8.2")
    implementation("androidx.core:core-ktx:1.13.1")
    implementation("androidx.webkit:webkit:1.12.1")
}
