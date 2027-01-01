package com.kbox.remote

import android.app.AlertDialog
import android.content.Context
import android.graphics.BitmapFactory
import android.net.Uri
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.view.Gravity
import android.view.View
import android.widget.Button
import android.widget.EditText
import android.widget.ImageView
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
import java.net.URLEncoder
import java.util.concurrent.Executors
import java.util.concurrent.TimeUnit

class RemoteMainActivity : AppCompatActivity() {

    private val client = OkHttpClient.Builder()
        .connectTimeout(4, TimeUnit.SECONDS)
        .readTimeout(8, TimeUnit.SECONDS)
        .build()
    private val ioPool = Executors.newCachedThreadPool()
    private val mainHandler = Handler(Looper.getMainLooper())
    private val jsonMediaType = "application/json; charset=utf-8".toMediaType()

    private var serverHost = "http://192.168.1.100:8765"
    private var serverPin = ""
    private var activeSource = "YOUTUBE"
    private var isQueueTab = false
    private var isConnected = false
    private var lastQueue = JSONArray()
    private var lastSearchResults = JSONArray()

    private lateinit var tvStatus: TextView
    private lateinit var tvNowPlaying: TextView
    private lateinit var tvVolumeBadge: TextView
    private lateinit var ivThumb: ImageView
    private var lastThumbUrl: String = ""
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
        setContentView(R.layout.activity_remote_main)

        val prefs = getSharedPreferences("kbox_remote_prefs", Context.MODE_PRIVATE)
        serverHost = prefs.getString("host", "http://192.168.1.100:8765").orEmpty()
        serverPin = prefs.getString("pin", "").orEmpty()

        tvStatus = findViewById(R.id.tvRemoteStatus)
        tvNowPlaying = findViewById(R.id.tvRemoteNowPlaying)
        tvVolumeBadge = findViewById(R.id.tvRemoteVolume)
        ivThumb = findViewById(R.id.ivRemoteThumb)
        btnTabYt = findViewById(R.id.btnRemoteTabYt)
        btnTabSc = findViewById(R.id.btnRemoteTabSc)
        btnTabQueue = findViewById(R.id.btnRemoteTabQueue)
        etSearch = findViewById(R.id.etRemoteSearch)
        listContainer = findViewById(R.id.remoteListContainer)

        findViewById<Button>(R.id.btnRemoteConnect).setOnClickListener { showConnectDialog() }
        findViewById<Button>(R.id.btnRemoteSearchGo).setOnClickListener { runSearch() }

        btnTabYt.setOnClickListener {
            isQueueTab = false
            activeSource = "YOUTUBE"
            updateTabStyles()
            runSearch()
        }
        btnTabSc.setOnClickListener {
            isQueueTab = false
            activeSource = "SOUNDCLOUD"
            updateTabStyles()
            runSearch()
        }
        btnTabQueue.setOnClickListener {
            isQueueTab = true
            updateTabStyles()
            renderQueueList()
        }

        findViewById<Button>(R.id.btnRemotePlayPause).setOnClickListener { sendCommand(JSONObject().put("type", "TOGGLE_PLAY")) }
        findViewById<Button>(R.id.btnRemoteNext).setOnClickListener { sendCommand(JSONObject().put("type", "NEXT")) }
        findViewById<Button>(R.id.btnRemoteReplay).setOnClickListener { sendCommand(JSONObject().put("type", "REPLAY")) }
        findViewById<Button>(R.id.btnRemoteVocal).setOnClickListener { sendCommand(JSONObject().put("type", "TOGGLE_VOCAL")) }
        findViewById<Button>(R.id.btnRemoteVolDown).setOnClickListener { sendCommand(JSONObject().put("type", "VOLUME_DOWN")) }
        findViewById<Button>(R.id.btnRemoteVolUp).setOnClickListener { sendCommand(JSONObject().put("type", "VOLUME_UP")) }

