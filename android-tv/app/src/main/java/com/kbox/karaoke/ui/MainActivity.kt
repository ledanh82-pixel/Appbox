package com.kbox.karaoke.ui

import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.text.Editable
import android.text.TextWatcher
import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import android.view.WindowManager
import android.widget.Button
import android.widget.EditText
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.ProgressBar
import android.widget.SeekBar
import android.widget.TextView
import android.widget.Toast
import androidx.appcompat.app.AppCompatActivity
import androidx.media3.ui.PlayerView
import androidx.recyclerview.widget.LinearLayoutManager
import androidx.recyclerview.widget.RecyclerView
import com.kbox.karaoke.R
import com.kbox.karaoke.data.EffectType
import com.kbox.karaoke.data.KaraokeSong
import com.kbox.karaoke.data.SourceType
import com.kbox.karaoke.data.StreamResolverClient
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
    private lateinit var effectOverlay: EffectOverlayView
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
    private var searchJob: Job? = null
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
    private val autoFullRunnable = Runnable { if (!isFullscreen && currentSong != null) setFullscreen(true) }

    private val progressRunnable = object : Runnable {
        override fun run() {
            val posSec = (playerManager.player.currentPosition / 1000L).toInt()
            val durSec = (playerManager.player.duration.coerceAtLeast(0L) / 1000L).toInt()
            tvElapsed.text = formatDuration(posSec)
            if (durSec > 0) {
                tvDuration.text = formatDuration(durSec)
                seekBar.max = durSec
                seekBar.progress = posSec.coerceAtMost(durSec)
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
        effectOverlay = findViewById(R.id.effectOverlay)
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

        rvCatalog.layoutManager = LinearLayoutManager(this)
        rvQueue.layoutManager = LinearLayoutManager(this)

        queueSongs.addAll(serverSongs.take(3))
        renderQueue()
        renderCatalog()

        setupControls()
        mainHandler.post(progressRunnable)
        scheduleAutoFullscreen()
        triggerYoutubeSearch("", immediate = true)
    }

    private fun setupControls() {
        findViewById<Button>(R.id.btnTabKaraoke).setOnClickListener {
            resetAutoFullscreen()
            activeTab = ActiveTab.KARAOKE
            renderCatalog()
        }
        findViewById<Button>(R.id.btnTabYoutube).setOnClickListener {
            resetAutoFullscreen()
            activeTab = ActiveTab.YOUTUBE
            renderCatalog()
            val q = etSearch.text.toString()
            if (youtubeResults.size <= defaultYoutubeSongs.size || q.trim() != lastYoutubeQuery) {
                triggerYoutubeSearch(q, immediate = true)
            }
        }
        findViewById<Button>(R.id.btnTabSoundCloud).setOnClickListener {
            resetAutoFullscreen()
            activeTab = ActiveTab.SOUNDCLOUD
            renderCatalog()
        }
        findViewById<Button>(R.id.btnTabEffects).setOnClickListener {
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
        miniPlayerSlot.setOnClickListener { setFullscreen(true) }
        fullscreenHost.setOnClickListener { setFullscreen(false) }

        btnPlayPause.setOnClickListener {
            resetAutoFullscreen()
            val playing = playerManager.togglePlayPause()
            btnPlayPause.text = if (playing) "Dừng" else "Phát"
        }
        findViewById<Button>(R.id.btnNext).setOnClickListener {
            resetAutoFullscreen()
            playNextSong()
        }
        findViewById<Button>(R.id.btnReplay).setOnClickListener {
            resetAutoFullscreen()
            playerManager.replay()
            btnPlayPause.text = "Dừng"
        }
        btnVocal.setOnClickListener {
            resetAutoFullscreen()
            val vocalOn = playerManager.toggleVocalTrack()
            btnVocal.text = if (vocalOn) "Lời T2" else "Beat T1"
            showVocalOsd(if (vocalOn) "MUSIC" else "KARAOKE")
        }
        findViewById<Button>(R.id.btnVolDown).setOnClickListener {
            resetAutoFullscreen()
            showVolumeOsd(playerManager.adjustVolumeByStep(-5))
        }
        findViewById<Button>(R.id.btnVolUp).setOnClickListener {
            resetAutoFullscreen()
            showVolumeOsd(playerManager.adjustVolumeByStep(+5))
        }

        seekBar.setOnSeekBarChangeListener(object : SeekBar.OnSeekBarChangeListener {
            override fun onProgressChanged(sb: SeekBar?, progress: Int, fromUser: Boolean) {
                if (fromUser) playerManager.seekToSec(progress)
            }
            override fun onStartTrackingTouch(sb: SeekBar?) {
                resetAutoFullscreen()
            }
            override fun onStopTrackingTouch(sb: SeekBar?) = Unit
        })
    }

    private fun triggerYoutubeSearch(rawQuery: String, immediate: Boolean = false) {
        searchJob?.cancel()
        searchJob = uiScope.launch {
            if (!immediate) delay(400)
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
        currentSong = song
        btnPlayPause.text = "Dừng"
        tvDuration.text = formatDuration(song.durationSec)
        if (song.mediaUrl.startsWith("http")) {
            playerManager.playStream(song.mediaUrl)
        } else if (song.sourceType == SourceType.YOUTUBE && song.youtubeId.isNotBlank()) {
            uiScope.launch {
                val url = resolver.resolveYoutubeStreamUrl(song.youtubeId)
                if (url != null) {
                    playerManager.playStream(url)
                } else {
                    Toast.makeText(
                        this@MainActivity,
                        "Chưa có server stream MP4/HLS. Đang mở bài hát bằng ứng dụng YouTube/trình duyệt.",
                        Toast.LENGTH_SHORT
                    ).show()
                    val watchIntent = Intent(
                        Intent.ACTION_VIEW,
                        Uri.parse("https://www.youtube.com/watch?v=${song.youtubeId}")
                    )
                    runCatching { startActivity(watchIntent) }.onFailure {
                        Toast.makeText(
                            this@MainActivity,
                            "Box chưa cài ứng dụng YouTube hoặc trình duyệt.",
                            Toast.LENGTH_SHORT
                        ).show()
                    }
                }
            }
        }
    }

    private fun playNextSong() {
        if (queueSongs.isEmpty()) return
        val next = queueSongs.removeAt(0)
        renderQueue()
        playSong(next)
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
        if (full) {
            miniPlayerSlot.removeView(playerView)
            miniPlayerSlot.removeView(effectOverlay)
            fullscreenHost.addView(
                playerView,
                FrameLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT,
                    ViewGroup.LayoutParams.MATCH_PARENT
                )
            )
            fullscreenHost.addView(
                effectOverlay,
                FrameLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT,
                    ViewGroup.LayoutParams.MATCH_PARENT
                )
            )
            fullscreenHost.visibility = View.VISIBLE
            homeLayout.visibility = View.INVISIBLE
        } else {
            fullscreenHost.removeView(playerView)
            fullscreenHost.removeView(effectOverlay)
            miniPlayerSlot.addView(
                playerView,
                0,
                FrameLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT,
                    ViewGroup.LayoutParams.MATCH_PARENT
                )
            )
            miniPlayerSlot.addView(
                effectOverlay,
                1,
                FrameLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT,
                    ViewGroup.LayoutParams.MATCH_PARENT
                )
            )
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
                    holder.title.text = fx.label
                    holder.artist.text = if (fx == activeEffect) "Đang bật" else "Chạm để áp dụng"
                    holder.duration.text = ""
                    holder.itemView.setOnClickListener {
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
                    holder.title.text = emptyMessage
                    holder.artist.text = if (activeTab == ActiveTab.YOUTUBE) "Gõ tên bài hát vào ô tìm kiếm phía trên" else ""
                    holder.duration.text = ""
                    holder.itemView.setOnClickListener(null)
                    holder.itemView.setOnLongClickListener(null)
                }
            }
            return
        }

        rvCatalog.adapter = object : RecyclerView.Adapter<SimpleVH>() {
            override fun onCreateViewHolder(parent: ViewGroup, viewType: Int): SimpleVH {
                val v = LayoutInflater.from(parent.context)
                    .inflate(R.layout.item_song_row, parent, false)
                return SimpleVH(v)
            }
            override fun getItemCount(): Int = list.size
            override fun onBindViewHolder(holder: SimpleVH, position: Int) {
                val song = list[position]
                holder.title.text = song.title
                holder.artist.text = if (activeTab == ActiveTab.YOUTUBE && isSearchingYoutube && position == 0) {
                    "${song.artist} · Đang cập nhật YouTube..."
                } else {
                    song.artist
                }
                holder.duration.text = formatDuration(song.durationSec)
                holder.itemView.setOnClickListener {
                    resetAutoFullscreen()
                    enqueueSong(song)
                }
                holder.itemView.setOnLongClickListener {
                    resetAutoFullscreen()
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
                holder.title.text = song.title
                holder.artist.text = song.artist
                holder.btnPrioritize.visibility = if (position > 0) View.VISIBLE else View.GONE
                holder.body.setOnClickListener {
                    queueSongs.removeAt(position)
                    renderQueue()
                    playSong(song)
                }
                holder.btnPrioritize.setOnClickListener {
                    queueSongs.removeAt(position)
                    queueSongs.add(0, song)
                    renderQueue()
                }
                holder.btnRemove.setOnClickListener {
                    queueSongs.removeAt(position)
                    renderQueue()
                }
            }
        }
    }

    private class SimpleVH(view: View) : RecyclerView.ViewHolder(view) {
        val title: TextView = view.findViewById(R.id.tvSongTitle)
        val artist: TextView = view.findViewById(R.id.tvSongArtist)
        val duration: TextView = view.findViewById(R.id.tvSongDuration)
    }

    private class QueueVH(view: View) : RecyclerView.ViewHolder(view) {
        val body: View = view.findViewById(R.id.queueItemBody)
        val title: TextView = view.findViewById(R.id.tvQueueTitle)
        val artist: TextView = view.findViewById(R.id.tvQueueArtist)
        val btnPrioritize: Button = view.findViewById(R.id.btnPrioritize)
        val btnRemove: Button = view.findViewById(R.id.btnRemove)
    }

    override fun onDestroy() {
        super.onDestroy()
        mainHandler.removeCallbacksAndMessages(null)
        uiScope.cancel()
        playerManager.release()
    }
}
