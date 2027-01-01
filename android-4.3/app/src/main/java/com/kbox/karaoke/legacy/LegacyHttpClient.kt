package com.kbox.karaoke.legacy

import org.json.JSONArray
import org.json.JSONObject
import java.io.BufferedReader
import java.io.InputStreamReader
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder
import java.util.Calendar
import java.util.Locale
import javax.net.ssl.HttpsURLConnection

/**
 * Pure java.net.HttpURLConnection client patched with TLS 1.2 for Android 4.3 (API 18).
 */
class LegacyHttpClient(private val apiBaseUrl: String) {

    private val sslFactory = runCatching { Tls12SocketFactory.build() }.getOrNull()
    private val ua = "Mozilla/5.0 (Windows NT 6.1; rv:60.0) Gecko/20100101 Firefox/60.0"

    @Volatile
    private var cachedScClientId: String = ""

    fun httpGet(urlStr: String, timeoutMs: Int = 8000): String {
        val conn = (URL(urlStr).openConnection() as HttpURLConnection)
        try {
            if (conn is HttpsURLConnection && sslFactory != null) {
                conn.sslSocketFactory = sslFactory
            }
            conn.requestMethod = "GET"
            conn.connectTimeout = timeoutMs
            conn.readTimeout = timeoutMs
            conn.instanceFollowRedirects = true
            conn.setRequestProperty("User-Agent", ua)
            conn.setRequestProperty("Accept-Language", "vi-VN,vi;q=0.9,en;q=0.7")
            conn.setRequestProperty("Cache-Control", "no-cache, no-store")
            if (conn.responseCode !in 200..299) return ""
            return BufferedReader(InputStreamReader(conn.inputStream, "UTF-8")).use { it.readText() }
        } catch (_: Throwable) {
            return ""
        } finally {
            conn.disconnect()
        }
    }

    fun checkUpdate(manifestUrl: String, currentVersion: String): String {
        val body = httpGet(manifestUrl, 5000)
        if (body.isBlank()) return ""
        return runCatching {
            val obj = JSONObject(body)
            val remoteName = obj.optString("versionName").trim()
            if (remoteName.isNotBlank() && remoteName != currentVersion) remoteName else ""
        }.getOrDefault("")
    }

    fun searchYoutube(query: String, seed: Int): List<LegacySong> {
        val trimmed = query.trim()
        val year = Calendar.getInstance().get(Calendar.YEAR)
        val pool = listOf(
            "karaoke nhạc trẻ mới nhất $year",
            "karaoke hit mới nhất $year",
            "karaoke tuyển chọn mới nhất $year",
            "karaoke ballad mới nhất $year",
            "karaoke bolero mới nhất $year",
            "karaoke remix mới nhất $year"
        )
        val isFresh = trimmed.isEmpty() || trimmed.equals("karaoke", ignoreCase = true)
        val effective = if (isFresh) pool[Math.abs(seed) % pool.size] else trimmed
        val encoded = URLEncoder.encode(effective, "UTF-8")

        // 1) Backend proxy (if reachable on LAN / server)
        if (apiBaseUrl.startsWith("http")) {
            val sortParam = if (isFresh) "&sort=new&fresh=1&_t=${System.currentTimeMillis()}" else ""
            val body = httpGet("$apiBaseUrl/api/youtube/search?q=$encoded&embedOnly=1$sortParam", 3500)
            val fromProxy = parseProxyYoutube(body)
            if (fromProxy.isNotEmpty()) return fromProxy
        }

        // 2) Direct YouTube search via TLS 1.2 (this week -> this month -> fallback)
        if (isFresh) {
            val week = parseYoutubeHtml(httpGet("https://www.youtube.com/results?search_query=$encoded&sp=EgIIAw%3D%3D", 8000))
                .filterNot { isStaleSong(it.title) }
            if (week.size >= 6) return week
            val month = parseYoutubeHtml(httpGet("https://www.youtube.com/results?search_query=$encoded&sp=EgIIBA%3D%3D", 8000))
                .filterNot { isStaleSong(it.title) }
            val merged = (week + month).distinctBy { it.youtubeId }
            if (merged.isNotEmpty()) return merged
        }
        return parseYoutubeHtml(httpGet("https://www.youtube.com/results?search_query=$encoded", 8000))
    }

    private fun isStaleSong(title: String): Boolean =
        title.lowercase(Locale.getDefault()).contains("mot vong viet nam") ||
            title.lowercase(Locale.getDefault()).contains("một vòng việt nam")

    private fun parseProxyYoutube(body: String): List<LegacySong> {
        if (body.isBlank()) return emptyList()
        return runCatching {
            val arr = JSONObject(body).optJSONArray("results") ?: return emptyList()
            val out = ArrayList<LegacySong>()
            for (i in 0 until arr.length()) {
                val o = arr.optJSONObject(i) ?: continue
                val id = o.optString("youtubeId")
                val title = o.optString("title")
                if (id.length == 11 && title.isNotBlank()) {
                    out.add(
                        LegacySong(
                            id = "yt-$id",
                            title = title,
                            artist = o.optString("channel", "YouTube"),
                            sourceType = "YOUTUBE",
                            youtubeId = id,
                            durationSec = o.optInt("durationSec", 240)
                        )
                    )
                }
            }
            out
        }.getOrDefault(emptyList())
    }

