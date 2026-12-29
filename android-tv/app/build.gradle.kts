plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "com.kbox.karaoke"
    compileSdk = 35

    defaultConfig {
        val ciVersionCode = (project.findProperty("versionCode") as String?)?.toIntOrNull() ?: 1
        val ciVersionName = (project.findProperty("versionName") as String?)?.takeIf { it.isNotBlank() } ?: "1.0.$ciVersionCode"

        applicationId = "com.kbox.karaoke"
        minSdk = 23
        targetSdk = 35
        versionCode = ciVersionCode
        versionName = ciVersionName

        // Thay địa chỉ server của bạn tại đây (dùng IP LAN hoặc domain HTTPS)
        buildConfigField("String", "API_BASE_URL", "\"http://192.168.1.10:3000\"")
        // URL kiểm tra phiên bản mới online (GitHub Releases của repo ledanh82-pixel/Appbox)
        buildConfigField(
            "String",
            "UPDATE_MANIFEST_URL",
            "\"https://github.com/ledanh82-pixel/Appbox/releases/download/latest-apk/version.json\""
        )
    }

    buildFeatures {
        viewBinding = true
        buildConfig = true
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.15.0")
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("androidx.recyclerview:recyclerview:1.3.2")
    implementation("androidx.constraintlayout:constraintlayout:2.2.0")
    implementation("com.google.android.material:material:1.12.0")
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.9.0")

    // Media3 ExoPlayer: trình phát video gốc sạch hoàn toàn logo & quảng cáo YouTube
    val media3Version = "1.5.1"
    implementation("androidx.media3:media3-exoplayer:$media3Version")
    implementation("androidx.media3:media3-exoplayer-hls:$media3Version")
    implementation("androidx.media3:media3-ui:$media3Version")

    // OkHttp gọi API tìm kiếm & giải mã luồng stream trực tiếp
    implementation("com.squareup.okhttp3:okhttp:4.12.0")

    // ZXing tạo mã QR thật cho TV Out & Hỗ trợ từ xa
    implementation("com.google.zxing:core:3.5.3")
}
