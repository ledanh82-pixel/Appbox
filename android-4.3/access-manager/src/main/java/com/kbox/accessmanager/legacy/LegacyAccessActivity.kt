package com.kbox.accessmanager.legacy

import android.app.Activity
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
import org.json.JSONArray
import org.json.JSONObject
import java.io.BufferedReader
import java.io.InputStreamReader
import java.io.OutputStreamWriter
import java.net.HttpURLConnection
import java.net.InetAddress
import java.net.Socket
import java.net.URL
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.concurrent.Executors
import javax.net.ssl.HttpsURLConnection
import javax.net.ssl.SSLContext
import javax.net.ssl.SSLSocket
import javax.net.ssl.SSLSocketFactory

class LegacyAccessActivity : Activity() {

    private val defaultServer = "https://ais-pre-n2jr6daoquauww5jykkorl-225676139368.asia-east1.run.app"
    private val ioPool = Executors.newCachedThreadPool()
    private val mainHandler = Handler(Looper.getMainLooper())

    private val durationValues = intArrayOf(0, 7, 30, 90, 365)
    private val durationLabels = arrayOf("Vĩnh viễn", "7 ngày", "30 ngày", "90 ngày", "1 năm")
    private var selectedDurationIdx = 0

    private var serverUrl = defaultServer
    private lateinit var tvStatus: TextView
    private lateinit var tvPending: TextView
    private lateinit var tvApproved: TextView
    private lateinit var tvBlocked: TextView
    private lateinit var etCode: EditText
    private lateinit var etNote: EditText
    private lateinit var btnDuration: Button
    private lateinit var listContainer: LinearLayout

    private val pollRunnable = object : Runnable {
        override fun run() {
            fetchDevices(true)
            mainHandler.postDelayed(this, 4500L)
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_legacy_access)

        val prefs = getSharedPreferences("kbox_am43_prefs", Context.MODE_PRIVATE)
        serverUrl = prefs.getString("server_url", defaultServer).orEmpty().ifBlank { defaultServer }

        tvStatus = findViewById(R.id.am43TvStatus)
        tvPending = findViewById(R.id.am43TvPending)
        tvApproved = findViewById(R.id.am43TvApproved)
        tvBlocked = findViewById(R.id.am43TvBlocked)
        etCode = findViewById(R.id.am43EtCode)
        etNote = findViewById(R.id.am43EtNote)
        btnDuration = findViewById(R.id.am43BtnDuration)
        listContainer = findViewById(R.id.am43List)

        findViewById<Button>(R.id.am43BtnServer).setOnClickListener { showServerDialog() }
        findViewById<Button>(R.id.am43BtnRefresh).setOnClickListener { fetchDevices(false) }
        btnDuration.setOnClickListener {
            AlertDialog.Builder(this)
                .setTitle("Chọn thời hạn")
                .setSingleChoiceItems(durationLabels, selectedDurationIdx) { dlg, which ->
                    selectedDurationIdx = which
                    btnDuration.text = durationLabels[which]
                    dlg.dismiss()
                }
                .show()
        }
        findViewById<Button>(R.id.am43BtnGrant).setOnClickListener {
            val code = etCode.text.toString().trim()
            if (code.length < 4) {
                Toast.makeText(this, "Vui lòng nhập mã kích hoạt.", Toast.LENGTH_SHORT).show()
                return@setOnClickListener
            }
            grantAccess(null, code, etNote.text.toString().trim(), true)
        }

        mainHandler.post(pollRunnable)
    }