    private fun parseYoutubeHtml(html: String): List<LegacySong> {
        if (html.isBlank()) return emptyList()
        val results = ArrayList<LegacySong>()
        val seen = HashSet<String>()
        val regex = Regex("\"videoId\":\"([A-Za-z0-9_-]{11})\".{0,260}?\"title\":\\{\"runs\":\\[\\{\"text\":\"([^\"]+)\"")
        for (m in regex.findAll(html)) {
            val id = m.groupValues[1]
            if (!seen.add(id)) continue
            val title = m.groupValues[2].replace("\\u0026", "&").replace("\\\"", "\"")
            results.add(
                LegacySong(
                    id = "yt-$id",
                    title = title,
                    artist = "YouTube Karaoke",
                    sourceType = "YOUTUBE",
                    youtubeId = id
                )
            )
            if (results.size >= 16) break
        }
        return results
    }

    fun searchSoundCloud(query: String): List<LegacySong> {
        val q = query.trim().ifBlank { "nhac viet remix" }
        val encoded = URLEncoder.encode(q, "UTF-8")

        // 1) Backend proxy first
        if (apiBaseUrl.startsWith("http")) {
            val body = httpGet("$apiBaseUrl/api/soundcloud/search?q=$encoded", 3500)
            val parsed = runCatching {
                val arr = JSONObject(body).optJSONArray("results") ?: return@runCatching emptyList<LegacySong>()
                val out = ArrayList<LegacySong>()
                for (i in 0 until arr.length()) {
                    val o = arr.optJSONObject(i) ?: continue
                    val id = o.optString("id")
                    val title = o.optString("title")
                    if (title.isNotBlank()) {
                        out.add(
                            LegacySong(
                                id = "sc-$id",
                                title = title,
                                artist = o.optString("artist", "SoundCloud"),
                                sourceType = "SOUNDCLOUD",
                                mediaUrl = o.optString("mediaUrl"),
                                permalinkUrl = o.optString("permalinkUrl"),
                                durationSec = o.optInt("durationSec", 210)
                            )
                        )
                    }
                }
                out
            }.getOrDefault(emptyList())
            if (parsed.isNotEmpty()) return parsed
        }

        // 2) Direct SoundCloud v2 API via TLS 1.2
        val cid = fetchSoundCloudClientId()
        if (cid.isBlank()) return emptyList()
        val body = httpGet("https://api-v2.soundcloud.com/search/tracks?q=$encoded&limit=15&client_id=$cid", 7000)
        if (body.isBlank()) return emptyList()
        return runCatching {
            val arr = JSONObject(body).optJSONArray("collection") ?: return emptyList()
            val out = ArrayList<LegacySong>()
            for (i in 0 until arr.length()) {
                val o = arr.optJSONObject(i) ?: continue
                val id = o.optLong("id").toString()
                val title = o.optString("title")
                val user = o.optJSONObject("user")?.optString("username").orEmpty().ifBlank { "SoundCloud" }
                val permalink = o.optString("permalink_url")
                var progressiveUrl = ""
                val trans = o.optJSONObject("media")?.optJSONArray("transcodings") ?: JSONArray()
                for (j in 0 until trans.length()) {
                    val t = trans.optJSONObject(j) ?: continue
                    val proto = t.optJSONObject("format")?.optString("protocol").orEmpty()
                    if (proto == "progressive") {
                        progressiveUrl = t.optString("url")
                        break
                    }
                }
                if (title.isNotBlank()) {
                    out.add(
                        LegacySong(
                            id = "sc-$id",
                            title = title,
                            artist = user,
                            sourceType = "SOUNDCLOUD",
                            mediaUrl = progressiveUrl,
                            permalinkUrl = permalink,
                            durationSec = (o.optInt("duration", 210000) / 1000).coerceAtLeast(30)
                        )
                    )
                }
            }
            out
        }.getOrDefault(emptyList())
    }

    fun resolveSoundCloudStream(transcodingOrMediaUrl: String): String {
        if (transcodingOrMediaUrl.isBlank()) return ""
        if (transcodingOrMediaUrl.endsWith(".mp3") || transcodingOrMediaUrl.contains("sndcdn.com")) {
            return transcodingOrMediaUrl
        }
        val cid = fetchSoundCloudClientId()
        if (cid.isBlank()) return ""
        val sep = if (transcodingOrMediaUrl.contains("?")) "&" else "?"
        val body = httpGet("$transcodingOrMediaUrl${sep}client_id=$cid", 7000)
        if (body.isBlank()) return ""
        return runCatching { JSONObject(body).optString("url") }.getOrDefault("")
    }

    private fun fetchSoundCloudClientId(): String {
        if (cachedScClientId.isNotBlank()) return cachedScClientId
        val html = httpGet("https://soundcloud.com/", 6000)
        val jsUrls = Regex("https://a-v2\\.sndcdn\\.com/assets/[A-Za-z0-9_-]+\\.js")
            .findAll(html).map { it.value }.toList().takeLast(6)
        val cidRegex = Regex("client_id\\s*[:=]\\s*\"([a-zA-Z0-9]{20,40})\"")
        for (jsUrl in jsUrls) {
            val js = httpGet(jsUrl, 6000)
            val m = cidRegex.find(js)
            if (m != null) {
                cachedScClientId = m.groupValues[1]
                return cachedScClientId
            }
        }
        return ""
    }
}
