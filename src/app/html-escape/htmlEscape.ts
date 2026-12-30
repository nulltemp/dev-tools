export type HtmlConvertResult = { ok: true; text: string } | { ok: false; error: string };

// HTML の本文と属性値(" と ' のどちらで囲んでも)に安全に埋め込めるよう、5文字をエスケープする
const ESCAPES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

// 名前付き文字参照。HTML 4 で定義された 252 件と &apos;。今の HTML の全件(約2,200件)は持たず、
// ここにない名前は文字参照ではないものとしてそのまま残す(ブラウザも未知の名前は変換しない)。
// lang・rang は HTML 4 では U+2329・U+232A だが、今のブラウザと同じ U+27E8・U+27E9 にする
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
  Acirc: "Â",
  Atilde: "Ã",
  Egrave: "È",
  Ecirc: "Ê",
  Euml: "Ë",
  Igrave: "Ì",
  Iacute: "Í",
  Icirc: "Î",
  Iuml: "Ï",
  ETH: "Ð",
  Ograve: "Ò",
  Oacute: "Ó",
  Ocirc: "Ô",
  Otilde: "Õ",
  Ugrave: "Ù",
  Uacute: "Ú",
  Ucirc: "Û",
  Yacute: "Ý",
  THORN: "Þ",
  atilde: "ã",
  igrave: "ì",
  icirc: "î",
  eth: "ð",
  ograve: "ò",
  ocirc: "ô",
  otilde: "õ",
  ugrave: "ù",
  ucirc: "û",
  yacute: "ý",
  thorn: "þ",
  OElig: "Œ",
  oelig: "œ",
  Scaron: "Š",
  scaron: "š",
  Yuml: "Ÿ",
  fnof: "ƒ",
  circ: "ˆ",
  tilde: "˜",
  Alpha: "Α",
  Beta: "Β",
  Gamma: "Γ",
  Delta: "Δ",
  Epsilon: "Ε",
  Zeta: "Ζ",
  Eta: "Η",
  Theta: "Θ",
  Iota: "Ι",
  Kappa: "Κ",
  Lambda: "Λ",
  Mu: "Μ",
  Nu: "Ν",
  Xi: "Ξ",
  Omicron: "Ο",
  Pi: "Π",
  Rho: "Ρ",
  Sigma: "Σ",
  Tau: "Τ",
  Upsilon: "Υ",
  Phi: "Φ",
  Chi: "Χ",
  Psi: "Ψ",
  epsilon: "ε",
  zeta: "ζ",
  eta: "η",
  theta: "θ",
  iota: "ι",
  kappa: "κ",
  lambda: "λ",
  mu: "μ",
  nu: "ν",
  xi: "ξ",
  omicron: "ο",
  rho: "ρ",
  sigmaf: "ς",
  tau: "τ",
  upsilon: "υ",
  phi: "φ",
  chi: "χ",
  psi: "ψ",
  thetasym: "ϑ",
  upsih: "ϒ",
  piv: "ϖ",
  oline: "‾",
  frasl: "⁄",
  image: "ℑ",
  weierp: "℘",
  real: "ℜ",
  alefsym: "ℵ",
  crarr: "↵",
  uArr: "⇑",
  dArr: "⇓",
  forall: "∀",
  part: "∂",
  exist: "∃",
  empty: "∅",
  nabla: "∇",
  isin: "∈",
  notin: "∉",
  ni: "∋",
  prod: "∏",
  sum: "∑",
  lowast: "∗",
  radic: "√",
  prop: "∝",
  ang: "∠",
  and: "∧",
  or: "∨",
  cap: "∩",
  cup: "∪",
  int: "∫",
  there4: "∴",
  sim: "∼",
  cong: "≅",
  equiv: "≡",
  sub: "⊂",
  sup: "⊃",
  nsub: "⊄",
  sube: "⊆",
  supe: "⊇",
  oplus: "⊕",
  otimes: "⊗",
  perp: "⊥",
  sdot: "⋅",
  lceil: "⌈",
  rceil: "⌉",
  lfloor: "⌊",
  rfloor: "⌋",
  lang: "⟨",
  rang: "⟩",
  loz: "◊",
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

// HTML の仕様(numeric character reference end state)の置き換え表。0x80〜0x9F の数値文字参照は、
// C1 制御文字ではなく Windows-1252 の文字として読む(&#150; → – など。古い HTML やメールに多い)。
// 0x81・0x8D・0x8F・0x90・0x9D は表になく、そのままのコードポイントになる
const WINDOWS_1252_REPLACEMENTS: Record<number, number> = {
  0x80: 0x20ac,
  0x82: 0x201a,
  0x83: 0x0192,
  0x84: 0x201e,
  0x85: 0x2026,
  0x86: 0x2020,
  0x87: 0x2021,
  0x88: 0x02c6,
  0x89: 0x2030,
  0x8a: 0x0160,
  0x8b: 0x2039,
  0x8c: 0x0152,
  0x8e: 0x017d,
  0x91: 0x2018,
  0x92: 0x2019,
  0x93: 0x201c,
  0x94: 0x201d,
  0x95: 0x2022,
  0x96: 0x2013,
  0x97: 0x2014,
  0x98: 0x02dc,
  0x99: 0x2122,
  0x9a: 0x0161,
  0x9b: 0x203a,
  0x9c: 0x0153,
  0x9e: 0x017e,
  0x9f: 0x0178,
};

// 数値文字参照(10進・16進)と名前付き文字参照。末尾の ; を必須にしている
// (ブラウザは一部の参照を ; なしでも受け付けるが、URL のクエリなどを誤って変換しないよう厳しめにする)
const REFERENCE = /&(?:#([0-9]+)|#[xX]([0-9A-Fa-f]+)|([A-Za-z][A-Za-z0-9]*));/g;

export const decodeHtml = (text: string): HtmlConvertResult => {
  let error: string | null = null;
  const decoded = text.replace(
    REFERENCE,
    (
      match,
      decimal: string | undefined,
      hex: string | undefined,
      name: string | undefined,
      offset: number
    ) => {
      if (name !== undefined) {
        return Object.hasOwn(NAMED_REFERENCES, name) ? NAMED_REFERENCES[name] : match;
      }
      const codePoint = decimal !== undefined ? Number(decimal) : parseInt(hex!, 16);
      // 仕様では 0・範囲外・サロゲートは U+FFFD(�)に置き換わるが、ここでは誤りに気付けるよう
      // 位置を示すエラーにしている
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
      return String.fromCodePoint(WINDOWS_1252_REPLACEMENTS[codePoint] ?? codePoint);
    }
  );
  return error ? { ok: false, error } : { ok: true, text: decoded };
};
