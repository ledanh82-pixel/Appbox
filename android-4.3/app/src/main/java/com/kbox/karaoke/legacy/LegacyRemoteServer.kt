package com.kbox.karaoke.legacy

import org.json.JSONArray
import org.json.JSONObject
import java.io.BufferedInputStream
import java.io.ByteArrayOutputStream
import java.io.OutputStream
import java.net.InetSocketAddress
import java.net.ServerSocket
import java.net.Socket
import java.net.URLDecoder
import java.util.concurrent.Executors

/**
 * Zero-dependency LAN HTTP remote server on port 8765 for Android 4.3 TV Box.
 * Compatible with KBOX Remote Control APK (both modern and 4.3) and phone browsers.
 */
class LegacyRemoteServer(
    private val port: Int = 8765,
    private val stateProvider: () -> JSONObject,
    private val commandHandler: (JSONObject) -> Unit,
    private val searchHandler: (source: String, query: String) -> List<LegacySong>
) {
    @Volatile
    private var running = false
    private var serverSocket: ServerSocket? = null
    private val pool = Executors.newCachedThreadPool()

    fun start() {
        if (running) return
        running = true
        Thread({
            runCatching {
                val ss = ServerSocket()
                ss.reuseAddress = true
                ss.bind(InetSocketAddress("0.0.0.0", port))
                serverSocket = ss
                while (running) {
                    val c = runCatching { ss.accept() }.getOrNull() ?: continue
                    pool.execute { handleClient(c) }
                }
            }
        }, "kbox-l43-remote").apply { isDaemon = true; start() }
    }

    fun stop() {
        running = false
        runCatching { serverSocket?.close() }
        runCatching { pool.shutdownNow() }
    }

    private fun handleClient(socket: Socket) {
        socket.use { s ->
            runCatching {
                s.soTimeout = 10_000
                val input = BufferedInputStream(s.getInputStream())
                val out = s.getOutputStream()
                val headerText = readHeaders(input) ?: return
                val lines = headerText.split("\r\n")
                if (lines.isEmpty()) return
                val parts = lines[0].split(" ")
                if (parts.size < 2) return
                val method = parts[0].uppercase()
                val fullPath = parts[1]
                val qIdx = fullPath.indexOf('?')
                val path = if (qIdx >= 0) fullPath.substring(0, qIdx) else fullPath
                val query = if (qIdx >= 0) fullPath.substring(qIdx + 1) else ""

                var contentLen = 0
                for (i in 1 until lines.size) {
                    val idx = lines[i].indexOf(':')
                    if (idx > 0 && lines[i].substring(0, idx).trim().equals("content-length", true)) {
                        contentLen = lines[i].substring(idx + 1).trim().toIntOrNull()?.coerceIn(0, 65536) ?: 0
                    }
                }
                val body = if (contentLen > 0) String(readBytes(input, contentLen), Charsets.UTF_8) else ""

                when {
                    method == "OPTIONS" -> send(out, 204, "No Content", "text/plain", ByteArray(0))
                    method == "GET" && path == "/api/state" ->
                        send(out, 200, "OK", "application/json; charset=utf-8", stateProvider().toString().toByteArray(Charsets.UTF_8))
                    method == "POST" && path == "/api/command" -> {
                        val obj = runCatching { JSONObject(body.ifBlank { "{}" }) }.getOrNull() ?: JSONObject()
                        commandHandler(obj)
                        send(out, 200, "OK", "application/json; charset=utf-8", "{\"ok\":true}".toByteArray(Charsets.UTF_8))
                    }
                    method == "GET" && path == "/api/search" -> {
                        val params = parseQuery(query)
                        val src = params["source"].orEmpty().ifBlank { "YOUTUBE" }.uppercase()
                        val q = params["q"].orEmpty()
                        val arr = JSONArray()
                        searchHandler(src, q).forEach { arr.put(it.toJson()) }
                        send(out, 200, "OK", "application/json; charset=utf-8", JSONObject().put("results", arr).toString().toByteArray(Charsets.UTF_8))
                    }
                    else -> {
                        val html = "<html><body style='background:#06090F;color:#fff;font-family:sans-serif;padding:24px'><h2>KBOX Karaoke 4.3</h2><p>Máy chủ điều khiển đang chạy trên cổng $port. Hãy mở app KBOX Remote Control để kết nối.</p></body></html>"
                        send(out, 200, "OK", "text/html; charset=utf-8", html.toByteArray(Charsets.UTF_8))
                    }
                }
            }
        }
    }

    private fun readHeaders(input: BufferedInputStream): String? {
        val baos = ByteArrayOutputStream()
        var state = 0
        while (baos.size() < 8192) {
            val b = input.read()
            if (b == -1) return null
            baos.write(b)
            state = when {
                state == 0 && b == '\r'.code -> 1
                state == 1 && b == '\n'.code -> 2
                state == 2 && b == '\r'.code -> 3
                state == 3 && b == '\n'.code -> break
                else -> 0
            }
        }
        return String(baos.toByteArray(), Charsets.UTF_8)
    }

    private fun readBytes(input: BufferedInputStream, len: Int): ByteArray {
        val buf = ByteArray(len)
        var off = 0
        while (off < len) {
            val r = input.read(buf, off, len - off)
            if (r <= 0) break
            off += r
        }
        return buf
    }

    private fun parseQuery(q: String): Map<String, String> {
        val map = HashMap<String, String>()
        if (q.isBlank()) return map
        for (pair in q.split("&")) {
            val idx = pair.indexOf('=')
            if (idx > 0) {
                val k = runCatching { URLDecoder.decode(pair.substring(0, idx), "UTF-8") }.getOrDefault("")
                val v = runCatching { URLDecoder.decode(pair.substring(idx + 1), "UTF-8") }.getOrDefault("")
                map[k] = v
            }
        }
        return map
    }

    private fun send(out: OutputStream, code: Int, msg: String, ct: String, body: ByteArray) {
        val header = "HTTP/1.1 $code $msg\r\n" +
            "Content-Type: $ct\r\n" +
            "Content-Length: ${body.size}\r\n" +
            "Access-Control-Allow-Origin: *\r\n" +
            "Access-Control-Allow-Methods: GET,POST,OPTIONS\r\n" +
            "Access-Control-Allow-Headers: Content-Type,X-Kbox-Pin\r\n" +
            "Connection: close\r\n\r\n"
        out.write(header.toByteArray(Charsets.UTF_8))
        if (body.isNotEmpty()) out.write(body)
        out.flush()
    }
}
