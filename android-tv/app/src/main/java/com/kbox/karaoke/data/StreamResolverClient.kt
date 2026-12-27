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
    private val proxyClient = OkHttpClient.Builder()
        .connectTimeout(3, TimeUnit.SECONDS)
        .readTimeout(5, TimeUnit.SECONDS)
        .build()

    private val directClient = OkHttpClient.Builder()
        .connectTimeout(8, TimeUnit.SECONDS)
        .readTimeout(12, TimeUnit.SECONDS)
        .build()

    private val youtubeIdRegex = Regex("^[A-Za-z0-9_-]{11}$")

    suspend fun searchYoutube(query: String): List<KaraokeSong> = withContext(Dispatchers.IO) {
        val safeQuery = query.trim().ifBlank { "karaoke viet nam hay nhat" }
        val encoded = URLEncoder.encode(safeQuery, "UTF-8")

        // 1) Thử gọi server cấu hình (nếu có) với timeout ngắn để tránh treo app khi IP LAN không tồn tại
        if (baseUrl.startsWith("http")) {
            val fromProxy = searchViaProxy(encoded)
            if (fromProxy.isNotEmpty()) {
                return@withContext fromProxy
            }
        }

        // 2) Dự phòng: tìm trực tiếp từ YouTube ngay trên Android TV Box (không cần server riêng)
        searchYoutubeDirect(encoded)
    }

    private fun searchViaProxy(encodedQuery: String): List<KaraokeSong> {
        val request = Request.Builder()
            .url("$baseUrl/api/youtube/search?q=$encodedQuery&embedOnly=1")
            .get()
            .build()

        return runCatching {
            proxyClient.newCall(request).execute().use { res ->
                if (!res.isSuccessful) return emptyList()
                val body = res.body?.string() ?: return emptyList()
                val root = JSONObject(body)
                val arr = root.optJSONArray("results") ?: return emptyList()
                buildList {
                    for (i in 0 until arr.length()) {
                        val obj = arr.optJSONObject(i) ?: continue
                        val id = obj.optString("youtubeId").trim()
                        val title = obj.optString("title").trim()
                        if (youtubeIdRegex.matches(id) && title.isNotBlank()) {
                            add(
                                KaraokeSong(
                                    id = "yt-$id",
                                    title = title,
                                    artist = obj.optString("channel", "YouTube").ifBlank { "YouTube" },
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

    private fun searchYoutubeDirect(encodedQuery: String): List<KaraokeSong> {
        val request = Request.Builder()
            .url("https://www.youtube.com/results?search_query=$encodedQuery")
            .header(
                "User-Agent",
                "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36"
            )
            .header("Accept-Language", "vi-VN,vi;q=0.9,en-US;q=0.7,en;q=0.5")
            .get()
            .build()

        return runCatching {
            directClient.newCall(request).execute().use { res ->
                if (!res.isSuccessful) return emptyList()
                val html = res.body?.string() ?: return emptyList()
                parseYoutubeResultsHtml(html)
            }
        }.getOrDefault(emptyList())
    }

    private fun parseYoutubeResultsHtml(html: String): List<KaraokeSong> {
        val jsonText = extractYtInitialDataJson(html) ?: return emptyList()
        val data = runCatching { JSONObject(jsonText) }.getOrNull() ?: return emptyList()

        val sections = data.optJSONObject("contents")
            ?.optJSONObject("twoColumnSearchResultsRenderer")
            ?.optJSONObject("primaryContents")
            ?.optJSONObject("sectionListRenderer")
            ?.optJSONArray("contents") ?: return emptyList()

        val results = mutableListOf<KaraokeSong>()
        val seen = mutableSetOf<String>()

        for (i in 0 until sections.length()) {
            val items = sections.optJSONObject(i)
                ?.optJSONObject("itemSectionRenderer")
                ?.optJSONArray("contents") ?: continue

            for (j in 0 until items.length()) {
                val v = items.optJSONObject(j)?.optJSONObject("videoRenderer") ?: continue
                val videoId = v.optString("videoId").trim()
                if (!youtubeIdRegex.matches(videoId) || !seen.add(videoId)) continue

                val titleRuns = v.optJSONObject("title")?.optJSONArray("runs")
                val titleBuilder = StringBuilder()
                if (titleRuns != null) {
                    for (k in 0 until titleRuns.length()) {
                        titleBuilder.append(titleRuns.optJSONObject(k)?.optString("text").orEmpty())
                    }
                }
                val title = titleBuilder.toString().trim()
                if (title.isEmpty()) continue

                val ownerRuns = v.optJSONObject("ownerText")?.optJSONArray("runs")
                val bylineRuns = v.optJSONObject("longBylineText")?.optJSONArray("runs")
                val channel = ownerRuns?.optJSONObject(0)?.optString("text")?.trim().takeUnless { it.isNullOrEmpty() }
                    ?: bylineRuns?.optJSONObject(0)?.optString("text")?.trim().takeUnless { it.isNullOrEmpty() }
                    ?: "YouTube"

                val durationLabel = v.optJSONObject("lengthText")?.optString("simpleText")?.trim().orEmpty()
                if (durationLabel.isEmpty()) continue

                results.add(
                    KaraokeSong(
                        id = "yt-$videoId",
                        title = title,
                        artist = channel,
                        sourceType = SourceType.YOUTUBE,
                        youtubeId = videoId,
                        durationSec = parseDurationToSec(durationLabel)
                    )
                )
                if (results.size >= 20) return results
            }
        }
        return results
    }

    private fun extractYtInitialDataJson(html: String): String? {
        val markers = listOf("var ytInitialData = ", "window[\"ytInitialData\"] = ", "ytInitialData = ")
        var jsonStart = -1
        for (marker in markers) {
            val idx = html.indexOf(marker)
            if (idx >= 0) {
                val brace = html.indexOf('{', idx + marker.length)
                if (brace >= 0) {
                    jsonStart = brace
                    break
                }
            }
        }
        if (jsonStart < 0) return null

        var depth = 0
        var inString = false
        var escaped = false
        for (i in jsonStart until html.length) {
            val c = html[i]
            if (inString) {
                if (escaped) {
                    escaped = false
                } else if (c == '\\') {
                    escaped = true
                } else if (c == '"') {
                    inString = false
                }
            } else {
                when (c) {
                    '"' -> inString = true
                    '{' -> depth++
                    '}' -> {
                        depth--
                        if (depth == 0) {
                            return html.substring(jsonStart, i + 1)
                        }
                    }
                }
            }
        }
        return null
    }

    private fun parseDurationToSec(label: String): Int {
        val parts = label.trim().split(":").mapNotNull { it.toIntOrNull() }
        return when (parts.size) {
            3 -> parts[0] * 3600 + parts[1] * 60 + parts[2]
            2 -> parts[0] * 60 + parts[1]
            1 -> parts[0].coerceAtLeast(1)
            else -> 240
        }
    }

    suspend fun resolveYoutubeStreamUrl(youtubeId: String): String? = withContext(Dispatchers.IO) {
        if (!youtubeIdRegex.matches(youtubeId) || !baseUrl.startsWith("http")) return@withContext null
        val request = Request.Builder()
            .url("$baseUrl/api/youtube/stream?id=$youtubeId")
            .get()
            .build()

        runCatching {
            proxyClient.newCall(request).execute().use { res ->
                if (!res.isSuccessful) return@withContext null
                val body = res.body?.string() ?: return@withContext null
                val root = JSONObject(body)
                root.optString("streamUrl").takeIf { it.startsWith("http") }
            }
        }.getOrNull()
    }
}
