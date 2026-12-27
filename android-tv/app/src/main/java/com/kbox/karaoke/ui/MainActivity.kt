package com.kbox.karaoke.ui

import android.annotation.SuppressLint
import android.content.Context
import android.graphics.Color
import android.graphics.Rect
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.text.Editable
import android.text.TextWatcher
import android.view.KeyEvent
import android.view.LayoutInflater
import android.view.MotionEvent
import android.view.View
import android.view.ViewGroup
import android.view.WindowManager
import android.view.inputmethod.EditorInfo
import android.view.inputmethod.InputMethodManager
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
import androidx.appcompat.app.AppCompatActivity
import androidx.media3.ui.PlayerView
import androidx.recyclerview.widget.GridLayoutManager
import androidx.recyclerview.widget.LinearLayoutManager
import androidx.recyclerview.widget.RecyclerView
import com.kbox.karaoke.R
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

class MainActivity : AppCompatActivity() {

    private enum class ActiveTab { KARAOKE, YOUTUBE, SOUNDCLOUD, EFFECTS }

    private val uiScope = CoroutineScope(SupervisorJob() + Dispatchers.Main)
    private val mainHandler = Handler(Looper.getMainLooper())
    private val resolver = StreamResolverClient()

    private lateinit var playerManager: KaraokePlayerManager
    private lateinit var playerView: PlayerView
    private lateinit var youtubeWebView: WebView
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
    private lateinit var rvCatalog: RecyclerView
    private lateinit var rvQueue: RecyclerView

    private var activeTab: ActiveTab = ActiveTab.KARAOKE
    private var isFullscreen: Boolean = false
    private var isYoutubeMode: Boolean = false
    private var isYoutubePlaying: Boolean = false
    private var isUserSeeking: Boolean = false
    private var youtubeVolumePercent: Int = 80
    private var youtubeCurrentSec: Int = 0
    private var youtubeDurationSec: Int = 0
    private var activeYoutubeId: String = ""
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
        rvCatalog = findViewById(R.id.rvCatalog)
        rvQueue = findViewById(R.id.rvQueue)

        setupYoutubeWebView()

        rvCatalog.layoutManager = LinearLayoutManager(this)
        rvQueue.layoutManager = LinearLayoutManager(this)

        queueSongs.addAll(serverSongs.take(3))
        renderQueue()
        renderCatalog()

