package com.kbox.karaoke.legacy

import android.app.Activity
import android.app.AlertDialog
import android.content.Context
import android.content.Intent
import android.media.AudioManager
import android.media.MediaPlayer
import android.net.Uri
import android.net.wifi.WifiManager
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.net.http.SslError
import android.webkit.JavascriptInterface
import android.webkit.SslErrorHandler
import android.webkit.WebChromeClient
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Button
import android.widget.EditText
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.ProgressBar
import android.widget.TextView
import android.widget.Toast
import org.json.JSONArray
import org.json.JSONObject
import java.util.Locale
import java.util.Random
import java.util.concurrent.Executors

class LegacyMainActivity : Activity() {

    private val currentVersion = "3.68.9"
    private val ioPool = Executors.newCachedThreadPool()
    private val mainHandler = Handler(Looper.getMainLooper())
    private val httpClient = LegacyHttpClient(BuildConfig.API_BASE_URL)
    private lateinit var audioManager: AudioManager
    private var mediaPlayer: MediaPlayer? = null
    private var remoteServer: LegacyRemoteServer? = null

    private var activeTab = "YOUTUBE"
    private var freshSeed = 0
    private var isPlaying = false
    private var volumePct = 80
    private var currentSong: LegacySong? = null
    private val youtubeList = ArrayList<LegacySong>()
    private val soundCloudList = ArrayList<LegacySong>()
    private val queueList = ArrayList<LegacySong>()

    private lateinit var bootOverlay: FrameLayout
    private lateinit var pbBoot: ProgressBar
    private lateinit var tvBootStatus: TextView
    private lateinit var tvSplashVersion: TextView
    private lateinit var tvSplashUpdate: TextView
    private lateinit var webPlayer: WebView
    private lateinit var tvNowPlaying: TextView
    private lateinit var listContainer: LinearLayout
    private lateinit var etSearch: EditText
    private lateinit var volOsdWrap: LinearLayout
    private lateinit var volOsdFill: View
    private lateinit var tvVolOsdPct: TextView
    private lateinit var scoreOverlay: FrameLayout
    private lateinit var tvScoreNumber: TextView
    private lateinit var tvScoreVerdict: TextView
    private lateinit var activationOverlay: FrameLayout
    private lateinit var tvActBadge: TextView
    private lateinit var tvActCode: TextView
    private lateinit var tvActStatus: TextView
    private val defaultLicenseServer = "https://ais-pre-n2jr6daoquauww5jykkorl-225676139368.asia-east1.run.app"
    private val licensePollRunnable = object : Runnable {
        override fun run() {
            checkLicenseLegacy(false)
            mainHandler.postDelayed(this, 4500L)
        }
    }

    private val hideVolRunnable = Runnable { volOsdWrap.visibility = View.GONE }
    private val hideScoreRunnable = Runnable { scoreOverlay.visibility = View.GONE }
    private var scoreTicks = 0
    private var finalScore = 92
    private var rightClickCount = 0
    private var lastRightClickMs = 0L
    private val random = Random()

    private val scoreRollRunnable = object : Runnable {
        override fun run() {
            scoreTicks++
            if (scoreTicks < 18) {
                tvScoreNumber.text = String.format(Locale.US, "%02d", 65 + random.nextInt(35))
                tvScoreVerdict.text = "Đang chấm điểm..."
                mainHandler.postDelayed(this, 80L)
            } else {
                tvScoreNumber.text = finalScore.toString()
                tvScoreVerdict.text = when {
                    finalScore >= 95 -> "Xuất sắc! Giọng hát tuyệt vời!"
                    finalScore >= 88 -> "Rất hay! Tiếp tục phát huy!"
                    else -> "Tuyệt vời! Chúc bạn hát vui vẻ!"
                }
                mainHandler.postDelayed(hideScoreRunnable, 3500L)
            }
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_legacy_main)

        audioManager = getSystemService(Context.AUDIO_SERVICE) as AudioManager
        val prefs = getSharedPreferences("kbox_l43_prefs", Context.MODE_PRIVATE)
        freshSeed = (prefs.getInt("fresh_yt_seed", -1) + 1).coerceAtLeast(0)
        prefs.edit().putInt("fresh_yt_seed", freshSeed % 6).apply()

        bindViews()
        setupWebView()
        setupButtons()
        initActivationGateLegacy()
        startBootLoader()
        loadFreshYoutube("")
        loadSoundCloud("")
        checkForUpdate()
        startRemoteServer()
    }

