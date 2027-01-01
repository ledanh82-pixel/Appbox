package com.kbox.accessmanager

import android.app.AlertDialog
import android.content.Context
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.view.Gravity
import android.widget.Button
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.TextView
import android.widget.Toast
import androidx.appcompat.app.AppCompatActivity
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONArray
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.concurrent.Executors
import java.util.concurrent.TimeUnit

class AccessManagerActivity : AppCompatActivity() {

    private val defaultServer = "https://ais-pre-n2jr6daoquauww5jykkorl-225676139368.asia-east1.run.app"
    private val jsonMedia = "application/json; charset=utf-8".toMediaType()
    private val client = OkHttpClient.Builder()
        .connectTimeout(6, TimeUnit.SECONDS)
        .readTimeout(10, TimeUnit.SECONDS)
        .build()
    private val ioPool = Executors.newCachedThreadPool()
    private val mainHandler = Handler(Looper.getMainLooper())

    private val durationValues = intArrayOf(0, 7, 30, 90, 365)
    private val durationLabels = arrayOf("Vĩnh viễn", "7 ngày", "30 ngày", "90 ngày", "1 năm")
    private var selectedDurationIdx = 0

    private var serverUrl = defaultServer
    private lateinit var tvStatus: TextView
    private lateinit var tvCountPending: TextView
    private lateinit var tvCountApproved: TextView
    private lateinit var tvCountBlocked: TextView
    private lateinit var etCode: EditText
    private lateinit var etNote: EditText
    private lateinit var btnDuration: Button
    private lateinit var llList: LinearLayout

    private val pollRunnable = object : Runnable {
        override fun run() {
            fetchDevices(silent = true)
            mainHandler.postDelayed(this, 4500L)
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_access_manager)

        val prefs = getSharedPreferences("kbox_am_prefs", Context.MODE_PRIVATE)
        serverUrl = prefs.getString("server_url", defaultServer).orEmpty().ifBlank { defaultServer }

        tvStatus = findViewById(R.id.tvAmStatus)
        tvCountPending = findViewById(R.id.tvAmCountPending)
        tvCountApproved = findViewById(R.id.tvAmCountApproved)
        tvCountBlocked = findViewById(R.id.tvAmCountBlocked)
        etCode = findViewById(R.id.etAmCode)
        etNote = findViewById(R.id.etAmNote)
        btnDuration = findViewById(R.id.btnAmDuration)
        llList = findViewById(R.id.llAmDeviceList)

        findViewById<Button>(R.id.btnAmServer).setOnClickListener { showServerDialog() }
        findViewById<Button>(R.id.btnAmRefresh).setOnClickListener { fetchDevices(silent = false) }
        btnDuration.setOnClickListener { pickDuration() }
        findViewById<Button>(R.id.btnAmGrantCode).setOnClickListener {
            val rawCode = etCode.text.toString().trim()
            val note = etNote.text.toString().trim()
            if (rawCode.length < 4) {
                Toast.makeText(this, "Vui lòng nhập mã kích hoạt từ TV Box.", Toast.LENGTH_SHORT).show()
                return@setOnClickListener
            }
            grantAccess(deviceId = null, code = rawCode, note = note, clearForm = true)
        }

        mainHandler.post(pollRunnable)
    }

    private fun pickDuration() {
        AlertDialog.Builder(this)
            .setTitle("Chọn thời hạn cấp quyền")
            .setSingleChoiceItems(durationLabels, selectedDurationIdx) { dlg, which ->
                selectedDurationIdx = which
                btnDuration.text = durationLabels[which]
                dlg.dismiss()
            }
            .show()
    }

