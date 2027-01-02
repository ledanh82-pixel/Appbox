package com.kbox.karaoke.ui

import android.annotation.SuppressLint
import android.content.Context
import android.content.Intent
import android.content.pm.ActivityInfo
import android.content.res.ColorStateList
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Color
import android.graphics.Rect
import android.graphics.drawable.GradientDrawable
import android.hardware.display.DisplayManager
import android.net.Uri
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.provider.Settings
import android.view.Display
import android.text.Editable
import android.text.InputType
import android.text.TextWatcher
import android.view.KeyEvent
import android.view.LayoutInflater
import android.view.MotionEvent
import android.view.View
import android.view.ViewGroup
import android.view.WindowManager
import android.view.animation.Animation
import android.view.animation.LinearInterpolator
import android.view.animation.TranslateAnimation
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
import android.widget.HorizontalScrollView
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.ProgressBar
import android.widget.SeekBar
import android.widget.TextView
import android.widget.Toast
import androidx.appcompat.app.AlertDialog
import androidx.appcompat.app.AppCompatActivity
import androidx.appcompat.widget.SwitchCompat
import androidx.core.widget.TextViewCompat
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
import com.kbox.karaoke.data.SmartSearchHelper
import com.kbox.karaoke.data.SourceType
import com.kbox.karaoke.data.StreamResolverClient
import com.kbox.karaoke.data.ThumbnailLoader
import com.kbox.karaoke.data.formatDuration
import com.kbox.karaoke.player.KaraokePlayerManager
import com.kbox.karaoke.server.KboxRemoteServer
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.net.HttpURLConnection
import java.net.Inet4Address
import java.net.NetworkInterface
import java.net.URL
import java.security.MessageDigest
import kotlin.random.Random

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
    private lateinit var llSearchSuggestionsScroll: HorizontalScrollView
    private lateinit var llSearchSuggestionsList: LinearLayout
    private lateinit var seekBar: SeekBar
    private lateinit var tvElapsed: TextView
    private lateinit var tvDuration: TextView
    private lateinit var tvVocalOsd: TextView
    private lateinit var volumeOsd: LinearLayout
    private lateinit var pbVolumeOsd: ProgressBar
    private lateinit var tvVolumeOsd: TextView
    private lateinit var tvQueueHeader: TextView
    private lateinit var btnPlayPause: Button
    private lateinit var btnNext: Button
    private lateinit var btnReplay: Button
    private lateinit var btnVocal: Button
    private lateinit var btnVolDown: Button
    private lateinit var btnVolUp: Button
    private lateinit var btnSettings: Button
    private lateinit var btnTabKaraoke: Button
    private lateinit var btnTabYoutube: Button
    private lateinit var btnTabSoundCloud: Button
    private lateinit var btnTabEffects: Button
    private lateinit var btnTabCustomFolder: Button
    private lateinit var scCoverContainer: FrameLayout
    private lateinit var ivScBg: ImageView
    private lateinit var ivScArt: ImageView
    private lateinit var tvScTitle: TextView
    private lateinit var tvScArtist: TextView
    private lateinit var greetingMarqueeBar: FrameLayout
    private lateinit var tvGreetingMarquee: OutlinedTextView
    private var isSettingsDialogOpen: Boolean = false
    private lateinit var tvQrCard: LinearLayout
    private lateinit var ivQrBitmap: ImageView
    private lateinit var tvQrRoomCode: TextView
    private lateinit var tvPausedBadge: LinearLayout
    private lateinit var tvPausedLabel: TextView
    private lateinit var tvLogoRow: LinearLayout
    private lateinit var tvSourceLogoBadge: LinearLayout
    private lateinit var ivSourceLogoIcon: ImageView
    private lateinit var tvSourceLogoLabel: TextView
    private lateinit var scoreOverlay: FrameLayout
    private lateinit var tvScoreValue: TextView
    private lateinit var tvScoreVerdict: TextView
    private lateinit var standbyOverlay: FrameLayout
    private lateinit var activationOverlay: FrameLayout
    private lateinit var tvActBadge: TextView
    private lateinit var tvActCode: TextView
    private lateinit var tvActStatus: TextView
    private lateinit var ivActQr: ImageView
    private lateinit var btnActRetry: Button
    private lateinit var btnActServer: Button
    private var isLicenseApproved: Boolean = false
    private val defaultLicenseServerUrl = "https://ais-pre-n2jr6daoquauww5jykkorl-225676139368.asia-east1.run.app"
    private val licensePollRunnable = object : Runnable {
        override fun run() {
            checkLicenseWithServer(isManual = false)
            mainHandler.postDelayed(this, 4500L)
        }
    }
    private lateinit var bootSplashOverlay: FrameLayout
    private lateinit var pbBootSplash: ProgressBar
    private lateinit var tvBootSplashStatus: TextView
    private lateinit var tvSplashVersion: TextView
    private lateinit var tvSplashUpdate: TextView
    private var displayManager: DisplayManager? = null
    private var tvPresentation: TvOutputPresentation? = null
    private val displayListener = object : DisplayManager.DisplayListener {
        override fun onDisplayAdded(displayId: Int) {
            mainHandler.post { syncExternalHdmiDisplay() }
        }
        override fun onDisplayRemoved(displayId: Int) {
            mainHandler.post { syncExternalHdmiDisplay() }
        }
        override fun onDisplayChanged(displayId: Int) {
            mainHandler.post { syncExternalHdmiDisplay() }
        }
    }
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
    private var scSearchJob: Job? = null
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

    private val soundCloudSongs = mutableListOf(
        KaraokeSong("sc-1", "Nonstop Việt Mix 2025", "DJ Thái Hoàng", SourceType.SOUNDCLOUD, "", "", 1840),
        KaraokeSong("sc-2", "Lofi Chill Đêm Khuya", "Khu Rừng Nhỏ", SourceType.SOUNDCLOUD, "", "", 1320),
        KaraokeSong("sc-3", "Mashup Acoustic Ballad Việt", "Grey D · Hoàng Dũng", SourceType.SOUNDCLOUD, "", "", 645),
        KaraokeSong("sc-4", "Bolero Lofi Nhẹ Nhàng", "Như Quỳnh · Lofi Edit", SourceType.SOUNDCLOUD, "", "", 425),
        KaraokeSong("sc-5", "Deep House Saigon Sunset", "DJ Hoaprox", SourceType.SOUNDCLOUD, "", "", 1485)
    )
    private val soundCloudLiveResults = mutableListOf<KaraokeSong>()
    private var isSearchingSoundCloud = false
    private var lastSoundCloudQuery = ""

    private val defaultYoutubeSongs = listOf(
        KaraokeSong(id = "yt-Zzn9-ATB9aU", title = "Nàng Thơ (Karaoke Tone Nam)", artist = "Hoàng Dũng", sourceType = SourceType.YOUTUBE, mediaUrl = "", youtubeId = "Zzn9-ATB9aU", durationSec = 254),
        KaraokeSong(id = "yt-aW7bzd8uwyQ", title = "Một Đêm Say (Acoustic Karaoke)", artist = "Thịnh Suy", sourceType = SourceType.YOUTUBE, mediaUrl = "", youtubeId = "aW7bzd8uwyQ", durationSec = 221),
        KaraokeSong(id = "yt-UCXao7aTDQM", title = "Tháng Tư Là Lời Nói Dối Của Em", artist = "Hà Anh Tuấn", sourceType = SourceType.YOUTUBE, mediaUrl = "", youtubeId = "UCXao7aTDQM", durationSec = 310),
        KaraokeSong(id = "yt-jPJNt1eTVNY", title = "Phía Sau Một Cô Gái (Beat Karaoke)", artist = "Soobin Hoàng Sơn", sourceType = SourceType.YOUTUBE, mediaUrl = "", youtubeId = "jPJNt1eTVNY", durationSec = 268),
        KaraokeSong(id = "yt-FN7ALfpGxiI", title = "Nơi Này Có Anh (Official MV)", artist = "Sơn Tùng M-TP", sourceType = SourceType.YOUTUBE, mediaUrl = "", youtubeId = "FN7ALfpGxiI", durationSec = 278),
        KaraokeSong(id = "yt-Y29OrOVJUKs", title = "Em Gái Mưa (Bản Ca Sĩ Hát)", artist = "Hương Tràm", sourceType = SourceType.YOUTUBE, mediaUrl = "", youtubeId = "Y29OrOVJUKs", durationSec = 312)
    )

    private val youtubeResults = defaultYoutubeSongs.toMutableList()
    private val karaokeLiveResults = mutableListOf<KaraokeSong>()
    private val resolvedKaraokeCache = mutableMapOf<String, KaraokeSong>()
    private val queueSongs = mutableListOf<KaraokeSong>()
    private var isSearchingYoutube = false
    private var lastYoutubeQuery = ""
    private var freshYoutubeQueryIndex = 0
    private var remoteServer: KboxRemoteServer? = null
    private var scoreRollJob: Job? = null

    private var rightClickCount = 0
    private var lastRightClickMs = 0L

    private val hideVocalOsd = Runnable { tvVocalOsd.visibility = View.GONE }
    private val hideVolumeOsd = Runnable {
        volumeOsd.visibility = View.GONE
        tvPresentation?.let {
            if (it.isShowing) it.volumeOsd.visibility = View.GONE
        }
    }
    private val hideScoreRunnable = Runnable {
        scoreRollJob?.cancel()
        if (::scoreOverlay.isInitialized) {
            scoreOverlay.visibility = View.GONE
        }
        tvPresentation?.let {
            if (it.isShowing) {
                it.scoreOverlay.visibility = View.GONE
            }
        }
    }
    private val autoOffEffectRunnable = Runnable {
        activeEffect = EffectType.NONE
        if (::effectOverlay.isInitialized) effectOverlay.setEffect(EffectType.NONE)
        if (activeTab == ActiveTab.EFFECTS) renderCatalog()
    }
    private fun parseHexColorSafe(raw: String, fallbackHex: String): Int {
        val clean = raw.trim()
        val withHash = if (clean.startsWith("#")) clean else "#$clean"
        return runCatching { Color.parseColor(withHash) }
            .getOrElse { Color.parseColor(fallbackHex) }
    }

    private val greetingCycleRunnable: Runnable = object : Runnable {
        override fun run() {
            if (isSettingsDialogOpen || !::greetingMarqueeBar.isInitialized) return
            val prefs = getPosterPrefs()
            val text = prefs.getString("greeting_text", "").orEmpty().trim()
            val pres = tvPresentation?.takeIf { it.isShowing }
            val activeBar = pres?.greetingBar ?: greetingMarqueeBar
            val activeTv = pres?.greetingMarquee ?: tvGreetingMarquee
            if (pres != null) {
                greetingMarqueeBar.visibility = View.GONE
                tvGreetingMarquee.clearAnimation()
            }
            if (text.isEmpty()) {
                activeBar.visibility = View.GONE
                return
            }
            val fgColor = parseHexColorSafe(
                prefs.getString("greeting_text_color", "#FCD34D").orEmpty(),
                "#FCD34D"
            )
            val strokeColor = parseHexColorSafe(
                prefs.getString("greeting_stroke_color", "#000000").orEmpty(),
                "#000000"
            )
            activeTv.setTextColor(fgColor)
            activeTv.strokeColor = strokeColor
            activeTv.text = text
            activeBar.visibility = View.VISIBLE
            activeBar.post {
                val parentWidth = activeBar.width.toFloat().coerceAtLeast(1f)
                val textWidth = activeTv.paint.measureText(text).coerceAtLeast(100f)
                val anim = TranslateAnimation(parentWidth, -textWidth, 0f, 0f).apply {
                    duration = 30_000L
                    interpolator = LinearInterpolator()
                    fillAfter = false
                    setAnimationListener(object : Animation.AnimationListener {
                        override fun onAnimationStart(animation: Animation?) = Unit
                        override fun onAnimationRepeat(animation: Animation?) = Unit
                        override fun onAnimationEnd(animation: Animation?) {
                            activeBar.visibility = View.GONE
                            if (!isSettingsDialogOpen) {
                                mainHandler.removeCallbacks(greetingCycleRunnable)
                                mainHandler.postDelayed(greetingCycleRunnable, 30_000L)
                            }
                        }
                    })
                }
                activeTv.clearAnimation()
                activeTv.startAnimation(anim)
            }
        }
    }
    private val autoFullRunnable = Runnable {
        // Khi có cả VGA và HDMI TV thì giữ VGA ở khung chọn bài, không tự phóng toàn màn hình
        if (tvPresentation?.isShowing == true) return@Runnable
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

        playerManager = KaraokePlayerManager(
            context = this,
            onSongEnded = { playNextSong(skipScoring = false) },
            onPlaybackError = { codeName ->
                mainHandler.post {
                    val msg = "Video có bản quyền hoặc lỗi phát ($codeName)."
                    tvPlayerMessage.text = if (queueSongs.isNotEmpty()) {
                        "$msg\nĐang tự động qua bài tiếp theo..."
                    } else {
                        "$msg\nHãy chọn bài karaoke khác trong danh sách."
                    }
                    tvPlayerMessage.visibility = View.VISIBLE
                    autoSkipJob?.cancel()
                    if (queueSongs.isNotEmpty()) {
                        autoSkipJob = uiScope.launch {
                            delay(1600)
                            playNextSong(skipScoring = true)
                        }
                    }
                }
            }
        )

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
        llSearchSuggestionsScroll = findViewById(R.id.llSearchSuggestionsScroll)
        llSearchSuggestionsList = findViewById(R.id.llSearchSuggestionsList)
        seekBar = findViewById(R.id.seekBar)
        tvElapsed = findViewById(R.id.tvElapsed)
        tvDuration = findViewById(R.id.tvDuration)
        tvVocalOsd = findViewById(R.id.tvVocalOsd)
        volumeOsd = findViewById(R.id.volumeOsd)
        pbVolumeOsd = findViewById(R.id.pbVolumeOsd)
        tvVolumeOsd = findViewById(R.id.tvVolumeOsd)
        tvQueueHeader = findViewById(R.id.tvQueueHeader)
        btnPlayPause = findViewById(R.id.btnPlayPause)
        btnNext = findViewById(R.id.btnNext)
        btnReplay = findViewById(R.id.btnReplay)
        btnVocal = findViewById(R.id.btnVocal)
        btnVolDown = findViewById(R.id.btnVolDown)
        btnVolUp = findViewById(R.id.btnVolUp)
        btnSettings = findViewById(R.id.btnSettings)
        btnTabKaraoke = findViewById(R.id.btnTabKaraoke)
        btnTabYoutube = findViewById(R.id.btnTabYoutube)
        btnTabSoundCloud = findViewById(R.id.btnTabSoundCloud)
        btnTabEffects = findViewById(R.id.btnTabEffects)
        btnTabCustomFolder = findViewById(R.id.btnTabCustomFolder)
        scCoverContainer = findViewById(R.id.scCoverContainer)
        ivScBg = findViewById(R.id.ivScBg)
        ivScArt = findViewById(R.id.ivScArt)
        tvScTitle = findViewById(R.id.tvScTitle)
        tvScArtist = findViewById(R.id.tvScArtist)
        greetingMarqueeBar = findViewById(R.id.greetingMarqueeBar)
        tvGreetingMarquee = findViewById(R.id.tvGreetingMarquee)
        tvQrCard = findViewById(R.id.tvQrCard)
        ivQrBitmap = findViewById(R.id.ivQrBitmap)
        tvQrRoomCode = findViewById(R.id.tvQrRoomCode)
        tvPausedBadge = findViewById(R.id.tvPausedBadge)
        tvPausedLabel = findViewById(R.id.tvPausedLabel)
        tvLogoRow = findViewById(R.id.tvLogoRow)
        tvSourceLogoBadge = findViewById(R.id.tvSourceLogoBadge)
        ivSourceLogoIcon = findViewById(R.id.ivSourceLogoIcon)
        tvSourceLogoLabel = findViewById(R.id.tvSourceLogoLabel)
        scoreOverlay = findViewById(R.id.scoreOverlay)
        tvScoreValue = findViewById(R.id.tvScoreValue)
        tvScoreVerdict = findViewById(R.id.tvScoreVerdict)
        standbyOverlay = findViewById(R.id.standbyOverlay)
        activationOverlay = findViewById(R.id.activationOverlay)
        tvActBadge = findViewById(R.id.tvActBadge)
        tvActCode = findViewById(R.id.tvActCode)
        tvActStatus = findViewById(R.id.tvActStatus)
        ivActQr = findViewById(R.id.ivActQr)
        btnActRetry = findViewById(R.id.btnActRetry)
        btnActServer = findViewById(R.id.btnActServer)
        btnActRetry.setOnClickListener { checkLicenseWithServer(isManual = true) }
        btnActServer.setOnClickListener { showLicenseServerDialog() }
        bootSplashOverlay = findViewById(R.id.bootSplashOverlay)
        pbBootSplash = findViewById(R.id.pbBootSplash)
        tvBootSplashStatus = findViewById(R.id.tvBootSplashStatus)
        tvSplashVersion = findViewById(R.id.tvSplashVersion)
        tvSplashUpdate = findViewById(R.id.tvSplashUpdate)
        rvCatalog = findViewById(R.id.rvCatalog)
        rvQueue = findViewById(R.id.rvQueue)
        customKeyboard = findViewById(R.id.customKeyboard)

        setupCustomKeyboard()
        setupYoutubeWebView()
        applySavedGeneralSettings()
        applyMainUiFromSettings()
        loadSavedPosterBitmap()

        rvCatalog.layoutManager = LinearLayoutManager(this)
        rvQueue.layoutManager = LinearLayoutManager(this)

        // Tự động phát hiện ngõ xuất hình kép (VGA chọn bài + HDMI TV). Nếu chỉ có HDMI thì chạy trên HDMI duy nhất.
        displayManager = getSystemService(Context.DISPLAY_SERVICE) as? DisplayManager
        displayManager?.registerDisplayListener(displayListener, mainHandler)
        syncExternalHdmiDisplay()

        // Khởi đầu hàng đợi trống và hiển thị ảnh Demo/Poster, không tự phát bài YouTube hay Server
        renderQueue()
        renderCatalog()
        showIdlePosterState()

        setupControls()
        hideKeyboard()
        mainHandler.post(progressRunnable)
        val prefsStartup = getPosterPrefs()
        freshYoutubeQueryIndex = (prefsStartup.getInt("fresh_yt_seed", -1) + 1).coerceAtLeast(0)
        prefsStartup.edit().putInt("fresh_yt_seed", freshYoutubeQueryIndex % 6).apply()
        initActivationGate()
        startTimedBootSplash()
        triggerYoutubeSearch("", immediate = true)
        triggerSoundCloudSearch("", immediate = true)
        checkForAppUpdateSilently()
        startRemoteControlServer()
    }

    private fun getLicenseServerUrl(): String {
        return getPosterPrefs().getString("license_server_url", defaultLicenseServerUrl)
            .orEmpty()
            .trim()
            .trimEnd('/')
            .ifBlank { defaultLicenseServerUrl }
    }

    private fun initActivationGate() {
        val prefs = getPosterPrefs()
        val cachedAllowed = prefs.getBoolean("license_approved_cached", false)
        val cachedExpiry = prefs.getLong("license_expires_at", 0L)
        val cachedCode = prefs.getString("license_code_cached", "").orEmpty()
        isLicenseApproved = cachedAllowed && (cachedExpiry <= 0L || cachedExpiry > System.currentTimeMillis())
        if (cachedCode.isNotBlank()) {
            tvActCode.text = if (cachedCode.length == 6) "${cachedCode.substring(0, 3)}  ${cachedCode.substring(3)}" else cachedCode
        }
        activationOverlay.visibility = if (isLicenseApproved) View.GONE else View.VISIBLE
        mainHandler.removeCallbacks(licensePollRunnable)
        mainHandler.post(licensePollRunnable)
    }

    private fun showLicenseServerDialog() {
        val input = EditText(this).apply {
            setText(getLicenseServerUrl())
            hint = "https://... hoặc http://192.168.1.10:3000"
            isSingleLine = true
        }
        val wrap = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(48, 24, 48, 12)
            addView(input)
        }
        AlertDialog.Builder(this)
            .setTitle("Cấu hình máy chủ cấp quyền KBOX")
            .setView(wrap)
            .setPositiveButton("Lưu") { _, _ ->
                val next = input.text.toString().trim().trimEnd('/')
                if (next.startsWith("http://") || next.startsWith("https://")) {
                    getPosterPrefs().edit().putString("license_server_url", next).apply()
                    checkLicenseWithServer(isManual = true)
                } else {
                    Toast.makeText(this, "URL phải bắt đầu bằng http:// hoặc https://", Toast.LENGTH_SHORT).show()
                }
            }
            .setNegativeButton("Đóng", null)
            .show()
    }

    private val firestoreDocRoot =
        "projects/gen-lang-client-0888749815/databases/ai-studio-karaokeboxstudio-1061ce96-fc5b-463e-83c4-b85fafd944fe/documents"
    private val firestoreBaseUrl = "https://firestore.googleapis.com/v1/$firestoreDocRoot"
    private val firestoreApiKey = "AIzaSyDtJgbR9tnhMc3ynR05O32Aw9xy03jwXgc"

    private fun normalizeFirestoreDocId(raw: String): String {
        val cleaned = raw.trim()
            .replace(Regex("[^a-zA-Z0-9_-]"), "-")
            .replace(Regex("-+"), "-")
            .trim('-')
            .take(80)
        return if (cleaned.length >= 4) cleaned else "box-${cleaned.ifEmpty { "device" }}".take(80)
    }

    private fun generateLocalSixDigitCode(): String {
        val num = 100000 + java.util.Random().nextInt(900000)
        return num.toString()
    }

    private fun formatSixDigitCode(code: String): String {
        return if (code.length == 6 && code.all { it.isDigit() }) {
            "${code.substring(0, 3)} ${code.substring(3)}"
        } else code
    }

    private fun readFsString(fields: JSONObject, key: String): String {
        return fields.optJSONObject(key)?.optString("stringValue", "").orEmpty()
    }

    private fun readFsInt(fields: JSONObject, key: String): Long {
        val obj = fields.optJSONObject(key) ?: return 0L
        val str = obj.optString("integerValue", "")
        return str.toLongOrNull() ?: obj.optLong("doubleValue", 0L)
    }

    private fun checkLicenseViaFirestore(
        docId: String,
        deviceName: String,
        lanIp: String,
        initialCode: String
    ): JSONObject? {
        val safeCode = initialCode.uppercase().replace(Regex("[^A-Z0-9]"), "").take(12)
            .let { if (it.length >= 4) it else generateLocalSixDigitCode() }
        val safeName = deviceName.trim().take(80).ifBlank { "KBOX Karaoke TV" }
        val safeLanIp = lanIp.trim().take(48)
        val encodedId = java.net.URLEncoder.encode(docId, "UTF-8")
        val getUrl = "$firestoreBaseUrl/licenses/$encodedId?key=$firestoreApiKey"

        val getConn = (URL(getUrl).openConnection() as HttpURLConnection).apply {
            requestMethod = "GET"
            connectTimeout = 6000
            readTimeout = 8000
        }
        val getResult: Pair<Int, String> = try {
            val code = getConn.responseCode
            val stream = if (code in 200..299) getConn.inputStream else getConn.errorStream
            val body = stream?.bufferedReader(Charsets.UTF_8)?.use { it.readText() }.orEmpty()
            code to body
        } finally {
            getConn.disconnect()
        }

        if (getResult.first == 200 && getResult.second.isNotBlank()) {
            val docObj = JSONObject(getResult.second)
            val fields = docObj.optJSONObject("fields") ?: return null
            val code = readFsString(fields, "code").ifBlank { safeCode }
            val rawStatus = readFsString(fields, "status").ifBlank { "pending" }
            val expiresAt = readFsInt(fields, "expiresAt")
            val effectiveStatus = if (rawStatus == "approved" && expiresAt > 0L && expiresAt <= System.currentTimeMillis()) {
                "expired"
            } else {
                rawStatus
            }
            val allowed = effectiveStatus == "approved"
            return JSONObject()
                .put("code", code)
                .put("displayCode", formatSixDigitCode(code))
                .put("status", effectiveStatus)
                .put("allowed", allowed)
                .put("expiresAt", if (expiresAt > 0L) expiresAt else JSONObject.NULL)
        }

        if (getResult.first != 404) {
            return JSONObject().put("_httpError", getResult.first)
        }

        val fields = JSONObject()
            .put("deviceId", JSONObject().put("stringValue", docId))
            .put("code", JSONObject().put("stringValue", safeCode))
            .put("deviceName", JSONObject().put("stringValue", safeName))
            .put("appVersion", JSONObject().put("stringValue", "3.68.9"))
            .put("platform", JSONObject().put("stringValue", "Android TV 7+"))
            .put("lanIp", JSONObject().put("stringValue", safeLanIp))
            .put("wanIp", JSONObject().put("stringValue", ""))
            .put("note", JSONObject().put("stringValue", ""))
            .put("status", JSONObject().put("stringValue", "pending"))
            .put("approvedAt", JSONObject().put("integerValue", "0"))
            .put("revokedAt", JSONObject().put("integerValue", "0"))
            .put("expiresAt", JSONObject().put("integerValue", "0"))

        val updateTransforms = org.json.JSONArray()
            .put(JSONObject().put("fieldPath", "createdAt").put("setToServerValue", "REQUEST_TIME"))
            .put(JSONObject().put("fieldPath", "updatedAt").put("setToServerValue", "REQUEST_TIME"))

        val writeObj = JSONObject()
            .put("update", JSONObject()
                .put("name", "$firestoreDocRoot/licenses/$docId")
                .put("fields", fields))
            .put("updateTransforms", updateTransforms)
            .put("currentDocument", JSONObject().put("exists", false))

        val commitPayload = JSONObject().put("writes", org.json.JSONArray().put(writeObj))
        val commitConn = (URL("$firestoreBaseUrl:commit?key=$firestoreApiKey").openConnection() as HttpURLConnection).apply {
            requestMethod = "POST"
            connectTimeout = 6000
            readTimeout = 8000
            doOutput = true
            setRequestProperty("Content-Type", "application/json; charset=utf-8")
        }
        val commitCode = try {
            commitConn.outputStream.use { it.write(commitPayload.toString().toByteArray(Charsets.UTF_8)) }
            commitConn.responseCode
        } finally {
            commitConn.disconnect()
        }

        if (commitCode !in 200..299) {
            return JSONObject().put("_httpError", commitCode)
        }

        return JSONObject()
            .put("code", safeCode)
            .put("displayCode", formatSixDigitCode(safeCode))
            .put("status", "pending")
            .put("allowed", false)
            .put("expiresAt", JSONObject.NULL)
    }

    private fun checkLicenseWithServer(isManual: Boolean) {
        val prefs = getPosterPrefs()
        val base = getLicenseServerUrl()
        val rawDeviceId = getOrCreateMacDeviceId()
        val docId = normalizeFirestoreDocId(rawDeviceId)
        val deviceName = prefs.getString("device_name", "KBOX Karaoke TV").orEmpty().ifBlank { "KBOX Karaoke TV" }
        var cachedCode = prefs.getString("license_code_cached", "").orEmpty()
        if (cachedCode.isBlank()) {
            cachedCode = generateLocalSixDigitCode()
            prefs.edit().putString("license_code_cached", cachedCode).apply()
        }
        tvActCode.text = formatSixDigitCode(cachedCode)
        val lanIp = runCatching { getLocalLanIp() }.getOrDefault("")
        val useCustomServer = base != defaultLicenseServerUrl && !base.contains("ais-pre-")

        uiScope.launch {
            if (isManual) tvActStatus.text = "Đang kiểm tra với cơ sở dữ liệu đám mây..."
            val respJson = withContext(Dispatchers.IO) {
                if (useCustomServer) {
                    runCatching {
                        val conn = (URL("$base/api/license/register").openConnection() as HttpURLConnection).apply {
                            requestMethod = "POST"
                            connectTimeout = 5000
                            readTimeout = 7000
                            doOutput = true
                            setRequestProperty("Content-Type", "application/json; charset=utf-8")
                        }
                        try {
                            val payload = JSONObject()
                                .put("deviceId", rawDeviceId)
                                .put("deviceName", deviceName)
                                .put("appVersion", "3.68.9")
                                .put("platform", "Android TV 7+")
                                .put("lanIp", lanIp)
                                .put("code", cachedCode)
                            conn.outputStream.use { it.write(payload.toString().toByteArray(Charsets.UTF_8)) }
                            if (conn.responseCode !in 200..299) null
                            else conn.inputStream.bufferedReader(Charsets.UTF_8).use { JSONObject(it.readText()) }
                        } finally {
                            conn.disconnect()
                        }
                    }.getOrNull() ?: runCatching {
                        checkLicenseViaFirestore(docId, deviceName, lanIp, cachedCode)
                    }.getOrNull()
                } else {
                    runCatching {
                        checkLicenseViaFirestore(docId, deviceName, lanIp, cachedCode)
                    }.getOrNull()
                }
            }
            if (respJson == null || respJson.has("_httpError")) {
                val errCode = respJson?.optInt("_httpError", 0) ?: 0
                tvActStatus.text = if (errCode > 0) {
                    "Chưa đồng bộ được đám mây (HTTP $errCode). Bấm Kiểm tra lại."
                } else {
                    "Chưa kết nối được Internet / Cloud Firestore."
                }
                return@launch
            }
            val code = respJson.optString("code").ifBlank { cachedCode }
            val displayCode = respJson.optString("displayCode", formatSixDigitCode(code))
            val status = respJson.optString("status", "pending")
            val allowed = respJson.optBoolean("allowed", false)
            val expiresAt = if (respJson.isNull("expiresAt")) 0L else respJson.optLong("expiresAt", 0L)

            prefs.edit()
                .putString("license_code_cached", code)
                .putBoolean("license_approved_cached", allowed)
                .putLong("license_expires_at", expiresAt)
                .apply()

            isLicenseApproved = allowed
            if (code.isNotBlank()) {
                tvActCode.text = displayCode
                val qrBmp = QrCodeGenerator.generateBitmap("$base/access?code=$code", 240)
                if (qrBmp != null) ivActQr.setImageBitmap(qrBmp)
            }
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
                    "expired" -> "Gói sử dụng đã hết hạn. Vui lòng gia hạn."
                    else -> "Đã đồng bộ đám mây · Đang chờ cấp quyền..."
                }
            }
        }
    }

    private fun startTimedBootSplash() {
        val prefs = getPosterPrefs()
        val delaySec = prefs.getInt("boot_delay_sec", 4).coerceIn(2, 60)
        val totalMs = delaySec * 1000L
        tvSplashVersion.text = "KBOX 3.68.9"
        val existingUpdate = latestUpdateInfo
        if (existingUpdate != null && existingUpdate.hasUpdate) {
            tvSplashUpdate.text = "(CẬP NHẬT ỨNG DỤNG ${existingUpdate.versionName})"
            tvSplashUpdate.visibility = View.VISIBLE
        } else {
            tvSplashUpdate.visibility = View.GONE
        }
        bootSplashOverlay.visibility = View.VISIBLE
        pbBootSplash.progress = 0

        val startAt = System.currentTimeMillis()
        val tickRunnable = object : Runnable {
            override fun run() {
                val elapsed = System.currentTimeMillis() - startAt
                val pct = ((elapsed * 100L) / totalMs).toInt().coerceIn(0, 100)
                val remSec = (((totalMs - elapsed) + 999L) / 1000L).coerceAtLeast(0L)
                pbBootSplash.progress = pct
                tvBootSplashStatus.text = if (remSec > 0) {
                    "Đang đồng bộ hệ thống · ${pct}% (${remSec}s)"
                } else {
                    "Hoàn tất truy cập dữ liệu!"
                }
                if (elapsed < totalMs) {
                    mainHandler.postDelayed(this, 100L)
                } else {
                    bootSplashOverlay.visibility = View.GONE
                    applyMainUiFromSettings()
                    resetAutoFullscreen()
                    if (lastYoutubeQuery.isBlank() && youtubeResults.isEmpty()) {
                        triggerYoutubeSearch("", immediate = true)
                    }
                }
            }
        }
        mainHandler.post(tickRunnable)
    }

    private fun getPosterPrefs() = getSharedPreferences("kbox_player_prefs", Context.MODE_PRIVATE)

    @SuppressLint("HardwareIds")
    private fun getOrCreateMacDeviceId(): String {
        val prefs = getPosterPrefs()
        val cached = prefs.getString("device_mac_id", "").orEmpty()
        if (cached.length == 17) return cached
        val androidId = runCatching {
            Settings.Secure.getString(contentResolver, Settings.Secure.ANDROID_ID)
        }.getOrNull().orEmpty().ifBlank { "KBOX-TV-BOX" }
        val hash = MessageDigest.getInstance("SHA-256").digest(androidId.toByteArray())
        val bytes = hash.take(6).mapIndexed { idx, b ->
            val v = b.toInt() and 0xFF
            if (idx == 0) (v and 0xFE) or 0x02 else v
        }
        val mac = bytes.joinToString(":") { "%02X".format(it) }
        prefs.edit().putString("device_mac_id", mac).apply()
        return mac
    }

    private fun getOrCreatePasscode(): String {
        val prefs = getPosterPrefs()
        val existing = prefs.getString("passcode_5", "").orEmpty()
        if (existing.length == 5 && existing.all { it.isDigit() }) return existing
        val generated = Random.nextInt(10000, 100000).toString()
        prefs.edit().putString("passcode_5", generated).apply()
        return generated
    }

    private fun getLocalLanIp(): String {
        return runCatching {
            val interfaces = NetworkInterface.getNetworkInterfaces() ?: return@runCatching "Chưa có LAN"
            for (nif in interfaces) {
                if (!nif.isUp || nif.isLoopback) continue
                for (addr in nif.inetAddresses) {
                    if (addr is Inet4Address && !addr.isLoopbackAddress) {
                        return@runCatching addr.hostAddress ?: continue
                    }
                }
            }
            "Chưa có LAN"
        }.getOrDefault("Chưa có LAN")
    }

    private suspend fun fetchWanIp(): String = withContext(Dispatchers.IO) {
        runCatching {
            val conn = (URL("https://api.ipify.org?format=json").openConnection() as HttpURLConnection).apply {
                connectTimeout = 4000
                readTimeout = 4000
            }
            conn.inputStream.bufferedReader().use { r ->
                JSONObject(r.readText()).optString("ip", "Không xác định")
            }
        }.getOrDefault("Mất kết nối")
    }

    private suspend fun diagnoseNetwork(): Pair<Boolean, String> = withContext(Dispatchers.IO) {
        val ok = runCatching {
            val conn = (URL("https://api.ipify.org?format=json").openConnection() as HttpURLConnection).apply {
                connectTimeout = 4000
                readTimeout = 4000
            }
            conn.responseCode in 200..299
        }.getOrDefault(false)
        if (ok) true to "Không có sự cố" else false to "Đang có sự cố về mạng"
    }

    private fun getWebViewVersionName(): String {
        return runCatching {
            val pkg = packageManager.getPackageInfo("com.google.android.webview", 0)
            pkg.versionName ?: "Không xác định"
        }.getOrElse {
            runCatching {
                val pkg = packageManager.getPackageInfo("com.android.webview", 0)
                pkg.versionName ?: "Không xác định"
            }.getOrDefault("System WebView")
        }
    }

    private fun applySavedGeneralSettings() {
        val prefs = getPosterPrefs()
        val orient = prefs.getString("touch_orientation", "landscape")
        requestedOrientation = if (orient == "portrait") {
            ActivityInfo.SCREEN_ORIENTATION_PORTRAIT
        } else {
            ActivityInfo.SCREEN_ORIENTATION_LANDSCAPE
        }
        val maxVolPct = prefs.getInt("max_volume_pct", 100).coerceIn(30, 100)
        val defVolPct = prefs.getInt("default_volume_pct", 20).coerceIn(0, 30).coerceAtMost(maxVolPct)
        youtubeVolumePercent = playerManager.setVolumePercent(defVolPct)
    }

    private fun applyMainUiFromSettings() {
        val prefs = getPosterPrefs()
        val lang = prefs.getString("app_language", "vi").orEmpty()
        val isEn = lang == "en"
        val isZh = lang == "zh"

        btnTabKaraoke.visibility = if (prefs.getBoolean("tab_karaoke_visible", true)) View.VISIBLE else View.GONE
        btnTabYoutube.visibility = if (prefs.getBoolean("tab_youtube_visible", true)) View.VISIBLE else View.GONE
        btnTabSoundCloud.visibility = if (prefs.getBoolean("tab_soundcloud_visible", true)) View.VISIBLE else View.GONE
        btnTabEffects.visibility = if (prefs.getBoolean("tab_effects_visible", true)) View.VISIBLE else View.GONE

        val customFolder = prefs.getString("custom_hdd_folder_name", "").orEmpty().trim()
        if (customFolder.isNotEmpty()) {
            btnTabCustomFolder.text = customFolder.uppercase()
            btnTabCustomFolder.visibility = View.VISIBLE
        } else {
            btnTabCustomFolder.visibility = View.GONE
        }

        btnTabKaraoke.text = when { isEn -> "KARAOKE"; isZh -> "卡拉OK"; else -> getString(R.string.tab_karaoke) }
        btnTabYoutube.text = when { isEn -> "YOUTUBE"; isZh -> "YOUTUBE"; else -> getString(R.string.tab_youtube) }
        btnTabSoundCloud.text = when { isEn -> "SOUNDCLOUD"; isZh -> "SOUNDCLOUD"; else -> getString(R.string.tab_soundcloud) }
        btnTabEffects.text = when { isEn -> "EFFECTS"; isZh -> "特效"; else -> getString(R.string.tab_effects) }
        btnNext.text = ""
        btnReplay.text = ""
        btnVolDown.text = ""
        btnVolUp.text = ""
        btnNext.contentDescription = when { isEn -> "Next"; isZh -> "切歌"; else -> "Qua bài" }
        btnReplay.contentDescription = when { isEn -> "Replay"; isZh -> "重唱"; else -> "Phát lại" }
        btnVolDown.contentDescription = when { isEn -> "Vol -"; isZh -> "音量-"; else -> "Giảm" }
        btnVolUp.contentDescription = when { isEn -> "Vol +"; isZh -> "音量+"; else -> "Tăng" }
        btnSettings.text = when {
            latestUpdateInfo?.hasUpdate == true && isEn -> "Settings •"
            latestUpdateInfo?.hasUpdate == true && isZh -> "设置 •"
            latestUpdateInfo?.hasUpdate == true -> "Cài đặt •"
            isEn -> "Settings"
            isZh -> "设置"
            else -> "Cài đặt"
        }
        updateSearchHintForActiveTab()
        updateTabSelectionUi()
        setPlayPauseUi(if (isYoutubeMode) isYoutubePlaying else playerManager.player.isPlaying)
        tvQueueHeader.text = when {
            isEn -> "Up next (${queueSongs.size})"
            isZh -> "待播列表 (${queueSongs.size})"
            else -> "Bài phát tiếp theo (${queueSongs.size})"
        }

        // TV QR / Passcode card (real ZXing scannable QR; defaults ON so QR appears right after install)
        val showQr = prefs.getBoolean("show_qr_on_tv", true)
        val reqPass = prefs.getBoolean("require_passcode", false)
        val pres = tvPresentation?.takeIf { it.isShowing }
        if (showQr || reqPass) {
            val code = getOrCreatePasscode()
            val mac = getOrCreateMacDeviceId()
            val shortMac = mac.takeLast(5).replace(":", "")
            val lanIp = getLocalLanIp()
            val qrPayload = "http://$lanIp:8765/remote?room=$mac&lan=$lanIp&port=8765${if (reqPass) "&code=$code" else ""}"
            val qrBmp = QrCodeGenerator.generateBitmap(qrPayload, 220)
            val text = if (reqPass) "PIN: $code · $shortMac" else "ID: $shortMac"
            if (pres != null) {
                tvQrCard.visibility = View.GONE
                if (qrBmp != null) pres.qrBitmap.setImageBitmap(qrBmp)
                pres.qrCode.text = text
                pres.qrCard.visibility = View.VISIBLE
            } else {
                if (qrBmp != null) ivQrBitmap.setImageBitmap(qrBmp)
                tvQrRoomCode.text = text
                tvQrCard.visibility = View.VISIBLE
            }
        } else {
            tvQrCard.visibility = View.GONE
            pres?.qrCard?.visibility = View.GONE
        }

        // Greeting marquee (30s right->left, repeats after 30s, starts after exiting Settings)
        mainHandler.removeCallbacks(greetingCycleRunnable)
        val greeting = prefs.getString("greeting_text", "").orEmpty().trim()
        if (greeting.isNotEmpty() && !isSettingsDialogOpen) {
            mainHandler.post(greetingCycleRunnable)
        } else {
            tvGreetingMarquee.clearAnimation()
            greetingMarqueeBar.visibility = View.GONE
            pres?.greetingMarquee?.clearAnimation()
            pres?.greetingBar?.visibility = View.GONE
        }
    }

    private fun getTvVideoViews(): List<View> = listOf(
        playerView,
        youtubeWebView,
        scCoverContainer,
        idlePosterContainer,
        tvPlayerMessage,
        effectOverlay
    )

    private fun detachFromParent(view: View) {
        (view.parent as? ViewGroup)?.removeView(view)
    }

    private fun syncExternalHdmiDisplay() {
        val dm = displayManager ?: return
        val externalDisplays = dm.getDisplays(DisplayManager.DISPLAY_CATEGORY_PRESENTATION)
            .filter { it.displayId != Display.DEFAULT_DISPLAY }
        val targetHdmi: Display? = externalDisplays.firstOrNull()

        if (targetHdmi == null) {
            // Không có ngõ VGA riêng -> chỉ có 1 màn hình HDMI duy nhất
            val oldPres = tvPresentation ?: return
            tvPresentation = null
            val wasPlaying = if (isYoutubeMode) isYoutubePlaying else playerManager.player.isPlaying
            val targetSlot = if (isFullscreen) fullscreenHost else miniPlayerSlot
            val lp = FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            )
            getTvVideoViews().forEach { v ->
                detachFromParent(v)
                targetSlot.addView(v, lp)
            }
            detachFromParent(playerTapShield)
            targetSlot.addView(playerTapShield, lp)
            runCatching { oldPres.dismiss() }
            resumePlaybackAfterReparent(wasPlaying)
            applyMainUiFromSettings()
            return
        }

        // Đã gắn ngõ HDMI TV -> giữ VGA làm khung chọn bài/cài đặt, tự xuất hình sang HDMI TV
        val existing = tvPresentation
        if (existing != null && existing.display.displayId == targetHdmi.displayId && existing.isShowing) {
            return
        }
        val wasPlaying = if (isYoutubeMode) isYoutubePlaying else playerManager.player.isPlaying
        val presentation = runCatching {
            TvOutputPresentation(this, targetHdmi).also { it.show() }
        }.getOrNull() ?: return
        tvPresentation = presentation

        // Đảm bảo khung VGA luôn hiển thị giao diện chọn bài & cài đặt
        if (isFullscreen) {
            isFullscreen = false
            fullscreenHost.visibility = View.GONE
            homeLayout.visibility = View.VISIBLE
        }

        val lp = FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            ViewGroup.LayoutParams.MATCH_PARENT
        )
        getTvVideoViews().forEach { v ->
            detachFromParent(v)
            presentation.videoSlot.addView(v, lp)
        }
        runCatching { existing?.dismiss() }
        resumePlaybackAfterReparent(wasPlaying)
        applyMainUiFromSettings()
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
        val lang = getPosterPrefs().getString("app_language", "vi").orEmpty()
        btnPlayPause.text = ""
        btnPlayPause.contentDescription = when {
            playing && lang == "en" -> "Pause"
            playing && lang == "zh" -> "暂停"
            playing -> "Dừng"
            lang == "en" -> "Play"
            lang == "zh" -> "播放"
            else -> "Phát"
        }
        val iconRes = if (playing) R.drawable.ic_pause else R.drawable.ic_play
        btnPlayPause.setCompoundDrawablesWithIntrinsicBounds(0, iconRes, 0, 0)
        val showPaused = currentSong != null && !playing
        val pausedText = when (lang) {
            "en" -> "PAUSED"
            "zh" -> "已暂停"
            else -> "TẠM DỪNG"
        }
        tvPausedLabel.text = pausedText
        val pres = tvPresentation?.takeIf { it.isShowing }
        pres?.pausedLabel?.text = pausedText
        if (pres != null) {
            tvPausedBadge.visibility = View.GONE
            pres.pausedBadge.visibility = if (showPaused) View.VISIBLE else View.GONE
        } else {
            tvPausedBadge.visibility = if (showPaused) View.VISIBLE else View.GONE
        }
        updateTvLogoLayer()
    }

    private fun updateTvLogoLayer() {
        val pres = tvPresentation?.takeIf { it.isShowing }
        val song = currentSong
        val (badgeColor, iconRes, labelText) = when (song?.sourceType) {
            SourceType.YOUTUBE -> Triple("#DC2626", R.drawable.ic_play, "YouTube")
            SourceType.SOUNDCLOUD -> Triple("#EA580C", R.drawable.ic_music, "SoundCloud")
            SourceType.SERVER -> Triple("#059669", R.drawable.ic_mic, "Karaoke")
            else -> Triple("#000000", 0, "")
        }

        fun applyBadge(badge: LinearLayout, icon: ImageView, label: TextView) {
            if (song == null || labelText.isEmpty()) {
                badge.visibility = View.GONE
            } else {
                val bg = android.graphics.drawable.GradientDrawable().apply {
                    shape = android.graphics.drawable.GradientDrawable.RECTANGLE
                    cornerRadius = 6f * resources.displayMetrics.density
                    setColor(Color.parseColor(badgeColor))
                    setStroke((1f * resources.displayMetrics.density).toInt().coerceAtLeast(1), 0x33FFFFFF)
                }
                badge.background = bg
                icon.setImageResource(iconRes)
                label.text = labelText
                badge.visibility = View.VISIBLE
            }
        }

        if (pres != null) {
            tvLogoRow.visibility = View.GONE
            pres.logoRow.visibility = View.VISIBLE
            applyBadge(pres.sourceLogoBadge, pres.sourceLogoIcon, pres.sourceLogoLabel)
        } else {
            tvLogoRow.visibility = View.VISIBLE
            applyBadge(tvSourceLogoBadge, ivSourceLogoIcon, tvSourceLogoLabel)
        }
    }

    private fun setVocalUi(vocalOn: Boolean) {
        btnVocal.text = ""
        btnVocal.contentDescription = if (vocalOn) "Lời T2" else "Beat T1"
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
        scCoverContainer.visibility = View.GONE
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

            override fun onPageFinished(view: WebView?, url: String?) {
                super.onPageFinished(view, url)
                val cleanJs = """
                    (function() {
                      var id = 'kbox-clean-yt-style';
                      if (!document.getElementById(id)) {
                        var s = document.createElement('style');
                        s.id = id;
                        s.textContent = '.ytp-watermark,.ytp-chrome-top,.ytp-chrome-bottom,.ytp-share-button,.ytp-watch-later-button,.ytp-youtube-button,.ytp-title-link,.ytp-pause-overlay,.ytp-endscreen-content,.ytp-ce-element,.ytp-copylink-button,.ytp-cards-button,.ytp-button[aria-label*="Share"],.ytp-button[aria-label*="Copy"],.ytp-button[aria-label*="Watch later"],a[href*="youtube.com"],a[href*="youtu.be"]{display:none!important;opacity:0!important;visibility:hidden!important;pointer-events:none!important;}';
                        (document.head || document.documentElement).appendChild(s);
                      }
                      if (!window.__kboxRightClickBound) {
                        window.__kboxRightClickBound = true;
                        document.addEventListener('contextmenu', function(e) {
                          e.preventDefault();
                          if (window.AndroidYT && typeof AndroidYT.onRightClick === 'function') {
                            AndroidYT.onRightClick();
                          }
                        }, true);
                      }
                    })();
                """.trimIndent()
                view?.evaluateJavascript(cleanJs, null)
            }
        }
    }

    private fun buildYoutubePlayerHtml(videoId: String): String {
        val safeId = videoId.filter { it.isLetterOrDigit() || it == '_' || it == '-' }
        val appOrigin = "https://$packageName"
        val quality = getPosterPrefs().getString("youtube_quality", "1080p").orEmpty()
        val vqParam = if (quality.equals("720p", ignoreCase = true)) "hd720" else "hd1080"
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
                  pointer-events: none;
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
                      vq: '$vqParam',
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
        youtubeWebView.scaleX = 1f
        youtubeWebView.scaleY = 1f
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
        val quality = getPosterPrefs().getString("youtube_quality", "1080p").orEmpty()
        val vqParam = if (quality.equals("720p", ignoreCase = true)) "hd720" else "hd1080"
        val url = "https://www.youtube-nocookie.com/embed/$safeId" +
            "?autoplay=1&controls=0&rel=0&playsinline=1&fs=0&cc_load_policy=0&cc_lang_pref=none&iv_load_policy=3&modestbranding=1&vq=$vqParam&origin=$appOrigin&widget_referrer=$appOrigin"
        youtubeWebView.scaleX = 1f
        youtubeWebView.scaleY = 1f
        youtubeWebView.loadUrl(url, headers)
    }

    private fun stopYoutubeEmbedded() {
        autoSkipJob?.cancel()
        isYoutubeMode = false
        isYoutubePlaying = false
        activeYoutubeId = ""
        youtubeWebView.scaleX = 1f
        youtubeWebView.scaleY = 1f
        tvPlayerMessage.visibility = View.GONE
        youtubeWebView.visibility = View.GONE
        scCoverContainer.visibility = View.GONE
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
        fun onRightClick() {
            mainHandler.post { handleRightClickForSettings() }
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
                    101, 150, 152, 153 -> "Video có bản quyền hoặc bị chặn phát nhúng (mã $code)."
                    100 -> "Video đã bị xóa hoặc ở chế độ riêng tư."
                    else -> "Không phát được video YouTube (mã $code)."
                }
                tvPlayerMessage.text = if (queueSongs.isNotEmpty()) {
                    "$msg\nĐang tự động qua bài tiếp theo..."
                } else {
                    "$msg\nHãy chọn bài karaoke khác trong danh sách."
                }
                tvPlayerMessage.visibility = View.VISIBLE
                autoSkipJob?.cancel()
                if (queueSongs.isNotEmpty()) {
                    autoSkipJob = uiScope.launch {
                        delay(1600)
                        if (isYoutubeMode) playNextSong(skipScoring = true)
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
                val q = etSearch.text.toString().trim()
                if (isSoundCloudUrl(q) && (activeTab == ActiveTab.SOUNDCLOUD || activeTab == ActiveTab.YOUTUBE)) {
                    submitSoundCloudUrl(q)
                } else {
                    when (activeTab) {
                        ActiveTab.YOUTUBE -> triggerYoutubeSearch(q, immediate = true)
                        ActiveTab.SOUNDCLOUD -> triggerSoundCloudSearch(q, immediate = true)
                        ActiveTab.KARAOKE -> triggerKaraokeSearch(q)
                        ActiveTab.EFFECTS -> Unit
                    }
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
        mainHandler.removeCallbacks(autoFullRunnable)
        val kbType = getPosterPrefs().getString("keyboard_theme", "karaoke").orEmpty()
        if (kbType == "android") {
            customKeyboard.visibility = View.GONE
            etSearch.showSoftInputOnFocus = true
            etSearch.isCursorVisible = true
            etSearch.requestFocus()
            val imm = getSystemService(Context.INPUT_METHOD_SERVICE) as? InputMethodManager
            imm?.showSoftInput(etSearch, InputMethodManager.SHOW_IMPLICIT)
            return
        }
        etSearch.showSoftInputOnFocus = false
        hideSystemImeOnly()
        etSearch.isCursorVisible = true
        customKeyboard.refreshTheme()
        customKeyboard.visibility = View.VISIBLE
    }

    private fun getActiveSearchLang(): String {
        val kbCode = if (::customKeyboard.isInitialized) customKeyboard.getCurrentLanguage().code else "vi"
        val appLang = getPosterPrefs().getString("app_language", "vi").orEmpty().ifBlank { "vi" }
        return if (kbCode == "handwrite") appLang else kbCode
    }

    private fun hideSearchSuggestions() {
        if (::llSearchSuggestionsScroll.isInitialized) {
            llSearchSuggestionsScroll.visibility = View.GONE
        }
    }

    private fun updateSearchSuggestions(rawQuery: String) {
        if (!::llSearchSuggestionsScroll.isInitialized || !::llSearchSuggestionsList.isInitialized) return
        if (activeTab == ActiveTab.EFFECTS || isSoundCloudUrl(rawQuery)) {
            hideSearchSuggestions()
            return
        }
        val lang = getActiveSearchLang()
        val combinedSearch = getPosterPrefs().getBoolean("combined_search", false)
        val pool = if (combinedSearch) {
            serverSongs + youtubeResults + soundCloudLiveResults + soundCloudSongs
        } else {
            when (activeTab) {
                ActiveTab.KARAOKE -> karaokeLiveResults + serverSongs
                ActiveTab.YOUTUBE -> youtubeResults + defaultYoutubeSongs
                ActiveTab.SOUNDCLOUD -> soundCloudLiveResults + soundCloudSongs
                ActiveTab.EFFECTS -> emptyList()
            }
        }
        val items = SmartSearchHelper.buildSuggestions(
            songs = pool,
            rawQuery = rawQuery,
            lang = lang,
            stripKaraokePrefixOnSelect = activeTab == ActiveTab.SOUNDCLOUD,
            maxItems = 6
        )
        if (items.isEmpty() || !etSearch.hasFocus()) {
            hideSearchSuggestions()
            return
        }

        val dp = resources.displayMetrics.density
        // Match exact horizontal width of the search box (exclude Cài đặt button width)
        val lp = llSearchSuggestionsScroll.layoutParams as? FrameLayout.LayoutParams
        if (lp != null && ::btnSettings.isInitialized && btnSettings.width > 0) {
            lp.marginEnd = btnSettings.width + (8 * dp).toInt()
            llSearchSuggestionsScroll.layoutParams = lp
        }

        llSearchSuggestionsList.removeAllViews()
        for (item in items) {
            val chipBg = GradientDrawable().apply {
                setColor(Color.parseColor(if (item.isCorrection) "#E6221A0E" else "#EE0B0E14"))
                cornerRadius = 8 * dp
                setStroke(
                    (1 * dp).toInt(),
                    Color.parseColor(if (item.isCorrection) "#99FBBF24" else "#38FFFFFF")
                )
            }
            val tvChip = TextView(this).apply {
                text = if (item.isCorrection) "✦ ${item.label}" else item.label
                textSize = 11.5f
                setTypeface(null, android.graphics.Typeface.BOLD)
                setTextColor(Color.parseColor(if (item.isCorrection) "#FCD34D" else "#FFFFFF"))
                maxLines = 1
                ellipsize = android.text.TextUtils.TruncateAt.END
                maxWidth = (170 * dp).toInt()
                minWidth = (96 * dp).toInt()
                gravity = android.view.Gravity.CENTER_VERTICAL
                background = chipBg
                setPadding((10 * dp).toInt(), (7 * dp).toInt(), (10 * dp).toInt(), (7 * dp).toInt())
                isClickable = true
                isFocusable = true
                layoutParams = LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.WRAP_CONTENT,
                    LinearLayout.LayoutParams.WRAP_CONTENT
                ).apply {
                    marginEnd = (6 * dp).toInt()
                }
            }
            tvChip.setOnClickListener {
                etSearch.setText(item.query)
                etSearch.setSelection(item.query.length)
                hideSearchSuggestions()
                hideKeyboard()
                when (activeTab) {
                    ActiveTab.YOUTUBE -> triggerYoutubeSearch(item.query, immediate = true)
                    ActiveTab.SOUNDCLOUD -> triggerSoundCloudSearch(item.query, immediate = true)
                    ActiveTab.KARAOKE -> triggerKaraokeSearch(item.query)
                    ActiveTab.EFFECTS -> Unit
                }
            }
            llSearchSuggestionsList.addView(tvChip)
        }
        llSearchSuggestionsScroll.visibility = View.VISIBLE
    }

    private fun hideKeyboard() {
        hideSystemImeOnly()
        hideSearchSuggestions()
        if (::customKeyboard.isInitialized) {
            customKeyboard.visibility = View.GONE
        }
        etSearch.clearFocus()
        etSearch.isCursorVisible = false
        homeLayout.requestFocus()
    }

    private fun handleRightClickForSettings() {
        val now = System.currentTimeMillis()
        if (now - lastRightClickMs > 2500L) {
            rightClickCount = 0
        }
        lastRightClickMs = now
        rightClickCount++
        if (rightClickCount >= 4) {
            rightClickCount = 0
            if (!isSettingsDialogOpen) {
                showSettingsUpdateDialog(false)
            }
        }
    }

    override fun dispatchGenericMotionEvent(ev: MotionEvent): Boolean {
        if (ev.action == MotionEvent.ACTION_BUTTON_PRESS &&
            (ev.actionButton == MotionEvent.BUTTON_SECONDARY || (ev.buttonState and MotionEvent.BUTTON_SECONDARY) != 0)
        ) {
            handleRightClickForSettings()
            return true
        }
        return super.dispatchGenericMotionEvent(ev)
    }

    override fun dispatchTouchEvent(ev: MotionEvent): Boolean {
        if (ev.action == MotionEvent.ACTION_DOWN) {
            if ((ev.buttonState and MotionEvent.BUTTON_SECONDARY) != 0) {
                handleRightClickForSettings()
                return true
            }
            val kbVisible = ::customKeyboard.isInitialized && customKeyboard.visibility == View.VISIBLE
            val sugVisible = ::llSearchSuggestionsScroll.isInitialized && llSearchSuggestionsScroll.visibility == View.VISIBLE
            if (kbVisible || sugVisible || currentFocus === etSearch) {
                val x = ev.rawX.toInt()
                val y = ev.rawY.toInt()
                val searchRect = Rect()
                val kbRect = Rect()
                val sugRect = Rect()
                etSearch.getGlobalVisibleRect(searchRect)
                val inKb = if (kbVisible) {
                    customKeyboard.getGlobalVisibleRect(kbRect) && kbRect.contains(x, y)
                } else {
                    false
                }
                val inSug = if (sugVisible) {
                    llSearchSuggestionsScroll.getGlobalVisibleRect(sugRect) && sugRect.contains(x, y)
                } else {
                    false
                }
                if (!searchRect.contains(x, y) && !inKb && !inSug) {
                    hideKeyboard()
                }
            }
        }
        return super.dispatchTouchEvent(ev)
    }

    private fun updateSearchHintForActiveTab() {
        val lang = getPosterPrefs().getString("app_language", "vi").orEmpty()
        val isEn = lang == "en"
        val isZh = lang == "zh"
        etSearch.hint = when {
            activeTab == ActiveTab.EFFECTS && isEn -> "Search effects..."
            activeTab == ActiveTab.EFFECTS && isZh -> "搜索特效..."
            activeTab == ActiveTab.EFFECTS -> "Tìm kiếm hiệu ứng..."
            activeTab == ActiveTab.SOUNDCLOUD && isEn -> "Search songs or artists on SoundCloud..."
            activeTab == ActiveTab.SOUNDCLOUD && isZh -> "搜索 SoundCloud 歌曲或歌手..."
            activeTab == ActiveTab.SOUNDCLOUD -> "Tìm bài hát, ca sĩ trên SoundCloud..."
            isEn -> "Search songs..."
            isZh -> "搜索歌曲..."
            else -> getString(R.string.search_hint)
        }
    }

    private fun parseSafeTabColor(hex: String?, fallback: String): Int =
        runCatching { Color.parseColor(hex?.takeIf { it.isNotBlank() } ?: fallback) }
            .getOrDefault(Color.parseColor(fallback))

    private fun withAlphaColor(baseColor: Int, alpha: Int): Int =
        Color.argb(alpha.coerceIn(0, 255), Color.red(baseColor), Color.green(baseColor), Color.blue(baseColor))

    private fun updateTabSelectionUi() {
        if (!::btnTabKaraoke.isInitialized) return
        val prefs = getPosterPrefs()
        val kColor = parseSafeTabColor(prefs.getString("tab_color_karaoke", "#F59E0B"), "#F59E0B")
        val yColor = parseSafeTabColor(prefs.getString("tab_color_youtube", "#EF4444"), "#EF4444")
        val sColor = parseSafeTabColor(prefs.getString("tab_color_soundcloud", "#F97316"), "#F97316")
        val eColor = parseSafeTabColor(prefs.getString("tab_color_effects", "#A855F7"), "#A855F7")

        fun styleTab(btn: Button, selected: Boolean, accentColor: Int) {
            val gd = GradientDrawable().apply {
                shape = GradientDrawable.RECTANGLE
                cornerRadius = 10f
                setColor(withAlphaColor(accentColor, if (selected) 52 else 22))
                if (selected) setStroke(3, accentColor)
                else setStroke(1, withAlphaColor(accentColor, 65))
            }
            btn.background = gd
            btn.setTextColor(Color.WHITE)
            TextViewCompat.setCompoundDrawableTintList(btn, ColorStateList.valueOf(accentColor))
        }
        styleTab(btnTabKaraoke, activeTab == ActiveTab.KARAOKE, kColor)
        styleTab(btnTabYoutube, activeTab == ActiveTab.YOUTUBE, yColor)
        styleTab(btnTabSoundCloud, activeTab == ActiveTab.SOUNDCLOUD, sColor)
        styleTab(btnTabEffects, activeTab == ActiveTab.EFFECTS, eColor)
    }

    private fun setupControls() {
        btnTabKaraoke.setOnClickListener {
            hideKeyboard()
            resetAutoFullscreen()
            activeTab = ActiveTab.KARAOKE
            etSearch.setText("KARAOKE ")
            etSearch.setSelection(etSearch.text.length)
            hideSearchSuggestions()
            updateSearchHintForActiveTab()
            updateTabSelectionUi()
            renderCatalog()
        }
        btnTabYoutube.setOnClickListener {
            hideKeyboard()
            resetAutoFullscreen()
            activeTab = ActiveTab.YOUTUBE
            etSearch.setText("KARAOKE ")
            etSearch.setSelection(etSearch.text.length)
            hideSearchSuggestions()
            updateSearchHintForActiveTab()
            updateTabSelectionUi()
            renderCatalog()
            triggerYoutubeSearch("KARAOKE ", immediate = true)
        }
        btnTabSoundCloud.setOnClickListener {
            hideKeyboard()
            resetAutoFullscreen()
            activeTab = ActiveTab.SOUNDCLOUD
            etSearch.setText("")
            hideSearchSuggestions()
            updateSearchHintForActiveTab()
            updateTabSelectionUi()
            renderCatalog()
            triggerSoundCloudSearch("", immediate = true)
        }
        btnTabEffects.setOnClickListener {
            hideKeyboard()
            resetAutoFullscreen()
            activeTab = ActiveTab.EFFECTS
            etSearch.setText("")
            hideSearchSuggestions()
            updateSearchHintForActiveTab()
            updateTabSelectionUi()
            renderCatalog()
        }
        btnTabCustomFolder.setOnClickListener {
            hideKeyboard()
            resetAutoFullscreen()
            activeTab = ActiveTab.KARAOKE
            val hddPath = getPosterPrefs().getString("hdd_path", "ADBOX.COM.VN").orEmpty().ifBlank { "ADBOX.COM.VN" }
            val exists = File(hddPath).exists()
            Toast.makeText(
                this,
                if (exists) "Đang mở thư mục ổ cứng: $hddPath" else "Chưa có thư mục ổ cứng ($hddPath)",
                Toast.LENGTH_SHORT
            ).show()
            renderCatalog()
        }
        standbyOverlay.setOnClickListener {
            standbyOverlay.visibility = View.GONE
            resetAutoFullscreen()
        }

        btnSettings.setOnClickListener {
            hideKeyboard()
            mainHandler.removeCallbacks(autoFullRunnable)
            showSettingsUpdateDialog(autoDownloadIfAvailable = false, initialTab = "general")
        }

        // Luôn hiện nút X: ở mục SoundCloud xóa sạch không gắn lại KARAOKE; mục khác giữ hành vi thông minh
        findViewById<Button>(R.id.btnClearSearch).setOnClickListener {
            resetAutoFullscreen()
            if (activeTab == ActiveTab.SOUNDCLOUD || activeTab == ActiveTab.EFFECTS) {
                etSearch.setText("")
                if (activeTab == ActiveTab.SOUNDCLOUD) {
                    triggerSoundCloudSearch("", immediate = true)
                }
                return@setOnClickListener
            }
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
                updateSearchSuggestions(etSearch.text.toString())
            } else {
                hideSearchSuggestions()
                resetAutoFullscreen()
            }
        }

        etSearch.setOnEditorActionListener { _, actionId, event ->
            val isEnter = event != null && event.keyCode == KeyEvent.KEYCODE_ENTER && event.action == KeyEvent.ACTION_DOWN
            if (actionId == EditorInfo.IME_ACTION_SEARCH || isEnter) {
                val rawQ = etSearch.text.toString().trim()
                val corr = SmartSearchHelper.autoCorrectQuery(rawQ, getActiveSearchLang())
                val q = if (corr.didCorrect && !isSoundCloudUrl(rawQ)) corr.corrected else rawQ
                if (corr.didCorrect && !isSoundCloudUrl(rawQ)) {
                    etSearch.setText(q)
                    etSearch.setSelection(q.length)
                }
                if (isSoundCloudUrl(q) && (activeTab == ActiveTab.SOUNDCLOUD || activeTab == ActiveTab.YOUTUBE)) {
                    submitSoundCloudUrl(q)
                } else {
                    when (activeTab) {
                        ActiveTab.YOUTUBE -> triggerYoutubeSearch(q, immediate = true)
                        ActiveTab.SOUNDCLOUD -> triggerSoundCloudSearch(q, immediate = true)
                        ActiveTab.KARAOKE -> renderCatalog()
                        ActiveTab.EFFECTS -> Unit
                    }
                }
                hideSearchSuggestions()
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
                val text = s?.toString().orEmpty()
                if (isSoundCloudUrl(text)) {
                    hideSearchSuggestions()
                    return
                }
                updateSearchSuggestions(text)
                when (activeTab) {
                    ActiveTab.YOUTUBE -> {
                        renderCatalog()
                        triggerYoutubeSearch(text)
                    }
                    ActiveTab.SOUNDCLOUD -> {
                        renderCatalog()
                        triggerSoundCloudSearch(text)
                    }
                    ActiveTab.KARAOKE -> renderCatalog()
                    ActiveTab.EFFECTS -> Unit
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
                val lang = getPosterPrefs().getString("app_language", "vi").orEmpty()
                val base = when (lang) {
                    "en" -> "Settings"
                    "zh" -> "设置"
                    else -> "Cài đặt"
                }
                if (info.hasUpdate) {
                    btnSettings.text = "$base •"
                    if (::tvSplashUpdate.isInitialized) {
                        tvSplashUpdate.text = "(CẬP NHẬT ỨNG DỤNG ${info.versionName})"
                        tvSplashUpdate.visibility = View.VISIBLE
                    }
                } else {
                    btnSettings.text = base
                    if (::tvSplashUpdate.isInitialized) {
                        tvSplashUpdate.visibility = View.GONE
                    }
                }
            }
        }
    }

    private fun showSettingsUpdateDialog(
        autoDownloadIfAvailable: Boolean,
        initialTab: String = "general"
    ) {
        isSettingsDialogOpen = true
        mainHandler.removeCallbacks(autoFullRunnable)
        mainHandler.removeCallbacks(greetingCycleRunnable)
        if (::tvGreetingMarquee.isInitialized) tvGreetingMarquee.clearAnimation()
        if (::greetingMarqueeBar.isInitialized) greetingMarqueeBar.visibility = View.GONE
        val prefs = getPosterPrefs()
        val dialogView = LayoutInflater.from(this).inflate(R.layout.dialog_settings_update, null)

        val btnClose = dialogView.findViewById<Button>(R.id.btnCloseUpdateDialog)
        val btnTabGeneral = dialogView.findViewById<Button>(R.id.btnSettingsTabGeneral)
        val btnTabLibrary = dialogView.findViewById<Button>(R.id.btnSettingsTabLibrary)
        val btnTabYoutube = dialogView.findViewById<Button>(R.id.btnSettingsTabYoutube)
        val btnTabAdvanced = dialogView.findViewById<Button>(R.id.btnSettingsTabAdvanced)
        val btnTabRemote = dialogView.findViewById<Button>(R.id.btnSettingsTabRemote)

        val panelGeneral = dialogView.findViewById<View>(R.id.panelSettingsGeneral)
        val panelLibrary = dialogView.findViewById<View>(R.id.panelSettingsLibrary)
        val panelYoutube = dialogView.findViewById<View>(R.id.panelSettingsYoutube)
        val panelAdvanced = dialogView.findViewById<View>(R.id.panelSettingsAdvanced)
        val panelRemote = dialogView.findViewById<View>(R.id.panelSettingsRemote)

        // 2. Cài đặt chung
        val tvDeviceId = dialogView.findViewById<TextView>(R.id.tvDeviceId)
        val tvCurrent = dialogView.findViewById<TextView>(R.id.tvCurrentVersion)
        val tvStatus = dialogView.findViewById<TextView>(R.id.tvUpdateStatus)
        val pbDownload = dialogView.findViewById<ProgressBar>(R.id.pbUpdateDownload)
        val btnCheck = dialogView.findViewById<Button>(R.id.btnCheckUpdateNow)
        val btnInstall = dialogView.findViewById<Button>(R.id.btnInstallUpdateNow)
        val etGreetingText = dialogView.findViewById<EditText>(R.id.etGreetingText)
        val etGreetingTextColor = dialogView.findViewById<EditText>(R.id.etGreetingTextColor)
        val etGreetingStrokeColor = dialogView.findViewById<EditText>(R.id.etGreetingStrokeColor)
        val fgSwatches = listOf(
            R.id.btnGreetTextWhite to "#FFFFFF",
            R.id.btnGreetTextYellow to "#FCD34D",
            R.id.btnGreetTextRed to "#EF4444",
            R.id.btnGreetTextCyan to "#22D3EE",
            R.id.btnGreetTextGreen to "#4ADE80",
            R.id.btnGreetTextPink to "#F472B6"
        )
        val strokeSwatches = listOf(
            R.id.btnGreetStrokeBlack to "#000000",
            R.id.btnGreetStrokeWhite to "#FFFFFF",
            R.id.btnGreetStrokeRed to "#7F1D1D",
            R.id.btnGreetStrokeBlue to "#1E3A8A",
            R.id.btnGreetStrokeGreen to "#064E3B",
            R.id.btnGreetStrokeAmber to "#B45309"
        )
        val tvLanIp = dialogView.findViewById<TextView>(R.id.tvLanIp)
        val tvWanIp = dialogView.findViewById<TextView>(R.id.tvWanIp)
        val tvDiagResult = dialogView.findViewById<TextView>(R.id.tvDiagResult)
        val btnDiagnoseNetwork = dialogView.findViewById<Button>(R.id.btnDiagnoseNetwork)
        val btnLangVi = dialogView.findViewById<Button>(R.id.btnLangVi)
        val btnLangEn = dialogView.findViewById<Button>(R.id.btnLangEn)
        val btnLangZh = dialogView.findViewById<Button>(R.id.btnLangZh)
        val swScoring = dialogView.findViewById<SwitchCompat>(R.id.swScoring)
        val swDisallowPrioritize = dialogView.findViewById<SwitchCompat>(R.id.swDisallowPrioritize)
        val swShowQrOnTv = dialogView.findViewById<SwitchCompat>(R.id.swShowQrOnTv)
        val swCombinedSearch = dialogView.findViewById<SwitchCompat>(R.id.swCombinedSearch)

        // 3. Thư viện nhạc
        val tvHddStatus = dialogView.findViewById<TextView>(R.id.tvHddStatus)
        val etHddPath = dialogView.findViewById<EditText>(R.id.etHddPath)
        val etCustomFolderName = dialogView.findViewById<EditText>(R.id.etCustomFolderName)
        val btnSaveCustomFolder = dialogView.findViewById<Button>(R.id.btnSaveCustomFolder)
        val etPoster = dialogView.findViewById<EditText>(R.id.etPosterUrl)

        // 4. Cài đặt YouTube
        val btnYoutubeLogin = dialogView.findViewById<Button>(R.id.btnYoutubeLogin)
        val tvWebViewVersion = dialogView.findViewById<TextView>(R.id.tvWebViewVersion)
        val btnCheckWebViewUpdate = dialogView.findViewById<Button>(R.id.btnCheckWebViewUpdate)
        val btnYtQuality720 = dialogView.findViewById<Button>(R.id.btnYtQuality720)
        val btnYtQuality1080 = dialogView.findViewById<Button>(R.id.btnYtQuality1080)

        // 5. Cài đặt nâng cao
        val btnKbKaraoke = dialogView.findViewById<Button>(R.id.btnKbKaraoke)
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
        val btnLinkWifi = dialogView.findViewById<Button>(R.id.btnLinkWifi)
        val btnWifiAuto = dialogView.findViewById<Button>(R.id.btnWifiAuto)
        val btnWifiAlwaysOn = dialogView.findViewById<Button>(R.id.btnWifiAlwaysOn)
        val btnWifiManual = dialogView.findViewById<Button>(R.id.btnWifiManual)
        val btnOpenHotspotSettings = dialogView.findViewById<Button>(R.id.btnOpenHotspotSettings)
        val etDeviceName = dialogView.findViewById<EditText>(R.id.etDeviceName)
        val etWifiPassword = dialogView.findViewById<EditText>(R.id.etWifiPassword)
        val btnToggleWifiPassword = dialogView.findViewById<Button>(R.id.btnToggleWifiPassword)

        // 6. Hỗ trợ từ xa, 7. Android, 8. Thoát
        val ivRemoteQrBitmap = dialogView.findViewById<ImageView>(R.id.ivRemoteQrBitmap)
        val tvRemoteConfigCode = dialogView.findViewById<TextView>(R.id.tvRemoteConfigCode)
        val btnGenerateQrRestart = dialogView.findViewById<Button>(R.id.btnGenerateQrRestart)
        val btnOpenAndroidSettings = dialogView.findViewById<Button>(R.id.btnOpenAndroidSettings)
        val btnStandbyBox = dialogView.findViewById<Button>(R.id.btnStandbyBox)
        val btnExitToLauncher = dialogView.findViewById<Button>(R.id.btnExitToLauncher)
        val etManifest = dialogView.findViewById<EditText>(R.id.etManifestUrl)

        fun styleToggleBtn(btn: Button, active: Boolean) {
            btn.setBackgroundResource(if (active) R.drawable.bg_btn_accent else R.drawable.bg_btn_dark)
            btn.setTextColor(if (active) Color.WHITE else Color.parseColor("#94A3B8"))
        }

        val tabMap = listOf(
            Triple("general", btnTabGeneral, panelGeneral),
            Triple("library", btnTabLibrary, panelLibrary),
            Triple("youtube", btnTabYoutube, panelYoutube),
            Triple("advanced", btnTabAdvanced, panelAdvanced),
            Triple("remote", btnTabRemote, panelRemote)
        )

        fun selectTab(tab: String) {
            val resolved = if (tab == "update") "general" else tab
            tabMap.forEach { (key, btn, panel) ->
                val active = key == resolved
                panel.visibility = if (active) View.VISIBLE else View.GONE
                styleToggleBtn(btn, active)
            }
        }
        tabMap.forEach { (key, btn, _) ->
            btn.setOnClickListener { selectTab(key) }
        }

        // --- 2. CÀI ĐẶT CHUNG ---
        val deviceMac = getOrCreateMacDeviceId()
        tvDeviceId.text = deviceMac
        tvCurrent.text = "Phiên bản hiện tại: KBOX 3.68.9 (v${BuildConfig.VERSION_NAME})"
        etManifest.setText(AppUpdateManager.getManifestUrl(this))

        etGreetingText.setText(prefs.getString("greeting_text", "").orEmpty())
        etGreetingTextColor.setText(prefs.getString("greeting_text_color", "#FCD34D").orEmpty().ifBlank { "#FCD34D" })
        etGreetingStrokeColor.setText(prefs.getString("greeting_stroke_color", "#000000").orEmpty().ifBlank { "#000000" })
        fgSwatches.forEach { (id, hex) ->
            dialogView.findViewById<Button>(id).setOnClickListener {
                etGreetingTextColor.setText(hex)
                prefs.edit().putString("greeting_text_color", hex).apply()
            }
        }
        strokeSwatches.forEach { (id, hex) ->
            dialogView.findViewById<Button>(id).setOnClickListener {
                etGreetingStrokeColor.setText(hex)
                prefs.edit().putString("greeting_stroke_color", hex).apply()
            }
        }
        tvLanIp.text = "IP LAN: ${getLocalLanIp()}"
        tvWanIp.text = "IP WAN: Đang lấy..."
        uiScope.launch {
            val wan = fetchWanIp()
            tvWanIp.text = "IP WAN: $wan"
        }
        btnDiagnoseNetwork.setOnClickListener {
            tvDiagResult.setTextColor(Color.parseColor("#CBD5E1"))
            tvDiagResult.text = "Đang chẩn đoán mạng..."
            uiScope.launch {
                val (ok, msg) = diagnoseNetwork()
                tvDiagResult.setTextColor(Color.parseColor(if (ok) "#6EE7B7" else "#FDA4AF"))
                tvDiagResult.text = msg
            }
        }

        var lang = prefs.getString("app_language", "vi").orEmpty()
        fun applyDialogLanguage(code: String) {
            val en = code == "en"
            val zh = code == "zh"
            btnClose.text = when { en -> "1. Exit Settings"; zh -> "1. 退出设置"; else -> "1. Thoát cài đặt" }
            btnTabGeneral.text = when { en -> "2. General"; zh -> "2. 通用设置"; else -> "2. Cài đặt chung" }
            btnTabLibrary.text = when { en -> "3. Music Library"; zh -> "3. 音乐库"; else -> "3. Thư viện nhạc" }
            btnTabYoutube.text = when { en -> "4. YouTube Settings"; zh -> "4. YouTube设置"; else -> "4. Cài đặt YouTube" }
            btnTabAdvanced.text = when { en -> "5. Advanced"; zh -> "5. 高级设置"; else -> "5. Cài đặt nâng cao" }
            btnTabRemote.text = when { en -> "6. Remote Support"; zh -> "6. 远程支持"; else -> "6. Hỗ trợ từ xa" }
            btnOpenAndroidSettings.text = when { en -> "Android Settings"; zh -> "Android设置"; else -> "Cài đặt Android" }
            btnStandbyBox.text = when { en -> "Power Off (Standby)"; zh -> "关机（待机）"; else -> "Tắt máy (Standby)" }
            btnExitToLauncher.text = when { en -> "Exit App"; zh -> "退出应用"; else -> "Thoát ứng dụng" }
            btnGenerateQrRestart.text = when {
                en -> "End remote session & restart"
                zh -> "结束远程控制并重启"
                else -> "Kết thúc điều khiển & khởi động lại"
            }
            btnDiagnoseNetwork.text = when { en -> "Diagnostics"; zh -> "网络诊断"; else -> "Chẩn đoán mạng" }
            btnCheck.text = when { en -> "Check"; zh -> "检查"; else -> "Kiểm tra" }
        }
        fun refreshLangBtns() {
            styleToggleBtn(btnLangVi, lang != "en" && lang != "zh")
            styleToggleBtn(btnLangEn, lang == "en")
            styleToggleBtn(btnLangZh, lang == "zh")
            applyDialogLanguage(lang)
        }
        refreshLangBtns()
        btnLangVi.setOnClickListener {
            lang = "vi"; prefs.edit().putString("app_language", lang).apply()
            refreshLangBtns(); applyMainUiFromSettings()
        }
        btnLangEn.setOnClickListener {
            lang = "en"; prefs.edit().putString("app_language", lang).apply()
            refreshLangBtns(); applyMainUiFromSettings()
        }
        btnLangZh.setOnClickListener {
            lang = "zh"; prefs.edit().putString("app_language", lang).apply()
            refreshLangBtns(); applyMainUiFromSettings()
        }

        swScoring.isChecked = prefs.getBoolean("scoring_enabled", false)
        swScoring.setOnCheckedChangeListener { _, checked ->
            prefs.edit().putBoolean("scoring_enabled", checked).apply()
        }
        swDisallowPrioritize.isChecked = prefs.getBoolean("disallow_prioritize", false)
        swDisallowPrioritize.setOnCheckedChangeListener { _, checked ->
            prefs.edit().putBoolean("disallow_prioritize", checked).apply()
            renderQueue()
        }
        swShowQrOnTv.isChecked = prefs.getBoolean("show_qr_on_tv", true)
        swShowQrOnTv.setOnCheckedChangeListener { _, checked ->
            prefs.edit().putBoolean("show_qr_on_tv", checked).apply()
            applyMainUiFromSettings()
        }
        swCombinedSearch.isChecked = prefs.getBoolean("combined_search", false)
        swCombinedSearch.setOnCheckedChangeListener { _, checked ->
            prefs.edit().putBoolean("combined_search", checked).apply()
            renderCatalog()
        }

        // --- 3. THƯ VIỆN NHẠC ---
        val savedHddPath = prefs.getString("hdd_path", "ADBOX.COM.VN").orEmpty().ifBlank { "ADBOX.COM.VN" }
        etHddPath.setText(savedHddPath)
        fun refreshHddStatus(path: String) {
            val clean = path.trim().ifBlank { "ADBOX.COM.VN" }
            val exists = File(clean).exists()
            tvHddStatus.text = if (exists) {
                "Đã kết nối ổ cứng: $clean (.mp4 → .yt)"
            } else {
                "Chưa có thư mục ổ cứng"
            }
            tvHddStatus.setTextColor(Color.parseColor(if (exists) "#6EE7B7" else "#FCD34D"))
        }
        refreshHddStatus(savedHddPath)
        etCustomFolderName.setText(prefs.getString("custom_hdd_folder_name", "").orEmpty())
        btnSaveCustomFolder.setOnClickListener {
            val folderName = etCustomFolderName.text.toString().trim()
            val hddPath = etHddPath.text.toString().trim().ifBlank { "ADBOX.COM.VN" }
            prefs.edit()
                .putString("hdd_path", hddPath)
                .putString("custom_hdd_folder_name", folderName)
                .apply()
            refreshHddStatus(hddPath)
            applyMainUiFromSettings()
            Toast.makeText(
                this,
                if (folderName.isNotEmpty()) "Đã thêm thư mục ngoài màn hình: $folderName" else "Đã ẩn thư mục tùy chỉnh.",
                Toast.LENGTH_SHORT
            ).show()
        }
        etPoster.setText(prefs.getString("poster_url", "").orEmpty())

        // --- 4. CÀI ĐẶT YOUTUBE ---
        tvWebViewVersion.text = "Phiên bản WebView: ${getWebViewVersionName()}"
        btnYoutubeLogin.setOnClickListener {
            runCatching {
                startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("https://accounts.google.com/ServiceLogin?service=youtube")))
            }.onFailure {
                Toast.makeText(this, "Không mở được trang đăng nhập Google trên thiết bị.", Toast.LENGTH_SHORT).show()
            }
        }
        btnCheckWebViewUpdate.setOnClickListener {
            runCatching {
                startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("market://details?id=com.google.android.webview")))
            }.onFailure {
                runCatching {
                    startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("https://play.google.com/store/apps/details?id=com.google.android.webview")))
                }.onFailure {
                    Toast.makeText(this, "Không mở được cửa hàng cập nhật WebView.", Toast.LENGTH_SHORT).show()
                }
            }
        }
        var ytQuality = prefs.getString("youtube_quality", "1080p").orEmpty()
        fun refreshYtQualityBtns() {
            styleToggleBtn(btnYtQuality720, ytQuality.equals("720p", ignoreCase = true))
            styleToggleBtn(btnYtQuality1080, !ytQuality.equals("720p", ignoreCase = true))
        }
        refreshYtQualityBtns()
        btnYtQuality720.setOnClickListener {
            ytQuality = "720p"; prefs.edit().putString("youtube_quality", ytQuality).apply()
            refreshYtQualityBtns()
        }
        btnYtQuality1080.setOnClickListener {
            ytQuality = "1080p"; prefs.edit().putString("youtube_quality", ytQuality).apply()
            refreshYtQualityBtns()
        }

        // --- 5. CÀI ĐẶT NÂNG CAO ---
        var kbTheme = prefs.getString("keyboard_theme", "karaoke").orEmpty()
        fun refreshKbButtons() {
            styleToggleBtn(btnKbKaraoke, kbTheme != "android" && kbTheme != "gboard")
            styleToggleBtn(btnKbAndroid, kbTheme == "android")
            styleToggleBtn(btnKbGboard, kbTheme == "gboard")
        }
        refreshKbButtons()
        btnKbKaraoke.setOnClickListener {
            kbTheme = "karaoke"; prefs.edit().putString("keyboard_theme", kbTheme).apply()
            customKeyboard.refreshTheme(); refreshKbButtons()
        }
        btnKbAndroid.setOnClickListener {
            kbTheme = "android"; prefs.edit().putString("keyboard_theme", kbTheme).apply()
            refreshKbButtons()
        }
        btnKbGboard.setOnClickListener {
            kbTheme = "gboard"; prefs.edit().putString("keyboard_theme", kbTheme).apply()
            customKeyboard.refreshTheme(); refreshKbButtons()
        }

        var orient = prefs.getString("touch_orientation", "landscape").orEmpty()
        fun refreshOrientButtons() {
            styleToggleBtn(btnOrientLandscape, orient != "portrait")
            styleToggleBtn(btnOrientPortrait, orient == "portrait")
        }
        refreshOrientButtons()
        btnOrientLandscape.setOnClickListener {
            orient = "landscape"; prefs.edit().putString("touch_orientation", orient).apply()
            requestedOrientation = ActivityInfo.SCREEN_ORIENTATION_LANDSCAPE; refreshOrientButtons()
        }
        btnOrientPortrait.setOnClickListener {
            orient = "portrait"; prefs.edit().putString("touch_orientation", orient).apply()
            requestedOrientation = ActivityInfo.SCREEN_ORIENTATION_PORTRAIT; refreshOrientButtons()
        }

        swAutoStartBoot.isChecked = prefs.getBoolean("auto_start_on_boot", false)
        swAutoStartBoot.setOnCheckedChangeListener { _, checked ->
            prefs.edit().putBoolean("auto_start_on_boot", checked).apply()
        }

        val bootDelay = prefs.getInt("boot_delay_sec", 5).coerceIn(0, 60)
        sbBootDelay.progress = bootDelay
        tvBootDelayValue.text = "${bootDelay}s"
        sbBootDelay.setOnSeekBarChangeListener(object : SeekBar.OnSeekBarChangeListener {
            override fun onProgressChanged(sb: SeekBar?, progress: Int, fromUser: Boolean) {
                tvBootDelayValue.text = "${progress}s"
                if (fromUser) prefs.edit().putInt("boot_delay_sec", progress).apply()
            }
            override fun onStartTrackingTouch(sb: SeekBar?) = Unit
            override fun onStopTrackingTouch(sb: SeekBar?) = Unit
        })

        var defVolPct = prefs.getInt("default_volume_pct", 20).coerceIn(0, 30)
        var maxVolPct = prefs.getInt("max_volume_pct", 100).coerceIn(30, 100)
        fun refreshVolumeLabels() {
            sbDefaultVolume.progress = defVolPct
            tvDefaultVolumeValue.text = "$defVolPct%"
            sbMaxVolume.progress = (maxVolPct - 30).coerceIn(0, 70)
            tvMaxVolumeValue.text = "$maxVolPct%"
        }
        refreshVolumeLabels()
        sbDefaultVolume.setOnSeekBarChangeListener(object : SeekBar.OnSeekBarChangeListener {
            override fun onProgressChanged(sb: SeekBar?, progress: Int, fromUser: Boolean) {
                if (!fromUser) return
                defVolPct = progress.coerceIn(0, 30)
                tvDefaultVolumeValue.text = "$defVolPct%"
                prefs.edit().putInt("default_volume_pct", defVolPct).apply()
                youtubeVolumePercent = playerManager.setVolumePercent(defVolPct)
                if (isYoutubeMode) evalYoutubeJs("if(ytPlayer)ytPlayer.setVolume($defVolPct);")
            }
            override fun onStartTrackingTouch(sb: SeekBar?) = Unit
            override fun onStopTrackingTouch(sb: SeekBar?) = Unit
        })
        sbMaxVolume.setOnSeekBarChangeListener(object : SeekBar.OnSeekBarChangeListener {
            override fun onProgressChanged(sb: SeekBar?, progress: Int, fromUser: Boolean) {
                if (!fromUser) return
                maxVolPct = (30 + progress).coerceIn(30, 100)
                tvMaxVolumeValue.text = "$maxVolPct%"
                prefs.edit().putInt("max_volume_pct", maxVolPct).apply()
            }
            override fun onStartTrackingTouch(sb: SeekBar?) = Unit
            override fun onStopTrackingTouch(sb: SeekBar?) = Unit
        })

        etRoomControlIp.setText(prefs.getString("room_control_ip", "").orEmpty())

        val reqPasscode = prefs.getBoolean("require_passcode", false)
        val passcode = getOrCreatePasscode()
        swRequirePasscode.isChecked = reqPasscode
        tvPasscodeState.text = if (reqPasscode) "Yêu cầu passcode 5 số: $passcode" else "Yêu cầu passcode 5 số: Đang tắt"
        swRequirePasscode.setOnCheckedChangeListener { _, checked ->
            val code = getOrCreatePasscode()
            tvPasscodeState.text = if (checked) "Yêu cầu passcode 5 số: $code" else "Yêu cầu passcode 5 số: Đang tắt"
            prefs.edit().putBoolean("require_passcode", checked).apply()
            applyMainUiFromSettings()
        }

        var linkMode = prefs.getString("link_mode", "wifi_lan_hotspot").orEmpty()
        fun refreshLinkButtons() {
            styleToggleBtn(btnLinkAll, linkMode != "hotspot" && linkMode != "wifi")
            styleToggleBtn(btnLinkHotspot, linkMode == "hotspot")
            styleToggleBtn(btnLinkWifi, linkMode == "wifi")
        }
        refreshLinkButtons()
        btnLinkAll.setOnClickListener {
            linkMode = "wifi_lan_hotspot"; prefs.edit().putString("link_mode", linkMode).apply(); refreshLinkButtons()
        }
        btnLinkHotspot.setOnClickListener {
            linkMode = "hotspot"; prefs.edit().putString("link_mode", linkMode).apply(); refreshLinkButtons()
        }
        btnLinkWifi.setOnClickListener {
            linkMode = "wifi"; prefs.edit().putString("link_mode", linkMode).apply(); refreshLinkButtons()
        }

        var wifiMode = prefs.getString("wifi_hotspot_mode", "auto").orEmpty()
        fun refreshWifiButtons() {
            styleToggleBtn(btnWifiAuto, wifiMode != "always_on" && wifiMode != "manual")
            styleToggleBtn(btnWifiAlwaysOn, wifiMode == "always_on")
            styleToggleBtn(btnWifiManual, wifiMode == "manual")
        }
        refreshWifiButtons()
        btnWifiAuto.setOnClickListener {
            wifiMode = "auto"; prefs.edit().putString("wifi_hotspot_mode", wifiMode).apply(); refreshWifiButtons()
        }
        btnWifiAlwaysOn.setOnClickListener {
            wifiMode = "always_on"; prefs.edit().putString("wifi_hotspot_mode", wifiMode).apply(); refreshWifiButtons()
        }
        btnWifiManual.setOnClickListener {
            wifiMode = "manual"; prefs.edit().putString("wifi_hotspot_mode", wifiMode).apply(); refreshWifiButtons()
        }
        btnOpenHotspotSettings.setOnClickListener {
            runCatching { startActivity(Intent(Settings.ACTION_WIRELESS_SETTINGS)) }
                .onFailure { Toast.makeText(this, "Không mở được cài đặt Hotspot.", Toast.LENGTH_SHORT).show() }
        }

        etDeviceName.setText(prefs.getString("device_name", "KBox-Karaoke").orEmpty())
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

        // --- 6. HỖ TRỢ TỪ XA (chỉ hiện mã QR & thông tin kết nối) ---
        val remoteLan = getLocalLanIp()
        val remoteQrPayload = """{"app":"KBoxKaraoke","ver":"${BuildConfig.VERSION_NAME}","id":"$deviceMac","lan":"$remoteLan","port":8765,"pin":"$passcode","url":"http://$remoteLan:8765/remote?room=$deviceMac&lan=$remoteLan&port=8765&code=$passcode"}"""
        QrCodeGenerator.generateBitmap(remoteQrPayload, 320)?.let { bmp ->
            ivRemoteQrBitmap.setImageBitmap(bmp)
        }
        tvRemoteConfigCode.text = "ID: $deviceMac  ·  LAN: $remoteLan:8765  ·  PIN: $passcode"

        val dialog = AlertDialog.Builder(this, android.R.style.Theme_Black_NoTitleBar_Fullscreen)
            .setView(dialogView)
            .setCancelable(true)
            .create()

        dialog.setOnShowListener {
            dialog.window?.setLayout(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            )
            dialog.window?.setBackgroundDrawableResource(android.R.color.black)
        }

        fun persistTextInputs() {
            val posterUrl = etPoster.text.toString().trim()
            val roomIpOnlyDigits = etRoomControlIp.text.toString().filter { it.isDigit() || it == '.' }
            val pwd8 = etWifiPassword.text.toString().take(8)
            val fgHex = etGreetingTextColor.text.toString().trim().ifBlank { "#FCD34D" }
            val strokeHex = etGreetingStrokeColor.text.toString().trim().ifBlank { "#000000" }
            prefs.edit()
                .putString("greeting_text", etGreetingText.text.toString().trim())
                .putString("greeting_text_color", fgHex)
                .putString("greeting_stroke_color", strokeHex)
                .putString("hdd_path", etHddPath.text.toString().trim().ifBlank { "ADBOX.COM.VN" })
                .putString("custom_hdd_folder_name", etCustomFolderName.text.toString().trim())
                .putString("room_control_ip", roomIpOnlyDigits)
                .putString("device_name", etDeviceName.text.toString().trim().ifBlank { "KBox-Karaoke" })
                .putString("wifi_password", pwd8)
                .putString("poster_url", posterUrl)
                .apply()
            loadSavedPosterBitmap()
            applyMainUiFromSettings()
        }

        btnGenerateQrRestart.setOnClickListener {
            persistTextInputs()
            dialog.dismiss()
            Toast.makeText(this, "Đã kết thúc hỗ trợ từ xa — đang khởi động lại...", Toast.LENGTH_SHORT).show()
            val restartIntent = Intent(this, MainActivity::class.java).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TASK)
            }
            mainHandler.postDelayed({
                startActivity(restartIntent)
                finish()
            }, 500L)
        }
        btnOpenAndroidSettings.setOnClickListener {
            runCatching { startActivity(Intent(Settings.ACTION_SETTINGS)) }
                .onFailure { Toast.makeText(this, "Không mở được Cài đặt Android.", Toast.LENGTH_SHORT).show() }
        }
        btnStandbyBox.setOnClickListener {
            persistTextInputs()
            dialog.dismiss()
            standbyOverlay.visibility = View.VISIBLE
        }
        btnExitToLauncher.setOnClickListener {
            persistTextInputs()
            dialog.dismiss()
            val homeIntent = Intent(Intent.ACTION_MAIN).apply {
                addCategory(Intent.CATEGORY_HOME)
                flags = Intent.FLAG_ACTIVITY_NEW_TASK
            }
            runCatching { startActivity(homeIntent) }.onFailure { finish() }
        }

        var pendingInfo: AppUpdateInfo? = latestUpdateInfo

        fun renderUpdateInfo(info: AppUpdateInfo?) {
            pendingInfo = info
            if (info == null) {
                btnInstall.isEnabled = false
                btnInstall.text = "Cập nhật ứng dụng KBOX 3.68.9"
                return
            }
            if (info.hasUpdate) {
                btnSettings.text = "Cài đặt •"
                tvStatus.text = "Có phiên bản mới: v${info.versionName} (mã ${info.versionCode})\nGhi chú: ${info.releaseNotes}"
                btnInstall.isEnabled = true
                btnInstall.text = "Cập nhật ứng dụng v${info.versionName}"
            } else {
                btnSettings.text = "Cài đặt"
                tvStatus.text = "Ứng dụng đang ở phiên bản mới nhất (v${BuildConfig.VERSION_NAME})."
                btnInstall.isEnabled = false
                btnInstall.text = "Cập nhật ứng dụng KBOX 3.68.9"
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
            isSettingsDialogOpen = false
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
            if (!immediate) delay(150)
            val corrected = SmartSearchHelper.autoCorrectQuery(rawQuery, getActiveSearchLang()).corrected
            val trimmed = corrected.trim()
            val isDefaultFresh = trimmed.isBlank() || trimmed.equals("karaoke", ignoreCase = true)
            val currentYear = java.util.Calendar.getInstance().get(java.util.Calendar.YEAR)
            val freshPool = listOf(
                "karaoke nhạc trẻ mới nhất $currentYear",
                "karaoke hit mới nhất $currentYear",
                "karaoke tuyển chọn mới nhất $currentYear",
                "karaoke ballad mới nhất $currentYear",
                "karaoke bolero mới nhất $currentYear",
                "karaoke remix mới nhất $currentYear"
            )
            val cleaned = if (isDefaultFresh) {
                val q = freshPool[freshYoutubeQueryIndex % freshPool.size]
                freshYoutubeQueryIndex++
                q
            } else {
                trimmed
            }
            isSearchingYoutube = true
            lastYoutubeQuery = trimmed
            if (activeTab == ActiveTab.YOUTUBE) renderCatalog()

            val results = resolver.searchYoutube(cleaned, sortNew = isDefaultFresh)
            isSearchingYoutube = false
            if (results.isNotEmpty()) {
                youtubeResults.clear()
                youtubeResults.addAll(results)
                if (etSearch.hasFocus() && activeTab == ActiveTab.YOUTUBE) {
                    updateSearchSuggestions(etSearch.text.toString())
                }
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

    private fun isSoundCloudUrl(raw: String): Boolean {
        val t = raw.trim().lowercase()
        return (t.startsWith("http://") || t.startsWith("https://")) && t.contains("soundcloud.com/")
    }

    private fun submitSoundCloudUrl(rawUrl: String) {
        val clean = rawUrl.trim()
        val guessedTitle = Uri.parse(clean).lastPathSegment
            ?.replace("-", " ")
            ?.replaceFirstChar { it.uppercase() }
            ?.takeIf { it.isNotBlank() }
            ?: "SoundCloud Track"
        val song = KaraokeSong(
            id = "sc-url-${System.currentTimeMillis()}",
            title = guessedTitle,
            artist = "SoundCloud · Link trực tiếp",
            sourceType = SourceType.SOUNDCLOUD,
            mediaUrl = clean,
            youtubeId = "",
            durationSec = 0
        )
        soundCloudSongs.add(0, song)
        etSearch.setText("")
        hideKeyboard()
        renderCatalog()
        handleSongTap(song)
    }

    private fun triggerSoundCloudSearch(rawQuery: String, immediate: Boolean = false) {
        if (isSoundCloudUrl(rawQuery)) return
        scSearchJob?.cancel()
        scSearchJob = uiScope.launch {
            if (!immediate) delay(150)
            val corrected = SmartSearchHelper.autoCorrectQuery(rawQuery, getActiveSearchLang()).corrected
            val cleaned = corrected.replace(Regex("\\bkaraoke\\b", RegexOption.IGNORE_CASE), "")
                .replace(Regex("\\s+"), " ")
                .trim()
            val effective = cleaned.ifBlank { "nhac viet lofi remix" }
            isSearchingSoundCloud = true
            lastSoundCloudQuery = cleaned
            if (activeTab == ActiveTab.SOUNDCLOUD) renderCatalog()

            val results = resolver.searchSoundCloud(effective)
            isSearchingSoundCloud = false
            if (results.isNotEmpty()) {
                soundCloudLiveResults.clear()
                soundCloudLiveResults.addAll(results)
                if (etSearch.hasFocus() && activeTab == ActiveTab.SOUNDCLOUD) {
                    updateSearchSuggestions(etSearch.text.toString())
                }
            }
            if (activeTab == ActiveTab.SOUNDCLOUD) renderCatalog()
        }
    }

    private fun playSong(song: KaraokeSong) {
        hideKeyboard()
        currentSong = song
        setPlayPauseUi(true)
        tvDuration.text = formatDuration(song.durationSec)
        val isSoundCloudSource = song.sourceType == SourceType.SOUNDCLOUD ||
            (song.mediaUrl.startsWith("http") && song.mediaUrl.contains("soundcloud.com", ignoreCase = true) && !song.mediaUrl.endsWith(".mp3", ignoreCase = true) && !song.mediaUrl.endsWith(".m3u8", ignoreCase = true))

        if (isSoundCloudSource && !song.mediaUrl.endsWith(".mp3", ignoreCase = true) && !song.mediaUrl.endsWith(".m3u8", ignoreCase = true)) {
            autoSkipJob?.cancel()
            stopYoutubeEmbedded()
            idlePosterContainer.visibility = View.GONE
            playerView.visibility = View.GONE
            tvPlayerMessage.visibility = View.GONE
            scCoverContainer.visibility = View.VISIBLE
            tvScTitle.text = song.title
            tvScArtist.text = song.artist
            ivScBg.setImageDrawable(null)
            ivScArt.setImageResource(R.drawable.ic_music)
            setPlayPauseUi(true)

            val artUrl = song.thumbnailUrl.trim()
            if (artUrl.startsWith("http")) {
                uiScope.launch {
                    val bmp = withContext(Dispatchers.IO) {
                        runCatching {
                            URL(artUrl).openStream().use { stream ->
                                BitmapFactory.decodeStream(stream)
                            }
                        }.getOrNull()
                    }
                    if (bmp != null && currentSong?.id == song.id) {
                        ivScBg.setImageBitmap(bmp)
                        ivScArt.setImageBitmap(bmp)
                    }
                }
            }

            // Resolve direct MP3/HLS stream for native Media3 ExoPlayer (reliable after APK install)
            uiScope.launch {
                var targetPermalink = song.mediaUrl.trim()
                if (!targetPermalink.startsWith("http")) {
                    // Fallback offline SoundCloud item without URL -> search live right now
                    val liveMatch = resolver.searchSoundCloud("${song.title} ${song.artist}").firstOrNull()
                    if (currentSong?.id != song.id) return@launch
                    if (liveMatch != null && liveMatch.mediaUrl.startsWith("http")) {
                        targetPermalink = liveMatch.mediaUrl
                        if (liveMatch.thumbnailUrl.startsWith("http") && artUrl.isEmpty()) {
                            ThumbnailLoader.load(ivScArt, liveMatch.thumbnailUrl)
                            ThumbnailLoader.load(ivScBg, liveMatch.thumbnailUrl)
                        }
                    }
                }

                val directUrl = if (targetPermalink.startsWith("http")) {
                    resolver.resolveSoundCloudStreamUrl(targetPermalink)
                } else null
                if (currentSong?.id != song.id) return@launch

                if (directUrl != null) {
                    isYoutubeMode = false
                    youtubeWebView.visibility = View.GONE
                    scCoverContainer.visibility = View.VISIBLE
                    playerManager.playStream(directUrl)
                } else if (targetPermalink.startsWith("http")) {
                    // Fallback to SoundCloud Widget JS API with explicit READY -> play()
                    isYoutubeMode = true
                    isYoutubePlaying = true
                    activeYoutubeId = ""
                    playerManager.player.pause()
                    youtubeWebView.visibility = View.VISIBLE
                    scCoverContainer.visibility = View.VISIBLE
                    val encoded = Uri.encode(targetPermalink)
                    val embedHtml = """
                        <!DOCTYPE html><html><head><meta name="viewport" content="width=device-width,initial-scale=1.0"/>
                        <script src="https://w.soundcloud.com/player/api.js"></script></head>
                        <body style="margin:0;background:#000;overflow:hidden;">
                        <iframe id="scFrame" width="100%" height="100%" style="position:fixed;inset:0;border:0;" allow="autoplay; encrypted-media"
                          src="https://w.soundcloud.com/player/?url=$encoded&auto_play=true&buying=false&liking=false&sharing=false&download=false&show_comments=false&show_playcount=false&show_user=false&show_artwork=false&show_reposts=false&show_teaser=false&hide_related=true&visual=false"></iframe>
                        <script>
                        try{
                          var w=SC.Widget(document.getElementById('scFrame'));
                          w.bind(SC.Widget.Events.READY,function(){w.setVolume(${youtubeVolumePercent.coerceIn(0, 100)});w.play();});
                        }catch(e){}
                        </script>
                        </body></html>
                    """.trimIndent()
                    youtubeWebView.loadDataWithBaseURL("https://w.soundcloud.com/", embedHtml, "text/html", "UTF-8", null)
                } else {
                    setPlayPauseUi(false)
                    Toast.makeText(
                        this@MainActivity,
                        "Không tải được luồng nhạc SoundCloud. Vui lòng kiểm tra mạng trên TV Box.",
                        Toast.LENGTH_SHORT
                    ).show()
                }
            }
        } else if (song.mediaUrl.startsWith("http")) {
            stopYoutubeEmbedded()
            scCoverContainer.visibility = View.GONE
            idlePosterContainer.visibility = View.GONE
            playerView.visibility = View.VISIBLE
            playerManager.playStream(song.mediaUrl)
        } else if (song.sourceType == SourceType.YOUTUBE && song.youtubeId.isNotBlank()) {
            scCoverContainer.visibility = View.GONE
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
        } else if (song.sourceType == SourceType.SERVER) {
            // Auto-resolve KARAOKE tab items that have no direct local file URL
            val cached = resolvedKaraokeCache[song.id]
            if (cached != null && (cached.mediaUrl.startsWith("http") || cached.youtubeId.isNotBlank())) {
                playResolvedKaraoke(song, cached)
                return
            }
            scCoverContainer.visibility = View.GONE
            idlePosterContainer.visibility = View.VISIBLE
            updateIdlePosterImage()
            playerView.visibility = View.GONE
            tvPlayerMessage.visibility = View.VISIBLE
            tvPlayerMessage.text = "Đang tải bản karaoke: ${song.title}..."
            uiScope.launch {
                val query = "karaoke ${song.title} ${song.artist}".trim()
                val match = resolver.searchYoutube(query, sortNew = false).firstOrNull {
                    it.youtubeId.isNotBlank() || it.mediaUrl.startsWith("http")
                }
                if (currentSong?.id != song.id) return@launch
                if (match != null) {
                    val resolved = song.copy(
                        youtubeId = match.youtubeId,
                        mediaUrl = match.mediaUrl,
                        thumbnailUrl = match.thumbnailUrl.ifBlank { song.thumbnailUrl },
                        durationSec = if (match.durationSec > 0) match.durationSec else song.durationSec
                    )
                    resolvedKaraokeCache[song.id] = resolved
                    tvPlayerMessage.visibility = View.GONE
                    playResolvedKaraoke(song, resolved)
                } else {
                    setPlayPauseUi(false)
                    tvPlayerMessage.text = "Không tải được bản karaoke. Kiểm tra mạng trên TV Box."
                    Toast.makeText(
                        this@MainActivity,
                        "Không tìm được bản karaoke trực tuyến cho \"${song.title}\". Vui lòng kiểm tra mạng.",
                        Toast.LENGTH_SHORT
                    ).show()
                }
            }
        } else {
            stopYoutubeEmbedded()
            scCoverContainer.visibility = View.GONE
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

    private fun playResolvedKaraoke(displaySong: KaraokeSong, resolved: KaraokeSong) {
        if (resolved.mediaUrl.startsWith("http")) {
            stopYoutubeEmbedded()
            idlePosterContainer.visibility = View.GONE
            playerView.visibility = View.VISIBLE
            playerManager.playStream(resolved.mediaUrl)
        } else if (resolved.youtubeId.isNotBlank()) {
            uiScope.launch {
                val directUrl = resolver.resolveYoutubeStreamUrl(resolved.youtubeId)
                if (currentSong?.id != displaySong.id) return@launch
                if (directUrl != null) {
                    stopYoutubeEmbedded()
                    idlePosterContainer.visibility = View.GONE
                    playerView.visibility = View.VISIBLE
                    playerManager.playStream(directUrl)
                } else {
                    playYoutubeEmbedded(resolved)
                }
            }
        }
    }

    private fun triggerKaraokeSearch(rawQuery: String) {
        val cleaned = rawQuery.replace(Regex("(?i)\\bkaraoke\\b"), "").trim()
        renderCatalog()
        if (cleaned.length < 2) return
        uiScope.launch {
            val found = resolver.searchYoutube("karaoke $cleaned", sortNew = false)
            if (found.isNotEmpty()) {
                karaokeLiveResults.clear()
                karaokeLiveResults.addAll(
                    found.map {
                        it.copy(
                            id = "srv-yt-${it.youtubeId}",
                            sourceType = SourceType.SERVER
                        )
                    }
                )
                if (activeTab == ActiveTab.KARAOKE) renderCatalog()
            }
        }
    }

    private fun playNextSong(skipScoring: Boolean = false) {
        val hadSong = currentSong != null
        val isSoundCloudSong = currentSong?.sourceType == SourceType.SOUNDCLOUD
        val scoringOn = getPosterPrefs().getBoolean("scoring_enabled", false)
        if (!skipScoring && !isSoundCloudSong && hadSong && scoringOn && ::scoreOverlay.isInitialized) {
            val randomScore = Random.nextInt(82, 101)
            val verdict = when {
                randomScore >= 95 -> "XUẤT SẮC!"
                randomScore >= 90 -> "TUYỆT VỜI!"
                randomScore >= 85 -> "RẤT HAY!"
                else -> "KHÁ LẮM!"
            }
            val pres = tvPresentation?.takeIf { it.isShowing }
            val activeOverlay = pres?.scoreOverlay ?: scoreOverlay
            val activeScoreTv = pres?.scoreValue ?: tvScoreValue
            val activeVerdictTv = pres?.scoreVerdict ?: tvScoreVerdict

            activeScoreTv.text = "60"
            activeVerdictTv.text = "ĐANG CHẤM ĐIỂM..."
            activeVerdictTv.setTextColor(Color.parseColor("#FDE68A"))
            activeOverlay.visibility = View.VISIBLE

            scoreRollJob?.cancel()
            scoreRollJob = uiScope.launch {
                // Phase 1: fast rolling numbers
                repeat(16) {
                    activeScoreTv.text = Random.nextInt(55, 101).toString()
                    delay(55L)
                }
                // Phase 2: slowing down near the final result
                for (step in 6 downTo 1) {
                    val approx = (randomScore - step).coerceIn(50, 100)
                    activeScoreTv.text = approx.toString()
                    delay(100L)
                }
                // Phase 3: lock onto final score and show verdict
                activeScoreTv.text = randomScore.toString()
                activeVerdictTv.text = verdict
                activeVerdictTv.setTextColor(
                    Color.parseColor(
                        when {
                            randomScore >= 95 -> "#FCD34D"
                            randomScore >= 90 -> "#38BDF8"
                            randomScore >= 85 -> "#34D399"
                            else -> "#A78BFA"
                        }
                    )
                )
            }
            mainHandler.removeCallbacks(hideScoreRunnable)
            mainHandler.postDelayed(hideScoreRunnable, 5_500L)
        }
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
        val clamped = percent.coerceIn(0, 100)
        pbVolumeOsd.progress = clamped
        tvVolumeOsd.text = "$clamped%"
        volumeOsd.visibility = View.VISIBLE
        volumeOsd.bringToFront()
        tvPresentation?.let {
            if (it.isShowing) {
                it.volumeProgress.progress = clamped
                it.volumeValue.text = "$clamped%"
                it.volumeOsd.visibility = View.VISIBLE
                it.volumeOsd.bringToFront()
            }
        }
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
        // Nếu Box đang xuất hình kép sang HDMI TV, giữ nguyên màn hình VGA ở giao diện chọn bài
        if (tvPresentation?.isShowing == true) {
            return
        }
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
            movedViews.forEach { detachFromParent(it) }
            movedViews.forEach { fullscreenHost.addView(it, lp) }
            fullscreenHost.visibility = View.VISIBLE
            homeLayout.visibility = View.INVISIBLE
        } else {
            movedViews.forEach { detachFromParent(it) }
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
        if (isSettingsDialogOpen) return
        mainHandler.postDelayed(autoFullRunnable, 10_000L)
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
                    holder.artist.text = if (fx == activeEffect) "Đang bật (5 giây)" else "Chạm để áp dụng (5s)"
                    holder.duration.text = ""
                    holder.itemView.setOnClickListener {
                        hideKeyboard()
                        activeEffect = fx
                        effectOverlay.setEffect(fx)
                        mainHandler.removeCallbacks(autoOffEffectRunnable)
                        if (fx != EffectType.NONE) {
                            mainHandler.postDelayed(autoOffEffectRunnable, 5_000L)
                        }
                        renderCatalog()
                    }
                }
            }
            return
        }

        val rawSearch = etSearch.text.toString()
        val searchLang = getActiveSearchLang()
        val coreQuery = SmartSearchHelper.extractCoreQuery(rawSearch, searchLang)
        val combinedSearch = getPosterPrefs().getBoolean("combined_search", false)
        val list = if (combinedSearch) {
            SmartSearchHelper.filterAndRank(
                serverSongs + soundCloudLiveResults + soundCloudSongs + youtubeResults,
                rawSearch,
                searchLang
            )
        } else {
            when (activeTab) {
                ActiveTab.KARAOKE -> SmartSearchHelper.filterAndRank(
                    (karaokeLiveResults + serverSongs).distinctBy { it.title.lowercase() },
                    rawSearch,
                    searchLang
                )
                ActiveTab.SOUNDCLOUD -> {
                    val userAdded = soundCloudSongs.filter { it.mediaUrl.isNotBlank() }
                    val source = if (soundCloudLiveResults.isNotEmpty()) {
                        userAdded + soundCloudLiveResults
                    } else {
                        soundCloudSongs
                    }
                    if (coreQuery.isEmpty()) source
                    else SmartSearchHelper.filterAndRank(source, rawSearch, searchLang)
                }
                ActiveTab.YOUTUBE -> {
                    if (coreQuery.isEmpty()) youtubeResults.toList()
                    else SmartSearchHelper.filterAndRank(youtubeResults, rawSearch, searchLang)
                }
                ActiveTab.EFFECTS -> emptyList()
            }
        }

        if (list.isEmpty()) {
            rvCatalog.layoutManager = LinearLayoutManager(this)
            val emptyMessage = when {
                activeTab == ActiveTab.SOUNDCLOUD && isSearchingSoundCloud -> "Đang cập nhật nguồn nhạc từ SoundCloud..."
                activeTab == ActiveTab.SOUNDCLOUD -> "Chưa tải được bài hát từ SoundCloud. Kiểm tra kết nối mạng trên Box."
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
                    holder.artist.text = when (activeTab) {
                        ActiveTab.YOUTUBE -> "Gõ tên bài hát vào ô tìm kiếm phía trên"
                        ActiveTab.SOUNDCLOUD -> "Nhập tên bài hát, ca sĩ hoặc dán link SoundCloud phía trên"
                        else -> ""
                    }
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
                    holder.title.text = SmartSearchHelper.cleanDisplayTitle(song.title)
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
                val thumbUrl = when {
                    song.thumbnailUrl.isNotBlank() -> song.thumbnailUrl
                    song.youtubeId.isNotBlank() -> ThumbnailLoader.youtubeThumbUrl(song.youtubeId)
                    else -> null
                }
                if (thumbUrl != null) {
                    holder.thumb.visibility = View.VISIBLE
                    ThumbnailLoader.load(holder.thumb, thumbUrl)
                } else {
                    holder.thumb.visibility = View.GONE
                }
                holder.title.text = SmartSearchHelper.cleanDisplayTitle(song.title)
                holder.artist.text = if (activeTab == ActiveTab.SOUNDCLOUD && isSearchingSoundCloud && position == 0) {
                    "${song.artist} · Đang cập nhật..."
                } else {
                    song.artist
                }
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
        val lang = getPosterPrefs().getString("app_language", "vi").orEmpty()
        val disallowPrioritize = getPosterPrefs().getBoolean("disallow_prioritize", false)
        tvQueueHeader.text = when (lang) {
            "en" -> "Up next (${queueSongs.size})"
            "zh" -> "待播列表 (${queueSongs.size})"
            else -> "Bài phát tiếp theo (${queueSongs.size})"
        }
        rvQueue.adapter = object : RecyclerView.Adapter<QueueVH>() {
            override fun onCreateViewHolder(parent: ViewGroup, viewType: Int): QueueVH {
                val v = LayoutInflater.from(parent.context)
                    .inflate(R.layout.item_queue_row, parent, false)
                return QueueVH(v)
            }
            override fun getItemCount(): Int = queueSongs.size
            override fun onBindViewHolder(holder: QueueVH, position: Int) {
                val song = queueSongs[position]
                val thumbUrl = when {
                    song.thumbnailUrl.isNotBlank() -> song.thumbnailUrl
                    song.youtubeId.isNotBlank() -> ThumbnailLoader.youtubeThumbUrl(song.youtubeId)
                    else -> null
                }
                if (thumbUrl != null) {
                    holder.thumb.visibility = View.VISIBLE
                    ThumbnailLoader.load(holder.thumb, thumbUrl)
                } else {
                    holder.thumb.visibility = View.GONE
                }
                holder.title.text = song.title
                holder.artist.text = song.artist
                holder.btnPrioritize.visibility = if (position > 0 && !disallowPrioritize) View.VISIBLE else View.GONE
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

    private fun startRemoteControlServer() {
        if (remoteServer != null) return
        val server = KboxRemoteServer(
            port = 8765,
            stateProvider = {
                val prefs = getPosterPrefs()
                val reqPass = prefs.getBoolean("require_passcode", false)
                val qArr = JSONArray()
                synchronized(queueSongs) {
                    queueSongs.forEach { qArr.put(KboxRemoteServer.songToJson(it)) }
                }
                val playing = if (isYoutubeMode) isYoutubePlaying else playerManager.player.isPlaying
                val vol = if (isYoutubeMode) youtubeVolumePercent else playerManager.volumePercent
                val fxId = when (activeEffect) {
                    EffectType.PETALS -> "fx-petals"
                    EffectType.HEARTS -> "fx-hearts"
                    EffectType.FIREWORKS -> "fx-fireworks"
                    EffectType.SNOW -> "fx-snow"
                    EffectType.NOTES -> "fx-notes"
                    EffectType.SPARKLES -> "fx-sparkles"
                    EffectType.NONE -> "fx-none"
                }
                val root = JSONObject()
                    .put("deviceId", getOrCreateMacDeviceId())
                    .put("deviceName", prefs.getString("device_name", "KBox-Karaoke").orEmpty().ifBlank { "KBox-Karaoke" })
                    .put("requirePasscode", reqPass)
                    .put("isPlaying", playing)
                    .put("volume", vol)
                    .put("vocalOn", playerManager.vocalOn)
                    .put("activeEffectId", fxId)
                    .put("queue", qArr)
                currentSong?.let { root.put("currentSong", KboxRemoteServer.songToJson(it)) }
                root
            },
            pinValidator = { provided ->
                val reqPass = getPosterPrefs().getBoolean("require_passcode", false)
                if (!reqPass) true else provided.trim() == getOrCreatePasscode()
            },
            commandHandler = { payload ->
                mainHandler.post { handleRemoteCommand(payload) }
            },
            searchHandler = { source, query ->
                runBlocking {
                    runCatching {
                        if (source == "SOUNDCLOUD") {
                            resolver.searchSoundCloud(query)
                        } else {
                            resolver.searchYoutube(query, sortNew = query.isBlank())
                        }
                    }.getOrDefault(emptyList())
                }
            }
        )
        remoteServer = server
        server.start()
    }

    private fun handleRemoteCommand(payload: JSONObject) {
        when (payload.optString("type").uppercase()) {
            "PLAY_SONG" -> {
                payload.optJSONObject("song")?.let { KboxRemoteServer.songFromJson(it) }?.let { song ->
                    resetAutoFullscreen()
                    playSong(song)
                }
            }
            "QUEUE_ADD" -> {
                payload.optJSONObject("song")?.let { KboxRemoteServer.songFromJson(it) }?.let { song ->
                    if (queueSongs.none { it.id == song.id }) {
                        queueSongs.add(song)
                        renderQueue()
                    }
                }
            }
            "QUEUE_PRIORITIZE" -> {
                val idx = payload.optInt("queueIndex", -1)
                val targetId = payload.optString("songId")
                val foundIdx = when {
                    idx in 1 until queueSongs.size -> idx
                    targetId.isNotBlank() -> queueSongs.indexOfFirst { it.id == targetId }
                    else -> -1
                }
                if (foundIdx in 1 until queueSongs.size) {
                    val item = queueSongs.removeAt(foundIdx)
                    queueSongs.add(0, item)
                    renderQueue()
                }
            }
            "QUEUE_REMOVE" -> {
                val idx = payload.optInt("queueIndex", -1)
                val targetId = payload.optString("songId")
                val foundIdx = when {
                    idx in 0 until queueSongs.size -> idx
                    targetId.isNotBlank() -> queueSongs.indexOfFirst { it.id == targetId }
                    else -> -1
                }
                if (foundIdx in 0 until queueSongs.size) {
                    queueSongs.removeAt(foundIdx)
                    renderQueue()
                }
            }
            "QUEUE_CLEAR" -> {
                queueSongs.clear()
                renderQueue()
            }
            "TOGGLE_PLAY" -> {
                if (currentSong == null) {
                    if (queueSongs.isNotEmpty()) playNextSong()
                } else if (isYoutubeMode) {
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
                    setPlayPauseUi(playerManager.togglePlayPause())
                }
            }
            "PLAY" -> {
                if (currentSong != null) {
                    if (isYoutubeMode) {
                        evalYoutubeJs("if(ytPlayer)ytPlayer.playVideo();")
                        isYoutubePlaying = true
                    } else {
                        playerManager.player.play()
                    }
                    setPlayPauseUi(true)
                }
            }
            "PAUSE" -> {
                if (currentSong != null) {
                    if (isYoutubeMode) {
                        evalYoutubeJs("if(ytPlayer)ytPlayer.pauseVideo();")
                        isYoutubePlaying = false
                    } else {
                        playerManager.player.pause()
                    }
                    setPlayPauseUi(false)
                }
            }
            "NEXT" -> playNextSong()
            "REPLAY" -> {
                if (currentSong != null) {
                    if (isYoutubeMode) {
                        evalYoutubeJs("if(ytPlayer){ytPlayer.seekTo(0,true);ytPlayer.playVideo();}")
                        youtubeCurrentSec = 0
                        isYoutubePlaying = true
                    } else {
                        playerManager.replay()
                    }
                    setPlayPauseUi(true)
                }
            }
            "STOP" -> {
                stopYoutubeEmbedded()
                playerManager.player.stop()
                currentSong = null
                showIdlePosterState()
                setPlayPauseUi(false)
            }
            "VOLUME_UP" -> {
                val pct = playerManager.adjustVolumeByStep(+5)
                youtubeVolumePercent = pct
                if (isYoutubeMode) evalYoutubeJs("if(ytPlayer)ytPlayer.setVolume($pct);")
                showVolumeOsd(pct)
            }
            "VOLUME_DOWN" -> {
                val pct = playerManager.adjustVolumeByStep(-5)
                youtubeVolumePercent = pct
                if (isYoutubeMode) evalYoutubeJs("if(ytPlayer)ytPlayer.setVolume($pct);")
                showVolumeOsd(pct)
            }
            "VOLUME_SET" -> {
                val pct = playerManager.setVolumePercent(payload.optInt("volume", 80))
                youtubeVolumePercent = pct
                if (isYoutubeMode) evalYoutubeJs("if(ytPlayer)ytPlayer.setVolume($pct);")
                showVolumeOsd(pct)
            }
            "TOGGLE_VOCAL" -> {
                if (isYoutubeMode) {
                    showVocalOsd("BEAT YOUTUBE")
                } else if (currentSong != null) {
                    val vocalOn = playerManager.toggleVocalTrack()
                    setVocalUi(vocalOn)
                    showVocalOsd(if (vocalOn) "MUSIC" else "KARAOKE")
                }
            }
            "SET_EFFECT" -> {
                val fx = when (payload.optString("effectId")) {
                    "fx-petals" -> EffectType.PETALS
                    "fx-hearts" -> EffectType.HEARTS
                    "fx-fireworks" -> EffectType.FIREWORKS
                    "fx-snow" -> EffectType.SNOW
                    "fx-notes" -> EffectType.NOTES
                    "fx-sparkles" -> EffectType.SPARKLES
                    else -> EffectType.NONE
                }
                activeEffect = fx
                if (::effectOverlay.isInitialized) effectOverlay.setEffect(fx)
                mainHandler.removeCallbacks(autoOffEffectRunnable)
                if (fx != EffectType.NONE) {
                    mainHandler.postDelayed(autoOffEffectRunnable, 5_000L)
                }
                if (activeTab == ActiveTab.EFFECTS) renderCatalog()
            }
        }
    }

    override fun onDestroy() {
        super.onDestroy()
        remoteServer?.stop()
        remoteServer = null
        displayManager?.unregisterDisplayListener(displayListener)
        runCatching { tvPresentation?.dismiss() }
        tvPresentation = null
        mainHandler.removeCallbacksAndMessages(null)
        scoreRollJob?.cancel()
        autoSkipJob?.cancel()
        uiScope.cancel()
        youtubeWebView.destroy()
        playerManager.release()
    }
}
