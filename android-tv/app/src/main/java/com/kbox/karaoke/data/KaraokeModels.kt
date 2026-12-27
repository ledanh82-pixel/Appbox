package com.kbox.karaoke.data

enum class SourceType {
    SERVER,
    YOUTUBE,
    SOUNDCLOUD
}

enum class EffectType(val label: String) {
    NONE("Tắt hiệu ứng"),
    PETALS("Hoa đào bay"),
    HEARTS("Tim lãng mạn"),
    FIREWORKS("Pháo hoa"),
    SNOW("Tuyết rơi"),
    NOTES("Nốt nhạc bay"),
    SPARKLES("Kim tuyến lấp lánh")
}

data class KaraokeSong(
    val id: String,
    val title: String,
    val artist: String,
    val sourceType: SourceType,
    val mediaUrl: String = "",
    val youtubeId: String = "",
    val durationSec: Int = 240,
    val thumbnailUrl: String = ""
)

fun formatDuration(sec: Int): String {
    val safe = sec.coerceAtLeast(0)
    val m = safe / 60
    val s = safe % 60
    return "%02d:%02d".format(m, s)
}
