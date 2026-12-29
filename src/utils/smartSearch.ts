import type { DemoSong } from '../types';

export type SearchLangCode = 'vi' | 'en' | 'zh' | 'ja' | 'ko' | 'th';

const TYPO_REPLACEMENTS: Array<[RegExp, string]> = [
  [/\bkara+o*k*e+\b/gi, 'karaoke'],
  [/\bkaraoe\b/gi, 'karaoke'],
  [/\bkaroke\b/gi, 'karaoke'],
  [/\bkarake\b/gi, 'karaoke'],
  [/\bkraoke\b/gi, 'karaoke'],
  [/\bkaraok\b/gi, 'karaoke'],
  [/\byoutub+\b/gi, 'youtube'],
  [/\byoutbe\b/gi, 'youtube'],
  [/\byutube\b/gi, 'youtube'],
  [/\byootube\b/gi, 'youtube'],
  [/\bsound\s*clound\b/gi, 'soundcloud'],
  [/\bsoud\s*cloud\b/gi, 'soundcloud'],
  [/\bsound\s*clod\b/gi, 'soundcloud'],
  [/\bsoucloud\b/gi, 'soundcloud'],
  [/\bremx+\b/gi, 'remix'],
  [/\bremik\b/gi, 'remix'],
  [/\blofii+\b/gi, 'lofi'],
  [/\blofyi\b/gi, 'lofi'],
  [/\bbolre\b/gi, 'bolero'],
  [/\bboero\b/gi, 'bolero'],
  [/\bbolerro\b/gi, 'bolero'],
  [/\baccoustic\b/gi, 'acoustic'],
  [/\bacousticc\b/gi, 'acoustic'],
];

const ZH_TRAD_TO_SIMP: Record<string, string> = {
  愛: '爱',
  夢: '梦',
  風: '风',
  傷: '伤',
  淚: '泪',
  戀: '恋',
  聽: '听',
  說: '说',
  點: '点',
  臺: '台',
  國: '国',
  粵: '粤',
  華: '华',
  樂: '乐',
  裡: '里',
  為: '为',
  無: '无',
  過: '过',
  這: '这',
  來: '来',
  開: '开',
  門: '门',
  聲: '声',
  會: '会',
  對: '对',
  時: '时',
  長: '长',
  發: '发',
  請: '请',
  歡: '欢',
  雲: '云',
  雨: '雨',
  難: '难',
  離: '离',
  總: '总',
  還: '还',
  給: '给',
  讓: '让',
  見: '见',
  親: '亲',
  萬: '万',
  兩: '两',
  動: '动',
  舊: '旧',
  記: '记',
  誰: '谁',
  變: '变',
  後: '后',
  情: '情',
  歌: '歌',
  電: '电',
  話: '话',
};

const KO_CHOSUNG = [
  'ㄱ', 'ㄲ', 'ㄴ', 'ㄷ', 'ㄸ', 'ㄹ', 'ㅁ', 'ㅂ', 'ㅃ',
  'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅉ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ',
];

function foldKatakanaToHiragana(text: string): string {
  return text.replace(/[\u30A1-\u30F6]/g, (ch) =>
    String.fromCharCode(ch.charCodeAt(0) - 0x60)
  );
}

function foldChineseTradToSimp(text: string): string {
  let out = '';
  for (const ch of text) {
    out += ZH_TRAD_TO_SIMP[ch] ?? ch;
  }
  return out;
}

function extractKoreanChosung(text: string): string {
  let out = '';
  for (const ch of text) {
    const code = ch.charCodeAt(0);
    if (code >= 0xac00 && code <= 0xd7a3) {
      out += KO_CHOSUNG[Math.floor((code - 0xac00) / 588)];
    } else {
      out += ch;
    }
  }
  return out;
}

function collapseDuplicateTypoChars(text: string): string {
  // Collapse 3+ repeated Latin chars (e.g. "yeuuu" -> "yeu", "karaookee" handled above)
  return text.replace(/([a-z])\1{2,}/g, '$1');
}

