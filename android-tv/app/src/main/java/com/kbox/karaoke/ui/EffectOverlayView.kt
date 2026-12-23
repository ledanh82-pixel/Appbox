package com.kbox.karaoke.ui

import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.util.AttributeSet
import android.view.View
import com.kbox.karaoke.data.EffectType
import kotlin.math.cos
import kotlin.math.sin
import kotlin.random.Random

/**
 * View hiệu ứng trong suốt (Hoa đào, Tim, Pháo hoa, Tuyết, Nốt nhạc, Kim tuyến)
 * chạy đè mượt mà lên trên ExoPlayer PlayerView mà không chặn thao tác chạm/D-pad.
 */
class EffectOverlayView @JvmOverloads constructor(
    context: Context,
    attrs: AttributeSet? = null
) : View(context, attrs) {

    private data class Particle(
        var x: Float,
        var y: Float,
        var vx: Float,
        var vy: Float,
        var size: Float,
        var phase: Float,
        var color: Int
    )

    private val paint = Paint(Paint.ANTI_ALIAS_FLAG)
    private val particles = mutableListOf<Particle>()
    private var effectType: EffectType = EffectType.NONE
    private var lastFrameMs: Long = 0L

    fun setEffect(type: EffectType) {
        effectType = type
        particles.clear()
        if (type != EffectType.NONE && width > 0 && height > 0) {
            seedParticles()
        }
        lastFrameMs = System.currentTimeMillis()
        invalidate()
    }

    override fun onSizeChanged(w: Int, h: Int, oldw: Int, oldh: Int) {
        super.onSizeChanged(w, h, oldw, oldh)
        if (effectType != EffectType.NONE && w > 0 && h > 0) {
            seedParticles()
        }
    }

    private fun seedParticles() {
        particles.clear()
        val count = when (effectType) {
            EffectType.SNOW -> 42
            EffectType.PETALS -> 26
            EffectType.HEARTS -> 18
            EffectType.NOTES -> 18
            EffectType.SPARKLES -> 28
            EffectType.FIREWORKS -> 30
            EffectType.NONE -> 0
        }
        repeat(count) {
            particles.add(createParticle(scatter = true))
        }
    }

    private fun createParticle(scatter: Boolean): Particle {
        val w = width.coerceAtLeast(1).toFloat()
        val h = height.coerceAtLeast(1).toFloat()
        val color = when (effectType) {
            EffectType.PETALS -> Color.parseColor("#F9A8D4")
            EffectType.HEARTS -> Color.parseColor("#FB7185")
            EffectType.SNOW -> Color.WHITE
            EffectType.NOTES -> listOf("#C4B5FD", "#FDE047", "#67E8F9").random().let(Color::parseColor)
            EffectType.SPARKLES -> listOf("#FDE047", "#FFFFFF", "#F59E0B").random().let(Color::parseColor)
            EffectType.FIREWORKS -> listOf("#FDE047", "#FB7185", "#38BDF8", "#C084FC").random().let(Color::parseColor)
            EffectType.NONE -> Color.TRANSPARENT
        }
        val upward = effectType == EffectType.HEARTS || effectType == EffectType.NOTES
        return Particle(
            x = Random.nextFloat() * w,
            y = if (scatter) Random.nextFloat() * h else if (upward) h + 20f else -20f,
            vx = (Random.nextFloat() - 0.5f) * 36f,
            vy = if (upward) -(35f + Random.nextFloat() * 45f) else 26f + Random.nextFloat() * 48f,
            size = when (effectType) {
                EffectType.SNOW -> 3f + Random.nextFloat() * 5f
                EffectType.PETALS -> 7f + Random.nextFloat() * 7f
                EffectType.HEARTS -> 12f + Random.nextFloat() * 10f
                EffectType.NOTES -> 22f + Random.nextFloat() * 12f
                else -> 5f + Random.nextFloat() * 7f
            },
            phase = Random.nextFloat() * 6.28f,
            color = color
        )
    }

    override fun onDraw(canvas: Canvas) {
        super.onDraw(canvas)
        if (effectType == EffectType.NONE || particles.isEmpty()) return

        val now = System.currentTimeMillis()
        val dt = ((now - lastFrameMs) / 1000f).coerceIn(0f, 0.05f)
        lastFrameMs = now
        val w = width.toFloat()
        val h = height.toFloat()

        paint.textAlign = Paint.Align.CENTER

        for (i in particles.indices) {
            val p = particles[i]
            p.phase += dt * 2.1f
            p.x += (p.vx + sin(p.phase) * 18f) * dt
            p.y += p.vy * dt

            if (effectType == EffectType.FIREWORKS) {
                val radius = p.size * (0.5f + 0.5f * sin(p.phase).toFloat())
                paint.color = p.color
                paint.alpha = (150 + 100 * cos(p.phase)).toInt().coerceIn(40, 255)
                canvas.drawCircle(p.x, p.y, radius.coerceAtLeast(1.5f), paint)
                if (p.y > h * 0.65f || p.y < 0f) particles[i] = createParticle(scatter = true)
                continue
            }

            if (p.y > h + 30f || p.y < -35f || p.x < -30f || p.x > w + 30f) {
                particles[i] = createParticle(scatter = false)
            }

            paint.color = p.color
            paint.alpha = 205

            when (effectType) {
                EffectType.NOTES -> {
                    paint.textSize = p.size
                    canvas.drawText("♪", p.x, p.y, paint)
                }
                EffectType.HEARTS -> {
                    paint.textSize = p.size
                    canvas.drawText("♥", p.x, p.y, paint)
                }
                EffectType.PETALS -> {
                    canvas.save()
                    canvas.translate(p.x, p.y)
                    canvas.rotate(p.phase * 35f)
                    canvas.drawOval(-p.size, -p.size * 0.5f, p.size, p.size * 0.5f, paint)
                    canvas.restore()
                }
                else -> {
                    canvas.drawCircle(p.x, p.y, p.size, paint)
                }
            }
        }

        postInvalidateOnAnimation()
    }
}
