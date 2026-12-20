// 色は sRGB の R・G・B(0〜255、hsl() などからは小数のこともある)と透明度 a(0〜1)で持つ
export interface Color {
  r: number;
  g: number;
  b: number;
  a: number;
}

import { NAMED_COLORS } from "./namedColors";

export type ParseResult = { ok: true; color: Color } | { ok: false; error: string };

const FORMAT_HINT = "#rrggbb・rgb()・hsl()・色名(red など)のいずれかの形式で入力してください";

const NUMBER = /^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i;

// 「数値」または「数値%」を読む。読めなければ null
const parseNumber = (text: string): { value: number; percent: boolean } | null => {
  const percent = text.endsWith("%");
  const body = percent ? text.slice(0, -1) : text;
  if (!NUMBER.test(body)) return null;
  return { value: Number(body), percent };
};

const formatValue = (value: number) => String(value);

const parseHex = (input: string): ParseResult => {
  const digits = input.startsWith("#") ? input.slice(1) : input;
  const invalid = Array.from(digits).find((char) => !/^[0-9a-f]$/i.test(char));
  if (invalid !== undefined) {
    return {
      ok: false,
      error: `「${invalid}」は16進数のカラーコードに使えません(0〜9・a〜f だけです)`,
    };
  }
  if (![3, 4, 6, 8].includes(digits.length)) {
    return {
      ok: false,
      error: `16進数のカラーコードは3・4・6・8桁です(入力は${digits.length}桁です)`,
    };
  }
  const short = digits.length <= 4;
  const pairs = short ? Array.from(digits, (d) => d + d) : (digits.match(/../g) ?? []);
  const [r, g, b, a = "ff"] = pairs.map((p) => p.toLowerCase());
  return {
    ok: true,
    color: {
      r: parseInt(r, 16),
      g: parseInt(g, 16),
      b: parseInt(b, 16),
      a: parseInt(a, 16) / 255,
    },
  };
};

// 関数形式の引数を、色の値(3つ)と透明度に分ける。
// 「,」区切り(rgb(255, 0, 0, 0.5))と空白区切り(rgb(255 0 0 / 50%))の両方を受け付ける
const splitArguments = (
  name: string,
  body: string,
  labels: string
): { values: string[]; alpha?: string } | { error: string } => {
  const text = body.trim();
  const countError = {
    error: `${name}() には ${labels} の3つの値が必要です(4つ目、または「/」の後に透明度を付けられます)`,
  };
  if (text.includes(",")) {
    if (text.includes("/")) {
      return { error: "「,」区切りでは透明度を「/」ではなく4つ目の値として書いてください" };
    }
    const parts = text.split(",").map((p) => p.trim());
    if (parts.some((p) => p === "")) return { error: "「,」の間に値がありません" };
    if (parts.length !== 3 && parts.length !== 4) return countError;
    return { values: parts.slice(0, 3), alpha: parts[3] };
  }
  const slashParts = text.split("/");
  if (slashParts.length > 2) return { error: "「/」は透明度の前に1つだけ書けます" };
  const values = slashParts[0]
    .trim()
    .split(/\s+/)
    .filter((p) => p !== "");
  if (values.length !== 3) return countError;
  if (slashParts.length === 2) {
    const alpha = slashParts[1].trim();
    if (alpha === "" || /\s/.test(alpha))
      return { error: "「/」の後には透明度を1つだけ書いてください" };
    return { values, alpha };
  }
  return { values };
};

const parseAlpha = (text: string | undefined): number | string => {
  if (text === undefined) return 1;
  const parsed = parseNumber(text);
  if (!parsed) return `透明度の「${text}」は数値ではありません`;
  const value = parsed.percent ? parsed.value / 100 : parsed.value;
  if (value < 0 || value > 1) {
    return `透明度の「${text}」は0〜1(または0%〜100%)の範囲にしてください`;
  }
  return value;
};

const parseRgb = (name: string, body: string): ParseResult => {
  const args = splitArguments(name, body, "R・G・B");
  if ("error" in args) return { ok: false, error: args.error };
  const channels: number[] = [];
  for (const [index, text] of args.values.entries()) {
    const label = "RGB"[index];
    const parsed = parseNumber(text);
    if (!parsed) return { ok: false, error: `${label} の「${text}」は数値ではありません` };
    const max = parsed.percent ? 100 : 255;
    if (parsed.value < 0 || parsed.value > max) {
      return {
        ok: false,
        error: `${label} の「${text}」は${parsed.percent ? "0%〜100%" : "0〜255"}の範囲にしてください`,
      };
    }
    channels.push(parsed.percent ? (parsed.value / 100) * 255 : parsed.value);
  }
  const a = parseAlpha(args.alpha);
  if (typeof a === "string") return { ok: false, error: a };
  const [r, g, b] = channels;
  return { ok: true, color: { r, g, b, a } };
};