        setupControls()
        hideKeyboard()
        mainHandler.post(progressRunnable)
        scheduleAutoFullscreen()
        triggerYoutubeSearch("", immediate = true)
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
        }
        youtubeWebView.addJavascriptInterface(YoutubeJsBridge(), "AndroidYT")
        youtubeWebView.webChromeClient = WebChromeClient()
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
        return """
            <!DOCTYPE html>
            <html>
            <head>
              <meta name="viewport" content="width=device-width,initial-scale=1.0,maximum-scale=1.0,user-scalable=no" />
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
                function onYouTubeIframeAPIReady() {
                  ytPlayer = new YT.Player('player', {
                    width: '100%',
                    height: '100%',
                    videoId: '$safeId',
                    playerVars: {
                      autoplay: 1,
                      controls: 0,
                      rel: 0,
                      playsinline: 1,
                      fs: 0,
                      iv_load_policy: 3,
                      disablekb: 1,
                      modestbranding: 1,
                      origin: 'https://www.youtube.com'
                    },
                    events: {
                      onReady: function(e) {
                        try {
                          e.target.setVolume($youtubeVolumePercent);
                          e.target.playVideo();
                        } catch (err) {}
                        if (window.AndroidYT) window.AndroidYT.onReady();
                        if (progressTimer) clearInterval(progressTimer);
                        progressTimer = setInterval(function() {
                          try {
                            if (ytPlayer && typeof ytPlayer.getCurrentTime === 'function') {
                              var cur = Math.floor(ytPlayer.getCurrentTime() || 0);
                              var dur = Math.floor(ytPlayer.getDuration() || 0);
                              if (window.AndroidYT) window.AndroidYT.onProgress(cur, dur);
                            }
                          } catch (err) {}
                        }, 500);
                      },
                      onStateChange: function(e) {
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
        youtubeCurrentSec = 0
        youtubeDurationSec = song.durationSec
        tvElapsed.text = "00:00"
        tvDuration.text = formatDuration(song.durationSec)
        seekBar.max = song.durationSec.coerceAtLeast(1)
        seekBar.progress = 0

        playerManager.player.pause()
        playerView.visibility = View.GONE
        tvPlayerMessage.visibility = View.GONE
        youtubeWebView.visibility = View.VISIBLE
        btnPlayPause.text = "Dừng"

        val html = buildYoutubePlayerHtml(song.youtubeId)
        youtubeWebView.loadDataWithBaseURL(
            "https://www.youtube.com",
            html,
            "text/html",
            "UTF-8",
            null
        )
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
                    btnPlayPause.text = "Dừng"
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
                        btnPlayPause.text = "Dừng"
                        tvPlayerMessage.visibility = View.GONE
                    }
                    2 -> { // PAUSED
                        isYoutubePlaying = false
                        btnPlayPause.text = "Phát"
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
                val msg = when (code) {
                    101, 150, 153 -> "Chủ kênh chặn phát nhúng video này."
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

    private fun hideKeyboard() {
        val imm = getSystemService(Context.INPUT_METHOD_SERVICE) as? InputMethodManager
        imm?.hideSoftInputFromWindow(etSearch.windowToken, 0)
        etSearch.clearFocus()
        etSearch.isCursorVisible = false
        homeLayout.requestFocus()
    }

    override fun dispatchTouchEvent(ev: MotionEvent): Boolean {
        if (ev.action == MotionEvent.ACTION_DOWN) {
            val focused = currentFocus
            if (focused === etSearch) {
                val outRect = Rect()
                etSearch.getGlobalVisibleRect(outRect)
                if (!outRect.contains(ev.rawX.toInt(), ev.rawY.toInt())) {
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
                mainHandler.removeCallbacks(autoFullRunnable)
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
            if (isYoutubeMode) {
                if (isYoutubePlaying) {
                    evalYoutubeJs("if(ytPlayer)ytPlayer.pauseVideo();")
                    isYoutubePlaying = false
                    btnPlayPause.text = "Phát"
                } else {
                    evalYoutubeJs("if(ytPlayer)ytPlayer.playVideo();")
                    isYoutubePlaying = true
                    btnPlayPause.text = "Dừng"
                }
            } else {
                val playing = playerManager.togglePlayPause()
                btnPlayPause.text = if (playing) "Dừng" else "Phát"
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
            if (isYoutubeMode) {
                evalYoutubeJs("if(ytPlayer){ytPlayer.seekTo(0,true);ytPlayer.playVideo();}")
                youtubeCurrentSec = 0
                isYoutubePlaying = true
            } else {
                playerManager.replay()
            }
            btnPlayPause.text = "Dừng"
        }
        btnVocal.setOnClickListener {
            hideKeyboard()
            resetAutoFullscreen()
            if (isYoutubeMode) {
                showVocalOsd("BEAT YOUTUBE")
            } else {
                val vocalOn = playerManager.toggleVocalTrack()
                btnVocal.text = if (vocalOn) "Lời T2" else "Beat T1"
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
        btnPlayPause.text = "Dừng"
        tvDuration.text = formatDuration(song.durationSec)
        if (song.mediaUrl.startsWith("http")) {
            stopYoutubeEmbedded()
            playerView.visibility = View.VISIBLE
            playerManager.playStream(song.mediaUrl)
        } else if (song.sourceType == SourceType.YOUTUBE && song.youtubeId.isNotBlank()) {
            // Thử server stream MP4/HLS trước; nếu không có, phát nhúng trực tiếp trong khung video của app
            uiScope.launch {
                val url = resolver.resolveYoutubeStreamUrl(song.youtubeId)
                if (url != null) {
                    stopYoutubeEmbedded()
                    playerView.visibility = View.VISIBLE
                    playerManager.playStream(url)
                } else {
                    playYoutubeEmbedded(song)
                }
            }
        } else {
            stopYoutubeEmbedded()
            playerView.visibility = View.VISIBLE
            Toast.makeText(
                this,
                "Bài này chưa có đường dẫn file phát trực tiếp.",
                Toast.LENGTH_SHORT
            ).show()
        }
    }

    private fun playNextSong() {
        if (queueSongs.isEmpty()) return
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

    private fun setFullscreen(full: Boolean) {
        if (isFullscreen == full) return
        isFullscreen = full
        val movedViews = listOf<View>(
            playerView,
            youtubeWebView,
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
