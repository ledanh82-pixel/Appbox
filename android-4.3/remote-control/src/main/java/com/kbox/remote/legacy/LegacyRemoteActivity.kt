package com.kbox.remote.legacy

import android.app.Activity
import android.app.AlertDialog
import android.content.Context
import android.graphics.BitmapFactory
import android.net.Uri
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.view.Gravity
import android.widget.Button
import android.widget.EditText
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.TextView
import android.widget.Toast
import org.json.JSONArray
import org.json.JSONObject
import java.io.BufferedReader
import java.io.InputStreamReader
import java.io.OutputStreamWriter
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder
import java.util.concurrent.Executors

class LegacyRemoteActivity : Activity() {

    private val ioPool = Executors.newCachedThreadPool()
    private val mainHandler = Handler(Looper.getMainLooper())

    private var serverHost = "http://192.168.1.100:8765"
    private var serverPin = ""
    private var activeSource = "YOUTUBE"
    private var isQueueTab = false
    private var lastQueue = JSONArray()
    private var lastResults = JSONArray()

    private lateinit var tvStatus: TextView
    private lateinit var tvNowPlaying: TextView
    private lateinit var tvVolume: TextView
    private lateinit var ivThumb: ImageView
    private var lastThumbUrl = ""
    private lateinit var btnTabYt: Button
    private lateinit var btnTabSc: Button
    private lateinit var btnTabQueue: Button
    private lateinit var etSearch: EditText
    private lateinit var listContainer: LinearLayout

    private val pollRunnable = object : Runnable {
        override fun run() {
            fetchState()
            mainHandler.postDelayed(this, 2500L)
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_legacy_remote)

        val prefs = getSharedPreferences("kbox_r43_prefs", Context.MODE_PRIVATE)
        serverHost = prefs.getString("host", "http://192.168.1.100:8765").orEmpty()
        serverPin = prefs.getString("pin", "").orEmpty()

        tvStatus = findViewById(R.id.r43TvStatus)
        tvNowPlaying = findViewById(R.id.r43TvNowPlaying)
        tvVolume = findViewById(R.id.r43TvVolume)
        ivThumb = findViewById(R.id.r43IvThumb)
        btnTabYt = findViewById(R.id.r43BtnTabYt)
        btnTabSc = findViewById(R.id.r43BtnTabSc)
        btnTabQueue = findViewById(R.id.r43BtnTabQueue)
        etSearch = findViewById(R.id.r43EtSearch)
        listContainer = findViewById(R.id.r43ListContainer)

        findViewById<Button>(R.id.r43BtnConnect).setOnClickListener { showConnectDialog() }
        findViewById<Button>(R.id.r43BtnSearch).setOnClickListener { runSearch() }

        btnTabYt.setOnClickListener { isQueueTab = false; activeSource = "YOUTUBE"; updateTabs(); runSearch() }
        btnTabSc.setOnClickListener { isQueueTab = false; activeSource = "SOUNDCLOUD"; updateTabs(); runSearch() }
        btnTabQueue.setOnClickListener { isQueueTab = true; updateTabs(); renderQueue() }

        findViewById<Button>(R.id.r43BtnPlayPause).setOnClickListener { sendCommand(JSONObject().put("type", "TOGGLE_PLAY")) }
        findViewById<Button>(R.id.r43BtnNext).setOnClickListener { sendCommand(JSONObject().put("type", "NEXT")) }
        findViewById<Button>(R.id.r43BtnReplay).setOnClickListener { sendCommand(JSONObject().put("type", "REPLAY")) }
        findViewById<Button>(R.id.r43BtnVolDown).setOnClickListener { sendCommand(JSONObject().put("type", "VOLUME_DOWN")) }
        findViewById<Button>(R.id.r43BtnVolUp).setOnClickListener { sendCommand(JSONObject().put("type", "VOLUME_UP")) }

        updateTabs()
        mainHandler.post(pollRunnable)
    }

    private fun updateTabs() {
        btnTabYt.setBackgroundColor(if (!isQueueTab && activeSource == "YOUTUBE") 0xFFD97706.toInt() else 0xFF1E293B.toInt())
        btnTabSc.setBackgroundColor(if (!isQueueTab && activeSource == "SOUNDCLOUD") 0xFFD97706.toInt() else 0xFF1E293B.toInt())
        btnTabQueue.setBackgroundColor(if (isQueueTab) 0xFFD97706.toInt() else 0xFF1E293B.toInt())
    }

    private fun normalizeHost(raw: String): String {
        val t = raw.trim().trimEnd('/')
        if (t.isBlank()) return serverHost
        val uri = runCatching { Uri.parse(if (t.contains("://")) t else "http://$t") }.getOrNull()
        val scheme = uri?.scheme?.takeIf { it == "http" || it == "https" } ?: "http"
        val auth = uri?.authority?.takeIf { it.isNotBlank() } ?: t
        val pin = uri?.getQueryParameter("pin").orEmpty()
        if (pin.isNotBlank()) serverPin = pin
        return if (auth.contains(":")) "$scheme://$auth" else "$scheme://$auth:8765"
    }