    private fun showServerDialog() {
        val input = EditText(this).apply {
            setText(serverUrl)
            hint = "https://... hoặc http://192.168.1.10:3000"
            isSingleLine = true
        }
        val wrap = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(32, 16, 32, 8)
            addView(input)
        }
        AlertDialog.Builder(this)
            .setTitle("Cấu hình máy chủ cấp quyền")
            .setView(wrap)
            .setPositiveButton("Lưu") { _, _ ->
                val next = input.text.toString().trim().trimEnd('/')
                if (next.startsWith("http://") || next.startsWith("https://")) {
                    serverUrl = next
                    getSharedPreferences("kbox_am43_prefs", Context.MODE_PRIVATE)
                        .edit().putString("server_url", serverUrl).apply()
                    fetchDevices(false)
                } else {
                    Toast.makeText(this, "URL không hợp lệ.", Toast.LENGTH_SHORT).show()
                }
            }
            .setNegativeButton("Đóng", null)
            .show()
    }

    private fun applyTls12(conn: HttpURLConnection) {
        if (conn is HttpsURLConnection) {
            runCatching {
                val ctx = SSLContext.getInstance("TLS")
                ctx.init(null, null, null)
                val base = ctx.socketFactory
                conn.sslSocketFactory = object : SSLSocketFactory() {
                    private fun patch(s: Socket): Socket {
                        if (s is SSLSocket) {
                            runCatching {
                                val ok = listOf("TLSv1.2", "TLSv1.1", "TLSv1").filter { it in s.supportedProtocols }
                                if (ok.isNotEmpty()) s.enabledProtocols = ok.toTypedArray()
                            }
                        }
                        return s
                    }
                    override fun getDefaultCipherSuites() = base.defaultCipherSuites
                    override fun getSupportedCipherSuites() = base.supportedCipherSuites
                    override fun createSocket(s: Socket?, h: String?, p: Int, ac: Boolean) = patch(base.createSocket(s, h, p, ac))
                    override fun createSocket(h: String?, p: Int) = patch(base.createSocket(h, p))
                    override fun createSocket(h: String?, p: Int, lh: InetAddress?, lp: Int) = patch(base.createSocket(h, p, lh, lp))
                    override fun createSocket(a: InetAddress?, p: Int) = patch(base.createSocket(a, p))
                    override fun createSocket(a: InetAddress?, p: Int, la: InetAddress?, lp: Int) = patch(base.createSocket(a, p, la, lp))
                }
            }
        }
    }

    private fun httpJson(urlStr: String, method: String, body: String? = null): String {
        val conn = URL(urlStr).openConnection() as HttpURLConnection
        applyTls12(conn)
        return try {
            conn.requestMethod = method
            conn.connectTimeout = 5000
            conn.readTimeout = 8000
            if (body != null) {
                conn.doOutput = true
                conn.setRequestProperty("Content-Type", "application/json; charset=utf-8")
                OutputStreamWriter(conn.outputStream, "UTF-8").use { it.write(body) }
            }
            if (conn.responseCode !in 200..299) ""
            else BufferedReader(InputStreamReader(conn.inputStream, "UTF-8")).use { it.readText() }
        } catch (_: Throwable) {
            ""
        } finally {
            conn.disconnect()
        }
    }

    private fun fetchDevices(silent: Boolean) {
        val base = serverUrl.trimEnd('/')
        ioPool.execute {
            val body = httpJson("$base/api/license/devices?t=${System.currentTimeMillis()}", "GET")
            val arr = if (body.isNotBlank()) runCatching { JSONObject(body).optJSONArray("devices") }.getOrNull() else null
            mainHandler.post {
                if (arr == null) {
                    tvStatus.text = "Lỗi kết nối: $base"
                    tvStatus.setTextColor(0xFFFDA4AF.toInt())
                    if (!silent) Toast.makeText(this, "Không kết nối được máy chủ.", Toast.LENGTH_SHORT).show()
                    return@post
                }
                tvStatus.text = "Đã kết nối · $base"
                tvStatus.setTextColor(0xFF4ADE80.toInt())
                renderList(arr)
            }
        }
    }

    private fun renderList(arr: JSONArray) {
        var pending = 0
        var approved = 0
        var blocked = 0
        listContainer.removeAllViews()
        if (arr.length() == 0) {
            listContainer.addView(TextView(this).apply {
                text = "Chưa có TV Box nào gửi mã kích hoạt."
                setTextColor(0xFF94A3B8.toInt())
                textSize = 13f
                gravity = Gravity.CENTER
                setPadding(16, 48, 16, 48)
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
                val deviceId = obj.optString("deviceId")
                val code = obj.optString("code")
                val displayCode = obj.optString("displayCode", code)
                val deviceName = obj.optString("deviceName", "KBOX TV Box")
                val note = obj.optString("note", "")
                val expiresAt = if (obj.isNull("expiresAt")) 0L else obj.optLong("expiresAt", 0L)
                val label = when (status) {
                    "approved" -> "ĐÃ CẤP QUYỀN"
                    "revoked" -> "ĐÃ THU HỒI"
                    "expired" -> "HẾT HẠN"
                    else -> "CHỜ CẤP QUYỀN"
                }
                val color = when (status) {
                    "approved" -> 0xFF4ADE80.toInt()
                    "revoked" -> 0xFFFDA4AF.toInt()
                    "expired" -> 0xFFFDBA74.toInt()
                    else -> 0xFFFCD34D.toInt()
                }
                val card = LinearLayout(this).apply {
                    orientation = LinearLayout.VERTICAL
                    setBackgroundColor(if (status == "pending") 0xFF1A1A10.toInt() else 0xFF111827.toInt())
                    setPadding(16, 12, 16, 12)
                    layoutParams = LinearLayout.LayoutParams(
                        LinearLayout.LayoutParams.MATCH_PARENT,
                        LinearLayout.LayoutParams.WRAP_CONTENT
                    ).apply { bottomMargin = 10 }
                }
                val top = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
                top.addView(TextView(this).apply {
                    text = "Mã: $displayCode"
                    setTextColor(0xFFFCD34D.toInt()); textSize = 16f
                    layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
                })
                top.addView(TextView(this).apply { text = label; setTextColor(color); textSize = 11f })
                card.addView(top)
                card.addView(TextView(this).apply { text = deviceName; setTextColor(0xFFFFFFFF.toInt()); textSize = 13f })
                if (note.isNotBlank()) {
                    card.addView(TextView(this).apply { text = "Ghi chú: $note"; setTextColor(0xFFFDE68A.toInt()); textSize = 11f })
                }
                val exp = if (status == "pending") "Chưa kích hoạt" else if (expiresAt <= 0L) "Vĩnh viễn" else "Hạn: ${df.format(Date(expiresAt))}"
                card.addView(TextView(this).apply { text = exp; setTextColor(0xFF94A3B8.toInt()); textSize = 11f })

                val row = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
                if (status != "approved") {
                    row.addView(Button(this).apply {
                        text = "Cấp quyền (${durationLabels[selectedDurationIdx]})"; textSize = 11f
                        layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
                        setOnClickListener { grantAccess(deviceId, code, "", false) }
                    })
                } else {
                    row.addView(Button(this).apply {
                        text = "Thu hồi"; textSize = 11f
                        layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
                        setOnClickListener { postAction("/api/license/revoke", deviceId, code, "Đã thu hồi quyền.") }
                    })
                }
                row.addView(Button(this).apply {
                    text = "Xóa"; textSize = 11f
                    setOnClickListener { postAction("/api/license/delete", deviceId, code, "Đã xóa thiết bị.") }
                })
                card.addView(row)
                listContainer.addView(card)
            }
        }
        tvPending.text = "Chờ: $pending"
        tvApproved.text = "Đã cấp: $approved"
        tvBlocked.text = "Khóa: $blocked"
    }

    private fun grantAccess(deviceId: String?, code: String, note: String, clearForm: Boolean) {
        val base = serverUrl.trimEnd('/')
        val payload = JSONObject().put("code", code).put("durationDays", durationValues[selectedDurationIdx])
        if (!deviceId.isNullOrBlank()) payload.put("deviceId", deviceId)
        if (note.isNotBlank()) payload.put("note", note)
        ioPool.execute {
            val resp = httpJson("$base/api/license/grant", "POST", payload.toString())
            mainHandler.post {
                if (resp.isNotBlank()) {
                    Toast.makeText(this, "Đã cấp quyền thành công!", Toast.LENGTH_SHORT).show()
                    if (clearForm) { etCode.setText(""); etNote.setText("") }
                    fetchDevices(true)
                } else {
                    Toast.makeText(this, "Không cấp quyền được.", Toast.LENGTH_SHORT).show()
                }
            }
        }
    }

    private fun postAction(path: String, deviceId: String, code: String, msg: String) {
        val base = serverUrl.trimEnd('/')
        val payload = JSONObject().put("deviceId", deviceId).put("code", code)
        ioPool.execute {
            val resp = httpJson("$base$path", "POST", payload.toString())
            mainHandler.post {
                if (resp.isNotBlank()) {
                    Toast.makeText(this, msg, Toast.LENGTH_SHORT).show()
                    fetchDevices(true)
                } else {
                    Toast.makeText(this, "Thao tác thất bại.", Toast.LENGTH_SHORT).show()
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
