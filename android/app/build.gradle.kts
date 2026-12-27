import java.util.Properties

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

fun readFocusAppUrl(): String {
    val envUrl = (System.getenv("FOCUS_URL") ?: project.findProperty("FOCUS_URL")?.toString() ?: "").trim()
    if (envUrl.startsWith("http://") || envUrl.startsWith("https://")) return envUrl
    val cfgFile = rootProject.file("config.json")
    if (cfgFile.exists()) {
        val match = Regex(""""appUrl"\s*:\s*"([^"]+)"""").find(cfgFile.readText())
        val url = match?.groupValues?.getOrNull(1)?.trim().orEmpty()
        if (url.startsWith("http://") || url.startsWith("https://")) return url
    }
    return "https://trinhngoduc.github.io/Habit_Rank/"
}

val keystorePropsFile = rootProject.file("keystore.properties")
val keystoreProps = Properties().apply {
    if (keystorePropsFile.exists()) {
        keystorePropsFile.inputStream().use { load(it) }
    }
}

val appVersionCode = (System.getenv("VERSION_CODE") ?: project.findProperty("VERSION_CODE")?.toString())
    ?.trim()?.toIntOrNull() ?: 1
val appVersionName = (System.getenv("VERSION_NAME") ?: project.findProperty("VERSION_NAME")?.toString())
    ?.trim()?.takeIf { it.isNotEmpty() } ?: "1.0.0"

val envKeystoreFile = System.getenv("ANDROID_KEYSTORE_FILE")?.trim().orEmpty()
val envKeystorePassword = System.getenv("ANDROID_KEYSTORE_PASSWORD").orEmpty()
val envKeyAlias = System.getenv("ANDROID_KEY_ALIAS")?.trim().orEmpty()
val envKeyPassword = System.getenv("ANDROID_KEY_PASSWORD").orEmpty()

android {
    namespace = "com.focus.app"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.focus.app"
        minSdk = 24
        targetSdk = 34
        versionCode = appVersionCode
        versionName = appVersionName

        val escapedUrl = readFocusAppUrl().replace("\\", "\\\\").replace("\"", "\\\"")
        buildConfigField("String", "FOCUS_URL", "\"$escapedUrl\"")
    }

    signingConfigs {
        if (keystorePropsFile.exists() && keystoreProps.getProperty("storeFile") != null) {
            create("release") {
                storeFile = rootProject.file(keystoreProps.getProperty("storeFile"))
                storePassword = keystoreProps.getProperty("storePassword")
                keyAlias = keystoreProps.getProperty("keyAlias")
                keyPassword = keystoreProps.getProperty("keyPassword")
            }
        } else if (
            envKeystoreFile.isNotEmpty() &&
            rootProject.file(envKeystoreFile).exists() &&
            envKeystorePassword.isNotEmpty() &&
            envKeyAlias.isNotEmpty() &&
            envKeyPassword.isNotEmpty()
        ) {
            create("release") {
                storeFile = rootProject.file(envKeystoreFile)
                storePassword = envKeystorePassword
                keyAlias = envKeyAlias
                keyPassword = envKeyPassword
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
            signingConfig = signingConfigs.findByName("release") ?: signingConfigs.getByName("debug")
        }
        debug {
            isMinifyEnabled = false
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }

    buildFeatures {
        buildConfig = true
    }

    applicationVariants.all {
        val variant = this
        outputs.all {
            val out = this as com.android.build.gradle.internal.api.BaseVariantOutputImpl
            out.outputFileName = "Focus-${variant.versionName}-${variant.buildType.name}.apk"
        }
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.15.0")
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("androidx.browser:browser:1.8.0")
}
