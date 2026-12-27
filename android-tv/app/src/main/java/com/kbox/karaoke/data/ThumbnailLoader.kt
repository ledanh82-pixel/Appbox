package com.kbox.karaoke.data

import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.os.Handler
import android.os.Looper
import android.util.LruCache
import android.widget.ImageView
import okhttp3.OkHttpClient
import okhttp3.Request
import java.util.concurrent.Executors
import java.util.concurrent.TimeUnit

/**
 * Bộ tải và cache thumbnail nhẹ (LRU memory cache + OkHttp) không phụ thuộc thư viện ngoài.
 * Tự động kiểm tra tag để tránh gán nhầm ảnh khi RecyclerView tái sử dụng ViewHolder.
 */
object ThumbnailLoader {
    private val mainHandler = Handler(Looper.getMainLooper())
    private val executor = Executors.newFixedThreadPool(4)

    private val client = OkHttpClient.Builder()
        .connectTimeout(5, TimeUnit.SECONDS)
        .readTimeout(8, TimeUnit.SECONDS)
        .build()

    private val memoryCache = object : LruCache<String, Bitmap>(
        ((Runtime.getRuntime().maxMemory() / 1024L).toInt() / 12).coerceIn(4096, 24576)
    ) {
        override fun sizeOf(key: String, value: Bitmap): Int {
            return (value.byteCount / 1024).coerceAtLeast(1)
        }
    }

    fun youtubeThumbUrl(youtubeId: String): String {
        return "https://i.ytimg.com/vi/$youtubeId/mqdefault.jpg"
    }

    fun load(imageView: ImageView, url: String?, fallbackRes: Int? = null) {
        val safeUrl = url?.trim().orEmpty()
        imageView.tag = safeUrl

        if (safeUrl.isEmpty()) {
            if (fallbackRes != null) {
                imageView.setImageResource(fallbackRes)
            } else {
                imageView.setImageDrawable(null)
            }
            return
        }

        val cached = memoryCache.get(safeUrl)
        if (cached != null && !cached.isRecycled) {
            imageView.setImageBitmap(cached)
            return
        }

        if (fallbackRes != null) {
            imageView.setImageResource(fallbackRes)
        } else {
            imageView.setImageDrawable(null)
        }

        executor.execute {
            val bitmap = runCatching {
                val req = Request.Builder().url(safeUrl).get().build()
                client.newCall(req).execute().use { res ->
                    if (!res.isSuccessful) return@use null
                    val bytes = res.body?.bytes() ?: return@use null
                    val opts = BitmapFactory.Options().apply {
                        inPreferredConfig = Bitmap.Config.RGB_565
                    }
                    BitmapFactory.decodeByteArray(bytes, 0, bytes.size, opts)
                }
            }.getOrNull() ?: return@execute

            memoryCache.put(safeUrl, bitmap)
            mainHandler.post {
                if (imageView.tag == safeUrl) {
                    imageView.setImageBitmap(bitmap)
                }
            }
        }
    }
}