export function normalizeMultilingual(input: string, lang: SearchLangCode = 'vi'): string {
  if (!input) return '';
  let out = input
    .normalize('NFKC')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^\p{L}\p{N}\s]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  out = collapseDuplicateTypoChars(out);

  if (lang === 'ja' || /[\u3040-\u30FF]/.test(out)) {
    out = foldKatakanaToHiragana(out);
  }
  if (lang === 'zh' || /[\u4E00-\u9FFF]/.test(out)) {
    out = foldChineseTradToSimp(out);
  }
  return out;
}

function stripTelexNoise(text: string): string {
  return text
    .replace(/dd/g, 'd')
    .replace(/aa/g, 'a')
    .replace(/aw/g, 'a')
    .replace(/ee/g, 'e')
    .replace(/oo/g, 'o')
    .replace(/ow/g, 'o')
    .replace(/uw/g, 'u')
    .replace(/w/g, 'u');
}

export function phoneticNormalize(input: string, lang: SearchLangCode = 'vi'): string {
  let s = normalizeMultilingual(input, lang);
  if (!s) return '';
  if (lang === 'vi' || lang === 'en') {
    s = stripTelexNoise(s)
      .replace(/\bgi/g, 'd')
      .replace(/\br/g, 'd')
      .replace(/\bch/g, 'tr')
      .replace(/\bx/g, 's')
      .replace(/\bph/g, 'f')
      .replace(/q/g, 'c')
      .replace(/k/g, 'c')
      .replace(/y/g, 'i')
      .replace(/([a-z])\1+/g, '$1');
  }
  return s;
}

export function getInitials(input: string, lang: SearchLangCode = 'vi'): string {
  const norm = normalizeMultilingual(input, lang);
  if (!norm) return '';
  return norm
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word[0])
    .join('');
}

export function autoCorrectQuery(
  rawQuery: string,
  lang: SearchLangCode = 'vi'
): { corrected: string; didCorrect: boolean } {
  const trimmed = rawQuery.replace(/\s+/g, ' ').trim();
  if (!trimmed) return { corrected: '', didCorrect: false };

  let next = trimmed;
  // Fix common repeated-character typing errors (3+ same Latin letters -> 1)
  const collapsed = next.replace(/([a-zA-Z])\1{2,}/g, '$1');
  if (collapsed !== next) next = collapsed;

  for (const [pattern, replacement] of TYPO_REPLACEMENTS) {
    next = next.replace(pattern, (match) => {
      if (match === match.toUpperCase()) return replacement.toUpperCase();
      return replacement;
    });
  }

  if (lang === 'ja' || /[\u30A1-\u30F6]/.test(next)) {
    // Keep display readable; normalization handles Kana folding automatically.
  }
  if (lang === 'zh' || /[\u4E00-\u9FFF]/.test(next)) {
    next = foldChineseTradToSimp(next);
  }

  return {
    corrected: next,
    didCorrect: next.toLowerCase() !== trimmed.toLowerCase(),
  };
}

function levenshteinCapped(a: string, b: string, maxDist = 2): number {
  if (a === b) return 0;
  const la = a.length;
  const lb = b.length;
  if (Math.abs(la - lb) > maxDist) return maxDist + 1;
  if (la === 0) return lb;
  if (lb === 0) return la;

  let prev = Array.from({ length: lb + 1 }, (_, i) => i);
  for (let i = 1; i <= la; i++) {
    const curr = [i];
    let rowMin = i;
    for (let j = 1; j <= lb; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      const val = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
      curr.push(val);
      if (val < rowMin) rowMin = val;
    }
    if (rowMin > maxDist) return maxDist + 1;
    prev = curr;
  }
  return prev[lb];
}

