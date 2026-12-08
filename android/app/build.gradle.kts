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

android {
    namespace = "com.focus.app"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.focus.app"
        minSdk = 24
        targetSdk = 34
        versionCode = 1
        versionName = "1.0.0"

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
