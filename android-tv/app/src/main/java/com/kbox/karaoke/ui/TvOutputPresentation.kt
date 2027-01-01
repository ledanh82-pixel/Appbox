package com.kbox.karaoke.ui

import android.app.Presentation
import android.content.Context
import android.os.Bundle
import android.view.Display
import android.widget.FrameLayout
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.ProgressBar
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
    lateinit var qrBitmap: ImageView
        private set
    lateinit var qrCode: TextView
        private set
    lateinit var pausedBadge: LinearLayout
        private set
    lateinit var pausedLabel: TextView
        private set
    lateinit var logoRow: LinearLayout
        private set
    lateinit var sourceLogoBadge: LinearLayout
        private set
    lateinit var sourceLogoIcon: ImageView
        private set
    lateinit var sourceLogoLabel: TextView
        private set
    lateinit var scoreOverlay: FrameLayout
        private set
    lateinit var scoreValue: TextView
        private set
    lateinit var scoreVerdict: TextView
        private set
    lateinit var volumeOsd: LinearLayout
        private set
    lateinit var volumeValue: TextView
        private set
    lateinit var volumeProgress: ProgressBar
        private set

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.presentation_tv_out)
        videoSlot = findViewById(R.id.tvOutVideoSlot)
        greetingBar = findViewById(R.id.tvOutGreetingBar)
        greetingMarquee = findViewById(R.id.tvOutGreetingMarquee)
        qrCard = findViewById(R.id.tvOutQrCard)
        qrBitmap = findViewById(R.id.ivOutQrBitmap)
        qrCode = findViewById(R.id.tvOutQrCode)
        pausedBadge = findViewById(R.id.tvOutPausedBadge)
        pausedLabel = findViewById(R.id.tvOutPausedLabel)
        logoRow = findViewById(R.id.tvOutLogoRow)
        sourceLogoBadge = findViewById(R.id.tvOutSourceLogoBadge)
        sourceLogoIcon = findViewById(R.id.ivOutSourceLogoIcon)
        sourceLogoLabel = findViewById(R.id.tvOutSourceLogoLabel)
        scoreOverlay = findViewById(R.id.tvOutScoreOverlay)
        scoreValue = findViewById(R.id.tvOutScoreValue)
        scoreVerdict = findViewById(R.id.tvOutScoreVerdict)
        volumeOsd = findViewById(R.id.tvOutVolumeOsd)
        volumeValue = findViewById(R.id.tvOutVolumeValue)
        volumeProgress = findViewById(R.id.pbOutVolumeOsd)
    }
}
