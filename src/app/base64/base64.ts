import { quoteChar } from "../unicode/unicode";
// UTF-8 以外の日本語の文字コードで読んだ結果
export type LegacyText = { encoding: LegacyEncoding; text: string };
export type LegacyEncoding = "Shift_JIS" | "EUC-JP";

export type DecodeBase64Result =
  // bom: 先頭に UTF-8 の BOM(EF BB BF)がある。text は BOM(U+FEFF)を含めたまま
  | {
      ok: true;
      text: string;
      bytes: Uint8Array;
      mimeType?: string;
      bom: boolean;
      legacyTexts?: undefined;
    }
  // Base64 としては正しいが、UTF-8 のテキストとして読めない(画像などのバイナリ、
  // Shift_JIS などのテキスト)。legacyTexts は Shift_JIS・EUC-JP として読めた結果
  | {
      ok: false;
      error: string;
      bytes: Uint8Array;
      mimeType?: string;
      legacyTexts: LegacyText[];
    }
  | { ok: false; error: string; bytes?: undefined; mimeType?: undefined; legacyTexts?: undefined };

const LEGACY_ENCODINGS: { encoding: LegacyEncoding; label: string }[] = [
  { encoding: "Shift_JIS", label: "shift_jis" },
  { encoding: "EUC-JP", label: "euc-jp" },
];

// 半角カタカナ(U+FF61〜U+FF9F)の数。EUC-JP の「あ」(A4 A2)は Shift_JIS としても
// 半角カタカナ2文字「､｢」として読めてしまうので、少ないほうをもっともらしいとみなす
const countHalfwidthKana = (text: string): number => (text.match(/[\uff61-\uff9f]/g) ?? []).length;

// UTF-8 として読めないバイト列を Shift_JIS・EUC-JP として読んでみる。
// どちらの文字コードでも、たまたま読めてしまうバイナリは多いので、
// 画像などと分かっているときや、改行・タブ以外の制御文字が出てきたときはテキストとみなさない。
// 読めたものは、もっともらしい順(半角カタカナの少ない順)に並べる
export const decodeLegacyText = (bytes: Uint8Array, mimeType?: string): LegacyText[] => {
  if (bytes.length === 0) return [];
  if (mimeType && !mimeType.startsWith("text/")) return [];
  const results: LegacyText[] = [];
  for (const { encoding, label } of LEGACY_ENCODINGS) {
    try {
      const text = new TextDecoder(label, { fatal: true }).decode(bytes);
      if (/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(text)) continue;
      results.push({ encoding, text });
    } catch {
      // この文字コードとしては読めない
    }
  }
  return results.sort((a, b) => countHalfwidthKana(a.text) - countHalfwidthKana(b.text));
};

const bytesToBinary = (bytes: Uint8Array): string => {
  // 大きな入力で引数の数の上限を超えないよう、少しずつ文字列にする
  let binary = "";
  const CHUNK = 0x8000;
  for (let i = 0; i < bytes.length; i += CHUNK) {
    binary += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  }
  return binary;
};

// テキストを UTF-8 のバイト列として Base64 にする。
// urlSafe では + / を - _ にし、末尾の = を付けない(Base64URL)
export const encodeBase64 = (text: string, { urlSafe = false } = {}): string =>
  encodeBase64Bytes(new TextEncoder().encode(text), { urlSafe });

// バイト列(ファイルの中身など)を Base64 にする
export const encodeBase64Bytes = (bytes: Uint8Array, { urlSafe = false } = {}): string => {
  const base64 = btoa(bytesToBinary(bytes));
  if (!urlSafe) return base64;
  return base64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};

// バイト列を data URL(data:<MIME>;base64,...)にする。MIME が不明なら application/octet-stream
export const toDataUrl = (bytes: Uint8Array, mimeType: string): string =>
  `data:${mimeType || "application/octet-stream"};base64,${encodeBase64Bytes(bytes)}`;

