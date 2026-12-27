package com.kbox.karaoke.ui

import android.annotation.SuppressLint
import android.content.Context
import android.content.pm.ActivityInfo
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Color
import android.graphics.Rect
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.text.Editable
import android.text.InputType
import android.text.TextWatcher
import android.view.KeyEvent
import android.view.LayoutInflater
import android.view.MotionEvent
import android.view.View
import android.view.ViewGroup
import android.view.WindowManager
import android.view.inputmethod.EditorInfo
import android.view.inputmethod.InputMethodManager
import android.webkit.CookieManager
import android.webkit.JavascriptInterface
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Button
import android.widget.EditText
import android.widget.FrameLayout
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.ProgressBar
import android.widget.SeekBar
import android.widget.TextView
import android.widget.Toast
import androidx.appcompat.app.AlertDialog
import androidx.appcompat.app.AppCompatActivity
import androidx.appcompat.widget.SwitchCompat
import androidx.media3.ui.PlayerView
import androidx.recyclerview.widget.GridLayoutManager
import androidx.recyclerview.widget.LinearLayoutManager
import androidx.recyclerview.widget.RecyclerView
import com.kbox.karaoke.BuildConfig
import com.kbox.karaoke.R
import com.kbox.karaoke.data.AppUpdateInfo
import com.kbox.karaoke.data.AppUpdateManager
import com.kbox.karaoke.data.EffectType
import com.kbox.karaoke.data.KaraokeSong
import com.kbox.karaoke.data.SourceType
import com.kbox.karaoke.data.StreamResolverClient
import com.kbox.karaoke.data.ThumbnailLoader
import com.kbox.karaoke.data.formatDuration
import com.kbox.karaoke.player.KaraokePlayerManager
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.net.URL

class MainActivity : AppCompatActivity() {

    private enum class ActiveTab { KARAOKE, YOUTUBE, SOUNDCLOUD, EFFECTS }

    private val uiScope = CoroutineScope(SupervisorJob() + Dispatchers.Main)
    private val mainHandler = Handler(Looper.getMainLooper())
    private val resolver = StreamResolverClient()

    private lateinit var playerManager: KaraokePlayerManager
    private lateinit var playerView: PlayerView
    private lateinit var youtubeWebView: WebView
    private lateinit var idlePosterContainer: FrameLayout
    private lateinit var ivIdlePoster: ImageView
    private lateinit var idleDemoBrand: LinearLayout
    private lateinit var tvPlayerMessage: TextView
    private lateinit var effectOverlay: EffectOverlayView
    private lateinit var playerTapShield: View
    private lateinit var miniPlayerSlot: FrameLayout
    private lateinit var fullscreenHost: FrameLayout
    private lateinit var homeLayout: LinearLayout
    private lateinit var etSearch: EditText
    private lateinit var seekBar: SeekBar
    private lateinit var tvElapsed: TextView
    private lateinit var tvDuration: TextView
    private lateinit var tvVocalOsd: TextView
    private lateinit var volumeOsd: LinearLayout
    private lateinit var pbVolumeOsd: ProgressBar
    private lateinit var tvVolumeOsd: TextView
    private lateinit var tvQueueHeader: TextView
    private lateinit var btnPlayPause: Button
    private lateinit var btnVocal: Button
    private lateinit var btnSettings: Button
    private lateinit var updateBanner: LinearLayout
    private lateinit var tvUpdateBannerText: TextView
    private lateinit var rvCatalog: RecyclerView
    private lateinit var rvQueue: RecyclerView
    private lateinit var customKeyboard: CustomKeyboardView

    private var activeTab: ActiveTab = ActiveTab.KARAOKE
    private var isFullscreen: Boolean = false
    private var isYoutubeMode: Boolean = false
    private var isYoutubePlaying: Boolean = false
    private var isUserSeeking: Boolean = false
    private var youtubeVolumePercent: Int = 80
    private var youtubeCurrentSec: Int = 0
    private var youtubeDurationSec: Int = 0
    private var activeYoutubeId: String = ""
    private var youtubeRetriedDirect: Boolean = false
    private var latestUpdateInfo: AppUpdateInfo? = null
    private var customPosterBitmap: Bitmap? = null
    private val defaultDarkPosterBitmap: Bitmap by lazy {
        Bitmap.createBitmap(16, 9, Bitmap.Config.RGB_565).apply {
            eraseColor(Color.parseColor("#090C11"))
        }
    }
    private var searchJob: Job? = null
    private var autoSkipJob: Job? = null
    private var activeEffect: EffectType = EffectType.NONE
    private var currentSong: KaraokeSong? = null

    private val serverSongs = listOf(
        KaraokeSong("srv-1", "Nỗi Nhớ Đầy Vơi", "Noo Phước Thịnh · Hồ Ngọc Hà", SourceType.SERVER, "", "", 258),
        KaraokeSong("srv-2", "Cắt Đôi Nỗi Sầu", "Tăng Duy Tân", SourceType.SERVER, "", "", 204),
        KaraokeSong("srv-3", "Chiều Nay Không Có Mưa Bay", "Trung Quân Idol", SourceType.SERVER, "", "", 275),
        KaraokeSong("srv-4", "Biển Tình", "Đàm Vĩnh Hưng", SourceType.SERVER, "", "", 282),
        KaraokeSong("srv-5", "Duyên Phận", "Như Quỳnh", SourceType.SERVER, "", "", 310)
    )

    private val soundCloudSongs = listOf(
        KaraokeSong("sc-1", "Nonstop Việt Mix 2025", "DJ Thái Hoàng", SourceType.SOUNDCLOUD, "", "", 1840),
        KaraokeSong("sc-2", "Lofi Chill Đêm Khuya", "Khu Rừng Nhỏ", SourceType.SOUNDCLOUD, "", "", 1320),
        KaraokeSong("sc-3", "Mashup Acoustic Ballad Việt", "Grey D · Hoàng Dũng", SourceType.SOUNDCLOUD, "", "", 645),
        KaraokeSong("sc-4", "Bolero Lofi Nhẹ Nhàng", "Như Quỳnh · Lofi Edit", SourceType.SOUNDCLOUD, "", "", 425),
        KaraokeSong("sc-5", "Deep House Saigon Sunset", "DJ Hoaprox", SourceType.SOUNDCLOUD, "", "", 1485)
    )

    private val defaultYoutubeSongs = listOf(
        KaraokeSong(id = "yt-Zzn9-ATB9aU", title = "Nàng Thơ (Karaoke Tone Nam)", artist = "Hoàng Dũng", sourceType = SourceType.YOUTUBE, mediaUrl = "", youtubeId = "Zzn9-ATB9aU", durationSec = 254),
        KaraokeSong(id = "yt-aW7bzd8uwyQ", title = "Một Đêm Say (Acoustic Karaoke)", artist = "Thịnh Suy", sourceType = SourceType.YOUTUBE, mediaUrl = "", youtubeId = "aW7bzd8uwyQ", durationSec = 221),
        KaraokeSong(id = "yt-UCXao7aTDQM", title = "Tháng Tư Là Lời Nói Dối Của Em", artist = "Hà Anh Tuấn", sourceType = SourceType.YOUTUBE, mediaUrl = "", youtubeId = "UCXao7aTDQM", durationSec = 310),
        KaraokeSong(id = "yt-jPJNt1eTVNY", title = "Phía Sau Một Cô Gái (Beat Karaoke)", artist = "Soobin Hoàng Sơn", sourceType = SourceType.YOUTUBE, mediaUrl = "", youtubeId = "jPJNt1eTVNY", durationSec = 268),
        KaraokeSong(id = "yt-FN7ALfpGxiI", title = "Nơi Này Có Anh (Official MV)", artist = "Sơn Tùng M-TP", sourceType = SourceType.YOUTUBE, mediaUrl = "", youtubeId = "FN7ALfpGxiI", durationSec = 278),
        KaraokeSong(id = "yt-Y29OrOVJUKs", title = "Em Gái Mưa (Bản Ca Sĩ Hát)", artist = "Hương Tràm", sourceType = SourceType.YOUTUBE, mediaUrl = "", youtubeId = "Y29OrOVJUKs", durationSec = 312)
    )

    private val youtubeResults = defaultYoutubeSongs.toMutableList()
    private val queueSongs = mutableListOf<KaraokeSong>()
    private var isSearchingYoutube = false
    private var lastYoutubeQuery = ""

    private val hideVocalOsd = Runnable { tvVocalOsd.visibility = View.GONE }
    private val hideVolumeOsd = Runnable { volumeOsd.visibility = View.GONE }
    private val autoFullRunnable = Runnable {
        if (!isFullscreen && currentSong != null && !etSearch.hasFocus()) {
            setFullscreen(true)
        }
    }