export const hslToRgb = (h: number, s: number, l: number): [number, number, number] => {
  const hue = ((h % 360) + 360) % 360;
  const sat = s / 100;
  const light = l / 100;
  const f = (n: number) => {
    const k = (n + hue / 30) % 12;
    const a = sat * Math.min(light, 1 - light);
    return (light - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))) * 255;
  };
  return [f(0), f(8), f(4)];
};

const parseHsl = (name: string, body: string): ParseResult => {
  const args = splitArguments(name, body, "H・S・L");
  if ("error" in args) return { ok: false, error: args.error };
  const [hueText, satText, lightText] = args.values;
  const hueBody = hueText.toLowerCase().endsWith("deg") ? hueText.slice(0, -3) : hueText;
  if (!NUMBER.test(hueBody)) {
    return { ok: false, error: `H(色相)の「${hueText}」は数値(角度)ではありません` };
  }
  const percents: number[] = [];
  for (const [label, text] of [
    ["S(彩度)", satText],
    ["L(明度)", lightText],
  ]) {
    const parsed = parseNumber(text);
    if (!parsed) return { ok: false, error: `${label}の「${text}」は数値ではありません` };
    if (parsed.value < 0 || parsed.value > 100) {
      return { ok: false, error: `${label}の「${text}」は0%〜100%の範囲にしてください` };
    }
    percents.push(parsed.value);
  }
  const a = parseAlpha(args.alpha);
  if (typeof a === "string") return { ok: false, error: a };
  const [r, g, b] = hslToRgb(Number(hueBody), percents[0], percents[1]);
  return { ok: true, color: { r, g, b, a } };
};

// カラーコードを読む。空(空白だけ)なら null。
// - #rgb・#rgba・#rrggbb・#rrggbbaa(「#」は省略可、大文字も可)
// - rgb()・rgba():「,」区切りと空白区切り(「/」の後に透明度)。値は0〜255 か 0%〜100%
// - hsl()・hsla():色相は角度(deg は省略可、360 以上や負の値は回して読む)、彩度・明度は0%〜100%
// - 透明度は0〜1 か 0%〜100%
// - CSS の色名(red・rebeccapurple など148色と transparent。大文字も可)
// 範囲外の値は CSS のように丸めず、エラーにしてどの値かを伝える
export const parseColor = (input: string): ParseResult | null => {
  const text = input.trim();
  if (text === "") return null;
  // 色名は16進数の判定より先に読む(16進数の文字だけの色名はないが、念のため)
  const lower = text.toLowerCase();
  if (lower === "transparent") return { ok: true, color: { r: 0, g: 0, b: 0, a: 0 } };
  if (Object.hasOwn(NAMED_COLORS, lower)) return parseHex(NAMED_COLORS[lower]);
  if (text.startsWith("#") || /^[0-9a-f]+$/i.test(text)) return parseHex(text);
  const match = /^([a-z]+)\s*\(([^()]*)\)$/i.exec(text);
  if (match) {
    const name = match[1].toLowerCase();
    if (name === "rgb" || name === "rgba") return parseRgb(name, match[2]);
    if (name === "hsl" || name === "hsla") return parseHsl(name, match[2]);
    return { ok: false, error: `${match[1]}() には対応していません。${FORMAT_HINT}` };
  }
  if (/^[a-z]+$/i.test(text)) {
    return {
      ok: false,
      error: `「${text}」という CSS の色名はありません。${FORMAT_HINT}`,
    };
  }
  return { ok: false, error: `「${text}」はカラーコードとして読めません。${FORMAT_HINT}` };
};

const roundTo = (value: number, digits: number) => {
  const factor = 10 ** digits;
  // -0 を 0 にする
  return Math.round(value * factor) / factor + 0;
};

const byte = (value: number) => Math.min(255, Math.max(0, Math.round(value)));

const formatAlpha = (a: number) => formatValue(roundTo(a, 3));

