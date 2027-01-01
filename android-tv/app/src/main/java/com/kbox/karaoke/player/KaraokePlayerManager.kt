package com.kbox.karaoke.player

import android.content.Context
import androidx.annotation.OptIn
import androidx.media3.common.AudioAttributes
import androidx.media3.common.C
import androidx.media3.common.MediaItem
import androidx.media3.common.MimeTypes
import androidx.media3.common.PlaybackException
import androidx.media3.common.Player
import androidx.media3.common.TrackSelectionOverride
import androidx.media3.common.util.UnstableApi
import androidx.media3.datasource.DefaultHttpDataSource
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.exoplayer.source.DefaultMediaSourceFactory

/**
 * Native Media3 ExoPlayer controller:
 * - Phát luồng video/audio trực tiếp (Server MP4/HLS, YouTube stream đã giải mã, SoundCloud MP3/HLS)
 * - Gắn User-Agent & hỗ trợ redirect HTTPS cho CDN SoundCloud / server nội bộ
 * - Tự nhận diện HLS (.m3u8 / cf-hls-media.sndcdn.com) để phát ổn định sau khi cài APK
 * - Hỗ trợ chuyển Track 1 (Beat) / Track 2 (Có lời) và chỉnh âm lượng theo bước 5%
 */
@OptIn(UnstableApi::class)
class KaraokePlayerManager(
    context: Context,
    private val onSongEnded: () -> Unit = {},
    private val onPlaybackError: (String) -> Unit = {}
) {
    private val httpDataSourceFactory = DefaultHttpDataSource.Factory()
        .setUserAgent(
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36"
        )
        .setAllowCrossProtocolRedirects(true)
        .setConnectTimeoutMs(12_000)
        .setReadTimeoutMs(15_000)

    val player: ExoPlayer = ExoPlayer.Builder(context)
        .setMediaSourceFactory(DefaultMediaSourceFactory(httpDataSourceFactory))
        .setAudioAttributes(
            AudioAttributes.Builder()
                .setUsage(C.USAGE_MEDIA)
                .setContentType(C.AUDIO_CONTENT_TYPE_MUSIC)
                .build(),
            true
        )
        .setHandleAudioBecomingNoisy(true)
        .build()

    var volumePercent: Int = 80
        private set

    var vocalOn: Boolean = false
        private set

    init {
        player.volume = volumePercent / 100f
        player.addListener(object : Player.Listener {
            override fun onPlaybackStateChanged(playbackState: Int) {
                if (playbackState == Player.STATE_ENDED) {
                    onSongEnded()
                }
            }

            override fun onPlayerError(error: PlaybackException) {
                onPlaybackError(error.errorCodeName.ifBlank { "Lỗi phát video" })
            }
        })
    }

    fun playStream(streamUrl: String) {
        if (streamUrl.isBlank()) return
        val lower = streamUrl.lowercase()
        val isHls = lower.contains(".m3u8") ||
            lower.contains("cf-hls-media") ||
            lower.contains("hls-media") ||
            lower.contains("/playlist") ||
            lower.contains("application/vnd.apple.mpegurl")
        val builder = MediaItem.Builder().setUri(streamUrl)
        if (isHls) {
            builder.setMimeType(MimeTypes.APPLICATION_M3U8)
        } else if (lower.contains(".mp3") || lower.contains("cf-media.sndcdn.com")) {
            builder.setMimeType(MimeTypes.AUDIO_MPEG)
        }
        player.setMediaItem(builder.build())
        player.prepare()
        player.playWhenReady = true
    }

    fun togglePlayPause(): Boolean {
        return if (player.isPlaying) {
            player.pause()
            false
        } else {
            player.play()
            true
        }
    }

    fun replay() {
        player.seekTo(0L)
        player.playWhenReady = true
    }

    fun seekToSec(sec: Int) {
        player.seekTo(sec.coerceAtLeast(0) * 1000L)
    }

    /** Chuyển giữa Track 1 (Beat Karaoke) và Track 2 (Có lời ca sĩ) cho video Dual-Track */
    fun toggleVocalTrack(): Boolean {
        vocalOn = !vocalOn
        val trackIndex = if (vocalOn) 1 else 0
        val audioGroups = player.currentTracks.groups.filter { it.type == C.TRACK_TYPE_AUDIO }
        val targetGroup = audioGroups.getOrNull(trackIndex) ?: audioGroups.firstOrNull()
        if (targetGroup != null) {
            val override = TrackSelectionOverride(targetGroup.mediaTrackGroup, listOf(0))
            player.trackSelectionParameters = player.trackSelectionParameters
                .buildUpon()
                .clearOverridesOfType(C.TRACK_TYPE_AUDIO)
                .addOverride(override)
                .build()
        }
        return vocalOn
    }

    /** Đặt âm lượng tuyệt đối theo phần trăm (0–100%) */
    fun setVolumePercent(percent: Int): Int {
        volumePercent = percent.coerceIn(0, 100)
        player.volume = volumePercent / 100f
        return volumePercent
    }

    /** Tăng hoặc giảm âm lượng chính xác từng bước 5% */
    fun adjustVolumeByStep(deltaPercent: Int): Int {
        return setVolumePercent(volumePercent + deltaPercent)
    }

    fun release() {
        player.release()
    }
}