    private fun showConnectDialog() {
        val box = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(32, 16, 32, 8)
        }
        val etHost = EditText(this).apply {
            hint = "IP TV Box (vd: 192.168.1.10:8765)"
            setText(serverHost)
            isSingleLine = true
        }
        val etPin = EditText(this).apply {
            hint = "Mã PIN (nếu có)"
            setText(serverPin)
            isSingleLine = true
        }
        box.addView(etHost); box.addView(etPin)

        AlertDialog.Builder(this)
            .setTitle("Kết nối KBOX TV Box")
            .setView(box)
            .setPositiveButton("Kết nối") { _, _ ->
                serverHost = normalizeHost(etHost.text.toString())
                if (etPin.text.toString().isNotBlank()) serverPin = etPin.text.toString().trim()
                getSharedPreferences("kbox_r43_prefs", Context.MODE_PRIVATE)
                    .edit().putString("host", serverHost).putString("pin", serverPin).apply()
                fetchState()
                runSearch()
            }
            .setNegativeButton("Đóng", null)
            .show()
    }

    private fun httpRequest(urlStr: String, method: String, body: String? = null): String {
        val conn = URL(urlStr).openConnection() as HttpURLConnection
        return try {
            conn.requestMethod = method
            conn.connectTimeout = 4000
            conn.readTimeout = 6000
            if (serverPin.isNotBlank()) conn.setRequestProperty("X-Kbox-Pin", serverPin)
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

    private fun fetchState() {
        val host = serverHost
        ioPool.execute {
            val body = httpRequest("$host/api/state", "GET")
            mainHandler.post {
                if (body.isBlank()) {
                    tvStatus.text = "Chưa kết nối ($host) · Bấm Kết nối"
                    tvStatus.setTextColor(0xFFFBBF24.toInt())
                    return@post
                }
                val json = runCatching { JSONObject(body) }.getOrNull() ?: return@post
                tvStatus.text = "Đã kết nối: ${json.optString("deviceName", "KBOX")}"
                tvStatus.setTextColor(0xFF4ADE80.toInt())
                tvVolume.text = "Vol: ${json.optInt("volume", 80)}%"
                val cur = json.optJSONObject("currentSong")
                tvNowPlaying.text = if (cur != null) "Đang phát: ${cur.optString("title")}" else "Chưa có bài đang phát"
                val thumbUrl = resolveThumbUrl(cur)
                if (thumbUrl != lastThumbUrl) {
                    lastThumbUrl = thumbUrl
                    loadThumbAsync(thumbUrl)
                }
                lastQueue = json.optJSONArray("queue") ?: JSONArray()
                btnTabQueue.text = "Chờ (${lastQueue.length()})"
                if (isQueueTab) renderQueue()
            }
        }
    }

    private fun resolveThumbUrl(song: JSONObject?): String {
        if (song == null) return ""
        val direct = song.optString("thumbnailUrl").trim()
        if (direct.isNotBlank()) return direct
        val ytId = song.optString("youtubeId").trim()
        if (ytId.length == 11) return "https://i.ytimg.com/vi/$ytId/hqdefault.jpg"
        return ""
    }

    private fun loadThumbAsync(url: String) {
        if (url.isBlank()) {
            ivThumb.setImageDrawable(null)
            return
        }
        ioPool.execute {
            val bmp = runCatching {
                val conn = URL(url).openConnection() as HttpURLConnection
                if (conn is javax.net.ssl.HttpsURLConnection) {
                    runCatching {
                        val ctx = javax.net.ssl.SSLContext.getInstance("TLS")
                        ctx.init(null, null, null)
                        val base = ctx.socketFactory
                        conn.sslSocketFactory = object : javax.net.ssl.SSLSocketFactory() {
                            private fun p(s: java.net.Socket): java.net.Socket {
                                if (s is javax.net.ssl.SSLSocket) {
                                    runCatching {
                                        val ok = listOf("TLSv1.2", "TLSv1.1", "TLSv1").filter { it in s.supportedProtocols }
                                        if (ok.isNotEmpty()) s.enabledProtocols = ok.toTypedArray()
                                    }
                                }
                                return s
                            }
                            override fun getDefaultCipherSuites() = base.defaultCipherSuites
                            override fun getSupportedCipherSuites() = base.supportedCipherSuites
                            override fun createSocket(s: java.net.Socket?, h: String?, pt: Int, ac: Boolean) = p(base.createSocket(s, h, pt, ac))
                            override fun createSocket(h: String?, pt: Int) = p(base.createSocket(h, pt))
                            override fun createSocket(h: String?, pt: Int, lh: java.net.InetAddress?, lp: Int) = p(base.createSocket(h, pt, lh, lp))
                            override fun createSocket(a: java.net.InetAddress?, pt: Int) = p(base.createSocket(a, pt))
                            override fun createSocket(a: java.net.InetAddress?, pt: Int, la: java.net.InetAddress?, lp: Int) = p(base.createSocket(a, pt, la, lp))
                        }
                    }
                }
                try {
                    conn.connectTimeout = 5000
                    conn.readTimeout = 5000
                    if (conn.responseCode in 200..299) BitmapFactory.decodeStream(conn.inputStream) else null
                } finally {
                    conn.disconnect()
                }
            }.getOrNull()
            mainHandler.post {
                if (url == lastThumbUrl) ivThumb.setImageBitmap(bmp)
            }
        }
    }

    private fun runSearch() {
        val q = etSearch.text.toString().trim()
        val host = serverHost
        val src = activeSource
        ioPool.execute {
            val encoded = URLEncoder.encode(q, "UTF-8")
            val body = httpRequest("$host/api/search?source=$src&q=$encoded", "GET")
            val arr = runCatching { JSONObject(body).optJSONArray("results") }.getOrNull() ?: JSONArray()
            mainHandler.post {
                lastResults = arr
                if (!isQueueTab) renderSearch()
            }
        }
    }

    private fun sendCommand(payload: JSONObject) {
        if (serverPin.isNotBlank()) payload.put("pin", serverPin)
        val host = serverHost
        val bodyText = payload.toString()
        ioPool.execute {
            val resp = httpRequest("$host/api/command", "POST", bodyText)
            mainHandler.post {
                if (resp.isBlank()) Toast.makeText(this, "Không gửi được lệnh tới TV Box.", Toast.LENGTH_SHORT).show()
                else fetchState()
            }
        }
    }

    private fun makeEmpty(msg: String): TextView = TextView(this).apply {
        text = msg; setTextColor(0xFF94A3B8.toInt()); textSize = 13f
        gravity = Gravity.CENTER; setPadding(16, 40, 16, 40)
    }

    private fun renderSearch() {
        listContainer.removeAllViews()
        if (lastResults.length() == 0) {
            listContainer.addView(makeEmpty("Nhập tên bài rồi bấm Tìm.")); return
        }
        for (i in 0 until lastResults.length()) {
            val s = lastResults.optJSONObject(i) ?: continue
            listContainer.addView(makeRow(s, false, i))
        }
    }

    private fun renderQueue() {
        listContainer.removeAllViews()
        if (lastQueue.length() == 0) {
            listContainer.addView(makeEmpty("Danh sách chờ trống.")); return
        }
        for (i in 0 until lastQueue.length()) {
            val s = lastQueue.optJSONObject(i) ?: continue
            listContainer.addView(makeRow(s, true, i))
        }
    }

    private fun makeRow(song: JSONObject, isQueue: Boolean, idx: Int): LinearLayout = LinearLayout(this).apply {
        orientation = LinearLayout.HORIZONTAL
        gravity = Gravity.CENTER_VERTICAL
        setBackgroundColor(0xFF131926.toInt())
        setPadding(16, 12, 10, 12)
        val lp = LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            LinearLayout.LayoutParams.WRAP_CONTENT
        ).apply { bottomMargin = 8 }
        layoutParams = lp

        val info = LinearLayout(this@LegacyRemoteActivity).apply {
            orientation = LinearLayout.VERTICAL
            layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
        }
        info.addView(TextView(this@LegacyRemoteActivity).apply {
            text = if (isQueue) "${idx + 1}. ${song.optString("title")}" else song.optString("title")
            setTextColor(0xFFFFFFFF.toInt()); textSize = 13f; maxLines = 2
        })
        info.addView(TextView(this@LegacyRemoteActivity).apply {
            text = song.optString("artist", activeSource)
            setTextColor(0xFF94A3B8.toInt()); textSize = 11f; maxLines = 1
        })
        addView(info)

        if (isQueue) {
            if (idx > 0) addView(Button(this@LegacyRemoteActivity).apply {
                text = "Ưu tiên"; textSize = 10f
                setOnClickListener { sendCommand(JSONObject().put("type", "QUEUE_PRIORITIZE").put("queueIndex", idx)) }
            })
            addView(Button(this@LegacyRemoteActivity).apply {
                text = "Xóa"; textSize = 10f
                setOnClickListener { sendCommand(JSONObject().put("type", "QUEUE_REMOVE").put("queueIndex", idx)) }
            })
        } else {
            addView(Button(this@LegacyRemoteActivity).apply {
                text = "+Chờ"; textSize = 10f
                setOnClickListener { sendCommand(JSONObject().put("type", "QUEUE_ADD").put("song", song)) }
            })
            addView(Button(this@LegacyRemoteActivity).apply {
                text = "Phát"; textSize = 10f
                setOnClickListener { sendCommand(JSONObject().put("type", "PLAY_SONG").put("song", song)) }
            })
        }
    }

    override fun onDestroy() {
        super.onDestroy()
        mainHandler.removeCallbacksAndMessages(null)
        ioPool.shutdownNow()
    }
}
