// Unicode の文字の解析と正規化。
// 入力を1コードポイントずつに分け、U+XXXX・UTF-8 のバイト列・UTF-16 のコード単位を求める。
// 見えない文字(ゼロ幅スペース・BOM・制御文字・異体字セレクタ・結合文字など)は名前と記号で示す。
// 名前を持つのはよく問題になる文字だけで、全文字の名前の表は持たない(バンドルが大きくなるため)。
// それ以外は一般カテゴリ(\p{Cc}・\p{Cf}・\p{Zs}・\p{M} など)で「制御文字」「結合文字」のようにまとめる

/** 表に出す文字(コードポイント)の上限。長い入力でも表が重くならないようにする */
export const MAX_CHARS = 1000;

export interface SpecialChar {
  /** 日本語の名前(「ゼロ幅スペース」など) */
  name: string;
  /** 表の「文字」の欄に代わりに出す記号・略称 */
  symbol: string;
  /** 見えない文字・注意が必要な文字として件数を知らせるか(普通のスペース・タブ・改行は知らせない) */
  notable: boolean;
}

export interface CharInfo {
  /** 文字そのもの(単独のサロゲートはその1コード単位) */
  char: string;
  codePoint: number;
  /** U+XXXX(4桁未満は0で埋める) */
  hex: string;
  /** UTF-8 のバイト列(16進、空白区切り)。単独のサロゲートは UTF-8 にできないので null */
  utf8: string | null;
  /** UTF-16 のコード単位(16進、空白区切り。サロゲートペアは2つ) */
  utf16: string;
  special: SpecialChar | null;
}

export interface NotableSummary {
  /** 「ゼロ幅スペース(U+200B)」や「結合文字」 */
  label: string;
  count: number;
}

export interface Analysis {
  /** 表に出す先頭 MAX_CHARS 文字 */
  chars: CharInfo[];
  /** コードポイントの数 */
  codePointCount: number;
  /** UTF-16 のコード単位の数(JavaScript の length) */
  utf16Length: number;
  /** UTF-8 のバイト数(単独のサロゲートは置換文字 U+FFFD の3バイトとして数える) */
  utf8Bytes: number;
  truncated: boolean;
  /** 見えない文字・注意が必要な文字の種類ごとの件数(入力全体、出てきた順) */
  notable: NotableSummary[];
  notableCount: number;
}

const hex = (n: number, width: number) => n.toString(16).toUpperCase().padStart(width, "0");

export const formatCodePoint = (cp: number) => `U+${hex(cp, 4)}`;

const isSurrogate = (cp: number) => cp >= 0xd800 && cp <= 0xdfff;

export const utf8Bytes = (cp: number): number[] | null => {
  if (isSurrogate(cp)) return null;
  if (cp < 0x80) return [cp];
  if (cp < 0x800) return [0xc0 | (cp >> 6), 0x80 | (cp & 0x3f)];
  if (cp < 0x10000) {
    return [0xe0 | (cp >> 12), 0x80 | ((cp >> 6) & 0x3f), 0x80 | (cp & 0x3f)];
  }
  return [
    0xf0 | (cp >> 18),
    0x80 | ((cp >> 12) & 0x3f),
    0x80 | ((cp >> 6) & 0x3f),
    0x80 | (cp & 0x3f),
  ];
};

const named = (name: string, symbol: string, notable = true): SpecialChar => ({
  name,
  symbol,
  notable,
});

