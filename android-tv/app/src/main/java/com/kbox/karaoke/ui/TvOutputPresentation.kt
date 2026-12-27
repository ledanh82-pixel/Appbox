package com.kbox.karaoke.ui

import android.app.Presentation
import android.content.Context
import android.os.Bundle
import android.view.Display
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.TextView
import com.kbox.karaoke.R

/**
 * Màn hình xuất hình TV độc lập qua ngõ HDMI (DisplayManager Presentation).
 * Khi Box có cả VGA (màn chọn bài/cài đặt) và HDMI (TV), nội dung phát video,
 * mã QR, lời chào và điểm karaoke sẽ tự động xuất sang HDMI TV này.
 * Nếu Box chỉ có duy nhất ngõ HDMI thì Presentation này không mở và MainActivity
 * sẽ hiển thị toàn bộ trên màn hình HDMI.
 */
class TvOutputPresentation(
    outerContext: Context,
    display: Display
) : Presentation(outerContext, display) {

    lateinit var videoSlot: FrameLayout
        private set
    lateinit var greetingBar: FrameLayout
        private set
    lateinit var greetingMarquee: OutlinedTextView
        private set
    lateinit var qrCard: LinearLayout
        private set
    lateinit var qrCode: TextView
        private set
    lateinit var scoreOverlay: FrameLayout
        private set
    lateinit var scoreValue: TextView
        private set
    lateinit var scoreVerdict: TextView
        private set
    lateinit var scoreTickerTop: TextView
        private set
    lateinit var scoreTickerBottom: TextView
        private set

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.presentation_tv_out)
        videoSlot = findViewById(R.id.tvOutVideoSlot)
        greetingBar = findViewById(R.id.tvOutGreetingBar)
        greetingMarquee = findViewById(R.id.tvOutGreetingMarquee)
        qrCard = findViewById(R.id.tvOutQrCard)
        qrCode = findViewById(R.id.tvOutQrCode)
        scoreOverlay = findViewById(R.id.tvOutScoreOverlay)
        scoreValue = findViewById(R.id.tvOutScoreValue)
        scoreVerdict = findViewById(R.id.tvOutScoreVerdict)
        scoreTickerTop = findViewById(R.id.tvOutScoreTickerTop)
        scoreTickerBottom = findViewById(R.id.tvOutScoreTickerBottom)
    }
}