    private val progressRunnable = object : Runnable {
        override fun run() {
            if (!isUserSeeking) {
                if (isYoutubeMode) {
                    tvElapsed.text = formatDuration(youtubeCurrentSec)
                    if (youtubeDurationSec > 0) {
                        tvDuration.text = formatDuration(youtubeDurationSec)
                        seekBar.max = youtubeDurationSec
                        seekBar.progress = youtubeCurrentSec.coerceIn(0, youtubeDurationSec)
                    }
                } else {
                    val posSec = (playerManager.player.currentPosition / 1000L).toInt()
                    val durSec = (playerManager.player.duration.coerceAtLeast(0L) / 1000L).toInt()
                    tvElapsed.text = formatDuration(posSec)
                    if (durSec > 0) {
                        tvDuration.text = formatDuration(durSec)
                        seekBar.max = durSec
                        seekBar.progress = posSec.coerceIn(0, durSec)
                    }
                }
            }
            mainHandler.postDelayed(this, 500)
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        setContentView(R.layout.activity_main)

        playerManager = KaraokePlayerManager(this) { playNextSong() }

        playerView = findViewById(R.id.playerView)
        playerView.player = playerManager.player
        youtubeWebView = findViewById(R.id.youtubeWebView)
        idlePosterContainer = findViewById(R.id.idlePosterContainer)
        ivIdlePoster = findViewById(R.id.ivIdlePoster)
        idleDemoBrand = findViewById(R.id.idleDemoBrand)
        tvPlayerMessage = findViewById(R.id.tvPlayerMessage)
        effectOverlay = findViewById(R.id.effectOverlay)
        playerTapShield = findViewById(R.id.playerTapShield)
        miniPlayerSlot = findViewById(R.id.miniPlayerSlot)
        fullscreenHost = findViewById(R.id.fullscreenPlayerHost)
        homeLayout = findViewById(R.id.homeLayout)
        etSearch = findViewById(R.id.etSearch)
        seekBar = findViewById(R.id.seekBar)
        tvElapsed = findViewById(R.id.tvElapsed)
        tvDuration = findViewById(R.id.tvDuration)
        tvVocalOsd = findViewById(R.id.tvVocalOsd)
        volumeOsd = findViewById(R.id.volumeOsd)
        pbVolumeOsd = findViewById(R.id.pbVolumeOsd)
        tvVolumeOsd = findViewById(R.id.tvVolumeOsd)
        tvQueueHeader = findViewById(R.id.tvQueueHeader)
        btnPlayPause = findViewById(R.id.btnPlayPause)
        btnVocal = findViewById(R.id.btnVocal)
        btnSettings = findViewById(R.id.btnSettings)
        updateBanner = findViewById(R.id.updateBanner)
        tvUpdateBannerText = findViewById(R.id.tvUpdateBannerText)
        rvCatalog = findViewById(R.id.rvCatalog)
        rvQueue = findViewById(R.id.rvQueue)
        customKeyboard = findViewById(R.id.customKeyboard)

        setupCustomKeyboard()
        setupYoutubeWebView()
        applySavedGeneralSettings()
        loadSavedPosterBitmap()

        rvCatalog.layoutManager = LinearLayoutManager(this)
        rvQueue.layoutManager = LinearLayoutManager(this)

        // Khởi đầu hàng đợi trống và hiển thị ảnh Demo/Poster, không tự phát bài YouTube hay Server
        renderQueue()
        renderCatalog()
        showIdlePosterState()

        setupControls()
        hideKeyboard()
        mainHandler.post(progressRunnable)
        scheduleAutoFullscreen()
        triggerYoutubeSearch("", immediate = true)
        if (AppUpdateManager.isAutoCheckEnabled(this)) {
            checkForAppUpdateSilently()
        }
    }

    private fun getPosterPrefs() = getSharedPreferences("kbox_player_prefs", Context.MODE_PRIVATE)

    private fun applySavedGeneralSettings() {
        val prefs = getPosterPrefs()
        val orient = prefs.getString("touch_orientation", "landscape")
        requestedOrientation = if (orient == "portrait") {
            ActivityInfo.SCREEN_ORIENTATION_PORTRAIT
        } else {
            ActivityInfo.SCREEN_ORIENTATION_LANDSCAPE
        }
        val maxVol = prefs.getInt("max_volume", 15).coerceIn(10, 15)
        val defVol = prefs.getInt("default_volume", 10).coerceIn(0, maxVol)
        val pct = ((defVol / 15f) * 100f).toInt().coerceIn(0, 100)
        youtubeVolumePercent = playerManager.setVolumePercent(pct)
    }

    private fun updateIdlePosterImage() {
        if (!::ivIdlePoster.isInitialized) return
        val bmp = customPosterBitmap
        if (bmp != null) {
            ivIdlePoster.setImageBitmap(bmp)
            idleDemoBrand.visibility = View.GONE
        } else {
            ivIdlePoster.setImageDrawable(null)
            idleDemoBrand.visibility = View.VISIBLE
        }
    }

    private fun setPlayPauseUi(playing: Boolean) {
        btnPlayPause.text = if (playing) "Dừng" else "Phát"
        val iconRes = if (playing) R.drawable.ic_pause else R.drawable.ic_play
        btnPlayPause.setCompoundDrawablesWithIntrinsicBounds(0, iconRes, 0, 0)
    }

    private fun setVocalUi(vocalOn: Boolean) {
        btnVocal.text = if (vocalOn) "Lời T2" else "Beat T1"
        val iconRes = if (vocalOn) R.drawable.ic_mic else R.drawable.ic_mic_off
        btnVocal.setCompoundDrawablesWithIntrinsicBounds(0, iconRes, 0, 0)
    }

    private fun showIdlePosterState() {
        stopYoutubeEmbedded()
        playerManager.player.stop()
        playerManager.player.clearMediaItems()
        currentSong = null
        playerView.visibility = View.GONE
        tvPlayerMessage.visibility = View.GONE
        youtubeWebView.visibility = View.GONE
        updateIdlePosterImage()
        idlePosterContainer.visibility = View.VISIBLE
        tvElapsed.text = "00:00"
        tvDuration.text = "00:00"
        seekBar.max = 1
        seekBar.progress = 0
        setPlayPauseUi(false)
        setVocalUi(false)
    }

    private fun loadSavedPosterBitmap() {
        val url = getPosterPrefs().getString("poster_url", "").orEmpty().trim()
        if (url.isEmpty()) {
            customPosterBitmap = null
            updateIdlePosterImage()
            return
        }
        uiScope.launch {
            val bmp = withContext(Dispatchers.IO) {
                runCatching {
                    URL(url).openStream().use { stream ->
                        BitmapFactory.decodeStream(stream)
                    }
                }.getOrNull()
            }
            customPosterBitmap = bmp
            updateIdlePosterImage()
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    private fun setupYoutubeWebView() {
        youtubeWebView.setBackgroundColor(Color.BLACK)
        youtubeWebView.isVerticalScrollBarEnabled = false
        youtubeWebView.isHorizontalScrollBarEnabled = false
        youtubeWebView.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            mediaPlaybackRequiresUserGesture = false
            loadWithOverviewMode = true
            useWideViewPort = true
            mixedContentMode = WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE
            allowFileAccess = false
            userAgentString =
                "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/134.0.0.0 Mobile Safari/537.36"
        }
        runCatching {
            CookieManager.getInstance().setAcceptCookie(true)
            CookieManager.getInstance().setAcceptThirdPartyCookies(youtubeWebView, true)
        }
        youtubeWebView.addJavascriptInterface(YoutubeJsBridge(), "AndroidYT")
        youtubeWebView.webChromeClient = object : WebChromeClient() {
            override fun getDefaultVideoPoster(): Bitmap {
                // Thay thế biểu tượng Play xám mặc định của WebView bằng ảnh chờ tùy chỉnh hoặc nền đen sạch
                return customPosterBitmap ?: defaultDarkPosterBitmap
            }
        }
        youtubeWebView.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(
                view: WebView?,
                request: WebResourceRequest?
            ): Boolean {
                // Giữ video ở trong app, không văng ra trình duyệt web bên ngoài
                return true
            }

            @Deprecated("Deprecated in Java")
            override fun shouldOverrideUrlLoading(view: WebView?, url: String?): Boolean {
                return true
            }
        }
    }

    private fun buildYoutubePlayerHtml(videoId: String): String {
        val safeId = videoId.filter { it.isLetterOrDigit() || it == '_' || it == '-' }
        val appOrigin = "https://$packageName"
        return """
            <!DOCTYPE html>
            <html>
            <head>
              <meta name="viewport" content="width=device-width,initial-scale=1.0,maximum-scale=1.0,user-scalable=no" />
              <meta name="referrer" content="strict-origin-when-cross-origin" />
              <style>
                html, body {
                  margin: 0;
                  padding: 0;
                  width: 100%;
                  height: 100%;
                  background: #000;
                  overflow: hidden;
                }
                #player {
                  position: fixed;
                  top: 0;
                  left: 0;
                  width: 100vw;
                  height: 100vh;
                  border: 0;
                }
              </style>
            </head>
            <body>
              <div id="player"></div>
              <script src="https://www.youtube.com/iframe_api"></script>
              <script>
                var ytPlayer = null;
                var progressTimer = null;
                var captionTries = 0;
                function hideCaptions(p) {
                  try {
                    if (!p) return;
                    if (typeof p.unloadModule === 'function') {
                      p.unloadModule('captions');
                      p.unloadModule('cc');
                    }
                    if (typeof p.setOption === 'function') {
                      p.setOption('captions', 'track', {});
                    }
                  } catch (err) {}
                }
                function onYouTubeIframeAPIReady() {
                  ytPlayer = new YT.Player('player', {
                    host: 'https://www.youtube-nocookie.com',
                    width: '100%',
                    height: '100%',
                    videoId: '$safeId',
                    playerVars: {
                      autoplay: 1,
                      controls: 0,
                      rel: 0,
                      playsinline: 1,
                      fs: 0,
                      cc_load_policy: 0,
                      cc_lang_pref: 'none',
                      iv_load_policy: 3,
                      disablekb: 1,
                      modestbranding: 1,
                      enablejsapi: 1,
                      widget_referrer: '$appOrigin',
                      origin: '$appOrigin'
                    },
                    events: {
                      onReady: function(e) {
                        captionTries = 0;
                        try {
                          e.target.setVolume($youtubeVolumePercent);
                          hideCaptions(e.target);
                          e.target.playVideo();
                        } catch (err) {}
                        if (window.AndroidYT) window.AndroidYT.onReady();
                        if (progressTimer) clearInterval(progressTimer);
                        progressTimer = setInterval(function() {
                          try {
                            if (ytPlayer && typeof ytPlayer.getCurrentTime === 'function') {
                              if (captionTries < 10) {
                                hideCaptions(ytPlayer);
                                captionTries++;
                              }
                              var cur = Math.floor(ytPlayer.getCurrentTime() || 0);
                              var dur = Math.floor(ytPlayer.getDuration() || 0);
                              if (window.AndroidYT) window.AndroidYT.onProgress(cur, dur);
                            }
                          } catch (err) {}
                        }, 500);
                      },
                      onStateChange: function(e) {
                        if (e.data === 1) hideCaptions(e.target);
                        if (window.AndroidYT) window.AndroidYT.onStateChange(e.data);
                      },
                      onError: function(e) {
                        if (window.AndroidYT) window.AndroidYT.onError(e.data);
                      }
                    }
                  });
                }
              </script>
            </body>
            </html>
        """.trimIndent()
    }

    private fun playYoutubeEmbedded(song: KaraokeSong) {
        autoSkipJob?.cancel()
        isYoutubeMode = true
        isYoutubePlaying = true
        activeYoutubeId = song.youtubeId
        youtubeRetriedDirect = false
        youtubeCurrentSec = 0
        youtubeDurationSec = song.durationSec
        tvElapsed.text = "00:00"
        tvDuration.text = formatDuration(song.durationSec)
        seekBar.max = song.durationSec.coerceAtLeast(1)
        seekBar.progress = 0

        playerManager.player.pause()
        idlePosterContainer.visibility = View.GONE
        playerView.visibility = View.GONE
        tvPlayerMessage.visibility = View.GONE
        youtubeWebView.visibility = View.VISIBLE
        setPlayPauseUi(true)
        setVocalUi(false)

        val html = buildYoutubePlayerHtml(song.youtubeId)
        youtubeWebView.loadDataWithBaseURL(
            "https://$packageName/",
            html,
            "text/html",
            "UTF-8",
            null
        )
    }

    private fun retryYoutubeDirectEmbed(videoId: String) {
        val safeId = videoId.filter { it.isLetterOrDigit() || it == '_' || it == '-' }
        if (safeId.isEmpty()) return
        val appOrigin = "https://$packageName"
        val headers = mapOf(
            "Referer" to "$appOrigin/",
            "Referrer-Policy" to "strict-origin-when-cross-origin"
        )
        val url = "https://www.youtube-nocookie.com/embed/$safeId" +
            "?autoplay=1&controls=0&rel=0&playsinline=1&fs=0&cc_load_policy=0&cc_lang_pref=none&iv_load_policy=3&modestbranding=1&origin=$appOrigin&widget_referrer=$appOrigin"
        youtubeWebView.loadUrl(url, headers)
    }

    private fun stopYoutubeEmbedded() {
        autoSkipJob?.cancel()
        isYoutubeMode = false
        isYoutubePlaying = false
        activeYoutubeId = ""
        tvPlayerMessage.visibility = View.GONE
        youtubeWebView.visibility = View.GONE
        youtubeWebView.loadUrl("about:blank")
    }

    private fun evalYoutubeJs(script: String) {
        if (!isYoutubeMode) return
        youtubeWebView.evaluateJavascript(script, null)
    }

    private inner class YoutubeJsBridge {
        @JavascriptInterface
        fun onReady() {
            mainHandler.post {
                if (isYoutubeMode) {
                    isYoutubePlaying = true
                    setPlayPauseUi(true)
                    tvPlayerMessage.visibility = View.GONE
                }
            }
        }

        @JavascriptInterface
        fun onStateChange(state: Int) {
            mainHandler.post {
                if (!isYoutubeMode) return@post
                when (state) {
                    1 -> { // PLAYING
                        isYoutubePlaying = true
                        setPlayPauseUi(true)
                        tvPlayerMessage.visibility = View.GONE
                    }
                    2 -> { // PAUSED
                        isYoutubePlaying = false
                        setPlayPauseUi(false)
                    }
                    0 -> { // ENDED
                        isYoutubePlaying = false
                        playNextSong()
                    }
                }
            }
        }

        @JavascriptInterface
        fun onProgress(posSec: Int, durSec: Int) {
            mainHandler.post {
                if (!isYoutubeMode) return@post
                youtubeCurrentSec = posSec.coerceAtLeast(0)
                if (durSec > 0) youtubeDurationSec = durSec
            }
        }

        @JavascriptInterface
        fun onError(code: Int) {
            mainHandler.post {
                if (!isYoutubeMode) return@post
                if ((code == 152 || code == 153) && !youtubeRetriedDirect && activeYoutubeId.isNotBlank()) {
                    youtubeRetriedDirect = true
                    retryYoutubeDirectEmbed(activeYoutubeId)
                    return@post
                }
                val msg = when (code) {
                    101, 150, 152, 153 -> "Chủ kênh hoặc YouTube chặn phát nhúng video này (mã $code)."
                    100 -> "Video đã bị xóa hoặc ở chế độ riêng tư."
                    else -> "Không phát được video YouTube (mã $code)."
                }
                tvPlayerMessage.text = if (queueSongs.isNotEmpty()) {
                    "$msg\nĐang tự chuyển bài tiếp theo..."
                } else {
                    "$msg\nHãy chọn bài karaoke khác trong danh sách."
                }
                tvPlayerMessage.visibility = View.VISIBLE
                autoSkipJob?.cancel()
                if (queueSongs.isNotEmpty()) {
                    autoSkipJob = uiScope.launch {
                        delay(2200)
                        if (isYoutubeMode) playNextSong()
                    }
                }
            }
        }
    }

    private fun setupCustomKeyboard() {
        // Ẩn hoàn toàn bàn phím mặc định Android khi chạm vào ô tìm kiếm, thay bằng bàn phím riêng KBox
        etSearch.showSoftInputOnFocus = false
        customKeyboard.listener = object : CustomKeyboardView.Listener {
            override fun onInsertText(text: String) {
                val editable = etSearch.text ?: return
                val start = etSearch.selectionStart.coerceIn(0, editable.length)
                val end = etSearch.selectionEnd.coerceIn(0, editable.length)
                val minIdx = minOf(start, end)
                val maxIdx = maxOf(start, end)
                editable.replace(minIdx, maxIdx, text)
                etSearch.setSelection((minIdx + text.length).coerceAtMost(editable.length))
            }

            override fun onReplaceLastHangul(jamo: String) {
                val editable = etSearch.text ?: return
                val pos = etSearch.selectionStart.coerceIn(0, editable.length)
                val before = editable.substring(0, pos)
                val composed = CustomKeyboardView.composeHangul(before, jamo)
                editable.replace(0, pos, composed)
                etSearch.setSelection(composed.length.coerceAtMost(editable.length))
            }

            override fun onBackspace() {
                val editable = etSearch.text ?: return
                val start = etSearch.selectionStart.coerceIn(0, editable.length)
                val end = etSearch.selectionEnd.coerceIn(0, editable.length)
                if (start != end) {
                    val minIdx = minOf(start, end)
                    editable.delete(minIdx, maxOf(start, end))
                    etSearch.setSelection(minIdx)
                } else if (start > 0) {
                    editable.delete(start - 1, start)
                    etSearch.setSelection(start - 1)
                }
            }

            override fun onSubmit() {
                if (activeTab == ActiveTab.YOUTUBE) {
                    triggerYoutubeSearch(etSearch.text.toString(), immediate = true)
                } else if (activeTab != ActiveTab.EFFECTS) {
                    renderCatalog()
                }
                hideKeyboard()
            }
        }
        etSearch.setOnClickListener {
            showCustomKeyboard()
        }
    }

    private fun hideSystemImeOnly() {
        val imm = getSystemService(Context.INPUT_METHOD_SERVICE) as? InputMethodManager
        imm?.hideSoftInputFromWindow(etSearch.windowToken, 0)
    }

    private fun showCustomKeyboard() {
        if (isFullscreen) return
        hideSystemImeOnly()
        mainHandler.removeCallbacks(autoFullRunnable)
        etSearch.isCursorVisible = true
        customKeyboard.refreshTheme()
        customKeyboard.visibility = View.VISIBLE
    }

    private fun hideKeyboard() {
        hideSystemImeOnly()
        if (::customKeyboard.isInitialized) {
            customKeyboard.visibility = View.GONE
        }
        etSearch.clearFocus()
        etSearch.isCursorVisible = false
        homeLayout.requestFocus()
    }

    override fun dispatchTouchEvent(ev: MotionEvent): Boolean {
        if (ev.action == MotionEvent.ACTION_DOWN) {
            val kbVisible = ::customKeyboard.isInitialized && customKeyboard.visibility == View.VISIBLE
            if (kbVisible || currentFocus === etSearch) {
                val x = ev.rawX.toInt()
                val y = ev.rawY.toInt()
                val searchRect = Rect()
                val kbRect = Rect()
                etSearch.getGlobalVisibleRect(searchRect)
                val inKb = if (kbVisible) {
                    customKeyboard.getGlobalVisibleRect(kbRect) && kbRect.contains(x, y)
                } else {
                    false
                }
                if (!searchRect.contains(x, y) && !inKb) {
                    hideKeyboard()
                }
            }
        }
        return super.dispatchTouchEvent(ev)
    }

    private fun setupControls() {
        findViewById<Button>(R.id.btnTabKaraoke).setOnClickListener {
            hideKeyboard()
            resetAutoFullscreen()
            activeTab = ActiveTab.KARAOKE
            renderCatalog()
        }
        findViewById<Button>(R.id.btnTabYoutube).setOnClickListener {
            hideKeyboard()
            resetAutoFullscreen()
            activeTab = ActiveTab.YOUTUBE
            renderCatalog()
            val q = etSearch.text.toString()
            if (youtubeResults.size <= defaultYoutubeSongs.size || q.trim() != lastYoutubeQuery) {
                triggerYoutubeSearch(q, immediate = true)
            }
        }
        findViewById<Button>(R.id.btnTabSoundCloud).setOnClickListener {
            hideKeyboard()
            resetAutoFullscreen()
            activeTab = ActiveTab.SOUNDCLOUD
            renderCatalog()
        }
        findViewById<Button>(R.id.btnTabEffects).setOnClickListener {
            hideKeyboard()
            resetAutoFullscreen()
            activeTab = ActiveTab.EFFECTS
            renderCatalog()
        }

        btnSettings.setOnClickListener {
            hideKeyboard()
            mainHandler.removeCallbacks(autoFullRunnable)
            showSettingsUpdateDialog(autoDownloadIfAvailable = false, initialTab = "general")
        }
        updateBanner.setOnClickListener {
            hideKeyboard()
            mainHandler.removeCallbacks(autoFullRunnable)
            showSettingsUpdateDialog(autoDownloadIfAvailable = false, initialTab = "update")
        }
        findViewById<Button>(R.id.btnBannerUpdate).setOnClickListener {
            hideKeyboard()
            mainHandler.removeCallbacks(autoFullRunnable)
            showSettingsUpdateDialog(autoDownloadIfAvailable = true, initialTab = "update")
        }

        // Luôn hiện nút X: bấm 1 giữ KARAOKE, bấm 2 xóa hết, bấm 3 trả về KARAOKE
        findViewById<Button>(R.id.btnClearSearch).setOnClickListener {
            resetAutoFullscreen()
            val trimmed = etSearch.text.toString().trim()
            val norm = trimmed.lowercase()
            val next = when {
                norm.isNotEmpty() && norm != "karaoke" -> "KARAOKE "
                norm == "karaoke" -> ""
                else -> "KARAOKE "
            }
            etSearch.setText(next)
            etSearch.setSelection(next.length)
            if (activeTab == ActiveTab.YOUTUBE) {
                triggerYoutubeSearch(next, immediate = true)
            }
        }

        etSearch.setOnFocusChangeListener { _, hasFocus ->
            etSearch.isCursorVisible = hasFocus
            if (hasFocus) {
                showCustomKeyboard()
            } else {
                resetAutoFullscreen()
            }
        }

        etSearch.setOnEditorActionListener { _, actionId, event ->
            val isEnter = event != null && event.keyCode == KeyEvent.KEYCODE_ENTER && event.action == KeyEvent.ACTION_DOWN
            if (actionId == EditorInfo.IME_ACTION_SEARCH || isEnter) {
                if (activeTab == ActiveTab.YOUTUBE) {
                    triggerYoutubeSearch(etSearch.text.toString(), immediate = true)
                } else if (activeTab != ActiveTab.EFFECTS) {
                    renderCatalog()
                }
                hideKeyboard()
                true
            } else {
                false
            }
        }

        etSearch.addTextChangedListener(object : TextWatcher {
            override fun beforeTextChanged(s: CharSequence?, start: Int, count: Int, after: Int) = Unit
            override fun onTextChanged(s: CharSequence?, start: Int, before: Int, count: Int) = Unit
            override fun afterTextChanged(s: Editable?) {
                resetAutoFullscreen()
                if (activeTab == ActiveTab.YOUTUBE) {
                    triggerYoutubeSearch(s?.toString().orEmpty())
                } else if (activeTab != ActiveTab.EFFECTS) {
                    renderCatalog()
                }
            }
        })

        // Chạm khung nhỏ phóng to / chạm toàn màn hình thu nhỏ (không reload video)
        playerTapShield.setOnClickListener {
            hideKeyboard()
            setFullscreen(!isFullscreen)
        }

        btnPlayPause.setOnClickListener {
            hideKeyboard()
            resetAutoFullscreen()
            if (currentSong == null) {
                if (queueSongs.isNotEmpty()) {
                    playNextSong()
                } else {
                    showIdlePosterState()
                    Toast.makeText(
                        this,
                        "Hàng đợi trống — hiển thị ảnh Demo.",
                        Toast.LENGTH_SHORT
                    ).show()
                }
                return@setOnClickListener
            }
            if (isYoutubeMode) {
                if (isYoutubePlaying) {
                    evalYoutubeJs("if(ytPlayer)ytPlayer.pauseVideo();")
                    isYoutubePlaying = false
                    setPlayPauseUi(false)
                } else {
                    evalYoutubeJs("if(ytPlayer)ytPlayer.playVideo();")
                    isYoutubePlaying = true
                    setPlayPauseUi(true)
                }
            } else {
                val playing = playerManager.togglePlayPause()
                setPlayPauseUi(playing)
            }
        }
        findViewById<Button>(R.id.btnNext).setOnClickListener {
            hideKeyboard()
            resetAutoFullscreen()
            playNextSong()
        }
        findViewById<Button>(R.id.btnReplay).setOnClickListener {
            hideKeyboard()
            resetAutoFullscreen()
            if (currentSong == null) {
                showIdlePosterState()
                return@setOnClickListener
            }
            if (isYoutubeMode) {
                evalYoutubeJs("if(ytPlayer){ytPlayer.seekTo(0,true);ytPlayer.playVideo();}")
                youtubeCurrentSec = 0
                isYoutubePlaying = true
            } else {
                playerManager.replay()
            }
            setPlayPauseUi(true)
        }
        btnVocal.setOnClickListener {
            hideKeyboard()
            resetAutoFullscreen()
            if (isYoutubeMode) {
                showVocalOsd("BEAT YOUTUBE")
            } else if (currentSong != null) {
                val vocalOn = playerManager.toggleVocalTrack()
                setVocalUi(vocalOn)
                showVocalOsd(if (vocalOn) "MUSIC" else "KARAOKE")
            }
        }
        findViewById<Button>(R.id.btnVolDown).setOnClickListener {
            hideKeyboard()
            resetAutoFullscreen()
            val percent = playerManager.adjustVolumeByStep(-5)
            youtubeVolumePercent = percent
            if (isYoutubeMode) {
                evalYoutubeJs("if(ytPlayer)ytPlayer.setVolume($percent);")
            }
            showVolumeOsd(percent)
        }
        findViewById<Button>(R.id.btnVolUp).setOnClickListener {
            hideKeyboard()
            resetAutoFullscreen()
            val percent = playerManager.adjustVolumeByStep(+5)
            youtubeVolumePercent = percent
            if (isYoutubeMode) {
                evalYoutubeJs("if(ytPlayer)ytPlayer.setVolume($percent);")
            }
            showVolumeOsd(percent)
        }

        seekBar.setOnSeekBarChangeListener(object : SeekBar.OnSeekBarChangeListener {
            override fun onProgressChanged(sb: SeekBar?, progress: Int, fromUser: Boolean) {
                if (fromUser) {
                    tvElapsed.text = formatDuration(progress)
                }
            }
            override fun onStartTrackingTouch(sb: SeekBar?) {
                isUserSeeking = true
                hideKeyboard()
                resetAutoFullscreen()
            }
            override fun onStopTrackingTouch(sb: SeekBar?) {
                val targetSec = sb?.progress ?: 0
                isUserSeeking = false
                if (isYoutubeMode) {
                    youtubeCurrentSec = targetSec
                    evalYoutubeJs("if(ytPlayer)ytPlayer.seekTo($targetSec,true);")
                } else {
                    playerManager.seekToSec(targetSec)
                }
            }
        })
    }

    private fun checkForAppUpdateSilently() {
        uiScope.launch {
            val result = AppUpdateManager.checkForUpdate(this@MainActivity)
            result.onSuccess { info ->
                latestUpdateInfo = info
                if (info.hasUpdate) {
                    btnSettings.text = "Cài đặt •"
                    tvUpdateBannerText.text = "Có phiên bản mới v${info.versionName}: ${info.releaseNotes}"
                    updateBanner.visibility = View.VISIBLE
                } else {
                    btnSettings.text = "Cài đặt"
                    updateBanner.visibility = View.GONE
                }
            }
        }
    }

    private fun showSettingsUpdateDialog(
        autoDownloadIfAvailable: Boolean,
        initialTab: String = "general"
    ) {
        val prefs = getPosterPrefs()
        val dialogView = LayoutInflater.from(this).inflate(R.layout.dialog_settings_update, null)

        val btnTabGeneral = dialogView.findViewById<Button>(R.id.btnSettingsTabGeneral)
        val btnTabUpdate = dialogView.findViewById<Button>(R.id.btnSettingsTabUpdate)
        val panelGeneral = dialogView.findViewById<View>(R.id.panelSettingsGeneral)
        val panelUpdate = dialogView.findViewById<View>(R.id.panelSettingsUpdate)

        // Tab 1: Cài đặt chung
        val btnKbAndroid = dialogView.findViewById<Button>(R.id.btnKbAndroid)
        val btnKbGboard = dialogView.findViewById<Button>(R.id.btnKbGboard)
        val btnOrientLandscape = dialogView.findViewById<Button>(R.id.btnOrientLandscape)
        val btnOrientPortrait = dialogView.findViewById<Button>(R.id.btnOrientPortrait)
        val swAutoStartBoot = dialogView.findViewById<SwitchCompat>(R.id.swAutoStartBoot)
        val sbBootDelay = dialogView.findViewById<SeekBar>(R.id.sbBootDelay)
        val tvBootDelayValue = dialogView.findViewById<TextView>(R.id.tvBootDelayValue)
        val sbDefaultVolume = dialogView.findViewById<SeekBar>(R.id.sbDefaultVolume)
        val tvDefaultVolumeValue = dialogView.findViewById<TextView>(R.id.tvDefaultVolumeValue)
        val sbMaxVolume = dialogView.findViewById<SeekBar>(R.id.sbMaxVolume)
        val tvMaxVolumeValue = dialogView.findViewById<TextView>(R.id.tvMaxVolumeValue)
        val etRoomControlIp = dialogView.findViewById<EditText>(R.id.etRoomControlIp)
        val swRequirePasscode = dialogView.findViewById<SwitchCompat>(R.id.swRequirePasscode)
        val tvPasscodeState = dialogView.findViewById<TextView>(R.id.tvPasscodeState)
        val btnLinkAll = dialogView.findViewById<Button>(R.id.btnLinkAll)
        val btnLinkHotspot = dialogView.findViewById<Button>(R.id.btnLinkHotspot)
        val btnLinkIp = dialogView.findViewById<Button>(R.id.btnLinkIp)
        val btnWifiAuto = dialogView.findViewById<Button>(R.id.btnWifiAuto)
        val btnWifiAlwaysOn = dialogView.findViewById<Button>(R.id.btnWifiAlwaysOn)
        val btnWifiManual = dialogView.findViewById<Button>(R.id.btnWifiManual)
        val etWifiPassword = dialogView.findViewById<EditText>(R.id.etWifiPassword)
        val btnToggleWifiPassword = dialogView.findViewById<Button>(R.id.btnToggleWifiPassword)
        val etPoster = dialogView.findViewById<EditText>(R.id.etPosterUrl)

        // Tab 2: Cập nhật ứng dụng
        val tvCurrent = dialogView.findViewById<TextView>(R.id.tvCurrentVersion)
        val swAutoCheckUpdate = dialogView.findViewById<SwitchCompat>(R.id.swAutoCheckUpdate)
        val tvStatus = dialogView.findViewById<TextView>(R.id.tvUpdateStatus)
        val pbDownload = dialogView.findViewById<ProgressBar>(R.id.pbUpdateDownload)
        val etManifest = dialogView.findViewById<EditText>(R.id.etManifestUrl)
        val btnCheck = dialogView.findViewById<Button>(R.id.btnCheckUpdateNow)
        val btnInstall = dialogView.findViewById<Button>(R.id.btnInstallUpdateNow)
        val btnClose = dialogView.findViewById<Button>(R.id.btnCloseUpdateDialog)

        fun styleToggleBtn(btn: Button, active: Boolean) {
            btn.setBackgroundResource(if (active) R.drawable.bg_btn_accent else R.drawable.bg_btn_dark)
            btn.setTextColor(
                if (active) Color.WHITE else Color.parseColor("#94A3B8")
            )
        }

        fun selectTab(tab: String) {
            val isUpdate = tab == "update"
            panelGeneral.visibility = if (isUpdate) View.GONE else View.VISIBLE
            panelUpdate.visibility = if (isUpdate) View.VISIBLE else View.GONE
            styleToggleBtn(btnTabGeneral, !isUpdate)
            styleToggleBtn(btnTabUpdate, isUpdate)
        }

        btnTabGeneral.setOnClickListener { selectTab("general") }
        btnTabUpdate.setOnClickListener { selectTab("update") }

        // Load General settings
        var kbTheme = prefs.getString("keyboard_theme", "android").orEmpty()
        fun refreshKbButtons() {
            styleToggleBtn(btnKbAndroid, kbTheme != "gboard")
            styleToggleBtn(btnKbGboard, kbTheme == "gboard")
        }
        refreshKbButtons()
        btnKbAndroid.setOnClickListener {
            kbTheme = "android"
            prefs.edit().putString("keyboard_theme", kbTheme).apply()
            customKeyboard.refreshTheme()
            refreshKbButtons()
        }
        btnKbGboard.setOnClickListener {
            kbTheme = "gboard"
            prefs.edit().putString("keyboard_theme", kbTheme).apply()
            customKeyboard.refreshTheme()
            refreshKbButtons()
        }

        var orient = prefs.getString("touch_orientation", "landscape").orEmpty()
        fun refreshOrientButtons() {
            styleToggleBtn(btnOrientLandscape, orient != "portrait")
            styleToggleBtn(btnOrientPortrait, orient == "portrait")
        }
        refreshOrientButtons()
        btnOrientLandscape.setOnClickListener {
            orient = "landscape"
            prefs.edit().putString("touch_orientation", orient).apply()
            requestedOrientation = ActivityInfo.SCREEN_ORIENTATION_LANDSCAPE
            refreshOrientButtons()
        }
        btnOrientPortrait.setOnClickListener {
            orient = "portrait"
            prefs.edit().putString("touch_orientation", orient).apply()
            requestedOrientation = ActivityInfo.SCREEN_ORIENTATION_PORTRAIT
            refreshOrientButtons()
        }

        swAutoStartBoot.isChecked = prefs.getBoolean("auto_start_on_boot", true)
        swAutoStartBoot.setOnCheckedChangeListener { _, checked ->
            prefs.edit().putBoolean("auto_start_on_boot", checked).apply()
        }

        val bootDelay = prefs.getInt("boot_delay_sec", 5).coerceIn(0, 50)
        sbBootDelay.progress = bootDelay
        tvBootDelayValue.text = "$bootDelay giây"
        sbBootDelay.setOnSeekBarChangeListener(object : SeekBar.OnSeekBarChangeListener {
            override fun onProgressChanged(sb: SeekBar?, progress: Int, fromUser: Boolean) {
                tvBootDelayValue.text = "$progress giây"
                if (fromUser) prefs.edit().putInt("boot_delay_sec", progress).apply()
            }
            override fun onStartTrackingTouch(sb: SeekBar?) = Unit
            override fun onStopTrackingTouch(sb: SeekBar?) = Unit
        })

        var maxVol = prefs.getInt("max_volume", 15).coerceIn(10, 15)
        var defVol = prefs.getInt("default_volume", 10).coerceIn(0, maxVol)
        fun refreshVolumeLabels() {
            sbMaxVolume.progress = (maxVol - 10).coerceIn(0, 5)
            tvMaxVolumeValue.text = "$maxVol / 15"
            sbDefaultVolume.progress = defVol.coerceIn(0, 15)
            tvDefaultVolumeValue.text = "$defVol / 15"
        }
        refreshVolumeLabels()
        sbDefaultVolume.setOnSeekBarChangeListener(object : SeekBar.OnSeekBarChangeListener {
            override fun onProgressChanged(sb: SeekBar?, progress: Int, fromUser: Boolean) {
                if (!fromUser) return
                defVol = progress.coerceAtMost(maxVol)
                if (sbDefaultVolume.progress != defVol) sbDefaultVolume.progress = defVol
                tvDefaultVolumeValue.text = "$defVol / 15"
                prefs.edit().putInt("default_volume", defVol).apply()
                val pct = ((defVol / 15f) * 100f).toInt().coerceIn(0, 100)
                youtubeVolumePercent = playerManager.setVolumePercent(pct)
                if (isYoutubeMode) evalYoutubeJs("if(ytPlayer)ytPlayer.setVolume($pct);")
            }
            override fun onStartTrackingTouch(sb: SeekBar?) = Unit
            override fun onStopTrackingTouch(sb: SeekBar?) = Unit
        })
        sbMaxVolume.setOnSeekBarChangeListener(object : SeekBar.OnSeekBarChangeListener {
            override fun onProgressChanged(sb: SeekBar?, progress: Int, fromUser: Boolean) {
                if (!fromUser) return
                maxVol = (10 + progress).coerceIn(10, 15)
                if (defVol > maxVol) {
                    defVol = maxVol
                    sbDefaultVolume.progress = defVol
                }
                refreshVolumeLabels()
                prefs.edit()
                    .putInt("max_volume", maxVol)
                    .putInt("default_volume", defVol)
                    .apply()
            }
            override fun onStartTrackingTouch(sb: SeekBar?) = Unit
            override fun onStopTrackingTouch(sb: SeekBar?) = Unit
        })

        etRoomControlIp.setText(prefs.getString("room_control_ip", "").orEmpty())

        val reqPasscode = prefs.getBoolean("require_passcode", false)
        swRequirePasscode.isChecked = reqPasscode
        tvPasscodeState.text = if (reqPasscode) "Đang bật" else "Đang tắt"
        swRequirePasscode.setOnCheckedChangeListener { _, checked ->
            tvPasscodeState.text = if (checked) "Đang bật" else "Đang tắt"
            prefs.edit().putBoolean("require_passcode", checked).apply()
        }

        var linkMode = prefs.getString("link_mode", "wifi_lan_hotspot").orEmpty()
        fun refreshLinkButtons() {
            styleToggleBtn(btnLinkAll, linkMode != "hotspot" && linkMode != "network_ip")
            styleToggleBtn(btnLinkHotspot, linkMode == "hotspot")
            styleToggleBtn(btnLinkIp, linkMode == "network_ip")
        }
        refreshLinkButtons()
        btnLinkAll.setOnClickListener {
            linkMode = "wifi_lan_hotspot"
            prefs.edit().putString("link_mode", linkMode).apply()
            refreshLinkButtons()
        }
        btnLinkHotspot.setOnClickListener {
            linkMode = "hotspot"
            prefs.edit().putString("link_mode", linkMode).apply()
            refreshLinkButtons()
        }
        btnLinkIp.setOnClickListener {
            linkMode = "network_ip"
            prefs.edit().putString("link_mode", linkMode).apply()
            refreshLinkButtons()
        }

        var wifiMode = prefs.getString("wifi_hotspot_mode", "auto").orEmpty()
        fun refreshWifiButtons() {
            styleToggleBtn(btnWifiAuto, wifiMode != "always_on" && wifiMode != "manual")
            styleToggleBtn(btnWifiAlwaysOn, wifiMode == "always_on")
            styleToggleBtn(btnWifiManual, wifiMode == "manual")
        }
        refreshWifiButtons()
        btnWifiAuto.setOnClickListener {
            wifiMode = "auto"
            prefs.edit().putString("wifi_hotspot_mode", wifiMode).apply()
            refreshWifiButtons()
        }
        btnWifiAlwaysOn.setOnClickListener {
            wifiMode = "always_on"
            prefs.edit().putString("wifi_hotspot_mode", wifiMode).apply()
            refreshWifiButtons()
        }
        btnWifiManual.setOnClickListener {
            wifiMode = "manual"
            prefs.edit().putString("wifi_hotspot_mode", wifiMode).apply()
            refreshWifiButtons()
        }

        etWifiPassword.setText(prefs.getString("wifi_password", "").orEmpty())
        var wifiPwdVisible = false
        btnToggleWifiPassword.setOnClickListener {
            wifiPwdVisible = !wifiPwdVisible
            etWifiPassword.inputType = if (wifiPwdVisible) {
                InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_VISIBLE_PASSWORD
            } else {
                InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_PASSWORD
            }
            etWifiPassword.setSelection(etWifiPassword.text?.length ?: 0)
            btnToggleWifiPassword.text = if (wifiPwdVisible) "Ẩn" else "Hiện"
        }

        etPoster.setText(prefs.getString("poster_url", "").orEmpty())

        // Load Update settings
        tvCurrent.text = "Phiên bản hiện tại: v${BuildConfig.VERSION_NAME} (mã ${BuildConfig.VERSION_CODE})"
        swAutoCheckUpdate.isChecked = AppUpdateManager.isAutoCheckEnabled(this)
        swAutoCheckUpdate.setOnCheckedChangeListener { _, checked ->
            AppUpdateManager.setAutoCheckEnabled(this, checked)
        }
        etManifest.setText(AppUpdateManager.getManifestUrl(this))

        val dialog = AlertDialog.Builder(this)
            .setView(dialogView)
            .setCancelable(true)
            .create()

        dialog.setOnShowListener {
            val w = (resources.displayMetrics.widthPixels * 0.90f).toInt()
            dialog.window?.setLayout(w, ViewGroup.LayoutParams.WRAP_CONTENT)
        }

        fun persistTextInputs() {
            val posterUrl = etPoster.text.toString().trim()
            prefs.edit()
                .putString("room_control_ip", etRoomControlIp.text.toString().trim())
                .putString("wifi_password", etWifiPassword.text.toString())
                .putString("poster_url", posterUrl)
                .apply()
            loadSavedPosterBitmap()
        }

        var pendingInfo: AppUpdateInfo? = latestUpdateInfo

        fun renderUpdateInfo(info: AppUpdateInfo?) {
            pendingInfo = info
            if (info == null) {
                btnInstall.isEnabled = false
                return
            }
            if (info.hasUpdate) {
                btnSettings.text = "Cài đặt •"
                btnTabUpdate.text = "2. Cập nhật ứng dụng •"
                tvUpdateBannerText.text = "Có phiên bản mới v${info.versionName}: ${info.releaseNotes}"
                updateBanner.visibility = View.VISIBLE
                tvStatus.text = "Có phiên bản mới: v${info.versionName} (mã ${info.versionCode})\nGhi chú: ${info.releaseNotes}"
                btnInstall.isEnabled = true
                btnInstall.text = "Cập nhật online"
            } else {
                btnSettings.text = "Cài đặt"
                btnTabUpdate.text = "2. Cập nhật ứng dụng"
                updateBanner.visibility = View.GONE
                tvStatus.text = "Ứng dụng đang ở phiên bản mới nhất (v${BuildConfig.VERSION_NAME})."
                btnInstall.isEnabled = false
                btnInstall.text = "Đã mới nhất"
            }
        }

        fun runDownloadAndInstall(info: AppUpdateInfo) {
            if (!AppUpdateManager.canInstallPackages(this)) {
                Toast.makeText(
                    this,
                    "Hãy bật quyền 'Cài đặt ứng dụng không rõ nguồn gốc' cho KBox rồi bấm lại.",
                    Toast.LENGTH_LONG
                ).show()
                AppUpdateManager.openInstallPermissionSettings(this)
                return
            }
            btnCheck.isEnabled = false
            btnInstall.isEnabled = false
            pbDownload.visibility = View.VISIBLE
            pbDownload.progress = 0
            tvStatus.text = "Đang tải bản cập nhật v${info.versionName}... 0%"

            uiScope.launch {
                val dl = AppUpdateManager.downloadApk(this@MainActivity, info.apkUrl) { pct ->
                    mainHandler.post {
                        pbDownload.progress = pct
                        tvStatus.text = "Đang tải bản cập nhật v${info.versionName}... $pct%"
                    }
                }
                btnCheck.isEnabled = true
                dl.onSuccess { file ->
                    tvStatus.text = "Tải xong! Đang mở trình cài đặt Android..."
                    runCatching {
                        AppUpdateManager.launchApkInstaller(this@MainActivity, file)
                    }.onFailure { err ->
                        tvStatus.text = "Không mở được trình cài đặt: ${err.message}"
                        btnInstall.isEnabled = true
                    }
                }.onFailure { err ->
                    tvStatus.text = "Lỗi tải bản cập nhật: ${err.message}"
                    btnInstall.isEnabled = true
                }
            }
        }

        fun runCheckNow() {
            val url = etManifest.text.toString().trim()
            AppUpdateManager.setManifestUrl(this, url)
            btnCheck.isEnabled = false
            btnInstall.isEnabled = false
            tvStatus.text = "Đang kiểm tra phiên bản mới online..."
            uiScope.launch {
                val result = AppUpdateManager.checkForUpdate(this@MainActivity, url)
                btnCheck.isEnabled = true
                result.onSuccess { info ->
                    latestUpdateInfo = info
                    renderUpdateInfo(info)
                }.onFailure { err ->
                    tvStatus.text = "Chưa kiểm tra được bản mới:\n${err.message}"
                }
            }
        }

        renderUpdateInfo(pendingInfo)
        selectTab(initialTab)

        btnClose.setOnClickListener {
            persistTextInputs()
            dialog.dismiss()
            resetAutoFullscreen()
        }
        btnCheck.setOnClickListener {
            persistTextInputs()
            runCheckNow()
        }
        btnInstall.setOnClickListener {
            val info = pendingInfo
            if (info != null && info.hasUpdate) {
                runDownloadAndInstall(info)
            }
        }

        dialog.setOnDismissListener {
            persistTextInputs()
            resetAutoFullscreen()
        }
        dialog.show()

        if (autoDownloadIfAvailable && pendingInfo?.hasUpdate == true) {
            runDownloadAndInstall(pendingInfo!!)
        } else if (initialTab == "update" && pendingInfo == null) {
            runCheckNow()
        }
    }

    private fun triggerYoutubeSearch(rawQuery: String, immediate: Boolean = false) {
        searchJob?.cancel()
        searchJob = uiScope.launch {
            if (!immediate) delay(450)
            val trimmed = rawQuery.trim()
            val cleaned = if (trimmed.isBlank() || trimmed.equals("karaoke", ignoreCase = true)) {
                "karaoke viet nam hay nhat"
            } else {
                trimmed
            }
            isSearchingYoutube = true
            lastYoutubeQuery = trimmed
            if (activeTab == ActiveTab.YOUTUBE) renderCatalog()

            val results = resolver.searchYoutube(cleaned)
            isSearchingYoutube = false
            if (results.isNotEmpty()) {
                youtubeResults.clear()
                youtubeResults.addAll(results)
            } else if (activeTab == ActiveTab.YOUTUBE) {
                Toast.makeText(
                    this@MainActivity,
                    "Không tải được kết quả mới từ YouTube. Kiểm tra mạng trên TV Box.",
                    Toast.LENGTH_SHORT
                ).show()
            }
            if (activeTab == ActiveTab.YOUTUBE) renderCatalog()
        }
    }

    private fun playSong(song: KaraokeSong) {
        hideKeyboard()
        currentSong = song
        setPlayPauseUi(true)
        tvDuration.text = formatDuration(song.durationSec)
        if (song.mediaUrl.startsWith("http")) {
            stopYoutubeEmbedded()
            idlePosterContainer.visibility = View.GONE
            playerView.visibility = View.VISIBLE
            playerManager.playStream(song.mediaUrl)
        } else if (song.sourceType == SourceType.YOUTUBE && song.youtubeId.isNotBlank()) {
            // Thử server stream MP4/HLS trước; nếu không có, phát nhúng trực tiếp trong khung video của app
            uiScope.launch {
                val url = resolver.resolveYoutubeStreamUrl(song.youtubeId)
                if (currentSong?.id != song.id) return@launch
                if (url != null) {
                    stopYoutubeEmbedded()
                    idlePosterContainer.visibility = View.GONE
                    playerView.visibility = View.VISIBLE
                    playerManager.playStream(url)
                } else {
                    playYoutubeEmbedded(song)
                }
            }
        } else {
            stopYoutubeEmbedded()
            idlePosterContainer.visibility = View.VISIBLE
            updateIdlePosterImage()
            playerView.visibility = View.GONE
            setPlayPauseUi(false)
            Toast.makeText(
                this,
                "Bài này chưa có đường dẫn file phát trực tiếp.",
                Toast.LENGTH_SHORT
            ).show()
        }
    }

    private fun playNextSong() {
        if (queueSongs.isEmpty()) {
            // Hàng đợi trống: dừng phát và quay về ảnh Demo/Poster, không tự phát bài YouTube hay Server
            showIdlePosterState()
            Toast.makeText(
                this,
                "Hàng đợi trống — hiển thị ảnh Demo.",
                Toast.LENGTH_SHORT
            ).show()
            return
        }
        val next = queueSongs.removeAt(0)
        renderQueue()
        playSong(next)
    }

    private fun handleSongTap(song: KaraokeSong) {
        hideKeyboard()
        resetAutoFullscreen()
        if (currentSong == null || (song.sourceType == SourceType.YOUTUBE && !isYoutubeMode)) {
            playSong(song)
        } else {
            enqueueSong(song)
        }
    }

    private fun enqueueSong(song: KaraokeSong) {
        if (queueSongs.none { it.id == song.id }) {
            queueSongs.add(song)
            renderQueue()
            Toast.makeText(this, "Đã thêm: ${song.title}", Toast.LENGTH_SHORT).show()
        }
    }

    private fun showVocalOsd(text: String) {
        tvVocalOsd.text = text
        tvVocalOsd.visibility = View.VISIBLE
        mainHandler.removeCallbacks(hideVocalOsd)
        mainHandler.postDelayed(hideVocalOsd, 2500)
    }

    private fun showVolumeOsd(percent: Int) {
        pbVolumeOsd.progress = percent
        tvVolumeOsd.text = "$percent%"
        volumeOsd.visibility = View.VISIBLE
        mainHandler.removeCallbacks(hideVolumeOsd)
        mainHandler.postDelayed(hideVolumeOsd, 2200)
    }

    private fun resumePlaybackAfterReparent(wasPlaying: Boolean) {
        if (!wasPlaying) return
        val resume = Runnable {
            if (isYoutubeMode) {
                isYoutubePlaying = true
                setPlayPauseUi(true)
                evalYoutubeJs("if(ytPlayer && typeof ytPlayer.playVideo==='function'){ytPlayer.playVideo();}")
            } else if (!playerManager.player.isPlaying && currentSong != null) {
                playerManager.player.play()
                setPlayPauseUi(true)
            }
        }
        mainHandler.postDelayed(resume, 90L)
        mainHandler.postDelayed(resume, 320L)
    }

    private fun setFullscreen(full: Boolean) {
        if (isFullscreen == full) return
        val wasPlaying = if (isYoutubeMode) isYoutubePlaying else playerManager.player.isPlaying
        isFullscreen = full
        val movedViews = listOf<View>(
            playerView,
            youtubeWebView,
            idlePosterContainer,
            tvPlayerMessage,
            effectOverlay,
            playerTapShield
        )
        val lp = FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            ViewGroup.LayoutParams.MATCH_PARENT
        )
        if (full) {
            movedViews.forEach { miniPlayerSlot.removeView(it) }
            movedViews.forEach { fullscreenHost.addView(it, lp) }
            fullscreenHost.visibility = View.VISIBLE
            homeLayout.visibility = View.INVISIBLE
        } else {
            movedViews.forEach { fullscreenHost.removeView(it) }
            movedViews.forEachIndexed { idx, view ->
                miniPlayerSlot.addView(view, idx, lp)
            }
            fullscreenHost.visibility = View.GONE
            homeLayout.visibility = View.VISIBLE
            resetAutoFullscreen()
        }
        // Giữ video tiếp tục phát khi phóng to hoặc thoát về khung preview nhỏ
        resumePlaybackAfterReparent(wasPlaying)
    }

