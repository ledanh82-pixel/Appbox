package com.kbox.karaoke.player

import android.content.Context
import androidx.media3.common.C
import androidx.media3.common.MediaItem
import androidx.media3.common.PlaybackException
import androidx.media3.common.Player
import androidx.media3.common.TrackSelectionOverride
import androidx.media3.exoplayer.ExoPlayer

/**
 * Native Media3 ExoPlayer controller:
 * - Phát luồng video/audio trực tiếp (Server MP4/HLS, YouTube stream đã giải mã, SoundCloud)
 * - Không logo YouTube, không nút "Video khác", không quảng cáo WebView
 * - Hỗ trợ chuyển Track 1 (Beat) / Track 2 (Có lời) và chỉnh âm lượng theo bước 5%
 * - Tự động báo lỗi bản quyền / không phát được để qua bài tiếp theo
 */
class KaraokePlayerManager(
    context: Context,
    private val onSongEnded: () -> Unit = {},
    private val onPlaybackError: (String) -> Unit = {}
) {
    val player: ExoPlayer = ExoPlayer.Builder(context)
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
        val item = MediaItem.fromUri(streamUrl)
        player.setMediaItem(item)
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
