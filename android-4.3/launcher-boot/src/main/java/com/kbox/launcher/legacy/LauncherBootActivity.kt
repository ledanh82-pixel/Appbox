package com.kbox.launcher.legacy

import android.app.Activity
import android.content.Context
import android.content.Intent
import android.net.ConnectivityManager
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.provider.Settings
import android.widget.LinearLayout
import android.widget.TextView
import android.widget.Toast
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

class LauncherBootActivity : Activity() {

    private val handler = Handler(Looper.getMainLooper())
    private lateinit var tvClock: TextView
    private lateinit var tvDate: TextView
    private lateinit var tvNetwork: TextView

    private val clockRunnable = object : Runnable {
        override fun run() {
            updateClockAndNetwork()
            handler.postDelayed(this, 10_000L)
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_launcher_boot)

        tvClock = findViewById(R.id.tvL43Clock)
        tvDate = findViewById(R.id.tvL43Date)
        tvNetwork = findViewById(R.id.tvL43Network)

        val btnLaunch = findViewById<LinearLayout>(R.id.btnL43LaunchKaraoke)
        val btnSettings = findViewById<LinearLayout>(R.id.btnL43Settings)

        btnLaunch.setOnClickListener { openKaraokeApp() }
        btnSettings.setOnClickListener {
            runCatching { startActivity(Intent(Settings.ACTION_SETTINGS)) }
                .onFailure { Toast.makeText(this, "Khong mo duoc Cai dat he thong.", Toast.LENGTH_SHORT).show() }
        }
        btnLaunch.requestFocus()

        updateClockAndNetwork()
        handler.post(clockRunnable)
    }

    private fun openKaraokeApp() {
        val intent = packageManager.getLaunchIntentForPackage("com.kbox.karaoke.legacy")
            ?: packageManager.getLaunchIntentForPackage("com.kbox.karaoke")
        if (intent != null) {
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_RESET_TASK_IF_NEEDED)
            startActivity(intent)
        } else {
            Toast.makeText(
                this,
                "Chưa cài ứng dụng KBOX Karaoke 4.3. Hãy cài file KBoxKaraokeTV-Android43.apk trước.",
                Toast.LENGTH_LONG
            ).show()
        }
    }

    @Suppress("DEPRECATION")
    private fun updateClockAndNetwork() {
        val now = Date()
        tvClock.text = SimpleDateFormat("HH:mm", Locale.getDefault()).format(now)
        tvDate.text = SimpleDateFormat("dd/MM/yyyy", Locale.getDefault()).format(now)

        val cm = getSystemService(Context.CONNECTIVITY_SERVICE) as? ConnectivityManager
        val connected = runCatching { cm?.activeNetworkInfo?.isConnected == true }.getOrDefault(false)
        tvNetwork.text = if (connected) "Đã kết nối mạng" else "Chưa có mạng"
    }

    override fun onDestroy() {
        super.onDestroy()
        handler.removeCallbacksAndMessages(null)
    }
}
