package com.kbox.karaoke.legacy

/**
 * Generates 100% ES5-compatible HTML/JS stages for Android 4.3 (API 18) WebKit 534.30.
 * Avoids ES6 syntax (let/const/arrow/fetch) so older Android 4.3 - 5.x WebViews render smoothly.
 */
object LegacyWebStageHelper {

    fun escapeHtml(raw: String): String =
        raw.replace("&", "&amp;")
            .replace("<", "&lt;")
            .replace(">", "&gt;")
            .replace("\"", "&quot;")
            .replace("'", "&#39;")

    fun buildYoutubeCompatStage(youtubeId: String, title: String): String {
        val safeId = youtubeId.replace(Regex("[^A-Za-z0-9_-]"), "")
        val safeTitle = escapeHtml(title)
        val thumbUrl = "https://i.ytimg.com/vi/$safeId/hqdefault.jpg"
        val embedUrl = "https://www.youtube.com/embed/$safeId?autoplay=1&rel=0&playsinline=1&fs=1&modestbranding=1"
        return "<!DOCTYPE html><html><head><meta charset='utf-8'/>" +
            "<meta name='viewport' content='width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no'/>" +
            "<style>" +
            "html,body{margin:0;padding:0;width:100%;height:100%;background:#000;overflow:hidden;font-family:sans-serif;color:#fff;}" +
            "#thumb{position:absolute;top:0;left:0;width:100%;height:100%;object-fit:cover;opacity:0.35;}" +
            "#player{position:absolute;top:0;left:0;width:100%;height:100%;border:0;background:transparent;z-index:2;}" +
            "#fallback{position:absolute;left:12px;right:12px;bottom:12px;z-index:3;background:rgba(9,13,22,0.82);padding:8px 12px;border-radius:8px;font-size:12px;}" +
            "#btnExt{display:inline-block;margin-left:10px;padding:4px 10px;background:#D97706;color:#fff;text-decoration:none;border-radius:5px;font-weight:bold;}" +
            "</style></head><body>" +
            "<img id='thumb' src='$thumbUrl' alt=''/>" +
            "<iframe id='player' src='$embedUrl' allowfullscreen='allowfullscreen'></iframe>" +
            "<div id='fallback'><b>$safeTitle</b>" +
            "<a id='btnExt' href='javascript:void(0)' onclick='if(window.AndroidLegacy&&AndroidLegacy.openExternal){AndroidLegacy.openExternal(\"$safeId\");}'>Mở YouTube ngoài</a>" +
            "</div>" +
            "<script>" +
            "(function(){" +
            "  var t=null,c=0;" +
            "  document.addEventListener('contextmenu',function(e){" +
            "    e.preventDefault();" +
            "    if(window.AndroidLegacy&&AndroidLegacy.onRightClick){AndroidLegacy.onRightClick();}" +
            "  },true);" +
            "  setTimeout(function(){" +
            "    var fb=document.getElementById('fallback');" +
            "    if(fb){fb.style.opacity='0.65';}" +
            "  },5000);" +
            "})();" +
            "</script></body></html>"
    }

    fun buildThumbnailStage(title: String, artist: String, thumbUrl: String, statusText: String): String {
        val safeTitle = escapeHtml(title)
        val safeArtist = escapeHtml(artist)
        val safeStatus = escapeHtml(statusText)
        val safeThumb = escapeHtml(thumbUrl)
        val imgTag = if (safeThumb.isNotEmpty()) {
            "<img style='position:absolute;top:0;left:0;width:100%;height:100%;object-fit:cover;opacity:0.45;' src='$safeThumb' alt=''/>"
        } else {
            ""
        }
        return "<!DOCTYPE html><html><head><meta charset='utf-8'/>" +
            "<style>" +
            "html,body{margin:0;padding:0;width:100%;height:100%;background:#090D16;color:#fff;font-family:sans-serif;overflow:hidden;}" +
            ".box{position:relative;width:100%;height:100%;display:table;}" +
            ".cell{display:table-cell;vertical-align:middle;text-align:center;position:relative;z-index:2;padding:24px;}" +
            ".badge{display:inline-block;padding:4px 10px;background:#D97706;border-radius:6px;font-size:11px;font-weight:bold;margin-bottom:10px;}" +
            ".title{font-size:20px;font-weight:bold;margin:0 0 6px 0;text-shadow:0 2px 6px #000;}" +
            ".sub{font-size:13px;color:#CBD5E1;text-shadow:0 1px 4px #000;}" +
            "</style></head><body><div class='box'>$imgTag<div class='cell'>" +
            "<div class='badge'>$safeStatus</div>" +
            "<div class='title'>$safeTitle</div>" +
            "<div class='sub'>$safeArtist</div>" +
            "</div></div>" +
            "<script>document.addEventListener('contextmenu',function(e){e.preventDefault();if(window.AndroidLegacy&&AndroidLegacy.onRightClick){AndroidLegacy.onRightClick();}},true);</script>" +
            "</body></html>"
    }
}
