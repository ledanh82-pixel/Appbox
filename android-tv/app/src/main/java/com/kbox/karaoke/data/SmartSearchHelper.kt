package com.kbox.karaoke.data

import java.text.Normalizer
import kotlin.math.abs
import kotlin.math.min

/**
 * Tìm kiếm thông minh đa ngôn ngữ trên Android TV:
 * - Tự tìm ngay từ ký tự đầu tiên & hỗ trợ tìm theo chữ cái đầu (VD: "mv" -> "Một Vòng").
 * - Tự chuẩn hóa dấu tiếng Việt, Katakana/Hiragana, chữ Hoa phồn/giản thể, Chosung tiếng Hàn.
 * - Tự bỏ lỗi chính tả phổ biến & so khớp mờ (Levenshtein) theo ngôn ngữ.
 */
object SmartSearchHelper {

    data class CorrectionResult(val corrected: String, val didCorrect: Boolean)

    data class SuggestionItem(
        val label: String,
        val subtitle: String,
        val query: String,
        val isCorrection: Boolean = false,
        val sourceType: SourceType? = null
    )

    private val TYPO_RULES: List<Pair<Regex, String>> = listOf(
        Regex("\\bkara+o*k*e+\\b", RegexOption.IGNORE_CASE) to "karaoke",
        Regex("\\bkaraoe\\b", RegexOption.IGNORE_CASE) to "karaoke",
        Regex("\\bkaroke\\b", RegexOption.IGNORE_CASE) to "karaoke",
        Regex("\\bkarake\\b", RegexOption.IGNORE_CASE) to "karaoke",
        Regex("\\bkraoke\\b", RegexOption.IGNORE_CASE) to "karaoke",
        Regex("\\bkaraok\\b", RegexOption.IGNORE_CASE) to "karaoke",
        Regex("\\byoutub+\\b", RegexOption.IGNORE_CASE) to "youtube",
        Regex("\\byoutbe\\b", RegexOption.IGNORE_CASE) to "youtube",
        Regex("\\byutube\\b", RegexOption.IGNORE_CASE) to "youtube",
        Regex("\\byootube\\b", RegexOption.IGNORE_CASE) to "youtube",
        Regex("\\bsound\\s*clound\\b", RegexOption.IGNORE_CASE) to "soundcloud",
        Regex("\\bsoud\\s*cloud\\b", RegexOption.IGNORE_CASE) to "soundcloud",
        Regex("\\bsound\\s*clod\\b", RegexOption.IGNORE_CASE) to "soundcloud",
        Regex("\\bsoucloud\\b", RegexOption.IGNORE_CASE) to "soundcloud",
        Regex("\\bremx+\\b", RegexOption.IGNORE_CASE) to "remix",
        Regex("\\bremik\\b", RegexOption.IGNORE_CASE) to "remix",
        Regex("\\blofii+\\b", RegexOption.IGNORE_CASE) to "lofi",
        Regex("\\blofyi\\b", RegexOption.IGNORE_CASE) to "lofi",
        Regex("\\bbolre\\b", RegexOption.IGNORE_CASE) to "bolero",
        Regex("\\bboero\\b", RegexOption.IGNORE_CASE) to "bolero",
        Regex("\\bbolerro\\b", RegexOption.IGNORE_CASE) to "bolero"
    )

    private val ZH_TRAD_TO_SIMP = mapOf(
        '愛' to '爱', '夢' to '梦', '風' to '风', '傷' to '伤', '淚' to '泪',
        '戀' to '恋', '聽' to '听', '說' to '说', '點' to '点', '臺' to '台',
        '國' to '国', '粵' to '粤', '華' to '华', '樂' to '乐', '裡' to '里',
        '為' to '为', '無' to '无', '過' to '过', '這' to '这', '來' to '来',
        '開' to '开', '門' to '门', '聲' to '声', '會' to '会', '對' to '对',
        '時' to '时', '長' to '长', '發' to '发', '請' to '请', '歡' to '欢',
        '雲' to '云', '難' to '难', '離' to '离', '總' to '总', '還' to '还',
        '給' to '给', '讓' to '让', '見' to '见', '親' to '亲', '萬' to '万',
        '兩' to '两', '動' to '动', '舊' to '旧', '記' to '记', '誰' to '谁',
        '變' to '变', '後' to '后', '電' to '电', '話' to '话'
    )