    private fun scheduleAutoFullscreen() {
        mainHandler.removeCallbacks(autoFullRunnable)
        mainHandler.postDelayed(autoFullRunnable, 15_000L)
    }

    private fun resetAutoFullscreen() {
        scheduleAutoFullscreen()
    }

    private fun renderCatalog() {
        if (activeTab == ActiveTab.EFFECTS) {
            rvCatalog.layoutManager = LinearLayoutManager(this)
            val effects = EffectType.entries
            rvCatalog.adapter = object : RecyclerView.Adapter<SimpleVH>() {
                override fun onCreateViewHolder(parent: ViewGroup, viewType: Int): SimpleVH {
                    val v = LayoutInflater.from(parent.context)
                        .inflate(R.layout.item_song_row, parent, false)
                    return SimpleVH(v)
                }
                override fun getItemCount(): Int = effects.size
                override fun onBindViewHolder(holder: SimpleVH, position: Int) {
                    val fx = effects[position]
                    holder.thumb.visibility = View.GONE
                    holder.title.text = fx.label
                    holder.artist.text = if (fx == activeEffect) "Đang bật" else "Chạm để áp dụng"
                    holder.duration.text = ""
                    holder.itemView.setOnClickListener {
                        hideKeyboard()
                        activeEffect = fx
                        effectOverlay.setEffect(fx)
                        renderCatalog()
                    }
                }
            }
            return
        }

        val query = etSearch.text.toString().replace("karaoke", "", ignoreCase = true).trim().lowercase()
        val list = when (activeTab) {
            ActiveTab.KARAOKE -> serverSongs.filter {
                query.isEmpty() || it.title.lowercase().contains(query) || it.artist.lowercase().contains(query)
            }
            ActiveTab.SOUNDCLOUD -> soundCloudSongs.filter {
                query.isEmpty() || it.title.lowercase().contains(query) || it.artist.lowercase().contains(query)
            }
            ActiveTab.YOUTUBE -> youtubeResults.toList()
            ActiveTab.EFFECTS -> emptyList()
        }

        if (list.isEmpty()) {
            rvCatalog.layoutManager = LinearLayoutManager(this)
            val emptyMessage = when {
                activeTab == ActiveTab.YOUTUBE && isSearchingYoutube -> "Đang tìm bài hát trên YouTube..."
                activeTab == ActiveTab.YOUTUBE -> "Chưa tìm thấy bài hát YouTube. Kiểm tra kết nối mạng trên Box."
                else -> "Không tìm thấy bài hát phù hợp."
            }
            rvCatalog.adapter = object : RecyclerView.Adapter<SimpleVH>() {
                override fun onCreateViewHolder(parent: ViewGroup, viewType: Int): SimpleVH {
                    val v = LayoutInflater.from(parent.context)
                        .inflate(R.layout.item_song_row, parent, false)
                    return SimpleVH(v)
                }
                override fun getItemCount(): Int = 1
                override fun onBindViewHolder(holder: SimpleVH, position: Int) {
                    holder.thumb.visibility = View.GONE
                    holder.title.text = emptyMessage
                    holder.artist.text = if (activeTab == ActiveTab.YOUTUBE) "Gõ tên bài hát vào ô tìm kiếm phía trên" else ""
                    holder.duration.text = ""
                    holder.itemView.setOnClickListener(null)
                    holder.itemView.setOnLongClickListener(null)
                }
            }
            return
        }

        if (activeTab == ActiveTab.YOUTUBE) {
            // Lưới 3 cột có ảnh thumbnail 16:9 giống giao diện web KaraokeBox
            rvCatalog.layoutManager = GridLayoutManager(this, 3)
            rvCatalog.adapter = object : RecyclerView.Adapter<CardVH>() {
                override fun onCreateViewHolder(parent: ViewGroup, viewType: Int): CardVH {
                    val v = LayoutInflater.from(parent.context)
                        .inflate(R.layout.item_song_card, parent, false)
                    return CardVH(v)
                }
                override fun getItemCount(): Int = list.size
                override fun onBindViewHolder(holder: CardVH, position: Int) {
                    val song = list[position]
                    holder.title.text = song.title
                    holder.artist.text = if (isSearchingYoutube && position == 0) {
                        "${song.artist} · Đang cập nhật..."
                    } else {
                        song.artist
                    }
                    holder.badge.text = formatDuration(song.durationSec)
                    val thumbUrl = if (song.youtubeId.isNotBlank()) {
                        ThumbnailLoader.youtubeThumbUrl(song.youtubeId)
                    } else {
                        null
                    }
                    ThumbnailLoader.load(holder.thumb, thumbUrl)
                    holder.itemView.setOnClickListener {
                        handleSongTap(song)
                    }
                    holder.itemView.setOnLongClickListener {
                        playSong(song)
                        true
                    }
                }
            }
            return
        }

        rvCatalog.layoutManager = LinearLayoutManager(this)
        rvCatalog.adapter = object : RecyclerView.Adapter<SimpleVH>() {
            override fun onCreateViewHolder(parent: ViewGroup, viewType: Int): SimpleVH {
                val v = LayoutInflater.from(parent.context)
                    .inflate(R.layout.item_song_row, parent, false)
                return SimpleVH(v)
            }
            override fun getItemCount(): Int = list.size
            override fun onBindViewHolder(holder: SimpleVH, position: Int) {
                val song = list[position]
                if (song.youtubeId.isNotBlank()) {
                    holder.thumb.visibility = View.VISIBLE
                    ThumbnailLoader.load(holder.thumb, ThumbnailLoader.youtubeThumbUrl(song.youtubeId))
                } else {
                    holder.thumb.visibility = View.GONE
                }
                holder.title.text = song.title
                holder.artist.text = song.artist
                holder.duration.text = formatDuration(song.durationSec)
                holder.itemView.setOnClickListener {
                    handleSongTap(song)
                }
                holder.itemView.setOnLongClickListener {
                    playSong(song)
                    true
                }
            }
        }
    }

