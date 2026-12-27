package com.kbox.karaoke.ui

import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.Path
import android.graphics.RadialGradient
import android.graphics.Shader
import android.util.AttributeSet
import android.view.View
import kotlin.math.cos
import kotlin.math.hypot
import kotlin.math.sin
import kotlin.random.Random

/**
 * Nền video động cho màn hình chấm điểm Karaoke:
 * Đèn sân khấu quét chéo, vòng sóng neon lan tỏa, bokeh lơ lửng và pháo giấy rơi liên tục.
 * Chỉ chạy animation khi View đang hiển thị để tiết kiệm tài nguyên TV Box.
 */
class ScoreStageBgView @JvmOverloads constructor(
    context: Context,
    attrs: AttributeSet? = null,
    defStyleAttr: Int = 0
) : View(context, attrs, defStyleAttr) {

    private data class Confetti(
        var x: Float,
        var y: Float,
        var vx: Float,
        var vy: Float,
        val size: Float,
        val color: Int,
        var rot: Float,
        val vr: Float,
        val isCircle: Boolean
    )

    private data class Orb(
        var x: Float,
        var y: Float,
        val r: Float,
        val vy: Float,
        val phase: Float,
        val color: Int
    )

    private val palette = intArrayOf(
        Color.parseColor("#FCD34D"),
        Color.parseColor("#F59E0B"),
        Color.parseColor("#FB7185"),
        Color.parseColor("#38BDF8"),
        Color.parseColor("#A78BFA"),
        Color.parseColor("#34D399"),
        Color.WHITE
    )

    private val bgPaint = Paint(Paint.ANTI_ALIAS_FLAG)
    private val beamPaint = Paint(Paint.ANTI_ALIAS_FLAG)
    private val ringPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        style = Paint.Style.STROKE
        strokeWidth = 5f
    }
    private val orbPaint = Paint(Paint.ANTI_ALIAS_FLAG)
    private val confettiPaint = Paint(Paint.ANTI_ALIAS_FLAG)
    private val beamPath = Path()

    private val confettiList = mutableListOf<Confetti>()
    private val orbList = mutableListOf<Orb>()
    private var startTimeMs: Long = System.currentTimeMillis()
    private var initializedSize = false

    private fun seedParticles(w: Float, h: Float) {
        confettiList.clear()
        orbList.clear()
        val rng = Random(42)
        for (i in 0 until 44) {
            confettiList.add(
                Confetti(
                    x = rng.nextFloat() * w,
                    y = rng.nextFloat() * h - h * 0.25f,
                    vx = (rng.nextFloat() - 0.5f) * 2.2f,
                    vy = 2.0f + rng.nextFloat() * 3.8f,
                    size = 7f + rng.nextFloat() * 8f,
                    color = palette[i % palette.size],
                    rot = rng.nextFloat() * 360f,
                    vr = (rng.nextFloat() - 0.5f) * 6f,
                    isCircle = i % 3 == 0
                )
            )
        }
        for (i in 0 until 16) {
            orbList.add(
                Orb(
                    x = rng.nextFloat() * w,
                    y = rng.nextFloat() * h,
                    r = 26f + rng.nextFloat() * 54f,
                    vy = 0.5f + rng.nextFloat() * 1.1f,
                    phase = rng.nextFloat() * 6.28f,
                    color = palette[i % palette.size]
                )
            )
        }
        initializedSize = true
    }

    override fun onSizeChanged(w: Int, h: Int, oldw: Int, oldh: Int) {
        super.onSizeChanged(w, h, oldw, oldh)
        if (w > 0 && h > 0) {
            bgPaint.shader = LinearGradient(
                0f, 0f, w.toFloat(), h.toFloat(),
                intArrayOf(
                    Color.parseColor("#09071A"),
                    Color.parseColor("#1D0F38"),
                    Color.parseColor("#081826")
                ),
                null,
                Shader.TileMode.CLAMP
            )
            seedParticles(w.toFloat(), h.toFloat())
        }
    }

    override fun onVisibilityChanged(changedView: View, visibility: Int) {
        super.onVisibilityChanged(changedView, visibility)
        if (visibility == VISIBLE) {
            startTimeMs = System.currentTimeMillis()
            postInvalidateOnAnimation()
        }
    }

    private fun drawSpotlight(
        canvas: Canvas,
        ox: Float,
        oy: Float,
        angle: Double,
        spread: Double,
        colorWithAlpha: Int,
        w: Float,
        h: Float
    ) {
        val len = hypot(w.toDouble(), h.toDouble()).toFloat() * 1.25f
        val x1 = ox + (cos(angle - spread) * len).toFloat()
        val y1 = oy + (sin(angle - spread) * len).toFloat()
        val x2 = ox + (cos(angle + spread) * len).toFloat()
        val y2 = oy + (sin(angle + spread) * len).toFloat()

        beamPaint.shader = RadialGradient(
            ox, oy, len * 0.85f,
            colorWithAlpha, Color.TRANSPARENT,
            Shader.TileMode.CLAMP
        )
        beamPath.reset()
        beamPath.moveTo(ox, oy)
        beamPath.lineTo(x1, y1)
        beamPath.lineTo(x2, y2)
        beamPath.close()
        canvas.drawPath(beamPath, beamPaint)
    }

    override fun onDraw(canvas: Canvas) {
        val w = width.toFloat()
        val h = height.toFloat()
        if (w <= 0f || h <= 0f) return
        if (!initializedSize) seedParticles(w, h)

        val t = (System.currentTimeMillis() - startTimeMs) / 1000.0

        // 1. Deep neon stage gradient
        canvas.drawRect(0f, 0f, w, h, bgPaint)

        // 2. Sweeping spotlights
        drawSpotlight(
            canvas, w * 0.15f, h * 1.05f,
            -Math.PI * 0.42 + sin(t * 1.3) * 0.28, 0.22,
            Color.argb(72, 252, 211, 77), w, h
        )
        drawSpotlight(
            canvas, w * 0.85f, h * 1.05f,
            -Math.PI * 0.58 + cos(t * 1.1) * 0.28, 0.22,
            Color.argb(66, 244, 63, 94), w, h
        )
        drawSpotlight(
            canvas, w * 0.5f, -h * 0.08f,
            Math.PI * 0.5 + sin(t * 0.9) * 0.34, 0.25,
            Color.argb(58, 56, 189, 248), w, h
        )

        // 3. Expanding concentric neon rings
        val cx = w * 0.5f
        val cy = h * 0.5f
        val maxR = minOf(w, h) * 0.62f
        for (i in 0 until 3) {
            val p = ((t * 0.55 + i / 3.0) % 1.0).toFloat()
            val radius = 36f + p * maxR
            val alpha = ((1f - p) * 125f).toInt().coerceIn(0, 255)
            ringPaint.color = when (i) {
                0 -> Color.argb(alpha, 252, 211, 77)
                1 -> Color.argb(alpha, 251, 113, 133)
                else -> Color.argb(alpha, 56, 189, 248)
            }
            canvas.drawCircle(cx, cy, radius, ringPaint)
        }

        // 4. Floating bokeh orbs
        for (orb in orbList) {
            orb.y -= orb.vy
            if (orb.y + orb.r < 0f) {
                orb.y = h + orb.r
            }
            val a = (20 + (12 * sin(t * 2.0 + orb.phase)).toInt()).coerceIn(8, 45)
            orbPaint.color = orb.color
            orbPaint.alpha = a
            val ox = orb.x + (sin(t + orb.phase) * 10.0).toFloat()
            canvas.drawCircle(ox, orb.y, orb.r, orbPaint)
        }

        // 5. Falling celebratory confetti
        for (c in confettiList) {
            c.x += c.vx + (sin(t * 2.5 + c.rot * 0.02) * 0.6).toFloat()
            c.y += c.vy
            c.rot += c.vr
            if (c.y > h + 20f) {
                c.y = -18f
            }
            canvas.save()
            canvas.translate(c.x, c.y)
            canvas.rotate(c.rot)
            confettiPaint.color = c.color
            confettiPaint.alpha = 235
            if (c.isCircle) {
                canvas.drawCircle(0f, 0f, c.size * 0.5f, confettiPaint)
            } else {
                canvas.drawRect(-c.size * 0.6f, -c.size * 0.35f, c.size * 0.6f, c.size * 0.35f, confettiPaint)
            }
            canvas.restore()
        }

        if (visibility == VISIBLE) {
            postInvalidateOnAnimation()
        }
    }
}