export function scoreSongMatch(
  song: DemoSong,
  coreQuery: string,
  lang: SearchLangCode = 'vi'
): number {
  if (!coreQuery) return 1;
  const normQuery = normalizeMultilingual(coreQuery, lang);
  if (!normQuery) return 1;

  const titleNorm = normalizeMultilingual(song.title, lang);
  const singerNorm = normalizeMultilingual(song.singer, lang);

  // 1. Exact contiguous phrase match (accent-insensitive: "my tam" matches "Mỹ Tâm", never unrelated words)
  if (titleNorm.startsWith(normQuery)) return 1000;
  if (singerNorm.startsWith(normQuery)) return 960;

  // Korean chosung initial match for Hangul-only queries
  if (lang === 'ko' && /[\u3131-\u314E]/.test(normQuery)) {
    const titleCho = extractKoreanChosung(song.title.toLowerCase());
    if (titleCho.includes(normQuery)) return 800;
  }

  // Single-word / 1-char typing: match start of any word in title or singer strictly
  const hasSpaces = normQuery.includes(' ');
  if (!hasSpaces) {
    const titleWords = titleNorm.split(/\s+/).filter(Boolean);
    const singerWords = singerNorm.split(/\s+/).filter(Boolean);
    if (titleWords.some((w) => w.startsWith(normQuery))) return 900;
    if (singerWords.some((w) => w.startsWith(normQuery))) return 850;
    if (normQuery.length >= 2) {
      if (titleNorm.includes(normQuery)) return 750;
      if (singerNorm.includes(normQuery)) return 720;
    }
    return 0;
  }

  // Multi-word phrase (e.g. "my tam"): STRICTLY require the exact typed phrase in title OR singer!
  if (titleNorm.includes(normQuery)) return 880;
  if (singerNorm.includes(normQuery)) return 860;

  // Check on concatenated "title singer" ONLY if contiguous phrase matches across boundary
  const combinedPhrase = `${titleNorm} ${singerNorm}`.trim();
  if (combinedPhrase.includes(normQuery)) return 780;

  return 0;
}

export function extractMatchedSegment(
  rawTitle: string,
  rawSinger: string,
  coreQuery: string,
  lang: SearchLangCode = 'vi'
): string {
  const normQuery = normalizeMultilingual(coreQuery, lang);
  const cleanedTitle = cleanSongTitle(rawTitle);
  if (!normQuery) return cleanedTitle;

  // If singer cleanly matches the exact typed phrase (e.g. "my tam" -> "Mỹ Tâm"), prefer clean concise singer segment
  const normSinger = normalizeMultilingual(rawSinger, lang);
  if (rawSinger && normSinger.includes(normQuery)) {
    const singerSeg = rawSinger.split(/\s*(?:\||•|-|–|—|,)\s*/)[0]?.trim();
    if (singerSeg && normalizeMultilingual(singerSeg, lang).includes(normQuery)) {
      return singerSeg;
    }
    return rawSinger.trim();
  }

  // Otherwise split title into clean segments and return ONLY the segment containing the typed phrase
  const segments = rawTitle
    .split(/\s*(?:\|\|+|\||•|｜|[-–—])\s*/)
    .map((s) => cleanSongTitle(s))
    .filter(Boolean);
  const matchedSeg = segments.find((seg) =>
    normalizeMultilingual(seg, lang).includes(normQuery)
  );
  if (matchedSeg) return matchedSeg;

  // Fallback for single-word prefix match
  const matchedPrefixSeg = segments.find((seg) =>
    normalizeMultilingual(seg, lang)
      .split(/\s+/)
      .some((w) => w.startsWith(normQuery))
  );
  return matchedPrefixSeg || cleanedTitle;
}

export function cleanSongTitle(rawTitle: string): string {
  if (!rawTitle) return '';
  let s = rawTitle.replace(/\s+/g, ' ').trim();
  // Strip trailing hashtags
  s = s.replace(/\s+#\S+/g, '').trim();
  // Strip trailing bracketed/parenthesized noise (Official MV, Lyrics, Beat, Tone, HD, 4K, etc.)
  s = s
    .replace(
      /\s*[\(\[【（](?=[^\)\]】）]*(?:official|mv|m\/v|lyric|lyrics|audio|video|beat|tone|hd|4k|karaoke|ver\.?|version|live|remix|cover|full|prod\.?|feat\.?|ft\.?|vietsub|engsub))[^\)\]】）]*[\)\]】）]/gi,
      ''
    )
    .trim();
  // Strip trailing segments after |, ||, •, or noisy dashed suffixes
  const parts = s.split(/\s*(?:\|\|+|\||•|｜)\s*/);
  if (parts[0] && parts[0].trim().length >= 3) {
    s = parts[0].trim();
  }
  s = s
    .replace(
      /\s*[-–—]\s*(?:official|mv|m\/v|lyric|lyrics|karaoke\s+beat|beat\s+chu[aẩ]n|tone\s+(?:nam|n[uữ])|audio|video|hd|4k|full|prod\.?|feat\.?|ft\.?|vietsub|engsub).*$/gi,
      ''
    )
    .trim();
  return s.length >= 2 ? s : rawTitle.trim();
}