    private fun showServerDialog() {
        val input = EditText(this).apply {
            setText(serverUrl)
            hint = "https://... hoặc http://192.168.1.10:3000"
            isSingleLine = true
        }
        val wrap = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(48, 24, 48, 12)
            addView(input)
        }
        AlertDialog.Builder(this)
            .setTitle("Cấu hình máy chủ cấp quyền")
            .setView(wrap)
            .setPositiveButton("Lưu") { _, _ ->
                val next = input.text.toString().trim().trimEnd('/')
                if (next.startsWith("http://") || next.startsWith("https://")) {
                    serverUrl = next
                    getSharedPreferences("kbox_am_prefs", Context.MODE_PRIVATE)
                        .edit()
                        .putString("server_url", serverUrl)
                        .apply()
                    fetchDevices(silent = false)
                } else {
                    Toast.makeText(this, "URL phải bắt đầu bằng http:// hoặc https://", Toast.LENGTH_SHORT).show()
                }
            }
            .setNegativeButton("Đóng", null)
            .show()
    }

    private fun fetchDevices(silent: Boolean) {
        val base = serverUrl.trimEnd('/')
        ioPool.execute {
            val req = Request.Builder().url("$base/api/license/devices?t=${System.currentTimeMillis()}").get().build()
            val arr = runCatching {
                client.newCall(req).execute().use { res ->
                    if (!res.isSuccessful) return@use null
                    val body = res.body?.string().orEmpty()
                    JSONObject(body).optJSONArray("devices") ?: JSONArray()
                }
            }.getOrNull()
            mainHandler.post {
                if (arr == null) {
                    tvStatus.text = "Không kết nối được: $base"
                    tvStatus.setTextColor(0xFFFDA4AF.toInt())
                    if (!silent) {
                        Toast.makeText(this, "Không kết nối được máy chủ cấp quyền.", Toast.LENGTH_SHORT).show()
                    }
                    return@post
                }
                tvStatus.text = "Đã kết nối · $base"
                tvStatus.setTextColor(0xFF4ADE80.toInt())
                renderDevices(arr)
            }
        }
    }

    private fun renderDevices(arr: JSONArray) {
        var pending = 0
        var approved = 0
        var blocked = 0
        llList.removeAllViews()

        if (arr.length() == 0) {
            llList.addView(TextView(this).apply {
                text = "Chưa có TV Box nào gửi mã kích hoạt.\nKhi mở KBOX trên Box từ xa, thiết bị sẽ hiện ở đây."
                setTextColor(0xFF94A3B8.toInt())
                textSize = 13f
                gravity = Gravity.CENTER
                setPadding(24, 80, 24, 80)
            })
        } else {
            val df = SimpleDateFormat("HH:mm dd/MM/yy", Locale.getDefault())
            for (i in 0 until arr.length()) {
                val obj = arr.optJSONObject(i) ?: continue
                val status = obj.optString("status", "pending")
                when (status) {
                    "pending" -> pending++
                    "approved" -> approved++
                    else -> blocked++
                }
                llList.addView(buildDeviceRow(obj, status, df))
            }
        }

        tvCountPending.text = "Chờ: $pending"
        tvCountApproved.text = "Đã cấp: $approved"
        tvCountBlocked.text = "Khóa: $blocked"
    }

    private fun buildDeviceRow(obj: JSONObject, status: String, df: SimpleDateFormat): LinearLayout {
        val deviceId = obj.optString("deviceId")
        val code = obj.optString("code")
        val displayCode = obj.optString("displayCode", code)
        val deviceName = obj.optString("deviceName", "KBOX TV Box")
        val platform = obj.optString("platform", "Android")
        val version = obj.optString("appVersion", "")
        val note = obj.optString("note", "")
        val ip = obj.optString("lanIp").ifBlank { obj.optString("wanIp") }
        val expiresAt = if (obj.isNull("expiresAt")) 0L else obj.optLong("expiresAt", 0L)

        val statusLabel = when (status) {
            "approved" -> "ĐÃ CẤP QUYỀN"
            "revoked" -> "ĐÃ THU HỒI"
            "expired" -> "HẾT HẠN"
            else -> "CHỜ CẤP QUYỀN"
        }
        val statusColor = when (status) {
            "approved" -> 0xFF4ADE80.toInt()
            "revoked" -> 0xFFFDA4AF.toInt()
            "expired" -> 0xFFFDBA74.toInt()
            else -> 0xFFFCD34D.toInt()
        }

        return LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundColor(if (status == "pending") 0xFF1A1A10.toInt() else 0xFF111827.toInt())
            setPadding(24, 18, 24, 18)
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            ).apply { bottomMargin = 14 }

            val topRow = LinearLayout(this@AccessManagerActivity).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = Gravity.CENTER_VERTICAL
            }
            topRow.addView(TextView(this@AccessManagerActivity).apply {
                text = "Mã: $displayCode"
                setTextColor(0xFFFCD34D.toInt())
                textSize = 18f
                layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
            })
            topRow.addView(TextView(this@AccessManagerActivity).apply {
                text = statusLabel
                setTextColor(statusColor)
                textSize = 11f
            })
            addView(topRow)

            addView(TextView(this@AccessManagerActivity).apply {
                text = deviceName
                setTextColor(0xFFFFFFFF.toInt())
                textSize = 14f
                setPadding(0, 6, 0, 2)
            })

            if (note.isNotBlank()) {
                addView(TextView(this@AccessManagerActivity).apply {
                    text = "Ghi chú: $note"
                    setTextColor(0xFFFDE68A.toInt())
                    textSize = 12f
                })
            }

            val expiryStr = when {
                status == "pending" -> "Chưa kích hoạt"
                status == "revoked" -> "Đã thu hồi"
                expiresAt <= 0L -> "Vĩnh viễn"
                else -> "Hạn: ${df.format(Date(expiresAt))}"
            }
            addView(TextView(this@AccessManagerActivity).apply {
                text = "$platform v$version" + (if (ip.isNotBlank()) " · IP: $ip" else "") + " · $expiryStr"
                setTextColor(0xFF94A3B8.toInt())
                textSize = 11f
                setPadding(0, 2, 0, 10)
            })

            val btnRow = LinearLayout(this@AccessManagerActivity).apply {
                orientation = LinearLayout.HORIZONTAL
            }
            if (status != "approved") {
                btnRow.addView(Button(this@AccessManagerActivity).apply {
                    text = "Cấp quyền (${durationLabels[selectedDurationIdx]})"
                    isAllCaps = false
                    textSize = 12f
                    setBackgroundColor(0xFF10B981.toInt())
                    setTextColor(0xFF052E16.toInt())
                    layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f).apply {
                        marginEnd = 8
                    }
                    setOnClickListener { grantAccess(deviceId, code, "", clearForm = false) }
                })
            } else {
                btnRow.addView(Button(this@AccessManagerActivity).apply {
                    text = "Thu hồi quyền"
                    isAllCaps = false
                    textSize = 12f
                    setBackgroundColor(0xFF9F1239.toInt())
                    setTextColor(0xFFFFFFFF.toInt())
                    layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f).apply {
                        marginEnd = 8
                    }
                    setOnClickListener { postSimple("/api/license/revoke", deviceId, code, "Đã thu hồi quyền của $deviceName.") }
                })
            }
            btnRow.addView(Button(this@AccessManagerActivity).apply {
                text = "Xóa"
                isAllCaps = false
                textSize = 12f
                setBackgroundColor(0xFF334155.toInt())
                setTextColor(0xFFE2E8F0.toInt())
                setOnClickListener { postSimple("/api/license/delete", deviceId, code, "Đã xóa $deviceName.") }
            })
            addView(btnRow)
        }
    }

    private fun grantAccess(deviceId: String?, code: String, note: String, clearForm: Boolean) {
        val base = serverUrl.trimEnd('/')
        val payload = JSONObject()
            .put("code", code)
            .put("durationDays", durationValues[selectedDurationIdx])
        if (!deviceId.isNullOrBlank()) payload.put("deviceId", deviceId)
        if (note.isNotBlank()) payload.put("note", note)

        ioPool.execute {
            val req = Request.Builder()
                .url("$base/api/license/grant")
                .post(payload.toString().toRequestBody(jsonMedia))
                .build()
            val ok = runCatching {
                client.newCall(req).execute().use { it.isSuccessful }
            }.getOrDefault(false)
            mainHandler.post {
                if (ok) {
                    Toast.makeText(this, "Đã cấp quyền thành công!", Toast.LENGTH_SHORT).show()
                    if (clearForm) {
                        etCode.setText("")
                        etNote.setText("")
                    }
                    fetchDevices(silent = true)
                } else {
                    Toast.makeText(this, "Không cấp quyền được. Kiểm tra mã và máy chủ.", Toast.LENGTH_SHORT).show()
                }
            }
        }
    }

    private fun postSimple(path: String, deviceId: String, code: String, successMsg: String) {
        val base = serverUrl.trimEnd('/')
        val payload = JSONObject().put("deviceId", deviceId).put("code", code)
        ioPool.execute {
            val req = Request.Builder()
                .url("$base$path")
                .post(payload.toString().toRequestBody(jsonMedia))
                .build()
            val ok = runCatching {
                client.newCall(req).execute().use { it.isSuccessful }
            }.getOrDefault(false)
            mainHandler.post {
                if (ok) {
                    Toast.makeText(this, successMsg, Toast.LENGTH_SHORT).show()
                    fetchDevices(silent = true)
                } else {
                    Toast.makeText(this, "Thao tác thất bại. Kiểm tra kết nối máy chủ.", Toast.LENGTH_SHORT).show()
                }
            }
        }
    }

    override fun onDestroy() {
        super.onDestroy()
        mainHandler.removeCallbacksAndMessages(null)
        ioPool.shutdownNow()
    }
}
