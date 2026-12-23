package com.kbox.karaoke.data

import com.kbox.karaoke.BuildConfig
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.OkHttpClient
import okhttp3.Request
import org.json.JSONObject
import java.net.URLEncoder
import java.util.concurrent.TimeUnit

/**
 * Gọi backend proxy để:
 * 1) Tìm kiếm video trực tiếp trên YouTube (/api/youtube/search?q=...)
 * 2) Lấy URL stream MP4/HLS sạch cho Media3 ExoPlayer (/api/youtube/stream?id=...)
 */
class StreamResolverClient(
    private val baseUrl: String = BuildConfig.API_BASE_URL.trimEnd('/')
) {
    private val client = OkHttpClient.Builder()
        .connectTimeout(8, TimeUnit.SECONDS)
        .readTimeout(12, TimeUnit.SECONDS)
        .build()

    suspend fun searchYoutube(query: String): List<KaraokeSong> = withContext(Dispatchers.IO) {
        val safeQuery = query.ifBlank { "karaoke viet nam hay nhat" }
        val encoded = URLEncoder.encode(safeQuery, "UTF-8")
        val request = Request.Builder()
            .url("$baseUrl/api/youtube/search?q=$encoded")
            .get()
            .build()

        runCatching {
            client.newCall(request).execute().use { res ->
                if (!res.isSuccessful) return@withContext emptyList()
                val body = res.body?.string() ?: return@withContext emptyList()
                val root = JSONObject(body)
                val arr = root.optJSONArray("results") ?: return@withContext emptyList()
                buildList {
                    for (i in 0 until arr.length()) {
                        val obj = arr.optJSONObject(i) ?: continue
                        val id = obj.optString("youtubeId")
                        val title = obj.optString("title")
                        if (id.isNotBlank() && title.isNotBlank()) {
                            add(
                                KaraokeSong(
                                    id = "yt-$id",
                                    title = title,
                                    artist = obj.optString("channel", "YouTube"),
                                    sourceType = SourceType.YOUTUBE,
                                    youtubeId = id,
                                    durationSec = obj.optInt("durationSec", 240)
                                )
                            )
                        }
                    }
                }
            }
        }.getOrDefault(emptyList())
    }

    suspend fun resolveYoutubeStreamUrl(youtubeId: String): String? = withContext(Dispatchers.IO) {
        if (!Regex("^[A-Za-z0-9_-]{11}$").matches(youtubeId)) return@withContext null
        val request = Request.Builder()
            .url("$baseUrl/api/youtube/stream?id=$youtubeId")
            .get()
            .build()

        runCatching {
            client.newCall(request).execute().use { res ->
                if (!res.isSuccessful) return@withContext null
                val body = res.body?.string() ?: return@withContext null
                val root = JSONObject(body)
                root.optString("streamUrl").takeIf { it.startsWith("http") }
            }
        }.getOrNull()
    }
}
