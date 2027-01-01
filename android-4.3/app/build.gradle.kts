plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "com.kbox.karaoke.legacy"
    compileSdk = 33

    defaultConfig {
        val ciVersionCode = (project.findProperty("versionCode") as String?)?.toIntOrNull() ?: 1
        val ciVersionName = (project.findProperty("versionName") as String?)?.takeIf { it.isNotBlank() } ?: "3.68.9"

        applicationId = "com.kbox.karaoke.legacy"
        minSdk = 18
        targetSdk = 28
        versionCode = ciVersionCode
        versionName = ciVersionName

        buildConfigField("String", "API_BASE_URL", "\"http://192.168.1.10:3000\"")
        buildConfigField(
            "String",
            "UPDATE_MANIFEST_URL",
            "\"https://github.com/ledanh82-pixel/Appbox/releases/download/latest-apk/version-43.json\""
        )
    }

    buildFeatures {
        buildConfig = true
    }

    buildTypes {
        release {
            isMinifyEnabled = false
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_1_8
        targetCompatibility = JavaVersion.VERSION_1_8
    }

    kotlinOptions {
        jvmTarget = "1.8"
    }
}
