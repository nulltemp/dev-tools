export type HtmlConvertResult = { ok: true; text: string } | { ok: false; error: string };

// HTML の本文と属性値(" と ' のどちらで囲んでも)に安全に埋め込めるよう、5文字をエスケープする
const ESCAPES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

// 名前付き文字参照のうち、よく使うもの。HTML の全件(約2,200件)は持たず、
// ここにない名前は文字参照ではないものとしてそのまま残す(ブラウザも未知の名前は変換しない)
const NAMED_REFERENCES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  ensp: " ",
  emsp: " ",
  thinsp: " ",
  zwnj: "‌",
  zwj: "‍",
  lrm: "‎",
  rlm: "‏",
  shy: "­",
  copy: "©",
  reg: "®",
  trade: "™",
  hellip: "…",
  mdash: "—",
  ndash: "–",
  lsquo: "‘",
  rsquo: "’",
  sbquo: "‚",
  ldquo: "“",
  rdquo: "”",
  bdquo: "„",
  laquo: "«",
  raquo: "»",
  lsaquo: "‹",
  rsaquo: "›",
  middot: "·",
  bull: "•",
  dagger: "†",
  Dagger: "‡",
  permil: "‰",
  prime: "′",
  Prime: "″",
  deg: "°",
  plusmn: "±",
  times: "×",
  divide: "÷",
  minus: "−",
  ne: "≠",
  le: "≤",
  ge: "≥",
  asymp: "≈",
  infin: "∞",
  micro: "µ",
  para: "¶",
  sect: "§",
  iexcl: "¡",
  iquest: "¿",
  cent: "¢",
  pound: "£",
  yen: "¥",
  euro: "€",
  curren: "¤",
  brvbar: "¦",
  uml: "¨",
  macr: "¯",
  acute: "´",
  cedil: "¸",
  ordf: "ª",
  ordm: "º",
  not: "¬",
  sup1: "¹",
  sup2: "²",
  sup3: "³",
  frac14: "¼",
  frac12: "½",
  frac34: "¾",
  larr: "←",
  uarr: "↑",
  rarr: "→",
  darr: "↓",
  harr: "↔",
  lArr: "⇐",
  rArr: "⇒",
  hArr: "⇔",
  hearts: "♥",
  spades: "♠",
  clubs: "♣",
  diams: "♦",
  Agrave: "À",
  Aacute: "Á",
  Auml: "Ä",
  Aring: "Å",
  AElig: "Æ",
  Ccedil: "Ç",
  Eacute: "É",
  Ntilde: "Ñ",
  Ouml: "Ö",
  Oslash: "Ø",
  Uuml: "Ü",
  szlig: "ß",
  agrave: "à",
  aacute: "á",
  acirc: "â",
  auml: "ä",
  aring: "å",
  aelig: "æ",
  ccedil: "ç",
  egrave: "è",
  eacute: "é",
  ecirc: "ê",
  euml: "ë",
  iacute: "í",
  iuml: "ï",
  ntilde: "ñ",
  oacute: "ó",
  ouml: "ö",
  oslash: "ø",
  uacute: "ú",
  uuml: "ü",
  yuml: "ÿ",
  alpha: "α",
  beta: "β",
  gamma: "γ",
  delta: "δ",
  pi: "π",
  sigma: "σ",
  omega: "ω",
  Omega: "Ω",
};

interface EncodeOptions {
  // ASCII 以外の文字も16進の数値文字参照(&#x3042; など)にする
  nonAscii?: boolean;
}

const hexReference = (codePoint: number) => `&#x${codePoint.toString(16).toUpperCase()};`;

export const encodeHtml = (
  text: string,
  { nonAscii = false }: EncodeOptions = {}
): HtmlConvertResult => {
  let result = "";
  let position = 0;
  // for...of はコードポイント単位で回るので、サロゲートペア(絵文字など)は1つの参照になる
  for (const char of text) {
    position++;
    const codePoint = char.codePointAt(0)!;
    if (ESCAPES[char]) {
      result += ESCAPES[char];
    } else if (nonAscii && codePoint > 0x7f) {
      if (codePoint >= 0xd800 && codePoint <= 0xdfff) {
        // 対になっていないサロゲートは文字参照にしても不正な参照になる
        return {
          ok: false,
          error: `${position}文字目に対になっていないサロゲート(壊れた絵文字など)があります`,
        };
      }
      result += hexReference(codePoint);
    } else {
      result += char;
    }
  }
  return { ok: true, text: result };
};

// 数値文字参照(10進・16進)と名前付き文字参照。末尾の ; を必須にしている
// (ブラウザは一部の参照を ; なしでも受け付けるが、URL のクエリなどを誤って変換しないよう厳しめにする)
const REFERENCE = /&(?:#([0-9]+)|#[xX]([0-9A-Fa-f]+)|([A-Za-z][A-Za-z0-9]*));/g;

export const decodeHtml = (text: string): HtmlConvertResult => {
  let error: string | null = null;
  const decoded = text.replace(
    REFERENCE,
    (match, decimal: string | undefined, hex: string | undefined, name: string | undefined, offset: number) => {
      if (name !== undefined) {
        return Object.hasOwn(NAMED_REFERENCES, name) ? NAMED_REFERENCES[name] : match;
      }
      const codePoint = decimal !== undefined ? Number(decimal) : parseInt(hex!, 16);
      const invalid =
        codePoint === 0 ||
        codePoint > 0x10ffff ||
        (codePoint >= 0xd800 && codePoint <= 0xdfff) ||
        // 桁数が多すぎて Number で正確に表せないものも範囲外
        !Number.isSafeInteger(codePoint);
      if (invalid) {
        // 位置は入力の文字(コードポイント)で数える
        error ??= `${[...text.slice(0, offset)].length + 1}文字目の「${match}」は文字に変換できない数値文字参照です`;
        return match;
      }
      return String.fromCodePoint(codePoint);
    }
  );
  return error ? { ok: false, error } : { ok: true, text: decoded };
};
