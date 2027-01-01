package com.kbox.launcher

import android.content.Context
import android.content.Intent
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.provider.Settings
import android.view.View
import android.widget.LinearLayout
import android.widget.TextView
import android.widget.Toast
import androidx.appcompat.app.AppCompatActivity
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

class LauncherBootActivity : AppCompatActivity() {

    private val handler = Handler(Looper.getMainLooper())
    private lateinit var tvClock: TextView
    private lateinit var tvDate: TextView
    private lateinit var tvNetworkStatus: TextView
    private lateinit var tvVersion: TextView

    private val clockRunnable = object : Runnable {
        override fun run() {
            updateClockAndNetwork()
            handler.postDelayed(this, 10_000L)
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_launcher_boot)

        tvClock = findViewById(R.id.tvLauncherClock)
        tvDate = findViewById(R.id.tvLauncherDate)
        tvNetworkStatus = findViewById(R.id.tvLauncherNetwork)
        tvVersion = findViewById(R.id.tvLauncherVersion)

        tvVersion.text = "KBOX Launcher Boot"

        val btnLaunchKaraoke = findViewById<LinearLayout>(R.id.btnLaunchKaraoke)
        val btnOpenSettings = findViewById<LinearLayout>(R.id.btnOpenAndroidSettings)

        btnLaunchKaraoke.setOnClickListener { openKaraokeApp() }
        btnOpenSettings.setOnClickListener { openSystemSettings() }

        btnLaunchKaraoke.requestFocus()
        updateClockAndNetwork()
        handler.post(clockRunnable)
    }

    private fun openKaraokeApp() {
        val launchIntent = packageManager.getLaunchIntentForPackage("com.kbox.karaoke")
        if (launchIntent != null) {
            launchIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_RESET_TASK_IF_NEEDED)
            startActivity(launchIntent)
        } else {
            Toast.makeText(
                this,
                "Chưa cài ứng dụng KBOX Karaoke (com.kbox.karaoke). Hãy cài APK ứng dụng chính trước.",
                Toast.LENGTH_LONG
            ).show()
        }
    }

    private fun openSystemSettings() {
        runCatching {
            startActivity(Intent(Settings.ACTION_SETTINGS))
        }.onFailure {
            Toast.makeText(this, "Không mở được Cài đặt hệ thống.", Toast.LENGTH_SHORT).show()
        }
    }

    private fun updateClockAndNetwork() {
        val now = Date()
        tvClock.text = SimpleDateFormat("HH:mm", Locale.getDefault()).format(now)
        tvDate.text = SimpleDateFormat("EEEE, dd/MM/yyyy", Locale("vi", "VN")).format(now)

        val cm = getSystemService(Context.CONNECTIVITY_SERVICE) as? ConnectivityManager
        val online = runCatching {
            val net = cm?.activeNetwork ?: return@runCatching false
            val caps = cm.getNetworkCapabilities(net) ?: return@runCatching false
            caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)
        }.getOrDefault(false)
        tvNetworkStatus.text = if (online) "Đã kết nối mạng" else "Chưa có mạng"
    }

    override fun onDestroy() {
        super.onDestroy()
        handler.removeCallbacksAndMessages(null)
    }
}
