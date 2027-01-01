package com.kbox.karaoke.server

import com.kbox.karaoke.data.KaraokeSong
import com.kbox.karaoke.data.SourceType
import org.json.JSONArray
import org.json.JSONObject
import java.io.BufferedInputStream
import java.io.ByteArrayOutputStream
import java.io.OutputStream
import java.net.InetSocketAddress
import java.net.ServerSocket
import java.net.Socket
import java.net.URLDecoder
import java.nio.charset.StandardCharsets
import java.util.concurrent.ExecutorService
import java.util.concurrent.Executors

/**
 * Lightweight zero-dependency LAN HTTP remote server running inside the KBOX Android TV Box app.
 * - Allows KBOX Remote Control (web/PWA/phone app) to pair via the TV QR code and control playback directly over Wi-Fi.
 * - Serves a self-contained Vietnamese mobile web remote at "/" and "/remote" so scanning with a phone camera works immediately.
 */
class KboxRemoteServer(
    private val port: Int = 8765,
    private val stateProvider: () -> JSONObject,
    private val pinValidator: (String) -> Boolean,
    private val commandHandler: (JSONObject) -> Unit,
    private val searchHandler: (source: String, query: String) -> List<KaraokeSong>
) {
    @Volatile
    private var running = false
    private var serverSocket: ServerSocket? = null
    private var acceptThread: Thread? = null
    private val workerPool: ExecutorService = Executors.newCachedThreadPool()

    fun start() {
        if (running) return
        running = true
        acceptThread = Thread({
            runCatching {
                val ss = ServerSocket()
                ss.reuseAddress = true
                ss.bind(InetSocketAddress("0.0.0.0", port))
                serverSocket = ss
                while (running) {
                    val client = runCatching { ss.accept() }.getOrNull() ?: continue
                    workerPool.execute { handleClient(client) }
                }
            }
        }, "kbox-remote-server").apply {
            isDaemon = true
            start()
        }
    }

    fun stop() {
        running = false
        runCatching { serverSocket?.close() }
        serverSocket = null
        runCatching { workerPool.shutdownNow() }
    }

    private fun handleClient(socket: Socket) {
        socket.use { sock ->
            runCatching {
                sock.soTimeout = 10_000
                val input = BufferedInputStream(sock.getInputStream())
                val output = sock.getOutputStream()

                val headerText = readHeaders(input) ?: return
                val lines = headerText.split("\r\n")
                if (lines.isEmpty()) return
                val reqParts = lines[0].split(" ")
                if (reqParts.size < 2) return

                val method = reqParts[0].uppercase()
                val fullPath = reqParts[1]
                val qIdx = fullPath.indexOf('?')
                val path = if (qIdx >= 0) fullPath.substring(0, qIdx) else fullPath
                val queryString = if (qIdx >= 0) fullPath.substring(qIdx + 1) else ""

                val headers = mutableMapOf<String, String>()
                for (i in 1 until lines.size) {
                    val line = lines[i]
                    val colon = line.indexOf(':')
                    if (colon > 0) {
                        headers[line.substring(0, colon).trim().lowercase()] =
                            line.substring(colon + 1).trim()
                    }
                }

                if (method == "OPTIONS") {
                    sendResponse(output, 204, "No Content", "text/plain", ByteArray(0))
                    return
                }

                val contentLength = headers["content-length"]?.toIntOrNull()?.coerceIn(0, 65536) ?: 0
                val bodyBytes = if (contentLength > 0) readExactBytes(input, contentLength) else ByteArray(0)
                val bodyText = String(bodyBytes, StandardCharsets.UTF_8)

                when {
                    method == "GET" && (path == "/" || path == "/remote") -> {
                        val html = buildBuiltinRemoteHtml().toByteArray(StandardCharsets.UTF_8)
                        sendResponse(output, 200, "OK", "text/html; charset=utf-8", html)
                    }
                    method == "GET" && path == "/api/state" -> {
                        val json = stateProvider().toString().toByteArray(StandardCharsets.UTF_8)
                        sendResponse(output, 200, "OK", "application/json; charset=utf-8", json)
                    }
                    method == "POST" && path == "/api/command" -> {
                        val payload = runCatching { JSONObject(bodyText.ifBlank { "{}" }) }.getOrNull()
                        if (payload == null) {
                            sendJsonError(output, 400, "Dữ liệu lệnh không hợp lệ.")
                            return
                        }
                        val pin = headers["x-kbox-pin"].orEmpty().ifBlank { payload.optString("pin") }
                        if (!pinValidator(pin)) {
                            sendJsonError(output, 403, "Mã PIN chưa đúng. Hãy kiểm tra mã trên TV.")
                            return
                        }
                        commandHandler(payload)
                        val ok = JSONObject().put("ok", true).toString().toByteArray(StandardCharsets.UTF_8)
                        sendResponse(output, 200, "OK", "application/json; charset=utf-8", ok)
                    }
                    method == "GET" && path == "/api/search" -> {
                        val params = parseQueryParams(queryString)
                        val source = params["source"].orEmpty().ifBlank { "YOUTUBE" }.uppercase()
                        val query = params["q"].orEmpty()
                        val items = searchHandler(source, query)
                        val arr = JSONArray()
                        items.forEach { song ->
                            arr.put(
                                JSONObject()
                                    .put("id", song.id)
                                    .put("code", song.id.takeLast(6).uppercase())
                                    .put("title", song.title)
                                    .put("singer", song.artist)
                                    .put("author", song.artist)
                                    .put("tone", "NAM")
                                    .put("sourceType", song.sourceType.name)
                                    .put("mediaUrl", song.mediaUrl)
                                    .put("youtubeId", song.youtubeId)
                                    .put("thumbnailUrl", song.thumbnailUrl)
                                    .put("vocalMode", "BEAT_ONLY")
                                    .put("durationSec", song.durationSec)
                            )
                        }
                        val body = JSONObject().put("results", arr).toString().toByteArray(StandardCharsets.UTF_8)
                        sendResponse(output, 200, "OK", "application/json; charset=utf-8", body)
                    }
                    else -> {
                        sendJsonError(output, 404, "Not Found")
                    }
                }
            }
        }
    }

    private fun readHeaders(input: BufferedInputStream): String? {
        val baos = ByteArrayOutputStream()
        var matched = 0
        while (true) {
            val b = input.read()
            if (b == -1) return null
            baos.write(b)
            matched = when {
                (matched == 0 || matched == 2) && b == '\r'.code -> matched + 1
                (matched == 1 || matched == 3) && b == '\n'.code -> matched + 1
                b == '\r'.code -> 1
                else -> 0
            }
            if (matched == 4) break
            if (baos.size() > 16384) return null
        }
        return String(baos.toByteArray(), StandardCharsets.ISO_8859_1)
    }

    private fun readExactBytes(input: BufferedInputStream, count: Int): ByteArray {
        val out = ByteArray(count)
        var offset = 0
        while (offset < count) {
            val read = input.read(out, offset, count - offset)
            if (read == -1) break
            offset += read
        }
        return if (offset == count) out else out.copyOf(offset)
    }

    private fun parseQueryParams(query: String): Map<String, String> {
        if (query.isBlank()) return emptyMap()
        val map = mutableMapOf<String, String>()
        query.split("&").forEach { pair ->
            val eq = pair.indexOf('=')
            if (eq > 0) {
                val k = runCatching { URLDecoder.decode(pair.substring(0, eq), "UTF-8") }.getOrDefault("")
                val v = runCatching { URLDecoder.decode(pair.substring(eq + 1), "UTF-8") }.getOrDefault("")
                if (k.isNotEmpty()) map[k] = v
            }
        }
        return map
    }

    private fun sendJsonError(output: OutputStream, status: Int, msg: String) {
        val body = JSONObject().put("ok", false).put("error", msg).toString().toByteArray(StandardCharsets.UTF_8)
        sendResponse(output, status, if (status == 403) "Forbidden" else "Error", "application/json; charset=utf-8", body)
    }

    private fun sendResponse(
        output: OutputStream,
        statusCode: Int,
        reason: String,
        contentType: String,
        body: ByteArray
    ) {
        val header = buildString {
            append("HTTP/1.1 $statusCode $reason\r\n")
            append("Content-Type: $contentType\r\n")
            append("Content-Length: ${body.size}\r\n")
            append("Access-Control-Allow-Origin: *\r\n")
            append("Access-Control-Allow-Methods: GET, POST, OPTIONS\r\n")
            append("Access-Control-Allow-Headers: Content-Type, X-Kbox-Pin\r\n")
            append("Cache-Control: no-store\r\n")
            append("Connection: close\r\n\r\n")
        }.toByteArray(StandardCharsets.ISO_8859_1)
        output.write(header)
        if (body.isNotEmpty()) output.write(body)
        output.flush()
    }

    companion object {
        fun songToJson(song: KaraokeSong): JSONObject =
            JSONObject()
                .put("id", song.id)
                .put("code", song.id.takeLast(6).uppercase())
                .put("title", song.title)
                .put("singer", song.artist)
                .put("author", song.artist)
                .put("tone", "NAM")
                .put("sourceType", song.sourceType.name)
                .put("mediaUrl", song.mediaUrl)
                .put("youtubeId", song.youtubeId)
                .put("thumbnailUrl", song.thumbnailUrl)
                .put("vocalMode", "BEAT_ONLY")
                .put("durationSec", song.durationSec)

        fun songFromJson(obj: JSONObject): KaraokeSong? {
            val title = obj.optString("title").trim()
            if (title.isEmpty()) return null
            val src = when (obj.optString("sourceType").uppercase()) {
                "YOUTUBE" -> SourceType.YOUTUBE
                "SOUNDCLOUD" -> SourceType.SOUNDCLOUD
                else -> SourceType.SERVER
            }
            val id = obj.optString("id").trim().ifBlank { "rem-${System.currentTimeMillis()}" }
            return KaraokeSong(
                id = id,
                title = title,
                artist = obj.optString("singer").ifBlank { obj.optString("artist", "Karaoke") },
                sourceType = src,
                mediaUrl = obj.optString("mediaUrl"),
                youtubeId = obj.optString("youtubeId"),
                durationSec = obj.optInt("durationSec", 240),
                thumbnailUrl = obj.optString("thumbnailUrl")
            )
        }
    }

    private fun buildBuiltinRemoteHtml(): String = """
<!doctype html>
<html lang="vi">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no" />
<title>KBOX Remote Control</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#080B10;color:#F1F5F9;font-family:system-ui,-apple-system,sans-serif;display:flex;flex-direction:column;height:100dvh;overflow:hidden}
header{display:flex;align-items:center;justify-content:space-between;padding:10px 12px;background:#0C1016;border-bottom:1px solid #1E293B}
.brand{font-weight:800;font-size:14px}.sub{font-size:11px;color:#34D399}
.tabs{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;padding:8px 10px;background:#0A0D13}
.tab{border:1px solid #334155;background:#111827;color:#E2E8F0;border-radius:10px;padding:8px 4px;font-size:10px;font-weight:700}
.tab.active{background:#D97706;border-color:#F59E0B;color:#fff}
.search{display:flex;gap:6px;padding:0 10px 8px;background:#0A0D13;border-bottom:1px solid #1E293B}
.search input{flex:1;background:#000;border:1px solid #334155;color:#fff;border-radius:10px;padding:8px 10px;font-size:13px}
.search button{background:#D97706;border:none;color:#fff;border-radius:10px;padding:0 14px;font-weight:700;font-size:12px}
main{flex:1;overflow-y:auto;padding:10px}
.card{display:flex;align-items:center;justify-content:space-between;gap:8px;background:#12161E;border:1px solid #1E293B;border-radius:12px;padding:10px;margin-bottom:8px}
.card .info{min-width:0;flex:1}.card .t{font-size:13px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.card .a{font-size:11px;color:#94A3B8;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.btns{display:flex;gap:6px;flex-shrink:0}
.btn{border:none;border-radius:8px;padding:7px 10px;font-size:11px;font-weight:700;color:#fff;background:#334155}
.btn.play{background:#D97706}.btn.del{background:#991B1B}
footer{background:#0C1016;border-top:1px solid #1E293B;padding:8px 10px}
.np{display:flex;justify-content:space-between;font-size:12px;margin-bottom:6px;gap:8px}
.np .t{font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ctrl{display:grid;grid-template-columns:repeat(6,1fr);gap:6px}
.ctrl button{border:none;border-radius:10px;background:#1E293B;color:#fff;padding:10px 2px;font-size:10px;font-weight:700}
.ctrl .main{background:#D97706}
#toast{position:fixed;top:56px;left:50%;transform:translateX(-50%);background:#000;border:1px solid #475569;color:#fff;padding:6px 12px;border-radius:10px;font-size:12px;display:none}
</style>
</head>
<body>
<header><div><div class="brand">KBOX Remote Control</div><div class="sub" id="st">Đã kết nối TV Box</div></div><div id="vol" style="font-size:12px;font-weight:700;color:#FCD34D">80%</div></header>
<div class="tabs">
<button class="tab active" onclick="setTab('YOUTUBE',this)">YOUTUBE</button>
<button class="tab" onclick="setTab('SOUNDCLOUD',this)">SOUNDCLOUD</button>
<button class="tab" onclick="setTab('QUEUE',this)">HÀNG ĐỢI</button>
<button class="tab" onclick="setTab('EFFECTS',this)">HIỆU ỨNG</button>
</div>
<div class="search" id="searchBar"><input id="q" placeholder="Tìm bài karaoke mới..." /><button onclick="doSearch()">Tìm</button></div>
<main id="list"></main>
<footer>
<div class="np"><span class="t" id="nowTitle">TV đang chờ</span><span id="qCount" style="color:#F59E0B">0 bài</span></div>
<div class="ctrl">
<button class="main" onclick="cmd({type:'TOGGLE_PLAY'})" id="ppBtn">Phát</button>
<button onclick="cmd({type:'NEXT'})">Qua bài</button>
<button onclick="cmd({type:'REPLAY'})">Hát lại</button>
<button onclick="cmd({type:'TOGGLE_VOCAL'})">Tách lời</button>
<button onclick="cmd({type:'VOLUME_DOWN'})">Âm -</button>
<button onclick="cmd({type:'VOLUME_UP'})">Âm +</button>
</div>
</footer>
<div id="toast"></div>
<script>
const p=new URLSearchParams(location.search);
const pin=p.get('code')||p.get('pin')||'';
let tab='YOUTUBE',state={queue:[]},songs=[];
const fx=[{id:'fx-none',n:'Tắt hiệu ứng'},{id:'fx-petals',n:'Hoa đào bay'},{id:'fx-hearts',n:'Tim lãng mạn'},{id:'fx-fireworks',n:'Pháo hoa'},{id:'fx-snow',n:'Tuyết rơi'},{id:'fx-notes',n:'Nốt nhạc bay'},{id:'fx-sparkles',n:'Kim tuyến'}];
function toast(m){const t=document.getElementById('toast');t.textContent=m;t.style.display='block';clearTimeout(window._tt);window._tt=setTimeout(()=>t.style.display='none',2200);}
async function cmd(body,msg){
  const r=await fetch('/api/command',{method:'POST',headers:{'Content-Type':'application/json','X-Kbox-Pin':pin},body:JSON.stringify({...body,pin})});
  const j=await r.json();
  if(!r.ok){toast(j.error||'Lỗi gửi lệnh');return;}
  if(msg)toast(msg);refresh();
}
function setTab(t,el){tab=t;document.querySelectorAll('.tab').forEach(b=>b.classList.remove('active'));el.classList.add('active');document.getElementById('searchBar').style.display=(t==='YOUTUBE'||t==='SOUNDCLOUD')?'flex':'none';if(t==='YOUTUBE'||t==='SOUNDCLOUD')doSearch();else render();}
async function doSearch(){
  const q=document.getElementById('q').value.trim();
  const r=await fetch('/api/search?source='+tab+'&q='+encodeURIComponent(q));
  const j=await r.json();songs=j.results||[];render();
}
function render(){
  const box=document.getElementById('list');box.innerHTML='';
  if(tab==='QUEUE'){
    (state.queue||[]).forEach((s,i)=>{
      const d=document.createElement('div');d.className='card';
      d.innerHTML='<div class="info"><div class="t">'+(i+1)+'. '+s.title+'</div><div class="a">'+s.singer+'</div></div><div class="btns">'+(i>0?'<button class="btn" onclick="cmd({type:\'QUEUE_PRIORITIZE\',queueIndex:'+i+'},\'Đã ưu tiên\')">↑</button>':'')+'<button class="btn del" onclick="cmd({type:\'QUEUE_REMOVE\',queueIndex:'+i+'},\'Đã xóa\')">X</button></div>';
      box.appendChild(d);
    });
    if(!(state.queue||[]).length)box.innerHTML='<p style="text-align:center;color:#64748B;margin-top:40px">Hàng đợi trống</p>';
    return;
  }
  if(tab==='EFFECTS'){
    fx.forEach(f=>{
      const d=document.createElement('div');d.className='card';
      d.innerHTML='<div class="info"><div class="t">'+f.n+'</div></div><button class="btn play" onclick="cmd({type:\'SET_EFFECT\',effectId:\''+f.id+'\'},\''+f.n+'\')">Chọn</button>';
      box.appendChild(d);
    });return;
  }
  songs.forEach(s=>{
    const d=document.createElement('div');d.className='card';
    const esc=JSON.stringify(s).replace(/'/g,'&#39;');
    d.innerHTML='<div class="info"><div class="t">'+s.title+'</div><div class="a">'+s.singer+'</div></div><div class="btns"><button class="btn" onclick=\'cmd({type:"QUEUE_ADD",song:'+esc+'},"Đã thêm bài")\'>Chọn</button><button class="btn play" onclick=\'cmd({type:"PLAY_SONG",song:'+esc+'},"Đang phát")\'>Phát</button></div>';
    box.appendChild(d);
  });
}
async function refresh(){
  try{
    const r=await fetch('/api/state');state=await r.json();
    document.getElementById('vol').textContent=(state.volume||80)+'%';
    document.getElementById('nowTitle').textContent=state.currentSong?state.currentSong.title:'TV đang chờ';
    document.getElementById('qCount').textContent=(state.queue||[]).length+' bài';
    document.getElementById('ppBtn').textContent=state.isPlaying?'Tạm dừng':'Phát';
    if(tab==='QUEUE')render();
  }catch(e){document.getElementById('st').textContent='Mất kết nối Box';document.getElementById('st').style.color='#FB7185';}
}
doSearch();refresh();setInterval(refresh,2500);
</script>
</body>
</html>
""".trimIndent()
}
