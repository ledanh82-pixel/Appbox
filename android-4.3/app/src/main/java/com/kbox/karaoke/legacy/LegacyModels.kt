package com.kbox.karaoke.legacy

import org.json.JSONObject

data class LegacySong(
    val id: String,
    val title: String,
    val artist: String,
    val sourceType: String, // "YOUTUBE" | "SOUNDCLOUD" | "DEMO"
    val youtubeId: String = "",
    val mediaUrl: String = "",
    val permalinkUrl: String = "",
    val durationSec: Int = 240
) {
    fun toJson(): JSONObject = JSONObject()
        .put("id", id)
        .put("title", title)
        .put("artist", artist)
        .put("sourceType", sourceType)
        .put("youtubeId", youtubeId)
        .put("mediaUrl", mediaUrl)
        .put("durationSec", durationSec)

    companion object {
        fun fromJson(obj: JSONObject): LegacySong = LegacySong(
            id = obj.optString("id").ifBlank { "song-${System.currentTimeMillis()}" },
            title = obj.optString("title").ifBlank { "Bài hát" },
            artist = obj.optString("artist", "Karaoke"),
            sourceType = obj.optString("sourceType", "YOUTUBE").uppercase(),
            youtubeId = obj.optString("youtubeId"),
            mediaUrl = obj.optString("mediaUrl"),
            permalinkUrl = obj.optString("permalinkUrl"),
            durationSec = obj.optInt("durationSec", 240)
        )
    }
}