// Base64 と Base64URL のどちらも受け付ける。空白・改行、= の省略、data URL の前置きは許す
export const decodeBase64 = (input: string): DecodeBase64Result => {
  const trimmed = input.trim();
  // data URL の MIME タイプ(data:image/png;base64,... の image/png)。パラメーター(;charset=...)は除く
  const dataUrl = trimmed.match(/^data:([^,]*);base64,/i);
  const declaredMime = dataUrl?.[1].split(";")[0].trim().toLowerCase() || undefined;
  let normalized = dataUrl ? trimmed.slice(dataUrl[0].length) : trimmed;
  normalized = normalized.replace(/\s+/g, "").replace(/-/g, "+").replace(/_/g, "/");

  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(normalized)) {
    // u フラグで探し、絵文字など BMP の外の文字をサロゲートの片割れでなく 1 文字として示す
    const invalid = normalized.match(/[^A-Za-z0-9+/=]/u)?.[0];
    return {
      ok: false,
      error: invalid
        ? `Base64で使えない文字${quoteChar(invalid)}が含まれています`
        : "「=」は末尾にだけ置けます",
    };
  }

  const body = normalized.replace(/=+$/, "");
  if (body.length % 4 === 1) {
    return { ok: false, error: "Base64の長さが正しくありません(途中で切れている可能性があります)" };
  }
  const padded = body + "=".repeat((4 - (body.length % 4)) % 4);

  const binary = atob(padded);
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
  const mimeType = declaredMime ?? sniffMimeType(bytes);
  try {
    // TextDecoder は既定で先頭の BOM を黙って取り除くので、ignoreBOM で残す
    // (残さないと、結果をエンコードし直したときに元の Base64 に戻らない)
    const text = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(bytes);
    const bom = text.startsWith("\uFEFF");
    return { ok: true, text, bytes, bom, ...(mimeType && { mimeType }) };
  } catch {
    return {
      ok: false,
      error:
        "デコード結果がUTF-8のテキストではありません(画像などのバイナリデータの可能性があります)",
      bytes,
      legacyTexts: decodeLegacyText(bytes, mimeType),
      ...(mimeType && { mimeType }),
    };
  }
};

// よく使う画像・PDF・ZIP を先頭のバイト列(マジックナンバー)から判別する。分からなければ undefined
const SIGNATURES: { mime: string; bytes: (number | null)[] }[] = [
  { mime: "image/png", bytes: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] },
  { mime: "image/jpeg", bytes: [0xff, 0xd8, 0xff] },
  { mime: "image/gif", bytes: [0x47, 0x49, 0x46, 0x38] },
  // RIFF????WEBP
  {
    mime: "image/webp",
    bytes: [0x52, 0x49, 0x46, 0x46, null, null, null, null, 0x57, 0x45, 0x42, 0x50],
  },
  { mime: "application/pdf", bytes: [0x25, 0x50, 0x44, 0x46, 0x2d] },
  { mime: "application/zip", bytes: [0x50, 0x4b, 0x03, 0x04] },
];

export const sniffMimeType = (bytes: Uint8Array): string | undefined =>
  SIGNATURES.find(
    (s) => bytes.length >= s.bytes.length && s.bytes.every((b, i) => b === null || bytes[i] === b)
  )?.mime;

// 先頭 limit バイトの16進ダンプ(1行16バイト、行頭にオフセット)
export const hexDump = (bytes: Uint8Array, limit = 256): string => {
  const lines: string[] = [];
  const end = Math.min(bytes.length, limit);
  for (let offset = 0; offset < end; offset += 16) {
    const row = Array.from(bytes.subarray(offset, Math.min(offset + 16, end)), (b) =>
      b.toString(16).padStart(2, "0")
    );
    lines.push(`${offset.toString(16).padStart(8, "0")}  ${row.join(" ")}`);
  }
  return lines.join("\n");
};

const EXTENSIONS: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/gif": "gif",
  "image/webp": "webp",
  "image/svg+xml": "svg",
  "application/pdf": "pdf",
  "application/zip": "zip",
  "application/json": "json",
  "text/plain": "txt",
};

// 保存するファイルの名前。MIME から拡張子を決め、分からなければ .bin
export const downloadFileName = (mimeType: string | undefined): string =>
  `decoded.${(mimeType && EXTENSIONS[mimeType]) || "bin"}`;

// <img> でプレビューしてよい MIME か(img 要素の SVG はスクリプトを実行しない)
export const isPreviewableImage = (mimeType: string | undefined): boolean =>
  !!mimeType &&
  /^image\/(png|jpeg|gif|webp|svg\+xml|bmp|avif|x-icon|vnd\.microsoft\.icon)$/.test(mimeType);