// 色と一致する CSS の色名。不透明な色は148色から(同じ色に複数の名前があればアルファベット順で先の名前)、
// 完全に透明な黒は transparent。一致しなければ null
export const colorName = (color: Color): string | null => {
  if (color.a === 0 && byte(color.r) === 0 && byte(color.g) === 0 && byte(color.b) === 0) {
    return "transparent";
  }
  if (color.a < 1) return null;
  const hex = formatHex(color).slice(1);
  return Object.keys(NAMED_COLORS).find((name) => NAMED_COLORS[name] === hex) ?? null;
};

// #rrggbb(不透明でなければ #rrggbbaa)。小文字
export const formatHex = ({ r, g, b, a }: Color): string => {
  const hex = (value: number) => byte(value).toString(16).padStart(2, "0");
  return `#${hex(r)}${hex(g)}${hex(b)}${a < 1 ? hex(a * 255) : ""}`;
};

export const formatRgb = ({ r, g, b, a }: Color): string =>
  a < 1
    ? `rgba(${byte(r)}, ${byte(g)}, ${byte(b)}, ${formatAlpha(a)})`
    : `rgb(${byte(r)}, ${byte(g)}, ${byte(b)})`;

export const rgbToHsl = ({ r, g, b }: Color): [number, number, number] => {
  const [rn, gn, bn] = [r / 255, g / 255, b / 255];
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const light = (max + min) / 2;
  const delta = max - min;
  if (delta === 0) return [0, 0, light * 100];
  const sat = delta / (1 - Math.abs(2 * light - 1));
  let hue: number;
  if (max === rn) hue = ((gn - bn) / delta) % 6;
  else if (max === gn) hue = (bn - rn) / delta + 2;
  else hue = (rn - gn) / delta + 4;
  return [(hue * 60 + 360) % 360, sat * 100, light * 100];
};

// 色相は整数、彩度・明度は小数1桁まで
export const formatHsl = (color: Color): string => {
  const [h, s, l] = rgbToHsl(color);
  const hue = roundTo(h, 0) % 360;
  const body = `${formatValue(hue)}, ${formatValue(roundTo(s, 1))}%, ${formatValue(roundTo(l, 1))}%`;
  return color.a < 1 ? `hsla(${body}, ${formatAlpha(color.a)})` : `hsl(${body})`;
};

// 半透明の色を下の色に重ねた結果(下の色は不透明として扱う)
export const blend = (top: Color, bottom: Color): Color => {
  const mix = (t: number, u: number) => t * top.a + u * (1 - top.a);
  return { r: mix(top.r, bottom.r), g: mix(top.g, bottom.g), b: mix(top.b, bottom.b), a: 1 };
};

const WHITE: Color = { r: 255, g: 255, b: 255, a: 1 };

// WCAG 2.x の相対輝度(0〜1)
export const relativeLuminance = ({ r, g, b }: Color): number => {
  const linear = (value: number) => {
    const c = value / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
};

// WCAG 2.x のコントラスト比(1〜21)。
// 背景が半透明なら白の上に、文字色が半透明なら背景の上に重ねた色で計算する
export const contrastRatio = (text: Color, background: Color): number => {
  const bg = background.a < 1 ? blend(background, WHITE) : background;
  const fg = text.a < 1 ? blend(text, bg) : text;
  const [lighter, darker] = [relativeLuminance(fg), relativeLuminance(bg)].sort((x, y) => y - x);
  return (lighter + 0.05) / (darker + 0.05);
};

// 小数2桁で切り捨てて表示する(四捨五入で 4.495 が 4.50 になり、基準を満たすように見えないように)
export const formatRatio = (ratio: number): string =>
  `${formatValue(Math.floor(ratio * 100 + 1e-9) / 100)}:1`;

export interface ContrastCheck {
  level: "AA" | "AAA";
  size: "normal" | "large";
  required: number;
  pass: boolean;
}

export const WCAG_THRESHOLDS: Omit<ContrastCheck, "pass">[] = [
  { level: "AA", size: "normal", required: 4.5 },
  { level: "AA", size: "large", required: 3 },
  { level: "AAA", size: "normal", required: 7 },
  { level: "AAA", size: "large", required: 4.5 },
];

export const checkContrast = (ratio: number): ContrastCheck[] =>
  WCAG_THRESHOLDS.map((t) => ({ ...t, pass: ratio >= t.required }));
