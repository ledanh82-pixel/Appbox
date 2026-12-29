package com.kbox.karaoke.ui

import android.content.Context
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.os.Handler
import android.os.Looper
import android.util.AttributeSet
import android.view.Gravity
import android.view.View
import android.widget.Button
import android.widget.HorizontalScrollView
import android.widget.LinearLayout
import android.widget.PopupMenu
import android.widget.TextView
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONArray
import org.json.JSONObject
import java.util.concurrent.Executors
import java.util.concurrent.TimeUnit

/**
 * Bàn phím riêng tích hợp trực tiếp bên trong ứng dụng Android TV Box.
 * Hỗ trợ: Tiếng Việt, Tiếng Anh, Tiếng Hàn (ghép âm tiết Hangul), Tiếng Nhật,
 * Tiếng Hoa, Tiếng Thái, Vẽ tay (nhận diện nét chữ) và Số & Ký tự (?123).
 */
class CustomKeyboardView @JvmOverloads constructor(
    context: Context,
    attrs: AttributeSet? = null,
    defStyleAttr: Int = 0
) : LinearLayout(context, attrs, defStyleAttr) {

    interface Listener {
        fun onInsertText(text: String)
        fun onReplaceLastHangul(jamo: String)
        fun onBackspace()
        fun onSubmit()
    }

    enum class Language(val code: String, val label: String, val shortCode: String) {
        VI("vi", "Tiếng Việt", "VI"),
        EN("en", "Tiếng Anh", "EN"),
        KO("ko", "Tiếng Hàn", "한"),
        JA("ja", "Tiếng Nhật", "あ"),
        ZH("zh", "Tiếng Hoa", "中"),
        TH("th", "Tiếng Thái", "ไ"),
        HANDWRITE("handwrite", "Vẽ tay", "✎")
    }

    private val prefs = context.getSharedPreferences("kbox_player_prefs", Context.MODE_PRIVATE)
    private val mainHandler = Handler(Looper.getMainLooper())
    private val executor = Executors.newSingleThreadExecutor()
    private val httpClient = OkHttpClient.Builder()
        .connectTimeout(4, TimeUnit.SECONDS)
        .readTimeout(5, TimeUnit.SECONDS)
        .build()

    var listener: Listener? = null

    private var currentLang: Language = loadSavedLanguage()
    private var isSymbolMode: Boolean = false
    private var isUpperCase: Boolean = false
    private var isGboardTheme: Boolean = prefs.getString("keyboard_theme", "android") == "gboard"
    private var handwriteItc: String = "zh-t-i0-handwrit"
    private var candidateList: List<String> = emptyList()

    private val keysContainer = LinearLayout(context).apply {
        orientation = VERTICAL
        layoutParams = LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.WRAP_CONTENT)
    }

    private val dp = resources.displayMetrics.density

    init {
        orientation = VERTICAL
        setPadding((6 * dp).toInt(), (6 * dp).toInt(), (6 * dp).toInt(), (6 * dp).toInt())
        isClickable = true
        isFocusable = false
        applyThemeBackground()
        addView(keysContainer)
        rebuildKeyboard()
    }

    private fun loadSavedLanguage(): Language {
        val code = prefs.getString("keyboard_lang", "vi")
        return Language.entries.firstOrNull { it.code == code } ?: Language.VI
    }

    fun getCurrentLanguage(): Language = currentLang

    fun setLanguage(lang: Language) {
        currentLang = lang
        isSymbolMode = false
        prefs.edit().putString("keyboard_lang", lang.code).apply()
        rebuildKeyboard()
    }

    fun refreshTheme() {
        isGboardTheme = prefs.getString("keyboard_theme", "android") == "gboard"
        applyThemeBackground()
        rebuildKeyboard()
    }

    private fun applyThemeBackground() {
        val bgColor = if (isGboardTheme) "#F0141820" else "#F00C0F14"
        background = GradientDrawable().apply {
            setColor(Color.parseColor(bgColor))
            cornerRadius = 12 * dp
            setStroke((1 * dp).toInt(), Color.parseColor("#33FFFFFF"))
        }
    }

    private fun makeKeyDrawable(special: Boolean = false, accent: Boolean = false): GradientDrawable {
        val fill = when {
            accent -> "#D97706"
            special && isGboardTheme -> "#28303D"
            special -> "#1C212A"
            isGboardTheme -> "#232934"
            else -> "#151921"
        }
        val radius = if (isGboardTheme) 8 * dp else 5 * dp
        return GradientDrawable().apply {
            setColor(Color.parseColor(fill))
            cornerRadius = radius
            setStroke((1 * dp).toInt(), Color.parseColor(if (accent) "#F59E0B" else "#1EFFFFFF"))
        }
    }

    private fun createKeyButton(
        label: String,
        weight: Float = 1f,
        special: Boolean = false,
        accent: Boolean = false,
        textSp: Float = 15.5f,
        heightDp: Int = 34,
        onClick: () -> Unit
    ): Button {
        return Button(context).apply {
            text = label
            isAllCaps = false
            textSize = textSp
            includeFontPadding = false
            typeface = Typeface.DEFAULT_BOLD
            setTextColor(Color.parseColor(if (accent) "#FFFFFF" else "#F8FAFC"))
            background = makeKeyDrawable(special, accent)
            minWidth = 0
            minimumWidth = 0
            minHeight = 0
            minimumHeight = 0
            setPadding((2 * dp).toInt(), 0, (2 * dp).toInt(), 0)
            isFocusable = true
            layoutParams = LayoutParams(0, (heightDp * dp).toInt(), weight).apply {
                setMargins((1.5f * dp).toInt(), (1.5f * dp).toInt(), (1.5f * dp).toInt(), (1.5f * dp).toInt())
            }
            setOnClickListener { onClick() }
        }
    }

    private fun addKeyRow(keys: List<String>, includeShift: Boolean = false, includeBackspace: Boolean = false) {
        val row = LinearLayout(context).apply {
            orientation = HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            layoutParams = LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.WRAP_CONTENT)
        }
        if (includeShift) {
            row.addView(
                createKeyButton(if (isUpperCase) "⬆" else "⇧", weight = 1.35f, special = true, accent = isUpperCase) {
                    isUpperCase = !isUpperCase
                    rebuildKeyboard()
                }
            )
        }
        for (raw in keys) {
            val shown = if (isUpperCase && (currentLang == Language.VI || currentLang == Language.EN) && !isSymbolMode) {
                raw.uppercase()
            } else {
                raw
            }
            row.addView(
                createKeyButton(shown, weight = 1f) {
                    if (currentLang == Language.KO && !isSymbolMode) {
                        listener?.onReplaceLastHangul(shown)
                    } else {
                        listener?.onInsertText(shown)
                    }
                    if (isUpperCase) {
                        isUpperCase = false
                        rebuildKeyboard()
                    }
                }
            )
        }
        if (includeBackspace) {
            row.addView(
                createKeyButton("⌫", weight = 1.4f, special = true, textSp = 17f) {
                    listener?.onBackspace()
                }
            )
        }
        keysContainer.addView(row)
    }

    private fun rebuildKeyboard() {
        keysContainer.removeAllViews()

        if (isSymbolMode) {
            addKeyRow(listOf("1", "2", "3", "4", "5", "6", "7", "8", "9", "0"))
            addKeyRow(listOf("@", "#", "$", "_", "&", "-", "+", "(", ")", "/"))
            addKeyRow(listOf("*", "\"", "'", ":", ";", "!", "?", ",", "."), includeBackspace = true)
            addBottomBar()
            return
        }

        when (currentLang) {
            Language.VI, Language.EN, Language.ZH -> {
                if (currentLang == Language.ZH) {
                    addQuickSuggestionRow(listOf("卡拉OK", "歌", "爱", "你", "我", "心", "夜", "情", "梦", "风"))
                }
                addKeyRow(listOf("q", "w", "e", "r", "t", "y", "u", "i", "o", "p"))
                addKeyRow(listOf("a", "s", "d", "f", "g", "h", "j", "k", "l"))
                addKeyRow(listOf("z", "x", "c", "v", "b", "n", "m"), includeShift = true, includeBackspace = true)
            }
            Language.KO -> {
                addKeyRow(listOf("ㅂ", "ㅈ", "ㄷ", "ㄱ", "ㅅ", "ㅛ", "ㅕ", "ㅑ", "ㅐ", "ㅔ"))
                addKeyRow(listOf("ㅁ", "ㄴ", "ㅇ", "ㄹ", "ㅎ", "ㅗ", "ㅓ", "ㅏ", "ㅣ"))
                addKeyRow(listOf("ㅋ", "ㅌ", "ㅊ", "ㅍ", "ㅠ", "ㅜ", "ㅡ"), includeBackspace = true)
            }
            Language.JA -> {
                addKeyRow(listOf("あ", "い", "う", "え", "お", "か", "き", "く", "け", "こ"))
                addKeyRow(listOf("さ", "し", "す", "せ", "そ", "た", "ち", "つ", "て", "と"))
                addKeyRow(listOf("な", "に", "ぬ", "ね", "の", "は", "ひ", "ふ", "へ", "ほ"), includeBackspace = true)
                addKeyRow(listOf("ま", "み", "む", "め", "も", "ら", "り", "る", "れ", "ろ"))
            }
            Language.TH -> {
                addKeyRow(listOf("ๆ", "ไ", "ำ", "พ", "ะ", "ั", "ี", "ร", "น", "ย", "บ"))
                addKeyRow(listOf("ฟ", "ห", "ก", "ด", "เ", "้", "่", "า", "ส", "ว"))
                addKeyRow(listOf("ผ", "ป", "แ", "อ", "ิ", "ื", "ท", "ม", "ใ", "ฝ"), includeBackspace = true)
            }
            Language.HANDWRITE -> {
                buildHandwritingUi()
            }
        }

        addBottomBar()
    }

    private fun addQuickSuggestionRow(items: List<String>) {
        val scroll = HorizontalScrollView(context).apply {
            isHorizontalScrollBarEnabled = false
            layoutParams = LayoutParams(LayoutParams.MATCH_PARENT, (34 * dp).toInt()).apply {
                bottomMargin = (3 * dp).toInt()
            }
        }
        val strip = LinearLayout(context).apply {
            orientation = HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
        }
        for (item in items) {
            val tv = TextView(context).apply {
                text = item
                textSize = 15f
                typeface = Typeface.DEFAULT_BOLD
                setTextColor(Color.parseColor("#F8FAFC"))
                background = makeKeyDrawable(special = true)
                gravity = Gravity.CENTER
                setPadding((12 * dp).toInt(), (3 * dp).toInt(), (12 * dp).toInt(), (3 * dp).toInt())
                layoutParams = LayoutParams(LayoutParams.WRAP_CONTENT, (30 * dp).toInt()).apply {
                    marginEnd = (5 * dp).toInt()
                }
                setOnClickListener { listener?.onInsertText(item) }
            }
            strip.addView(tv)
        }
        scroll.addView(strip)
        keysContainer.addView(scroll)
    }

    private fun buildHandwritingUi() {
        val scripts = listOf(
            "Hoa" to "zh-t-i0-handwrit",
            "Nhật" to "ja-t-i0-handwrit",
            "Hàn" to "ko-t-i0-handwrit",
            "Việt" to "vi-t-i0-handwrit",
            "Anh" to "en-t-i0-handwrit"
        )

        val scriptRow = LinearLayout(context).apply {
            orientation = HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            layoutParams = LayoutParams(LayoutParams.MATCH_PARENT, (32 * dp).toInt()).apply {
                bottomMargin = (4 * dp).toInt()
            }
        }

        val pad = HandwritingCanvasView(context).apply {
            layoutParams = LayoutParams(LayoutParams.MATCH_PARENT, (116 * dp).toInt()).apply {
                bottomMargin = (4 * dp).toInt()
            }
        }

        for ((label, itc) in scripts) {
            val active = handwriteItc == itc
            val chip = Button(context).apply {
                text = label
                isAllCaps = false
                textSize = 11f
                setTextColor(Color.parseColor(if (active) "#FFFFFF" else "#CBD5E1"))
                background = makeKeyDrawable(special = true, accent = active)
                minWidth = 0
                minimumWidth = 0
                minHeight = 0
                minimumHeight = 0
                setPadding((10 * dp).toInt(), 0, (10 * dp).toInt(), 0)
                layoutParams = LayoutParams(0, (28 * dp).toInt(), 1f).apply {
                    marginEnd = (4 * dp).toInt()
                }
                setOnClickListener {
                    handwriteItc = itc
                    candidateList = emptyList()
                    rebuildKeyboard()
                }
            }
            scriptRow.addView(chip)
        }

        val clearBtn = Button(context).apply {
            text = "Xóa nét"
            isAllCaps = false
            textSize = 11f
            setTextColor(Color.parseColor("#FB7185"))
            background = makeKeyDrawable(special = true)
            minWidth = 0
            minimumWidth = 0
            minHeight = 0
            minimumHeight = 0
            setPadding((10 * dp).toInt(), 0, (10 * dp).toInt(), 0)
            layoutParams = LayoutParams(LayoutParams.WRAP_CONTENT, (28 * dp).toInt())
            setOnClickListener {
                pad.clearCanvas()
                candidateList = emptyList()
                rebuildKeyboard()
            }
        }
        scriptRow.addView(clearBtn)

        val backspaceBtn = Button(context).apply {
            text = "⌫"
            isAllCaps = false
            textSize = 13f
            setTextColor(Color.parseColor("#F8FAFC"))
            background = makeKeyDrawable(special = true)
            minWidth = 0
            minimumWidth = 0
            minHeight = 0
            minimumHeight = 0
            setPadding((9 * dp).toInt(), 0, (9 * dp).toInt(), 0)
            layoutParams = LayoutParams(LayoutParams.WRAP_CONTENT, (28 * dp).toInt()).apply {
                marginStart = (4 * dp).toInt()
            }
            setOnClickListener { listener?.onBackspace() }
        }
        scriptRow.addView(backspaceBtn)

        val candidatesToShow = if (candidateList.isNotEmpty()) {
            candidateList
        } else {
            when (handwriteItc) {
                "ja-t-i0-handwrit" -> listOf("あ", "愛", "夢", "歌", "夜", "心", "光")
                "ko-t-i0-handwrit" -> listOf("노래", "사랑", "밤", "꿈", "마음")
                "vi-t-i0-handwrit" -> listOf("a", "ă", "â", "đ", "ê", "ô", "ơ", "ư")
                "en-t-i0-handwrit" -> listOf("a", "e", "i", "o", "u", "k", "s")
                else -> listOf("爱", "你", "我", "歌", "心", "夜", "梦", "情")
            }
        }

        val candidateScroll = HorizontalScrollView(context).apply {
            isHorizontalScrollBarEnabled = false
            layoutParams = LayoutParams(LayoutParams.MATCH_PARENT, (34 * dp).toInt()).apply {
                bottomMargin = (4 * dp).toInt()
            }
        }
        val candidateStrip = LinearLayout(context).apply {
            orientation = HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
        }

        fun renderCandidates(items: List<String>) {
            candidateStrip.removeAllViews()
            for (cand in items) {
                val tv = TextView(context).apply {
                    text = cand
                    textSize = 14f
                    setTextColor(Color.parseColor("#FFFFFF"))
                    background = makeKeyDrawable(special = true)
                    gravity = Gravity.CENTER
                    setPadding((14 * dp).toInt(), (4 * dp).toInt(), (14 * dp).toInt(), (4 * dp).toInt())
                    layoutParams = LayoutParams(LayoutParams.WRAP_CONTENT, (30 * dp).toInt()).apply {
                        marginEnd = (6 * dp).toInt()
                    }
                    setOnClickListener {
                        listener?.onInsertText(cand)
                        pad.clearCanvas()
                        candidateList = emptyList()
                    }
                }
                candidateStrip.addView(tv)
            }
        }

        renderCandidates(candidatesToShow)
        candidateScroll.addView(candidateStrip)

        pad.onStrokeFinished = {
            recognizeHandwriting(pad, handwriteItc) { results ->
                if (results.isNotEmpty()) {
                    candidateList = results
                    renderCandidates(results)
                }
            }
        }

        keysContainer.addView(scriptRow)
        keysContainer.addView(candidateScroll)
        keysContainer.addView(pad)
    }

    private fun recognizeHandwriting(
        pad: HandwritingCanvasView,
        itc: String,
        onResult: (List<String>) -> Unit
    ) {
        val strokesSnapshot = pad.getStrokes().map { it.toList() }
        val w = pad.width.coerceAtLeast(200)
        val h = pad.height.coerceAtLeast(100)
        if (strokesSnapshot.isEmpty()) return

        executor.execute {
            val found = runCatching {
                val ink = JSONArray()
                for (stroke in strokesSnapshot) {
                    val xs = JSONArray()
                    val ys = JSONArray()
                    val ts = JSONArray()
                    for (pt in stroke) {
                        xs.put(pt.x.toInt())
                        ys.put(pt.y.toInt())
                        ts.put(pt.t)
                    }
                    ink.put(JSONArray().put(xs).put(ys).put(ts))
                }
                val payload = JSONObject()
                    .put("options", "enable_pre_space")
                    .put(
                        "requests",
                        JSONArray().put(
                            JSONObject()
                                .put(
                                    "writing_guide",
                                    JSONObject()
                                        .put("writing_area_width", w)
                                        .put("writing_area_height", h)
                                )
                                .put("ink", ink)
                                .put("language", itc.substringBefore("-"))
                        )
                    )
                    .toString()

                val req = Request.Builder()
                    .url("https://inputtools.google.com/request?itc=$itc&app=demopage")
                    .post(payload.toRequestBody("application/json; charset=utf-8".toMediaType()))
                    .build()

                httpClient.newCall(req).execute().use { res ->
                    if (!res.isSuccessful) return@use emptyList()
                    val body = res.body?.string().orEmpty()
                    val arr = JSONArray(body)
                    if (arr.optString(0) != "SUCCESS") return@use emptyList()
                    val cands = arr.optJSONArray(1)?.optJSONArray(0)?.optJSONArray(1)
                        ?: return@use emptyList()
                    buildList {
                        for (i in 0 until cands.length().coerceAtMost(10)) {
                            val s = cands.optString(i).trim()
                            if (s.isNotEmpty()) add(s)
                        }
                    }
                }
            }.getOrDefault(emptyList())

            mainHandler.post { onResult(found) }
        }
    }

    private fun addBottomBar() {
        val row = LinearLayout(context).apply {
            orientation = HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            layoutParams = LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.WRAP_CONTENT).apply {
                topMargin = (2 * dp).toInt()
            }
        }

        row.addView(
            createKeyButton(if (isSymbolMode) "ABC" else "?123", weight = 1.25f, special = true, textSp = 12.5f, heightDp = 36) {
                isSymbolMode = !isSymbolMode
                rebuildKeyboard()
            }
        )

        val globeBtn = createKeyButton("🌐 ${currentLang.shortCode}", weight = 1.2f, special = true, textSp = 12.5f, heightDp = 36) {}
        globeBtn.setOnClickListener { anchor -> showLanguageMenu(anchor) }
        row.addView(globeBtn)

        row.addView(
            createKeyButton(currentLang.label, weight = 3.7f, special = false, textSp = 13f, heightDp = 36) {
                listener?.onInsertText(" ")
            }
        )

        row.addView(
            createKeyButton(".", weight = 0.85f, special = true, textSp = 17f, heightDp = 36) {
                listener?.onInsertText(".")
            }
        )

        row.addView(
            createKeyButton("→", weight = 1.25f, accent = true, textSp = 18f, heightDp = 36) {
                listener?.onSubmit()
            }
        )

        keysContainer.addView(row)
    }

    private fun showLanguageMenu(anchor: View) {
        val menu = PopupMenu(context, anchor)
        Language.entries.forEachIndexed { idx, lang ->
            menu.menu.add(0, idx, idx, "${lang.shortCode}  ${lang.label}")
        }
        menu.setOnMenuItemClickListener { item ->
            val selected = Language.entries.getOrNull(item.itemId) ?: return@setOnMenuItemClickListener false
            setLanguage(selected)
            true
        }
        menu.show()
    }

    companion object {
        private val KO_CHOSEONG = listOf(
            'ㄱ', 'ㄲ', 'ㄴ', 'ㄷ', 'ㄸ', 'ㄹ', 'ㅁ', 'ㅂ', 'ㅃ', 'ㅅ',
            'ㅆ', 'ㅇ', 'ㅈ', 'ㅉ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ'
        )
        private val KO_JUNGSEONG = listOf(
            'ㅏ', 'ㅐ', 'ㅑ', 'ㅒ', 'ㅓ', 'ㅔ', 'ㅕ', 'ㅖ', 'ㅗ', 'ㅘ', 'ㅙ',
            'ㅚ', 'ㅛ', 'ㅜ', 'ㅝ', 'ㅞ', 'ㅟ', 'ㅠ', 'ㅡ', 'ㅢ', 'ㅣ'
        )
        private val KO_JONGSEONG = listOf(
            '\u0000', 'ㄱ', 'ㄲ', 'ㄳ', 'ㄴ', 'ㄵ', 'ㄶ', 'ㄷ', 'ㄹ', 'ㄺ', 'ㄻ', 'ㄼ', 'ㄽ', 'ㄾ',
            'ㄿ', 'ㅀ', 'ㅁ', 'ㅂ', 'ㅄ', 'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ'
        )
        private val KO_COMPOUND_V = mapOf(
            "ㅗㅏ" to 'ㅘ', "ㅗㅐ" to 'ㅙ', "ㅗㅣ" to 'ㅚ',
            "ㅜㅓ" to 'ㅝ', "ㅜㅔ" to 'ㅞ', "ㅜㅣ" to 'ㅟ',
            "ㅡㅣ" to 'ㅢ'
        )
        private val KO_COMPOUND_J = mapOf(
            "ㄱㅅ" to 'ㄳ', "ㄴㅈ" to 'ㄵ', "ㄴㅎ" to 'ㄶ',
            "ㄹㄱ" to 'ㄺ', "ㄹㅁ" to 'ㄻ', "ㄹㅂ" to 'ㄼ', "ㄹㅅ" to 'ㄽ', "ㄹㅌ" to 'ㄾ', "ㄹㅍ" to 'ㄿ', "ㄹㅎ" to 'ㅀ',
            "ㅂㅅ" to 'ㅄ'
        )
        private val KO_SPLIT_J = KO_COMPOUND_J.entries.associate { (k, v) -> v to (k[0] to k[1]) }

        fun composeHangul(prev: String, jamoStr: String): String {
            if (jamoStr.isEmpty()) return prev
            val jamo = jamoStr[0]
            if (prev.isEmpty()) return jamoStr
            val last = prev[prev.length - 1]
            val rest = prev.substring(0, prev.length - 1)
            val code = last.code
            val isConsonant = jamo in KO_CHOSEONG
            val isVowel = jamo in KO_JUNGSEONG

            if (code in 0xAC00..0xD7A3) {
                val sIdx = code - 0xAC00
                val cho = sIdx / 588
                val jung = (sIdx % 588) / 28
                val jong = sIdx % 28

                if (isVowel) {
                    if (jong == 0) {
                        val merged = KO_COMPOUND_V["${KO_JUNGSEONG[jung]}$jamo"]
                        if (merged != null) {
                            val nextJung = KO_JUNGSEONG.indexOf(merged)
                            return rest + (0xAC00 + (cho * 21 + nextJung) * 28).toChar()
                        }
                    } else {
                        val jongChar = KO_JONGSEONG[jong]
                        val split = KO_SPLIT_J[jongChar]
                        val remainJong = if (split != null) KO_JONGSEONG.indexOf(split.first) else 0
                        val moveCho = KO_CHOSEONG.indexOf(split?.second ?: jongChar)
                        if (moveCho != -1) {
                            val first = (0xAC00 + (cho * 21 + jung) * 28 + remainJong).toChar()
                            val second = (0xAC00 + (moveCho * 21 + KO_JUNGSEONG.indexOf(jamo)) * 28).toChar()
                            return rest + first + second
                        }
                    }
                    return prev + jamo
                }

                if (isConsonant) {
                    if (jong == 0) {
                        val nextJong = KO_JONGSEONG.indexOf(jamo)
                        if (nextJong > 0) {
                            return rest + (0xAC00 + (cho * 21 + jung) * 28 + nextJong).toChar()
                        }
                    } else {
                        val merged = KO_COMPOUND_J["${KO_JONGSEONG[jong]}$jamo"]
                        if (merged != null) {
                            val nextJong = KO_JONGSEONG.indexOf(merged)
                            return rest + (0xAC00 + (cho * 21 + jung) * 28 + nextJong).toChar()
                        }
                    }
                    return prev + jamo
                }
            }

            val prevCho = KO_CHOSEONG.indexOf(last)
            if (prevCho != -1 && isVowel) {
                return rest + (0xAC00 + (prevCho * 21 + KO_JUNGSEONG.indexOf(jamo)) * 28).toChar()
            }
            return prev + jamo
        }
    }
}
