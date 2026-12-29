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

    private var cachedScClientId: String? = null
    private var cachedScClientIdExpiresAt: Long = 0L

    suspend fun searchSoundCloud(query: String): List<KaraokeSong> = withContext(Dispatchers.IO) {
        val cleaned = query.replace(Regex("\\bkaraoke\\b", RegexOption.IGNORE_CASE), "")
            .replace(Regex("\\s+"), " ")
            .trim()
        val safeQuery = cleaned.ifBlank { "nhac viet lofi remix" }
        val encoded = URLEncoder.encode(safeQuery, "UTF-8")

        if (baseUrl.startsWith("http")) {
            val fromProxy = searchSoundCloudViaProxy(encoded)
            if (fromProxy.isNotEmpty()) {
                return@withContext fromProxy
            }
        }

        searchSoundCloudDirect(encoded)
    }

    private fun searchSoundCloudViaProxy(encodedQuery: String): List<KaraokeSong> {
        val request = Request.Builder()
            .url("$baseUrl/api/soundcloud/search?q=$encodedQuery")
            .get()
            .build()
        return runCatching {
            proxyClient.newCall(request).execute().use { res ->
                if (!res.isSuccessful) return emptyList()
                val body = res.body?.string() ?: return emptyList()
                val arr = JSONObject(body).optJSONArray("results") ?: return emptyList()
                buildList {
                    for (i in 0 until arr.length()) {
                        val obj = arr.optJSONObject(i) ?: continue
                        val url = obj.optString("permalinkUrl").trim()
                        val title = obj.optString("title").trim()
                        if (!url.startsWith("https://soundcloud.com/") || title.isBlank()) continue
                        add(
                            KaraokeSong(
                                id = obj.optString("id", "sc-live-$i"),
                                title = title,
                                artist = obj.optString("artist", "SoundCloud").ifBlank { "SoundCloud" },
                                sourceType = SourceType.SOUNDCLOUD,
                                mediaUrl = url,
                                durationSec = obj.optInt("durationSec", 240),
                                thumbnailUrl = obj.optString("artworkUrl", "")
                            )
                        )
                    }
                }
            }
        }.getOrDefault(emptyList())
    }

    private fun getSoundCloudClientId(forceRefresh: Boolean = false): String? {
        val now = System.currentTimeMillis()
        if (!forceRefresh && !cachedScClientId.isNullOrBlank() && cachedScClientIdExpiresAt > now) {
            return cachedScClientId
        }
        return runCatching {
            val ua = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36"
            val pageReq = Request.Builder()
                .url("https://soundcloud.com/search/sounds?q=viet+nam")
                .header("User-Agent", ua)
                .get()
                .build()
            val html = directClient.newCall(pageReq).execute().use { res ->
                if (!res.isSuccessful) return@runCatching null
                res.body?.string()
            } ?: return@runCatching null
            val bundleRegex = Regex("""https://a-v2\.sndcdn\.com/assets/[a-zA-Z0-9-]+\.js""")
            val clientRegex = Regex("client_id:\"([a-zA-Z0-9]{20,40})\"")
            val bundles = bundleRegex.findAll(html).map { it.value }.distinct().toList().reversed().take(6)
            for (bundleUrl in bundles) {
                val jsReq = Request.Builder().url(bundleUrl).header("User-Agent", ua).get().build()
                val jsText = directClient.newCall(jsReq).execute().use { r ->
                    if (!r.isSuccessful) null else r.body?.string()
                } ?: continue
                val found = clientRegex.find(jsText)?.groupValues?.getOrNull(1)
                if (!found.isNullOrBlank()) {
                    cachedScClientId = found
                    cachedScClientIdExpiresAt = now + 6L * 60L * 60L * 1000L
                    return@runCatching found
                }
            }
            null
        }.getOrNull()
    }

    private fun searchSoundCloudDirect(encodedQuery: String): List<KaraokeSong> {
        val ua = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36"
        var clientId = getSoundCloudClientId(false) ?: return emptyList()
        fun execute(cid: String): Pair<Int, String?> {
            val req = Request.Builder()
                .url("https://api-v2.soundcloud.com/search/tracks?q=$encodedQuery&client_id=$cid&limit=20&offset=0")
                .header("User-Agent", ua)
                .get()
                .build()
            return directClient.newCall(req).execute().use { res ->
                res.code to (if (res.isSuccessful) res.body?.string() else null)
            }
        }
        return runCatching {
            var (code, body) = execute(clientId)
            if (code == 401 || code == 403) {
                clientId = getSoundCloudClientId(true) ?: return emptyList()
                val retry = execute(clientId)
                code = retry.first
                body = retry.second
            }
            if (code !in 200..299 || body.isNullOrBlank()) return emptyList()
            val arr = JSONObject(body).optJSONArray("collection") ?: return emptyList()
            buildList {
                for (i in 0 until arr.length()) {
                    val obj = arr.optJSONObject(i) ?: continue
                    val url = obj.optString("permalink_url").trim()
                    val title = obj.optString("title").trim()
                    if (!url.startsWith("https://soundcloud.com/") || title.isBlank()) continue
                    val user = obj.optJSONObject("user")
                    val artist = user?.optString("username")?.trim().takeUnless { it.isNullOrEmpty() } ?: "SoundCloud"
                    val rawArt = obj.optString("artwork_url").takeIf { it.startsWith("http") }
                        ?: user?.optString("avatar_url")?.takeIf { it.startsWith("http") }
                        ?: ""
                    val artworkUrl = rawArt.replace("-large.", "-t500x500.")
                    val durMs = obj.optLong("duration", 240_000L)
                    add(
                        KaraokeSong(
                            id = "sc-live-${obj.optLong("id", i.toLong())}",
                            title = title,
                            artist = artist,
                            sourceType = SourceType.SOUNDCLOUD,
                            mediaUrl = url,
                            durationSec = (durMs / 1000L).toInt().coerceAtLeast(1),
                            thumbnailUrl = artworkUrl
                        )
                    )
                }
            }
        }.getOrDefault(emptyList())
    }

    /**
     * Resolves a SoundCloud track permalink URL into a direct playable MP3/HLS audio URL
     * for native Media3 ExoPlayer playback (avoids Android WebView iframe autoplay blocks).
     */
    suspend fun resolveSoundCloudStreamUrl(permalinkUrl: String): String? = withContext(Dispatchers.IO) {
        val cleanUrl = permalinkUrl.trim()
        if (!cleanUrl.startsWith("http")) return@withContext null

        val ua = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36"
        var clientId = getSoundCloudClientId(false) ?: return@withContext null

        fun callResolve(cid: String): Pair<Int, String?> {
            val encoded = URLEncoder.encode(cleanUrl, "UTF-8")
            val req = Request.Builder()
                .url("https://api-v2.soundcloud.com/resolve?url=$encoded&client_id=$cid")
                .header("User-Agent", ua)
                .get()
                .build()
            return directClient.newCall(req).execute().use { res ->
                res.code to (if (res.isSuccessful) res.body?.string() else null)
            }
        }

        runCatching {
            var (code, body) = callResolve(clientId)
            if (code == 401 || code == 403) {
                clientId = getSoundCloudClientId(true) ?: return@runCatching null
                val retry = callResolve(clientId)
                code = retry.first
                body = retry.second
            }
            if (code !in 200..299 || body.isNullOrBlank()) return@runCatching null

            val trackJson = JSONObject(body)
            val trackAuth = trackJson.optString("track_authorization", "").trim()
            val transcodings = trackJson.optJSONObject("media")?.optJSONArray("transcodings")
                ?: return@runCatching null

            // Prefer progressive MP3 first, fallback to HLS audio
            var chosenUrl: String? = null
            var fallbackHlsUrl: String? = null
            for (i in 0 until transcodings.length()) {
                val tc = transcodings.optJSONObject(i) ?: continue
                val tcUrl = tc.optString("url", "").trim()
                if (!tcUrl.startsWith("http")) continue
                val protocol = tc.optJSONObject("format")?.optString("protocol", "").orEmpty()
                if (protocol.equals("progressive", ignoreCase = true)) {
                    chosenUrl = tcUrl
                    break
                } else if (fallbackHlsUrl == null && protocol.equals("hls", ignoreCase = true)) {
                    fallbackHlsUrl = tcUrl
                }
            }
            val targetTc = chosenUrl ?: fallbackHlsUrl ?: return@runCatching null
            val sep = if (targetTc.contains("?")) "&" else "?"
            val authPart = if (trackAuth.isNotEmpty()) {
                "&track_authorization=${URLEncoder.encode(trackAuth, "UTF-8")}"
            } else {
                ""
            }
            val streamReq = Request.Builder()
                .url("$targetTc${sep}client_id=$clientId$authPart")
                .header("User-Agent", ua)
                .get()
                .build()
            directClient.newCall(streamReq).execute().use { res ->
                if (!res.isSuccessful) return@runCatching null
                val sBody = res.body?.string() ?: return@runCatching null
                JSONObject(sBody).optString("url", "").takeIf { it.startsWith("http") }
            }
        }.getOrNull()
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