    private val KO_CHOSUNG = charArrayOf(
        'ㄱ', 'ㄲ', 'ㄴ', 'ㄷ', 'ㄸ', 'ㄹ', 'ㅁ', 'ㅂ', 'ㅃ',
        'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅉ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ'
    )

    private val DIACRITIC_REGEX = Regex("\\p{InCombiningDiacriticalMarks}+")
    private val NON_ALNUM_REGEX = Regex("[^\\p{L}\\p{N}\\s]+")
    private val MULTI_SPACE_REGEX = Regex("\\s+")
    private val TRIPLE_LATIN_REGEX = Regex("([a-zA-Z])\\1{2,}")

    private fun foldKatakanaToHiragana(text: String): String {
        val sb = StringBuilder(text.length)
        for (ch in text) {
            if (ch in '\u30A1'..'\u30F6') sb.append((ch.code - 0x60).toChar())
            else sb.append(ch)
        }
        return sb.toString()
    }

    private fun foldChineseTradToSimp(text: String): String {
        val sb = StringBuilder(text.length)
        for (ch in text) {
            sb.append(ZH_TRAD_TO_SIMP[ch] ?: ch)
        }
        return sb.toString()
    }

    private fun extractKoreanChosung(text: String): String {
        val sb = StringBuilder(text.length)
        for (ch in text) {
            val code = ch.code
            if (code in 0xAC00..0xD7A3) {
                sb.append(KO_CHOSUNG[(code - 0xAC00) / 588])
            } else {
                sb.append(ch)
            }
        }
        return sb.toString()
    }

    fun normalize(input: String, lang: String = "vi"): String {
        if (input.isBlank()) return ""
        var out = Normalizer.normalize(input, Normalizer.Form.NFKC).lowercase()
        out = Normalizer.normalize(out, Normalizer.Form.NFD)
        out = DIACRITIC_REGEX.replace(out, "")
        out = out.replace('đ', 'd')
        out = NON_ALNUM_REGEX.replace(out, " ")
        out = MULTI_SPACE_REGEX.replace(out, " ").trim()
        out = TRIPLE_LATIN_REGEX.replace(out, "$1")
        if (lang == "ja" || out.any { it in '\u3040'..'\u30FF' }) {
            out = foldKatakanaToHiragana(out)
        }
        if (lang == "zh" || out.any { it in '\u4E00'..'\u9FFF' }) {
            out = foldChineseTradToSimp(out)
        }
        return out
    }

    private fun stripTelexNoise(text: String): String {
        return text.replace("dd", "d")
            .replace("aa", "a")
            .replace("aw", "a")
            .replace("ee", "e")
            .replace("oo", "o")
            .replace("ow", "o")
            .replace("uw", "u")
            .replace("w", "u")
    }

    fun phoneticNormalize(input: String, lang: String = "vi"): String {
        var s = normalize(input, lang)
        if (s.isEmpty()) return ""
        if (lang == "vi" || lang == "en") {
            s = stripTelexNoise(s)
                .replace(Regex("\\bgi"), "d")
                .replace(Regex("\\br"), "d")
                .replace(Regex("\\bch"), "tr")
                .replace(Regex("\\bx"), "s")
                .replace(Regex("\\bph"), "f")
                .replace("q", "c")
                .replace("k", "c")
                .replace("y", "i")
                .replace(Regex("([a-z])\\1+"), "$1")
        }
        return s
    }

    fun getInitials(input: String, lang: String = "vi"): String {
        val norm = normalize(input, lang)
        if (norm.isEmpty()) return ""
        return norm.split(" ").filter { it.isNotEmpty() }.joinToString("") { it.first().toString() }
    }