    private fun initActivationGateLegacy() {
        val prefs = getSharedPreferences("kbox_l43_prefs", Context.MODE_PRIVATE)
        val cachedAllowed = prefs.getBoolean("license_approved_cached", false)
        val cachedExpiry = prefs.getLong("license_expires_at", 0L)
        val cachedCode = prefs.getString("license_code_cached", "").orEmpty()
        val allowed = cachedAllowed && (cachedExpiry <= 0L || cachedExpiry > System.currentTimeMillis())
        if (cachedCode.isNotBlank()) {
            tvActCode.text = if (cachedCode.length == 6) "${cachedCode.substring(0, 3)}  ${cachedCode.substring(3)}" else cachedCode
        }
        activationOverlay.visibility = if (allowed) View.GONE else View.VISIBLE
        findViewById<Button>(R.id.l43BtnActRetry).setOnClickListener { checkLicenseLegacy(true) }
        findViewById<Button>(R.id.l43BtnActServer).setOnClickListener { showLicenseServerDialogLegacy() }
        mainHandler.removeCallbacks(licensePollRunnable)
        mainHandler.post(licensePollRunnable)
    }

    private fun getLegacyDeviceId(): String {
        val prefs = getSharedPreferences("kbox_l43_prefs", Context.MODE_PRIVATE)
        val saved = prefs.getString("license_device_id", "").orEmpty()
        if (saved.isNotBlank()) return saved
        val id = "l43-" + java.util.UUID.randomUUID().toString().replace("-", "").take(12)
        prefs.edit().putString("license_device_id", id).apply()
        return id
    }

    private fun getLegacyLicenseServer(): String {
        return getSharedPreferences("kbox_l43_prefs", Context.MODE_PRIVATE)
            .getString("license_server_url", defaultLicenseServer)
            .orEmpty().trim().trimEnd('/').ifBlank { defaultLicenseServer }
    }