// 名前で示す文字。よく問題になるものだけ
const NAMED: Record<number, SpecialChar> = {
  0x00: named("ヌル文字", "␀"),
  0x09: named("タブ", "␉", false),
  0x0a: named("改行(LF)", "␊", false),
  0x0d: named("復帰(CR)", "␍", false),
  0x1b: named("エスケープ", "␛"),
  0x20: named("スペース", "␣", false),
  0x7f: named("削除(DEL)", "␡"),
  0xa0: named("ノーブレークスペース", "NBSP"),
  0xad: named("ソフトハイフン", "SHY"),
  0x200b: named("ゼロ幅スペース", "ZWSP"),
  0x200c: named("ゼロ幅非接合子", "ZWNJ"),
  0x200d: named("ゼロ幅接合子", "ZWJ"),
  0x200e: named("左から右への記号", "LRM"),
  0x200f: named("右から左への記号", "RLM"),
  0x2028: named("行区切り", "LSEP"),
  0x2029: named("段落区切り", "PSEP"),
  0x202a: named("双方向テキストの制御", "LRE"),
  0x202b: named("双方向テキストの制御", "RLE"),
  0x202c: named("双方向テキストの制御", "PDF"),
  0x202d: named("双方向テキストの制御", "LRO"),
  0x202e: named("双方向テキストの制御", "RLO"),
  0x202f: named("狭いノーブレークスペース", "NNBSP"),
  0x2060: named("単語結合子", "WJ"),
  0x2066: named("双方向テキストの制御", "LRI"),
  0x2067: named("双方向テキストの制御", "RLI"),
  0x2068: named("双方向テキストの制御", "FSI"),
  0x2069: named("双方向テキストの制御", "PDI"),
  0x3000: named("全角スペース", "IDSP"),
  0x3099: named("結合用濁点", "◌゙"),
  0x309a: named("結合用半濁点", "◌゚"),
  0xfeff: named("BOM(ゼロ幅ノーブレークスペース)", "BOM"),
  0xfffd: named("置換文字(文字化け)", "�"),
};

export const specialChar = (cp: number): SpecialChar | null => {
  const known = NAMED[cp];
  if (known) return known;
  if (isSurrogate(cp)) return named("単独のサロゲート(不正なUTF-16)", "�");
  if (cp >= 0xfe00 && cp <= 0xfe0f) return named("異体字セレクタ", `VS${cp - 0xfe00 + 1}`);
  if (cp >= 0xe0100 && cp <= 0xe01ef) return named("異体字セレクタ", `VS${cp - 0xe0100 + 17}`);
  // C0 制御文字は制御文字図形(␁ など)で示す
  if (cp < 0x20) return named("制御文字", String.fromCodePoint(0x2400 + cp));
  const ch = String.fromCodePoint(cp);
  if (/\p{Cc}/u.test(ch)) return named("制御文字", "CTRL");
  if (/\p{Zs}/u.test(ch)) return named("スペース類", "SP");
  if (/\p{Cf}/u.test(ch)) return named("書式制御文字", "FMT");
  // 結合文字は単独では表示が崩れるので、点線の丸(◌)に重ねて示す
  if (/\p{M}/u.test(ch)) return named("結合文字", `◌${ch}`);
  if (/\p{Co}/u.test(ch)) return named("私用領域の文字(外字)", ch);
  return null;
};

// エラーの文言に入れる1文字。見えない文字・空白・結合文字など specialChar が名前を持つ文字は
// 「」に入れても何の文字か分からないので「U+3000(全角スペース)」のようにコードポイントと名前で、
// それ以外は「a」のように示す。名前の後ろの補足(「BOM(ゼロ幅…)」の括弧の中)は省く
export const quoteChar = (char: string): string => {
  const cp = char.codePointAt(0);
  if (cp === undefined) return "「」";
  const special = specialChar(cp);
  if (!special) return `「${char}」`;
  return `${formatCodePoint(cp)}(${special.name.replace(/\(.*\)$/, "")})`;
};

export const charInfo = (char: string): CharInfo => {
  const codePoint = char.codePointAt(0) ?? 0;
  const bytes = utf8Bytes(codePoint);
  const units: string[] = [];
  for (let i = 0; i < char.length; i++) units.push(hex(char.charCodeAt(i), 4));
  return {
    char,
    codePoint,
    hex: formatCodePoint(codePoint),
    utf8: bytes && bytes.map((b) => hex(b, 2)).join(" "),
    utf16: units.join(" "),
    special: specialChar(codePoint),
  };
};

const notableLabel = (cp: number, special: SpecialChar) =>
  NAMED[cp] ? `${special.name}(${formatCodePoint(cp)})` : special.name;

export const analyze = (text: string): Analysis => {
  const chars: CharInfo[] = [];
  const notable = new Map<string, number>();
  let codePointCount = 0;
  let utf8Total = 0;
  let notableCount = 0;
  // for...of は単独のサロゲートも1要素として返す
  for (const char of text) {
    const cp = char.codePointAt(0) ?? 0;
    codePointCount++;
    utf8Total += utf8Bytes(cp)?.length ?? 3;
    if (chars.length < MAX_CHARS) chars.push(charInfo(char));
    const special = specialChar(cp);
    if (special?.notable) {
      const label = notableLabel(cp, special);
      notable.set(label, (notable.get(label) ?? 0) + 1);
      notableCount++;
    }
  }
  return {
    chars,
    codePointCount,
    utf16Length: text.length,
    utf8Bytes: utf8Total,
    truncated: codePointCount > MAX_CHARS,
    notable: [...notable].map(([label, count]) => ({ label, count })),
    notableCount,
  };
};

