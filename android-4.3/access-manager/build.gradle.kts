plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "com.kbox.accessmanager.legacy"
    compileSdk = 33

    defaultConfig {
        val ciVersionCode = (project.findProperty("versionCode") as String?)?.toIntOrNull() ?: 1
        val ciVersionName = (project.findProperty("versionName") as String?)?.takeIf { it.isNotBlank() } ?: "3.68.9"

        applicationId = "com.kbox.accessmanager.legacy"
        minSdk = 18
        targetSdk = 28
        versionCode = ciVersionCode
        versionName = ciVersionName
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