export interface SearchSuggestionItem {
  id: string;
  label: string;
  subtitle?: string;
  query: string;
  source: 'CORRECT' | 'SERVER' | 'YOUTUBE' | 'SOUNDCLOUD';
  song?: DemoSong;
}

export function buildSearchSuggestions(params: {
  rawQuery: string;
  sourceScope: 'ALL' | 'SERVER' | 'YOUTUBE' | 'SOUNDCLOUD';
  localSongs: DemoSong[];
  liveYtSongs?: DemoSong[];
  liveScSongs?: DemoSong[];
  lang?: SearchLangCode;
  maxItems?: number;
}): SearchSuggestionItem[] {
  const {
    rawQuery,
    sourceScope,
    localSongs,
    liveYtSongs = [],
    liveScSongs = [],
    lang = 'vi',
    maxItems = 7,
  } = params;

  const { corrected, didCorrect } = autoCorrectQuery(rawQuery, lang);
  const normFull = normalizeMultilingual(corrected, lang);
  const tokens = normFull.split(/\s+/).filter(Boolean);
  const coreQuery = tokens.filter((t) => t !== 'karaoke').join(' ');

  if (!coreQuery) return [];

  const items: SearchSuggestionItem[] = [];
  const seenLabels = new Set<string>();

  if (didCorrect) {
    items.push({
      id: `correct-${corrected}`,
      label: corrected,
      subtitle: 'Tự sửa lỗi chính tả',
      query: corrected,
      source: 'CORRECT',
    });
    seenLabels.add(normalizeMultilingual(corrected, lang));
  }

  const pool: DemoSong[] = [];
  if (sourceScope === 'ALL' || sourceScope === 'SERVER') {
    pool.push(...localSongs.filter((s) => s.sourceType === 'SERVER'));
  }
  if (sourceScope === 'ALL' || sourceScope === 'YOUTUBE') {
    pool.push(...liveYtSongs, ...localSongs.filter((s) => s.sourceType === 'YOUTUBE'));
  }
  if (sourceScope === 'ALL' || sourceScope === 'SOUNDCLOUD') {
    pool.push(...liveScSongs, ...localSongs.filter((s) => s.sourceType === 'SOUNDCLOUD'));
  }

  const scored = pool
    .map((song) => ({ song, score: scoreSongMatch(song, coreQuery, lang) }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || (b.song.playCount || 0) - (a.song.playCount || 0));

  for (const { song } of scored) {
    const labelText = extractMatchedSegment(song.title, song.singer, coreQuery, lang);
    const key = normalizeMultilingual(labelText, lang);
    if (!key || seenLabels.has(key)) continue;
    seenLabels.add(key);

    const queryCore = labelText.replace(/\bkaraoke\b/gi, '').replace(/\s+/g, ' ').trim();
    const queryPrefix =
      sourceScope === 'SOUNDCLOUD' || song.sourceType === 'SOUNDCLOUD'
        ? labelText
        : `KARAOKE ${queryCore || labelText}`;

    items.push({
      id: `sug-${song.sourceType}-${song.id}`,
      label: labelText,
      subtitle: song.singer || undefined,
      query: queryPrefix,
      source: song.sourceType,
      song,
    });
    if (items.length >= maxItems) break;
  }

  return items;
}

export function detectSearchLang(rawLang?: string | null): SearchLangCode {
  const v = (rawLang || '').toLowerCase();
  if (v === 'en' || v === 'zh' || v === 'ja' || v === 'ko' || v === 'th') return v;
  return 'vi';
}
