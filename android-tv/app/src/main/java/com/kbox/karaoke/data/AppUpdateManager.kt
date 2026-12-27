package com.kbox.karaoke.data

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import androidx.core.content.FileProvider
import com.kbox.karaoke.BuildConfig
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.OkHttpClient
import okhttp3.Request
import org.json.JSONObject
import java.io.File
import java.io.FileOutputStream
import java.util.concurrent.TimeUnit

data class AppUpdateInfo(
    val versionCode: Int,
    val versionName: String,
    val apkUrl: String,
    val releaseNotes: String,
    val updatedAt: String
) {
    val hasUpdate: Boolean
        get() = versionCode > BuildConfig.VERSION_CODE && apkUrl.startsWith("http")
}

object AppUpdateManager {
    private const val PREFS_NAME = "kbox_app_update_prefs"
    private const val KEY_MANIFEST_URL = "manifest_url"
    private const val KEY_AUTO_CHECK = "auto_check"

    private val checkClient = OkHttpClient.Builder()
        .connectTimeout(6, TimeUnit.SECONDS)
        .readTimeout(10, TimeUnit.SECONDS)
        .followRedirects(true)
        .build()

    private val downloadClient = OkHttpClient.Builder()
        .connectTimeout(10, TimeUnit.SECONDS)
        .readTimeout(60, TimeUnit.SECONDS)
        .followRedirects(true)
        .build()

    fun getManifestUrl(context: Context): String {
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val saved = prefs.getString(KEY_MANIFEST_URL, null)?.trim().orEmpty()
        return saved.ifBlank { BuildConfig.UPDATE_MANIFEST_URL }
    }

    fun setManifestUrl(context: Context, url: String) {
        val cleaned = url.trim().ifBlank { BuildConfig.UPDATE_MANIFEST_URL }
        context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            .edit()
            .putString(KEY_MANIFEST_URL, cleaned)
            .apply()
    }

    fun isAutoCheckEnabled(context: Context): Boolean {
        return context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            .getBoolean(KEY_AUTO_CHECK, true)
    }

    fun setAutoCheckEnabled(context: Context, enabled: Boolean) {
        context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            .edit()
            .putBoolean(KEY_AUTO_CHECK, enabled)
            .apply()
    }

    suspend fun checkForUpdate(context: Context, customUrl: String? = null): Result<AppUpdateInfo> =
        withContext(Dispatchers.IO) {
            runCatching {
                val baseUrl = customUrl?.trim().takeUnless { it.isNullOrEmpty() }
                    ?: getManifestUrl(context)
                val sep = if (baseUrl.contains("?")) "&" else "?"
                val request = Request.Builder()
                    .url("${baseUrl}${sep}t=${System.currentTimeMillis()}")
                    .header("Cache-Control", "no-cache")
                    .header("User-Agent", "KBoxKaraokeTV/${BuildConfig.VERSION_NAME}")
                    .get()
                    .build()

                checkClient.newCall(request).execute().use { res ->
                    if (!res.isSuccessful) {
                        error("HTTP ${res.code}: Chưa có bản phát hành online tại URL kiểm tra.")
                    }
                    val body = res.body?.string().orEmpty()
                    val json = JSONObject(body)
                    val versionCode = json.optInt("versionCode", 0)
                    val versionName = json.optString("versionName", "1.0.$versionCode").ifBlank {
                        "1.0.$versionCode"
                    }
                    val apkUrl = json.optString("apkUrl", "").trim()
                    val releaseNotes = json.optString("releaseNotes", "Bản cập nhật sửa lỗi & cải tiến.").trim()
                    val updatedAt = json.optString("updatedAt", "").trim()
                    if (versionCode <= 0 || !apkUrl.startsWith("http")) {
                        error("Tệp version.json chưa hợp lệ.")
                    }
                    AppUpdateInfo(
                        versionCode = versionCode,
                        versionName = versionName,
                        apkUrl = apkUrl,
                        releaseNotes = releaseNotes,
                        updatedAt = updatedAt
                    )
                }
            }
        }

    suspend fun downloadApk(
        context: Context,
        apkUrl: String,
        onProgress: (Int) -> Unit
    ): Result<File> = withContext(Dispatchers.IO) {
        runCatching {
            val updatesDir = File(context.cacheDir, "updates")
            if (!updatesDir.exists()) updatesDir.mkdirs()
            val outFile = File(updatesDir, "KBoxKaraokeTV-update.apk")
            if (outFile.exists()) outFile.delete()

            val request = Request.Builder()
                .url(apkUrl)
                .header("User-Agent", "KBoxKaraokeTV/${BuildConfig.VERSION_NAME}")
                .get()
                .build()

            downloadClient.newCall(request).execute().use { res ->
                if (!res.isSuccessful) {
                    error("Tải APK thất bại (HTTP ${res.code}).")
                }
                val body = res.body ?: error("Không nhận được dữ liệu APK.")
                val totalBytes = body.contentLength()
                var downloadedBytes = 0L
                var lastReported = -1

                body.byteStream().use { input ->
                    FileOutputStream(outFile).use { output ->
                        val buffer = ByteArray(8 * 1024)
                        while (true) {
                            val read = input.read(buffer)
                            if (read == -1) break
                            output.write(buffer, 0, read)
                            downloadedBytes += read
                            if (totalBytes > 0L) {
                                val pct = ((downloadedBytes * 100L) / totalBytes).toInt().coerceIn(0, 100)
                                if (pct != lastReported) {
                                    lastReported = pct
                                    onProgress(pct)
                                }
                            }
                        }
                        output.flush()
                    }
                }
                if (outFile.length() < 100_000L) {
                    error("File APK tải về bị lỗi hoặc không đầy đủ.")
                }
                onProgress(100)
                outFile
            }
        }
    }

    fun canInstallPackages(context: Context): Boolean {
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            context.packageManager.canRequestPackageInstalls()
        } else {
            true
        }
    }

    fun openInstallPermissionSettings(context: Context) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val intent = Intent(
                Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                Uri.parse("package:${context.packageName}")
            ).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            context.startActivity(intent)
        }
    }

    fun launchApkInstaller(context: Context, apkFile: File) {
        val apkUri: Uri = FileProvider.getUriForFile(
            context,
            "${context.packageName}.fileprovider",
            apkFile
        )
        val intent = Intent(Intent.ACTION_VIEW).apply {
            setDataAndType(apkUri, "application/vnd.android.package-archive")
            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        context.startActivity(intent)
    }
}
