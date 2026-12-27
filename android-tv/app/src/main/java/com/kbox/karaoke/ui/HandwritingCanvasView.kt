package com.kbox.karaoke.ui

import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Path
import android.graphics.drawable.GradientDrawable
import android.util.AttributeSet
import android.view.MotionEvent
import android.view.View

/**
 * Khung vẽ tay native trên Android TV Box để nhận diện chữ Hoa, Nhật, Hàn, Việt, Anh.
 * Hỗ trợ chuột, màn hình cảm ứng và bút vẽ.
 */
class HandwritingCanvasView @JvmOverloads constructor(
    context: Context,
    attrs: AttributeSet? = null,
    defStyleAttr: Int = 0
) : View(context, attrs, defStyleAttr) {

    data class StrokePoint(val x: Float, val y: Float, val t: Long)

    var onStrokeFinished: (() -> Unit)? = null

    private val strokePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = Color.parseColor("#F8FAFC")
        style = Paint.Style.STROKE
        strokeWidth = 6f * resources.displayMetrics.density
        strokeCap = Paint.Cap.ROUND
        strokeJoin = Paint.Join.ROUND
    }

    private val hintPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = Color.parseColor("#475569")
        textSize = 13f * resources.displayMetrics.density
        textAlign = Paint.Align.CENTER
    }

    private val guidePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = Color.parseColor("#1EFFFFFF")
        strokeWidth = 1f * resources.displayMetrics.density
    }

    private val paths = mutableListOf<Path>()
    private val strokes = mutableListOf<MutableList<StrokePoint>>()
    private var currentPath: Path? = null
    private var currentStroke: MutableList<StrokePoint>? = null
    private var startTimeMs: Long = 0L

    init {
        background = GradientDrawable().apply {
            setColor(Color.parseColor("#090C11"))
            cornerRadius = 8f * resources.displayMetrics.density
            setStroke((1f * resources.displayMetrics.density).toInt(), Color.parseColor("#2AFFFFFF"))
        }
        isClickable = true
        isFocusable = false
    }

    fun hasStrokes(): Boolean = strokes.isNotEmpty()

    fun getStrokes(): List<List<StrokePoint>> = strokes

    fun clearCanvas() {
        paths.clear()
        strokes.clear()
        currentPath = null
        currentStroke = null
        invalidate()
    }

    fun undoStroke(): Boolean {
        if (strokes.isEmpty()) return false
        strokes.removeAt(strokes.lastIndex)
        if (paths.isNotEmpty()) paths.removeAt(paths.lastIndex)
        invalidate()
        return true
    }

    override fun onDraw(canvas: Canvas) {
        super.onDraw(canvas)
        val w = width.toFloat()
        val h = height.toFloat()
        // Đường kẻ mờ giữa khung giúp căn chữ Hoa/Nhật/Hàn dễ hơn
        canvas.drawLine(w * 0.5f, h * 0.12f, w * 0.5f, h * 0.88f, guidePaint)
        canvas.drawLine(w * 0.08f, h * 0.5f, w * 0.92f, h * 0.5f, guidePaint)

        if (paths.isEmpty() && currentPath == null) {
            canvas.drawText("Vẽ chữ bằng chuột hoặc cảm ứng tại đây", w / 2f, h / 2f + 4f, hintPaint)
        }
        for (p in paths) {
            canvas.drawPath(p, strokePaint)
        }
        currentPath?.let { canvas.drawPath(it, strokePaint) }
    }

    override fun onTouchEvent(event: MotionEvent): Boolean {
        parent?.requestDisallowInterceptTouchEvent(true)
        val x = event.x.coerceIn(0f, width.toFloat())
        val y = event.y.coerceIn(0f, height.toFloat())
        val now = System.currentTimeMillis()

        when (event.actionMasked) {
            MotionEvent.ACTION_DOWN -> {
                if (strokes.isEmpty()) startTimeMs = now
                val p = Path().apply { moveTo(x, y) }
                val s = mutableListOf(StrokePoint(x, y, now - startTimeMs))
                currentPath = p
                currentStroke = s
                invalidate()
                return true
            }
            MotionEvent.ACTION_MOVE -> {
                currentPath?.lineTo(x, y)
                currentStroke?.add(StrokePoint(x, y, now - startTimeMs))
                invalidate()
                return true
            }
            MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> {
                currentPath?.let { paths.add(it) }
                currentStroke?.let {
                    if (it.size == 1) {
                        it.add(StrokePoint(x + 0.5f, y + 0.5f, now - startTimeMs + 10))
                    }
                    strokes.add(it)
                }
                currentPath = null
                currentStroke = null
                invalidate()
                onStrokeFinished?.invoke()
                return true
            }
        }
        return super.onTouchEvent(event)
    }
}