        updateTabStyles()
        mainHandler.post(pollRunnable)
    }

    private fun normalizeHost(raw: String): String {
        val trimmed = raw.trim().removeSuffix("/")
        if (trimmed.isBlank()) return serverHost
        // Allow pasting full QR URL like http://192.168.1.5:8765/?pin=1234
        val parsed = runCatching { Uri.parse(if (trimmed.contains("://")) trimmed else "http://$trimmed") }.getOrNull()
        val scheme = parsed?.scheme?.takeIf { it == "http" || it == "https" } ?: "http"
        val authority = parsed?.authority?.takeIf { it.isNotBlank() } ?: trimmed
        val pinFromUrl = parsed?.getQueryParameter("pin").orEmpty()
        if (pinFromUrl.isNotBlank()) serverPin = pinFromUrl
        return if (authority.contains(":")) "$scheme://$authority" else "$scheme://$authority:8765"
    }

    private fun showConnectDialog() {
        val wrap = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(48, 24, 48, 12)
        }
        val etHost = EditText(this).apply {
            hint = "IP TV Box hoặc link QR (vd: 192.168.1.10:8765)"
            setText(serverHost)
            isSingleLine = true
        }
        val etPin = EditText(this).apply {
            hint = "Mã PIN trên TV (nếu có bật bảo mật)"
            setText(serverPin)
            isSingleLine = true
        }
        wrap.addView(etHost)
        wrap.addView(etPin)

        AlertDialog.Builder(this)
            .setTitle("Kết nối KBOX TV Box")
            .setView(wrap)
            .setPositiveButton("Kết nối") { _, _ ->
                serverHost = normalizeHost(etHost.text.toString())
                if (etPin.text.toString().isNotBlank()) {
                    serverPin = etPin.text.toString().trim()
                }
                getSharedPreferences("kbox_remote_prefs", Context.MODE_PRIVATE)
                    .edit()
                    .putString("host", serverHost)
                    .putString("pin", serverPin)
                    .apply()
                fetchState()
                runSearch()
            }
            .setNegativeButton("Đóng", null)
            .show()
    }

    private fun updateTabStyles() {
        val activeColor = 0xFFD97706.toInt()
        val idleColor = 0xFF1E293B.toInt()
        btnTabYt.setBackgroundColor(if (!isQueueTab && activeSource == "YOUTUBE") activeColor else idleColor)
        btnTabSc.setBackgroundColor(if (!isQueueTab && activeSource == "SOUNDCLOUD") activeColor else idleColor)
        btnTabQueue.setBackgroundColor(if (isQueueTab) activeColor else idleColor)
    }

    private fun fetchState() {
        val host = serverHost
        ioPool.execute {
            val req = Request.Builder().url("$host/api/state").get().build()
            val ok = runCatching {
                client.newCall(req).execute().use { res ->
                    if (!res.isSuccessful) return@use false
                    val body = res.body?.string() ?: return@use false
                    val json = JSONObject(body)
                    mainHandler.post {
                        isConnected = true
                        val name = json.optString("deviceName", "KBOX TV Box")
                        tvStatus.text = "Đã kết nối: $name ($host)"
                        tvStatus.setTextColor(0xFF4ADE80.toInt())
                        val vol = json.optInt("volume", 80)
                        tvVolumeBadge.text = "Âm lượng: $vol%"
                        val cur = json.optJSONObject("currentSong")
                        tvNowPlaying.text = if (cur != null) {
                            "Đang phát: ${cur.optString("title")}"
                        } else {
                            "Chưa có bài đang phát"
                        }
                        val thumbUrl = resolveThumbUrl(cur)
                        if (thumbUrl != lastThumbUrl) {
                            lastThumbUrl = thumbUrl
                            loadThumbnailAsync(thumbUrl)
                        }
                        lastQueue = json.optJSONArray("queue") ?: JSONArray()
                        btnTabQueue.text = "Chờ (${lastQueue.length()})"
                        if (isQueueTab) renderQueueList()
                    }
                    true
                }
            }.getOrDefault(false)
            if (!ok) {
                mainHandler.post {
                    isConnected = false
                    tvStatus.text = "Chưa kết nối TV Box ($host) · Bấm Kết nối"
                    tvStatus.setTextColor(0xFFFBBF24.toInt())
                }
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

    private fun loadThumbnailAsync(url: String) {
        if (url.isBlank()) {
            ivThumb.setImageDrawable(null)
            return
        }
        ioPool.execute {
            val bmp = runCatching {
                val req = Request.Builder().url(url).get().build()
                client.newCall(req).execute().use { res ->
                    if (!res.isSuccessful) null
                    else res.body?.byteStream()?.let { BitmapFactory.decodeStream(it) }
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
        val source = activeSource
        ioPool.execute {
            val encoded = URLEncoder.encode(q, "UTF-8")
            val req = Request.Builder()
                .url("$host/api/search?source=$source&q=$encoded")
                .get()
                .build()
            val items = runCatching {
                client.newCall(req).execute().use { res ->
                    if (!res.isSuccessful) return@use JSONArray()
                    val root = JSONObject(res.body?.string().orEmpty().ifBlank { "{}" })
                    root.optJSONArray("results") ?: JSONArray()
                }
            }.getOrDefault(JSONArray())
            mainHandler.post {
                lastSearchResults = items
                if (!isQueueTab) renderSearchResults()
            }
        }
    }

    private fun sendCommand(payload: JSONObject) {
        val host = serverHost
        val pin = serverPin
        if (pin.isNotBlank()) payload.put("pin", pin)
        ioPool.execute {
            val builder = Request.Builder()
                .url("$host/api/command")
                .post(payload.toString().toRequestBody(jsonMediaType))
            if (pin.isNotBlank()) builder.header("X-Kbox-Pin", pin)
            val errMsg = runCatching {
                client.newCall(builder.build()).execute().use { res ->
                    if (res.isSuccessful) null
                    else if (res.code == 403) "Sai mã PIN trên TV Box."
                    else "Không gửi được lệnh (${res.code})."
                }
            }.getOrElse { "Chưa kết nối được tới TV Box." }
            mainHandler.post {
                if (errMsg != null) {
                    Toast.makeText(this, errMsg, Toast.LENGTH_SHORT).show()
                } else {
                    fetchState()
                }
            }
        }
    }

    private fun renderSearchResults() {
        listContainer.removeAllViews()
        if (lastSearchResults.length() == 0) {
            listContainer.addView(makeEmptyText(if (isConnected) "Nhập tên bài hát rồi bấm Tìm." else "Hãy kết nối tới TV Box trước khi tìm bài."))
            return
        }
        for (i in 0 until lastSearchResults.length()) {
            val song = lastSearchResults.optJSONObject(i) ?: continue
            listContainer.addView(makeSongCard(song, isQueueItem = false, index = i))
        }
    }

    private fun renderQueueList() {
        listContainer.removeAllViews()
        if (lastQueue.length() == 0) {
            listContainer.addView(makeEmptyText("Danh sách chờ đang trống."))
            return
        }
        for (i in 0 until lastQueue.length()) {
            val song = lastQueue.optJSONObject(i) ?: continue
            listContainer.addView(makeSongCard(song, isQueueItem = true, index = i))
        }
    }

    private fun makeEmptyText(text: String): TextView = TextView(this).apply {
        this.text = text
        setTextColor(0xFF94A3B8.toInt())
        textSize = 13f
        gravity = Gravity.CENTER
        setPadding(24, 60, 24, 60)
    }

    private fun makeSongCard(song: JSONObject, isQueueItem: Boolean, index: Int): LinearLayout {
        return LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setBackgroundColor(0xFF131926.toInt())
            setPadding(24, 18, 18, 18)
            val lp = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            ).apply { bottomMargin = 10 }
            layoutParams = lp

            val info = LinearLayout(this@RemoteMainActivity).apply {
                orientation = LinearLayout.VERTICAL
                layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
            }
            val title = TextView(this@RemoteMainActivity).apply {
                text = if (isQueueItem) "${index + 1}. ${song.optString("title")}" else song.optString("title")
                setTextColor(0xFFFFFFFF.toInt())
                textSize = 14f
                maxLines = 2
            }
            val artist = TextView(this@RemoteMainActivity).apply {
                text = song.optString("artist", activeSource)
                setTextColor(0xFF94A3B8.toInt())
                textSize = 11f
                maxLines = 1
            }
            info.addView(title)
            info.addView(artist)
            addView(info)

            if (isQueueItem) {
                if (index > 0) {
                    val btnUp = Button(this@RemoteMainActivity).apply {
                        text = "Ưu tiên"
                        textSize = 11f
                        setOnClickListener {
                            sendCommand(
                                JSONObject()
                                    .put("type", "QUEUE_PRIORITIZE")
                                    .put("queueIndex", index)
                                    .put("songId", song.optString("id"))
                            )
                        }
                    }
                    addView(btnUp)
                }
                val btnDel = Button(this@RemoteMainActivity).apply {
                    text = "Xóa"
                    textSize = 11f
                    setOnClickListener {
                        sendCommand(
                            JSONObject()
                                .put("type", "QUEUE_REMOVE")
                                .put("queueIndex", index)
                                .put("songId", song.optString("id"))
                        )
                    }
                }
                addView(btnDel)
            } else {
                val btnAdd = Button(this@RemoteMainActivity).apply {
                    text = "+ Chờ"
                    textSize = 11f
                    setOnClickListener {
                        sendCommand(JSONObject().put("type", "QUEUE_ADD").put("song", song))
                        Toast.makeText(this@RemoteMainActivity, "Đã thêm vào danh sách chờ", Toast.LENGTH_SHORT).show()
                    }
                }
                val btnPlay = Button(this@RemoteMainActivity).apply {
                    text = "Phát"
                    textSize = 11f
                    setOnClickListener {
                        sendCommand(JSONObject().put("type", "PLAY_SONG").put("song", song))
                    }
                }
                addView(btnAdd)
                addView(btnPlay)
            }
        }
    }

    override fun onDestroy() {
        super.onDestroy()
        mainHandler.removeCallbacksAndMessages(null)
        ioPool.shutdownNow()
    }
}