    private fun renderQueue() {
        tvQueueHeader.text = "Bài phát tiếp theo (${queueSongs.size})"
        rvQueue.adapter = object : RecyclerView.Adapter<QueueVH>() {
            override fun onCreateViewHolder(parent: ViewGroup, viewType: Int): QueueVH {
                val v = LayoutInflater.from(parent.context)
                    .inflate(R.layout.item_queue_row, parent, false)
                return QueueVH(v)
            }
            override fun getItemCount(): Int = queueSongs.size
            override fun onBindViewHolder(holder: QueueVH, position: Int) {
                val song = queueSongs[position]
                val thumbUrl = if (song.youtubeId.isNotBlank()) {
                    ThumbnailLoader.youtubeThumbUrl(song.youtubeId)
                } else {
                    null
                }
                if (thumbUrl != null) {
                    holder.thumb.visibility = View.VISIBLE
                    ThumbnailLoader.load(holder.thumb, thumbUrl)
                } else {
                    holder.thumb.visibility = View.GONE
                }
                holder.title.text = song.title
                holder.artist.text = song.artist
                holder.btnPrioritize.visibility = if (position > 0) View.VISIBLE else View.GONE
                holder.body.setOnClickListener {
                    hideKeyboard()
                    queueSongs.removeAt(position)
                    renderQueue()
                    playSong(song)
                }
                holder.btnPrioritize.setOnClickListener {
                    hideKeyboard()
                    queueSongs.removeAt(position)
                    queueSongs.add(0, song)
                    renderQueue()
                }
                holder.btnRemove.setOnClickListener {
                    hideKeyboard()
                    queueSongs.removeAt(position)
                    renderQueue()
                }
            }
        }
    }