    fun autoCorrectQuery(rawQuery: String, lang: String = "vi"): CorrectionResult {
        val trimmed = MULTI_SPACE_REGEX.replace(rawQuery, " ").trim()
        if (trimmed.isEmpty()) return CorrectionResult("", false)
        var next = TRIPLE_LATIN_REGEX.replace(trimmed, "$1")
        for ((regex, replacement) in TYPO_RULES) {
            next = regex.replace(next) { mr ->
                if (mr.value == mr.value.uppercase()) replacement.uppercase() else replacement
            }
        }
        if (lang == "zh" || next.any { it in '\u4E00'..'\u9FFF' }) {
            next = foldChineseTradToSimp(next)
        }
        return CorrectionResult(next, !next.equals(trimmed, ignoreCase = true))
    }

    private fun levenshteinCapped(a: String, b: String, maxDist: Int = 2): Int {
        if (a == b) return 0
        if (abs(a.length - b.length) > maxDist) return maxDist + 1
        if (a.isEmpty()) return b.length
        if (b.isEmpty()) return a.length

        var prev = IntArray(b.length + 1) { it }
        for (i in 1..a.length) {
            val curr = IntArray(b.length + 1)
            curr[0] = i
            var rowMin = i
            for (j in 1..b.length) {
                val cost = if (a[i - 1] == b[j - 1]) 0 else 1
                val v = min(min(prev[j] + 1, curr[j - 1] + 1), prev[j - 1] + cost)
                curr[j] = v
                if (v < rowMin) rowMin = v
            }
            if (rowMin > maxDist) return maxDist + 1
            prev = curr
        }
        return prev[b.length]
    }

    fun extractCoreQuery(rawQuery: String, lang: String = "vi"): String {
        val corrected = autoCorrectQuery(rawQuery, lang).corrected
        val norm = normalize(corrected, lang)
        if (norm.isEmpty()) return ""
        return norm.split(" ").filter { it.isNotEmpty() && it != "karaoke" }.joinToString(" ")
    }

    fun scoreSongMatch(song: KaraokeSong, coreQuery: String, lang: String = "vi"): Int {
        if (coreQuery.isEmpty()) return 1
        val normQ = normalize(coreQuery, lang)
        if (normQ.isEmpty()) return 1

        val titleNorm = normalize(song.title, lang)
        val artistNorm = normalize(song.artist, lang)

        if (titleNorm.startsWith(normQ)) return 1000
        if (artistNorm.startsWith(normQ)) return 960

        if (lang == "ko" && normQ.any { it in '\u3131'..'\u314E' }) {
            if (extractKoreanChosung(song.title.lowercase()).contains(normQ)) return 800
        }

        val hasSpaces = normQ.contains(" ")
        if (!hasSpaces) {
            val titleWords = titleNorm.split(" ").filter { it.isNotEmpty() }
            val artistWords = artistNorm.split(" ").filter { it.isNotEmpty() }
            if (titleWords.any { it.startsWith(normQ) }) return 900
            if (artistWords.any { it.startsWith(normQ) }) return 850
            if (normQ.length >= 2) {
                if (titleNorm.contains(normQ)) return 750
                if (artistNorm.contains(normQ)) return 720
            }
            return 0
        }

        // Multi-word phrase (e.g. "my tam"): STRICTLY require exact typed phrase (accent-insensitive)
        if (titleNorm.contains(normQ)) return 880
        if (artistNorm.contains(normQ)) return 860

        val combined = "$titleNorm $artistNorm".trim()
        if (combined.contains(normQ)) return 780

        return 0
    }

    fun extractMatchedSegment(rawTitle: String, rawArtist: String, coreQuery: String, lang: String = "vi"): String {
        val normQ = normalize(coreQuery, lang)
        val cleanedTitle = cleanDisplayTitle(rawTitle)
        if (normQ.isEmpty()) return cleanedTitle

        val normArtist = normalize(rawArtist, lang)
        if (rawArtist.isNotBlank() && normArtist.contains(normQ)) {
            val artistSeg = rawArtist.split(Regex("\\s*(?:\\||•|-|–|—|,)\\s*")).firstOrNull()?.trim().orEmpty()
            if (artistSeg.isNotEmpty() && normalize(artistSeg, lang).contains(normQ)) {
                return artistSeg
            }
            return rawArtist.trim()
        }

        val segments = rawTitle.split(Regex("\\s*(?:\\|\\|+|\\||•|｜|[-–—])\\s*"))
            .map { cleanDisplayTitle(it) }
            .filter { it.isNotEmpty() }
        val exactSeg = segments.firstOrNull { normalize(it, lang).contains(normQ) }
        if (exactSeg != null) return exactSeg

        val prefixSeg = segments.firstOrNull { seg ->
            normalize(seg, lang).split(" ").any { it.startsWith(normQ) }
        }
        return prefixSeg ?: cleanedTitle
    }