    private fun showLicenseServerDialogLegacy() {
        val input = EditText(this).apply {
            setText(getLegacyLicenseServer())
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
                    getSharedPreferences("kbox_l43_prefs", Context.MODE_PRIVATE)
                        .edit().putString("license_server_url", next).apply()
                    checkLicenseLegacy(true)
                } else {
                    Toast.makeText(this, "URL không hợp lệ.", Toast.LENGTH_SHORT).show()
                }
            }
            .setNegativeButton("Đóng", null)
            .show()
    }

    private val fsDocRootLegacy =
        "projects/gen-lang-client-0888749815/databases/ai-studio-karaokeboxstudio-1061ce96-fc5b-463e-83c4-b85fafd944fe/documents"
    private val fsBaseUrlLegacy = "https://firestore.googleapis.com/v1/$fsDocRootLegacy"
    private val fsApiKeyLegacy = "AIzaSyDtJgbR9tnhMc3ynR05O32Aw9xy03jwXgc"

    private fun normalizeDocIdLegacy(raw: String): String {
        val cleaned = raw.trim()
            .replace(Regex("[^a-zA-Z0-9_-]"), "-")
            .replace(Regex("-+"), "-")
            .trim('-')
            .take(80)
        return if (cleaned.length >= 4) cleaned else "box-${cleaned.ifEmpty { "device" }}".take(80)
    }

    private fun formatSixCodeLegacy(code: String): String {
        return if (code.length == 6 && code.all { it in '0'..'9' }) {
            "${code.substring(0, 3)} ${code.substring(3)}"
        } else code
    }

    private fun readFsStrLegacy(fields: JSONObject, key: String): String {
        return fields.optJSONObject(key)?.optString("stringValue", "").orEmpty()
    }

    private fun readFsIntLegacy(fields: JSONObject, key: String): Long {
        val obj = fields.optJSONObject(key) ?: return 0L
        val str = obj.optString("integerValue", "")
        return str.toLongOrNull() ?: obj.optLong("doubleValue", 0L)
    }

    private fun checkLicenseViaFirestoreLegacy(docId: String, initialCode: String): JSONObject? {
        val safeCode = initialCode.uppercase(Locale.US).replace(Regex("[^A-Z0-9]"), "").take(12)
            .let { if (it.length >= 4) it else (100000 + random.nextInt(900000)).toString() }
        val encodedId = java.net.URLEncoder.encode(docId, "UTF-8")
        val getConn = java.net.URL("$fsBaseUrlLegacy/licenses/$encodedId?key=$fsApiKeyLegacy")
            .openConnection() as java.net.HttpURLConnection
        if (getConn is javax.net.ssl.HttpsURLConnection) {
            runCatching { getConn.sslSocketFactory = Tls12SocketFactory.build() }
        }
        val getCode: Int
        val getBody: String
        try {
            getConn.requestMethod = "GET"
            getConn.connectTimeout = 6000
            getConn.readTimeout = 8000
            getCode = getConn.responseCode
            val stream = if (getCode in 200..299) getConn.inputStream else getConn.errorStream
            getBody = if (stream != null) {
                java.io.BufferedReader(java.io.InputStreamReader(stream, "UTF-8")).use { it.readText() }
            } else ""
        } finally {
            getConn.disconnect()
        }

        if (getCode == 200 && getBody.isNotBlank()) {
            val fields = JSONObject(getBody).optJSONObject("fields") ?: return null
            val code = readFsStrLegacy(fields, "code").ifBlank { safeCode }
            val rawStatus = readFsStrLegacy(fields, "status").ifBlank { "pending" }
            val expiresAt = readFsIntLegacy(fields, "expiresAt")
            val effective = if (rawStatus == "approved" && expiresAt > 0L && expiresAt <= System.currentTimeMillis()) {
                "expired"
            } else {
                rawStatus
            }
            return JSONObject()
                .put("code", code)
                .put("displayCode", formatSixCodeLegacy(code))
                .put("status", effective)
                .put("allowed", effective == "approved")
                .put("expiresAt", if (expiresAt > 0L) expiresAt else JSONObject.NULL)
        }

        if (getCode != 404) {
            return JSONObject().put("_httpError", getCode)
        }

        val fields = JSONObject()
            .put("deviceId", JSONObject().put("stringValue", docId))
            .put("code", JSONObject().put("stringValue", safeCode))
            .put("deviceName", JSONObject().put("stringValue", "KBOX Android 4.3"))
            .put("appVersion", JSONObject().put("stringValue", currentVersion.take(32)))
            .put("platform", JSONObject().put("stringValue", "Android 4.3-5.x"))
            .put("lanIp", JSONObject().put("stringValue", ""))
            .put("wanIp", JSONObject().put("stringValue", ""))
            .put("note", JSONObject().put("stringValue", ""))
            .put("status", JSONObject().put("stringValue", "pending"))
            .put("approvedAt", JSONObject().put("integerValue", "0"))
            .put("revokedAt", JSONObject().put("integerValue", "0"))
            .put("expiresAt", JSONObject().put("integerValue", "0"))

        val transforms = org.json.JSONArray()
            .put(JSONObject().put("fieldPath", "createdAt").put("setToServerValue", "REQUEST_TIME"))
            .put(JSONObject().put("fieldPath", "updatedAt").put("setToServerValue", "REQUEST_TIME"))

        val writeObj = JSONObject()
            .put("update", JSONObject()
                .put("name", "$fsDocRootLegacy/licenses/$docId")
                .put("fields", fields))
            .put("updateTransforms", transforms)
            .put("currentDocument", JSONObject().put("exists", false))

        val payload = JSONObject().put("writes", org.json.JSONArray().put(writeObj))
        val commitConn = java.net.URL("$fsBaseUrlLegacy:commit?key=$fsApiKeyLegacy")
            .openConnection() as java.net.HttpURLConnection
        if (commitConn is javax.net.ssl.HttpsURLConnection) {
            runCatching { commitConn.sslSocketFactory = Tls12SocketFactory.build() }
        }
        val commitCode: Int
        try {
            commitConn.requestMethod = "POST"
            commitConn.connectTimeout = 6000
            commitConn.readTimeout = 8000
            commitConn.doOutput = true
            commitConn.setRequestProperty("Content-Type", "application/json; charset=utf-8")
            java.io.OutputStreamWriter(commitConn.outputStream, "UTF-8").use { it.write(payload.toString()) }
            commitCode = commitConn.responseCode
        } finally {
            commitConn.disconnect()
        }

        if (commitCode !in 200..299) {
            return JSONObject().put("_httpError", commitCode)
        }

        return JSONObject()
            .put("code", safeCode)
            .put("displayCode", formatSixCodeLegacy(safeCode))
            .put("status", "pending")
            .put("allowed", false)
            .put("expiresAt", JSONObject.NULL)
    }

    private fun checkLicenseLegacy(isManual: Boolean) {
        val base = getLegacyLicenseServer()
        val prefs = getSharedPreferences("kbox_l43_prefs", Context.MODE_PRIVATE)
        var cachedCode = prefs.getString("license_code_cached", "").orEmpty()
        if (cachedCode.isBlank()) {
            cachedCode = (100000 + random.nextInt(900000)).toString()
            prefs.edit().putString("license_code_cached", cachedCode).apply()
        }
        tvActCode.text = formatSixCodeLegacy(cachedCode)
        val deviceId = getLegacyDeviceId()
        val docId = normalizeDocIdLegacy(deviceId)
        val useCustomServer = base != defaultLicenseServer && !base.contains("ais-pre-")
        if (isManual) tvActStatus.text = "Đang kiểm tra với cơ sở dữ liệu đám mây..."
        ioPool.execute {
            val resp = if (useCustomServer) {
                runCatching {
                    val conn = java.net.URL("$base/api/license/register").openConnection() as java.net.HttpURLConnection
                    if (conn is javax.net.ssl.HttpsURLConnection) {
                        runCatching { conn.sslSocketFactory = Tls12SocketFactory.build() }
                    }
                    try {
                        conn.requestMethod = "POST"
                        conn.connectTimeout = 5000
                        conn.readTimeout = 7000
                        conn.doOutput = true
                        conn.setRequestProperty("Content-Type", "application/json; charset=utf-8")
                        val payload = JSONObject()
                            .put("deviceId", deviceId)
                            .put("deviceName", "KBOX Android 4.3")
                            .put("appVersion", currentVersion)
                            .put("platform", "Android 4.3-5.x")
                            .put("code", cachedCode)
                        java.io.OutputStreamWriter(conn.outputStream, "UTF-8").use { it.write(payload.toString()) }
                        if (conn.responseCode !in 200..299) null
                        else java.io.BufferedReader(java.io.InputStreamReader(conn.inputStream, "UTF-8")).use { JSONObject(it.readText()) }
                    } finally {
                        conn.disconnect()
                    }
                }.getOrNull() ?: runCatching {
                    checkLicenseViaFirestoreLegacy(docId, cachedCode)
                }.getOrNull()
            } else {
                runCatching {
                    checkLicenseViaFirestoreLegacy(docId, cachedCode)
                }.getOrNull()
            }
            mainHandler.post {
                if (resp == null || resp.has("_httpError")) {
                    val errCode = resp?.optInt("_httpError", 0) ?: 0
                    tvActStatus.text = if (errCode > 0) {
                        "Chưa đồng bộ được đám mây (HTTP $errCode)."
                    } else {
                        "Chưa kết nối được Internet / Cloud Firestore."
                    }
                    return@post
                }
                val code = resp.optString("code").ifBlank { cachedCode }
                val displayCode = resp.optString("displayCode", formatSixCodeLegacy(code))
                val status = resp.optString("status", "pending")
                val allowed = resp.optBoolean("allowed", false)
                val expiresAt = if (resp.isNull("expiresAt")) 0L else resp.optLong("expiresAt", 0L)
                prefs.edit()
                    .putString("license_code_cached", code)
                    .putBoolean("license_approved_cached", allowed)
                    .putLong("license_expires_at", expiresAt)
                    .apply()
                if (code.isNotBlank()) tvActCode.text = displayCode
                if (allowed) {
                    activationOverlay.visibility = View.GONE
                } else {
                    activationOverlay.visibility = View.VISIBLE
                    tvActBadge.text = when (status) {
                        "revoked" -> "ĐÃ THU HỒI QUYỀN TRUY CẬP"
                        "expired" -> "ĐÃ HẾT HẠN SỬ DỤNG"
                        else -> "CHỜ CẤP QUYỀN TRUY CẬP"
                    }
                    tvActStatus.text = when (status) {
                        "revoked" -> "Thiết bị đã bị khóa từ Quản lý cấp quyền."
                        "expired" -> "Gói sử dụng đã hết hạn."
                        else -> "Đã đồng bộ đám mây · Đang chờ cấp quyền..."
                    }
                }
            }
        }
    }

    private fun bindViews() {
        bootOverlay = findViewById(R.id.l43BootOverlay)
        pbBoot = findViewById(R.id.l43PbBoot)
        tvBootStatus = findViewById(R.id.l43TvBootStatus)
        tvSplashVersion = findViewById(R.id.l43TvSplashVersion)
        tvSplashUpdate = findViewById(R.id.l43TvSplashUpdate)
        webPlayer = findViewById(R.id.l43WebPlayer)
        tvNowPlaying = findViewById(R.id.l43TvNowPlaying)
        listContainer = findViewById(R.id.l43ListContainer)
        etSearch = findViewById(R.id.l43EtSearch)
        volOsdWrap = findViewById(R.id.l43VolOsd)
        volOsdFill = findViewById(R.id.l43VolFill)
        tvVolOsdPct = findViewById(R.id.l43TvVolPct)
        scoreOverlay = findViewById(R.id.l43ScoreOverlay)
        tvScoreNumber = findViewById(R.id.l43TvScoreNumber)
        tvScoreVerdict = findViewById(R.id.l43TvScoreVerdict)
        activationOverlay = findViewById(R.id.l43ActivationOverlay)
        tvActBadge = findViewById(R.id.l43TvActBadge)
        tvActCode = findViewById(R.id.l43TvActCode)
        tvActStatus = findViewById(R.id.l43TvActStatus)
    }

    @Suppress("DEPRECATION")
    private fun setupWebView() {
        val s = webPlayer.settings
        s.javaScriptEnabled = true
        s.domStorageEnabled = true
        s.databaseEnabled = true
        s.allowFileAccess = true
        s.loadWithOverviewMode = true
        s.useWideViewPort = true
        s.cacheMode = WebSettings.LOAD_NO_CACHE
        s.setRenderPriority(WebSettings.RenderPriority.HIGH)
        s.mediaPlaybackRequiresUserGesture = false
        webPlayer.setLayerType(View.LAYER_TYPE_HARDWARE, null)
        webPlayer.addJavascriptInterface(LegacyJsBridge(), "AndroidLegacy")
        webPlayer.webChromeClient = WebChromeClient()
        webPlayer.webViewClient = object : WebViewClient() {
            override fun onReceivedSslError(view: WebView?, handler: SslErrorHandler?, error: SslError?) {
                // Keep TLS secure — cancel unsafe cert and show user notice
                handler?.cancel()
                mainHandler.post {
                    Toast.makeText(
                        this@LegacyMainActivity,
                        "WebView Android 4.3 gặp chứng chỉ SSL cũ — hãy bấm 'Mở YouTube ngoài' nếu video không tải.",
                        Toast.LENGTH_LONG
                    ).show()
                }
            }
        }
        webPlayer.loadDataWithBaseURL(
            "https://localhost",
            LegacyWebStageHelper.buildThumbnailStage("KBOX Karaoke 4.3", "Chế độ WebView tương thích Android 4.3 - 5.x", "", "SẴN SÀNG"),
            "text/html",
            "UTF-8",
            null
        )
    }

    private inner class LegacyJsBridge {
        @JavascriptInterface
        fun onRightClick() {
            mainHandler.post { handleRightClickForSettings() }
        }

        @JavascriptInterface
        fun openExternal(youtubeId: String) {
            mainHandler.post {
                val safeId = youtubeId.replace(Regex("[^A-Za-z0-9_-]"), "")
                if (safeId.isBlank()) return@post
                runCatching {
                    startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("https://www.youtube.com/watch?v=$safeId")))
                }.onFailure {
                    Toast.makeText(this@LegacyMainActivity, "Không tìm thấy ứng dụng YouTube trên TV Box.", Toast.LENGTH_SHORT).show()
                }
            }
        }
    }

    private fun setupButtons() {
        findViewById<Button>(R.id.l43BtnTabYt).setOnClickListener {
            activeTab = "YOUTUBE"
            renderList()
        }
        findViewById<Button>(R.id.l43BtnTabSc).setOnClickListener {
            activeTab = "SOUNDCLOUD"
            renderList()
        }
        findViewById<Button>(R.id.l43BtnTabQueue).setOnClickListener {
            activeTab = "QUEUE"
            renderList()
        }
        findViewById<Button>(R.id.l43BtnSearch).setOnClickListener {
            val q = etSearch.text.toString().trim()
            if (activeTab == "SOUNDCLOUD") loadSoundCloud(q) else {
                activeTab = "YOUTUBE"
                loadFreshYoutube(q)
            }
        }
        findViewById<Button>(R.id.l43BtnPlayPause).setOnClickListener { togglePlayPause() }
        findViewById<Button>(R.id.l43BtnNext).setOnClickListener { playNext() }
        findViewById<Button>(R.id.l43BtnScore).setOnClickListener { triggerScoreAnimation() }
        findViewById<Button>(R.id.l43BtnVolDown).setOnClickListener { adjustVolume(-5) }
        findViewById<Button>(R.id.l43BtnVolUp).setOnClickListener { adjustVolume(5) }
    }

    private fun startBootLoader() {
        tvSplashVersion.text = "KBOX $currentVersion"
        tvSplashUpdate.visibility = View.GONE
        bootOverlay.visibility = View.VISIBLE
        val start = System.currentTimeMillis()
        val total = 3500L
        val tick = object : Runnable {
            override fun run() {
                val elapsed = System.currentTimeMillis() - start
                val pct = ((elapsed * 100L) / total).toInt().coerceIn(0, 100)
                val rem = (((total - elapsed) + 999L) / 1000L).coerceAtLeast(0L)
                pbBoot.progress = pct
                tvBootStatus.text = if (rem > 0) "Đang đồng bộ hệ thống · ${pct}% (${rem}s)" else "Hoàn tất truy cập dữ liệu!"
                if (elapsed < total) mainHandler.postDelayed(this, 100L)
                else bootOverlay.visibility = View.GONE
            }
        }
        mainHandler.post(tick)
    }

    private fun checkForUpdate() {
        ioPool.execute {
            val newer = httpClient.checkUpdate(BuildConfig.UPDATE_MANIFEST_URL, currentVersion)
            if (newer.isNotBlank()) {
                mainHandler.post {
                    tvSplashUpdate.text = "(CẬP NHẬT ỨNG DỤNG $newer)"
                    tvSplashUpdate.visibility = View.VISIBLE
                }
            }
        }
    }

    private fun loadFreshYoutube(query: String) {
        val seed = freshSeed
        if (query.isBlank()) freshSeed = (freshSeed + 1) % 6
        ioPool.execute {
            val items = httpClient.searchYoutube(query, seed)
            mainHandler.post {
                youtubeList.clear()
                youtubeList.addAll(items)
                if (activeTab == "YOUTUBE") renderList()
            }
        }
    }

    private fun loadSoundCloud(query: String) {
        ioPool.execute {
            val items = httpClient.searchSoundCloud(query)
            mainHandler.post {
                soundCloudList.clear()
                soundCloudList.addAll(items)
                if (activeTab == "SOUNDCLOUD") renderList()
            }
        }
    }

    private fun playSong(song: LegacySong) {
        currentSong = song
        isPlaying = true
        tvNowPlaying.text = "Đang phát: ${song.title} · IP: ${getLanIp()}:8765"
        releaseMediaPlayer()

        if (song.sourceType == "YOUTUBE" && song.youtubeId.isNotBlank()) {
            webPlayer.visibility = View.VISIBLE
            val html = LegacyWebStageHelper.buildYoutubeCompatStage(song.youtubeId, song.title)
            webPlayer.loadDataWithBaseURL("https://www.youtube.com", html, "text/html", "UTF-8", null)
        } else if (song.sourceType == "SOUNDCLOUD") {
            webPlayer.visibility = View.VISIBLE
            webPlayer.loadDataWithBaseURL(
                "https://soundcloud.com",
                LegacyWebStageHelper.buildThumbnailStage(song.title, song.artist, "", "SOUNDCLOUD AUDIO"),
                "text/html",
                "UTF-8",
                null
            )
            ioPool.execute {
                val streamUrl = httpClient.resolveSoundCloudStream(song.mediaUrl)
                mainHandler.post {
                    if (streamUrl.isBlank()) {
                        Toast.makeText(this, "Không lấy được luồng nhạc SoundCloud trên Android 4.3.", Toast.LENGTH_SHORT).show()
                        return@post
                    }
                    runCatching {
                        val mp = MediaPlayer()
                        mp.setAudioStreamType(AudioManager.STREAM_MUSIC)
                        mp.setDataSource(streamUrl)
                        mp.setOnPreparedListener {
                            it.start()
                            isPlaying = true
                        }
                        mp.setOnCompletionListener {
                            triggerScoreAnimation()
                            playNext()
                        }
                        mp.setOnErrorListener { _, _, _ ->
                            Toast.makeText(this, "Lỗi phát nhạc SoundCloud.", Toast.LENGTH_SHORT).show()
                            true
                        }
                        mp.prepareAsync()
                        mediaPlayer = mp
                    }.onFailure {
                        Toast.makeText(this, "Thiết bị không phát được luồng âm thanh này.", Toast.LENGTH_SHORT).show()
                    }
                }
            }
        } else if (song.mediaUrl.isNotBlank()) {
            runCatching {
                startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(song.mediaUrl)))
            }
        }
    }

    private fun togglePlayPause() {
        val mp = mediaPlayer
        if (mp != null) {
            if (mp.isPlaying) { mp.pause(); isPlaying = false }
            else { mp.start(); isPlaying = true }
        } else if (currentSong == null && queueList.isNotEmpty()) {
            playNext()
        }
    }

    private fun playNext() {
        if (queueList.isNotEmpty()) {
            val next = queueList.removeAt(0)
            playSong(next)
            if (activeTab == "QUEUE") renderList()
        } else {
            releaseMediaPlayer()
            webPlayer.loadUrl("about:blank")
            currentSong = null
            isPlaying = false
            tvNowPlaying.text = "Sẵn sàng · IP điều khiển: ${getLanIp()}:8765"
        }
    }

    private fun adjustVolume(delta: Int) {
        setVolumeAbsolute(volumePct + delta)
    }

    private fun setVolumeAbsolute(targetPct: Int) {
        volumePct = targetPct.coerceIn(0, 100)
        val max = audioManager.getStreamMaxVolume(AudioManager.STREAM_MUSIC)
        val target = ((volumePct / 100f) * max).toInt().coerceIn(0, max)
        audioManager.setStreamVolume(AudioManager.STREAM_MUSIC, target, 0)

        volOsdWrap.visibility = View.VISIBLE
        volOsdWrap.bringToFront()
        tvVolOsdPct.text = "$volumePct%"
        val maxHeightPx = (140f * resources.displayMetrics.density).toInt()
        val lp = volOsdFill.layoutParams
        lp.height = (maxHeightPx * volumePct / 100).coerceAtLeast(4)
        volOsdFill.layoutParams = lp
        mainHandler.removeCallbacks(hideVolRunnable)
        mainHandler.postDelayed(hideVolRunnable, 2200L)
    }

    private fun handleRightClickForSettings() {
        val now = System.currentTimeMillis()
        if (now - lastRightClickMs > 2500L) rightClickCount = 0
        lastRightClickMs = now
        rightClickCount++
        if (rightClickCount >= 4) {
            rightClickCount = 0
            showLegacySettingsDialog()
        }
    }

    private fun showLegacySettingsDialog() {
        val options = arrayOf(
            "IP điều khiển từ xa: ${getLanIp()}:8765",
            "Tải lại danh sách YouTube mới nhất",
            "Xem lại màn hình Load Bootloader",
            "Xóa danh sách chờ phát"
        )
        AlertDialog.Builder(this)
            .setTitle("Cài đặt KBOX 4.3")
            .setItems(options) { _, which ->
                when (which) {
                    1 -> {
                        activeTab = "YOUTUBE"
                        loadFreshYoutube("")
                    }
                    2 -> startBootLoader()
                    3 -> {
                        queueList.clear()
                        if (activeTab == "QUEUE") renderList()
                    }
                }
            }
            .setNegativeButton("Đóng", null)
            .show()
    }

    override fun dispatchTouchEvent(ev: MotionEvent): Boolean {
        if (ev.action == MotionEvent.ACTION_DOWN && (ev.buttonState and MotionEvent.BUTTON_SECONDARY) != 0) {
            handleRightClickForSettings()
            return true
        }
        return super.dispatchTouchEvent(ev)
    }

    private fun triggerScoreAnimation() {
        mainHandler.removeCallbacks(scoreRollRunnable)
        mainHandler.removeCallbacks(hideScoreRunnable)
        scoreTicks = 0
        finalScore = 85 + random.nextInt(15)
        scoreOverlay.visibility = View.VISIBLE
        mainHandler.post(scoreRollRunnable)
    }

    private fun renderList() {
        listContainer.removeAllViews()
        val items = when (activeTab) {
            "SOUNDCLOUD" -> soundCloudList
            "QUEUE" -> queueList
            else -> youtubeList
        }
        if (items.isEmpty()) {
            val empty = TextView(this).apply {
                text = if (activeTab == "QUEUE") "Danh sách chờ trống." else "Đang tải bài hát mới..."
                setTextColor(0xFF94A3B8.toInt())
                textSize = 12f
                gravity = Gravity.CENTER
                setPadding(16, 36, 16, 36)
            }
            listContainer.addView(empty)
            return
        }
        items.forEachIndexed { idx, song ->
            val row = LinearLayout(this).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = Gravity.CENTER_VERTICAL
                setBackgroundColor(0xFF131926.toInt())
                setPadding(12, 10, 10, 10)
                val lp = LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT,
                    LinearLayout.LayoutParams.WRAP_CONTENT
                ).apply { bottomMargin = 6 }
                layoutParams = lp
            }
            val meta = LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
                layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
            }
            val t = TextView(this).apply {
                text = "${idx + 1}. ${song.title}"
                setTextColor(0xFFFFFFFF.toInt())
                textSize = 12f
                maxLines = 2
            }
            val a = TextView(this).apply {
                text = song.artist
                setTextColor(0xFF94A3B8.toInt())
                textSize = 10f
                maxLines = 1
            }
            meta.addView(t); meta.addView(a)
            row.addView(meta)

            if (activeTab == "QUEUE") {
                val bDel = Button(this).apply {
                    text = "Xóa"; textSize = 10f
                    setOnClickListener { queueList.removeAt(idx); renderList() }
                }
                row.addView(bDel)
            } else {
                val bQ = Button(this).apply {
                    text = "+Chờ"; textSize = 10f
                    setOnClickListener {
                        if (queueList.none { it.id == song.id }) {
                            queueList.add(song)
                            Toast.makeText(this@LegacyMainActivity, "Đã thêm vào chờ phát", Toast.LENGTH_SHORT).show()
                        }
                    }
                }
                val bP = Button(this).apply {
                    text = "Phát"; textSize = 10f
                    setOnClickListener { playSong(song) }
                }
                row.addView(bQ); row.addView(bP)
            }
            listContainer.addView(row)
        }
    }

    private fun startRemoteServer() {
        val srv = LegacyRemoteServer(
            port = 8765,
            stateProvider = {
                val qArr = JSONArray()
                queueList.forEach { qArr.put(it.toJson()) }
                val root = JSONObject()
                    .put("deviceName", "KBOX-4.3")
                    .put("requirePasscode", false)
                    .put("isPlaying", isPlaying)
                    .put("volume", volumePct)
                    .put("queue", qArr)
                currentSong?.let { root.put("currentSong", it.toJson()) }
                root
            },
            commandHandler = { payload ->
                mainHandler.post { handleRemoteCommand(payload) }
            },
            searchHandler = { source, query ->
                if (source == "SOUNDCLOUD") httpClient.searchSoundCloud(query)
                else httpClient.searchYoutube(query, freshSeed)
            }
        )
        remoteServer = srv
        srv.start()
    }

    private fun handleRemoteCommand(payload: JSONObject) {
        when (payload.optString("type").uppercase()) {
            "PLAY_SONG" -> payload.optJSONObject("song")?.let { playSong(LegacySong.fromJson(it)) }
            "QUEUE_ADD" -> payload.optJSONObject("song")?.let {
                val s = LegacySong.fromJson(it)
                if (queueList.none { x -> x.id == s.id }) {
                    queueList.add(s)
                    if (activeTab == "QUEUE") renderList()
                }
            }
            "QUEUE_PRIORITIZE" -> {
                val idx = payload.optInt("queueIndex", -1)
                if (idx in 1 until queueList.size) {
                    queueList.add(0, queueList.removeAt(idx))
                    if (activeTab == "QUEUE") renderList()
                }
            }
            "QUEUE_REMOVE" -> {
                val idx = payload.optInt("queueIndex", -1)
                if (idx in 0 until queueList.size) {
                    queueList.removeAt(idx)
                    if (activeTab == "QUEUE") renderList()
                }
            }
            "QUEUE_CLEAR" -> { queueList.clear(); if (activeTab == "QUEUE") renderList() }
            "TOGGLE_PLAY" -> togglePlayPause()
            "NEXT" -> playNext()
            "VOLUME_UP" -> adjustVolume(5)
            "VOLUME_DOWN" -> adjustVolume(-5)
            "VOLUME_SET" -> setVolumeAbsolute(payload.optInt("volume", 80))
            "REPLAY" -> currentSong?.let { playSong(it) }
        }
    }

    @Suppress("DEPRECATION")
    private fun getLanIp(): String {
        val wm = applicationContext.getSystemService(Context.WIFI_SERVICE) as? WifiManager
        val ip = wm?.connectionInfo?.ipAddress ?: 0
        if (ip == 0) return "127.0.0.1"
        return String.format(Locale.US, "%d.%d.%d.%d", ip and 0xff, ip shr 8 and 0xff, ip shr 16 and 0xff, ip shr 24 and 0xff)
    }

    private fun releaseMediaPlayer() {
        runCatching { mediaPlayer?.stop() }
        runCatching { mediaPlayer?.release() }
        mediaPlayer = null
    }

    override fun onDestroy() {
        super.onDestroy()
        remoteServer?.stop()
        releaseMediaPlayer()
        mainHandler.removeCallbacksAndMessages(null)
        ioPool.shutdownNow()
        webPlayer.destroy()
    }
}