    private class SimpleVH(view: View) : RecyclerView.ViewHolder(view) {
        val thumb: ImageView = view.findViewById(R.id.imgSongThumb)
        val title: TextView = view.findViewById(R.id.tvSongTitle)
        val artist: TextView = view.findViewById(R.id.tvSongArtist)
        val duration: TextView = view.findViewById(R.id.tvSongDuration)
    }

    private class CardVH(view: View) : RecyclerView.ViewHolder(view) {
        val thumb: ImageView = view.findViewById(R.id.imgCardThumb)
        val badge: TextView = view.findViewById(R.id.tvCardBadge)
        val title: TextView = view.findViewById(R.id.tvCardTitle)
        val artist: TextView = view.findViewById(R.id.tvCardArtist)
    }

    private class QueueVH(view: View) : RecyclerView.ViewHolder(view) {
        val thumb: ImageView = view.findViewById(R.id.imgQueueThumb)
        val body: View = view.findViewById(R.id.queueItemBody)
        val title: TextView = view.findViewById(R.id.tvQueueTitle)
        val artist: TextView = view.findViewById(R.id.tvQueueArtist)
        val btnPrioritize: Button = view.findViewById(R.id.btnPrioritize)
        val btnRemove: Button = view.findViewById(R.id.btnRemove)
    }

    override fun onPause() {
        super.onPause()
        youtubeWebView.onPause()
    }

    override fun onResume() {
        super.onResume()
        youtubeWebView.onResume()
    }

    override fun onDestroy() {
        super.onDestroy()
        mainHandler.removeCallbacksAndMessages(null)
        autoSkipJob?.cancel()
        uiScope.cancel()
        youtubeWebView.destroy()
        playerManager.release()
    }
}