    fun cleanDisplayTitle(rawTitle: String): String {
        if (rawTitle.isBlank()) return ""
        var s = MULTI_SPACE_REGEX.replace(rawTitle, " ").trim()
        s = s.replace(Regex("\\s+#\\S+"), "").trim()
        s = s.replace(
            Regex("\\s*[(\\[【（](?=[^)\\]】）]*(?:official|mv|m/v|lyric|lyrics|audio|video|beat|tone|hd|4k|karaoke|ver\\.?|version|live|remix|cover|full|prod\\.?|feat\\.?|ft\\.?|vietsub|engsub))[^)\\]】）]*[)\\]】）]", RegexOption.IGNORE_CASE),
            ""
        ).trim()
        val parts = s.split(Regex("\\s*(?:\\|\\|+|\\||•|｜)\\s*"))
        if (parts.isNotEmpty() && parts[0].trim().length >= 3) {
            s = parts[0].trim()
        }
        s = s.replace(
            Regex("\\s*[-–—]\\s*(?:official|mv|m/v|lyric|lyrics|karaoke\\s+beat|beat\\s+chu[aẩ]n|tone\\s+(?:nam|n[uữ])|audio|video|hd|4k|full|prod\\.?|feat\\.?|ft\\.?|vietsub|engsub).*$", RegexOption.IGNORE_CASE),
            ""
        ).trim()
        return if (s.length >= 2) s else rawTitle.trim()
    }

    fun filterAndRank(songs: List<KaraokeSong>, rawQuery: String, lang: String = "vi"): List<KaraokeSong> {
        val core = extractCoreQuery(rawQuery, lang)
        if (core.isEmpty()) return songs
        return songs.mapNotNull { song ->
            val sc = scoreSongMatch(song, core, lang)
            if (sc > 0) song to sc else null
        }.sortedByDescending { it.second }.map { it.first }
    }

    fun buildSuggestions(
        songs: List<KaraokeSong>,
        rawQuery: String,
        lang: String = "vi",
        stripKaraokePrefixOnSelect: Boolean = false,
        maxItems: Int = 6
    ): List<SuggestionItem> {
        val correction = autoCorrectQuery(rawQuery, lang)
        val core = extractCoreQuery(correction.corrected, lang)
        if (core.isEmpty()) return emptyList()

        val items = mutableListOf<SuggestionItem>()
        val seen = mutableSetOf<String>()

        if (correction.didCorrect) {
            items.add(
                SuggestionItem(
                    label = correction.corrected,
                    subtitle = "Tự sửa lỗi chính tả",
                    query = correction.corrected,
                    isCorrection = true
                )
            )
            seen.add(normalize(correction.corrected, lang))
        }

        val ranked = songs.mapNotNull { song ->
            val sc = scoreSongMatch(song, core, lang)
            if (sc > 0) song to sc else null
        }.sortedByDescending { it.second }

        for ((song, _) in ranked) {
            val labelText = extractMatchedSegment(song.title, song.artist, core, lang)
            val key = normalize(labelText, lang)
            if (key.isEmpty() || !seen.add(key)) continue
            val cleanTitle = labelText.replace(Regex("\\bkaraoke\\b", RegexOption.IGNORE_CASE), "")
                .replace(MULTI_SPACE_REGEX, " ")
                .trim()
            val qSelect = if (stripKaraokePrefixOnSelect || song.sourceType == SourceType.SOUNDCLOUD) {
                labelText
            } else {
                "KARAOKE ${cleanTitle.ifBlank { labelText }}"
            }
            items.add(
                SuggestionItem(
                    label = labelText,
                    subtitle = song.artist,
                    query = qSelect,
                    sourceType = song.sourceType
                )
            )
            if (items.size >= maxItems) break
        }
        return items
    }
}