export const FORMS = ["NFC", "NFD", "NFKC", "NFKD"] as const;
export type NormalizationForm = (typeof FORMS)[number];

export interface NormalizedText {
  form: NormalizationForm;
  text: string;
  /** 入力と同じか(その形式で正規化済みか) */
  same: boolean;
}

/** 互換文字として挙げる文字の上限 */
const MAX_COMPAT_EXAMPLES = 10;

export interface NormalizationResult {
  results: NormalizedText[];
  /** NFC と違うときの理由(見つかったものすべて、NFC_REASONS の順)。同じなら空 */
  nfcReasons: string[];
  /** NFKC で別の文字になる互換文字(重複なし、出てきた順、最大 MAX_COMPAT_EXAMPLES 個) */
  compatChars: string[];
}

const NFC_REASONS = {
  dakuten:
    "濁点・半濁点が分かれた文字(「か」+ 結合用濁点 U+3099 など)が含まれます。macOS のファイル名などで起き、見た目が同じでも比較・検索で一致しません。",
  combining:
    "結合文字(アクセント記号など)が分かれた文字が含まれます。NFC では1文字にまとめられます。",
  replaced: "NFC で別の文字に置き換わる文字(オングストローム記号 Å U+212B など)が含まれます。",
} as const;

/**
 * NFC で前の文字とまとまりうる文字: 結合文字(\p{M}、異体字セレクタも含む)と、
 * 前の字母・音節と合成されるハングルの中声・終声の字母
 */
const JOINS_PREVIOUS = /^[\p{M}\u1160-\u11ff\ud7b0-\ud7ff]$/u;

/**
 * NFC と違う理由を、ベース文字とそれに続く結合文字のまとまりごとに決める (#122)。
 * 文字列全体に結合文字があるかでは決めない: 絵文字に付く異体字セレクタ U+FE0F も
 * \p{M} なので、ほかの文字の置き換え(U+212B → U+00C5)が理由として出なくなる。
 * NFC で変わらないまとまり(絵文字 + U+FE0F、単独の結合用濁点など)は理由にしない。
 * 1文字だけで NFC が変わるコードポイントがあれば「置き換わる」、置き換えたあとも
 * まとまりが合成・並べ替えで変わるなら、U+3099/U+309A を含めば濁点、ほかは結合文字。
 */
const findNfcReasons = (text: string): string[] => {
  const clusters: string[] = [];
  for (const char of text) {
    if (clusters.length > 0 && JOINS_PREVIOUS.test(char)) clusters[clusters.length - 1] += char;
    else clusters.push(char);
  }
  const found = new Set<keyof typeof NFC_REASONS>();
  for (const cluster of clusters) {
    if (cluster.normalize("NFC") === cluster) continue;
    const chars = [...cluster];
    if (chars.some((c) => c.normalize("NFC") !== c)) found.add("replaced");
    const replaced = chars.map((c) => c.normalize("NFC")).join("");
    if (replaced.normalize("NFC") !== replaced) {
      found.add(/[\u3099\u309a]/.test(cluster) ? "dakuten" : "combining");
    }
  }
  return (Object.keys(NFC_REASONS) as (keyof typeof NFC_REASONS)[])
    .filter((key) => found.has(key))
    .map((key) => NFC_REASONS[key]);
};

export const normalizeAll = (text: string): NormalizationResult => {
  const results = FORMS.map((form) => {
    const normalized = text.normalize(form);
    return { form, text: normalized, same: normalized === text };
  });
  const nfcReasons = results[0].same ? [] : findNfcReasons(text);
  const compatChars: string[] = [];
  for (const char of new Set(text)) {
    if (compatChars.length >= MAX_COMPAT_EXAMPLES) break;
    if (char.normalize("NFKC") !== char.normalize("NFC")) compatChars.push(char);
  }
  return { results, nfcReasons, compatChars };
};
