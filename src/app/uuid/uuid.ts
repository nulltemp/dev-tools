import { quoteChar } from "../unicode/unicode";
export type UuidVersion = "v4" | "v7";

export interface UuidFormat {
  uppercase?: boolean;
  hyphens?: boolean;
}

export const MAX_COUNT = 100;

// テストで差し替えられるよう、乱数と現在時刻は引数で受け取る
type RandomBytes = (length: number) => Uint8Array;

const cryptoRandomBytes: RandomBytes = (length) => crypto.getRandomValues(new Uint8Array(length));

const toHex = (bytes: Uint8Array): string =>
  Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");

const withHyphens = (hex: string): string =>
  [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join(
    "-"
  );

// バージョン(上位4ビット)とバリアント(RFC 9562 の 10xx)を設定する
const setVersionAndVariant = (bytes: Uint8Array, version: number) => {
  bytes[6] = (bytes[6] & 0x0f) | (version << 4);
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
};

// UUID v4: 122ビットがランダム
export const uuidV4 = (randomBytes: RandomBytes = cryptoRandomBytes): string => {
  const bytes = randomBytes(16);
  setVersionAndVariant(bytes, 4);
  return withHyphens(toHex(bytes));
};

// UUID v7: 先頭48ビットがUnixミリ秒、残りがランダム。生成順に並ぶのでDBの主キーに向く
export const uuidV7 = (
  now: number = Date.now(),
  randomBytes: RandomBytes = cryptoRandomBytes
): string => {
  const bytes = randomBytes(16);
  let ms = now;
  for (let i = 5; i >= 0; i--) {
    bytes[i] = ms % 256;
    ms = Math.floor(ms / 256);
  }
  setVersionAndVariant(bytes, 7);
  return withHyphens(toHex(bytes));
};

export const formatUuid = (uuid: string, { uppercase = false, hyphens = true }: UuidFormat) => {
  const text = hyphens ? uuid : uuid.replace(/-/g, "");
  return uppercase ? text.toUpperCase() : text;
};

// 入力された個数を 1〜MAX_COUNT の整数にする(数値でなければ 1)
export const clampCount = (value: string): number => {
  const n = Math.floor(Number(value));
  if (!Number.isFinite(n) || n < 1) return 1;
  return Math.min(n, MAX_COUNT);
};

export const generateUuids = (
  version: UuidVersion,
  count: number,
  format: UuidFormat
): string[] => {
  const uuids = Array.from({ length: count }, () => (version === "v4" ? uuidV4() : uuidV7()));
  // 同じミリ秒に作った v7 は後ろのランダム部分で順序が決まるので、並べ替えて生成順を保つ
  if (version === "v7") uuids.sort();
  return uuids.map((uuid) => formatUuid(uuid, format));
};

// ---- UUIDの解析 ----

export type UuidVariant = "ncs" | "rfc9562" | "microsoft" | "reserved";

export const UUID_VARIANT_LABELS: Record<UuidVariant, string> = {
  ncs: "NCS(旧形式・予約)",
  rfc9562: "RFC 9562(標準)",
  microsoft: "Microsoft(旧形式・予約)",
  reserved: "将来のための予約",
};

export const UUID_VERSION_LABELS: Record<number, string> = {
  1: "v1(時刻とMACアドレス)",
  2: "v2(DCEセキュリティ)",
  3: "v3(名前ベース・MD5)",
  4: "v4(ランダム)",
  5: "v5(名前ベース・SHA-1)",
  6: "v6(並べ替えできる時刻とノード)",
  7: "v7(Unixミリ秒の時刻とランダム)",
  8: "v8(独自形式)",
};

export interface UuidInfo {
  // 小文字・ハイフン付きの表記
  normalized: string;
  // 全ビットが 0 の Nil UUID、1 の Max UUID
  special?: "nil" | "max";
  variant: UuidVariant;
  // バージョン(上位4ビット)。RFC 9562 のバリアントのときだけ意味がある
  version: number;
  // v1・v6・v7 に埋め込まれた生成時刻(Unixミリ秒)。v1・v6 の100ナノ秒未満は切り捨てる
  timestampMs?: number;
}

export type ParseUuidResult = { ok: true; info: UuidInfo } | { ok: false; error: string };

// 1582-10-15(グレゴリオ暦の開始)から 1970-01-01 までの100ナノ秒の数
const GREGORIAN_TO_UNIX_100NS = 0x01b21dd213814000n;

const floorDiv = (a: bigint, b: bigint): bigint => {
  const q = a / b;
  return a % b !== 0n && a < 0n !== b < 0n ? q - 1n : q;
};

const variantOf = (nibble: number): UuidVariant =>
  nibble < 0x8 ? "ncs" : nibble < 0xc ? "rfc9562" : nibble < 0xe ? "microsoft" : "reserved";

// 32桁の16進(小文字)から、埋め込まれた生成時刻を読み出す
const timestampOf = (hex: string, version: number): number | undefined => {
  if (version === 7) return Number.parseInt(hex.slice(0, 12), 16);
  let ticks: bigint;
  if (version === 1) {
    // time_low(32ビット)・time_mid(16ビット)・time_hi(12ビット)の順に並んでいる
    ticks = BigInt(`0x${hex.slice(13, 16)}${hex.slice(8, 12)}${hex.slice(0, 8)}`);
  } else if (version === 6) {
    // v1 の時刻を上位から順に並べ直したもの
    ticks = BigInt(`0x${hex.slice(0, 12)}${hex.slice(13, 16)}`);
  } else {
    return undefined;
  }
  return Number(floorDiv(ticks - GREGORIAN_TO_UNIX_100NS, 10_000n));
};

const HYPHEN_POSITIONS = [8, 13, 18, 23];

// 8-4-4-4-12 のハイフン区切り・ハイフンなし・大文字、{...} や urn:uuid: 付きの表記を受け付ける
export const parseUuid = (input: string): ParseUuidResult => {
  let text = input.trim();
  // エラーの位置を入力の何文字目かで示すため、取り除いた前置きの長さを数える
  let offset = input.length - input.trimStart().length;
  const urn = /^urn:uuid:/i.exec(text);
  if (urn) {
    text = text.slice(urn[0].length);
    offset += urn[0].length;
  }
  if (text.startsWith("{") || text.endsWith("}")) {
    if (!(text.startsWith("{") && text.endsWith("}"))) {
      return { ok: false, error: "波括弧 { } の片方がありません" };
    }
    text = text.slice(1, -1);
    offset += 1;
  }
  // u フラグで探し、絵文字など BMP の外の文字をサロゲートの片割れでなく 1 文字として示す
  const invalid = /[^0-9a-f-]/iu.exec(text);
  if (invalid) {
    // 位置は UTF-16 単位でなく文字(コードポイント)で数える
    const position = [...input.slice(0, offset + invalid.index)].length + 1;
    return {
      ok: false,
      error: `${position}文字目の${quoteChar(invalid[0])}は16進数(0〜9、a〜f)ではありません`,
    };
  }
  const hex = text.replace(/-/g, "").toLowerCase();
  if (hex.length !== 32) {
    return { ok: false, error: `16進数が${hex.length}桁あります。UUIDは32桁です` };
  }
  const hasHyphens = text.includes("-");
  if (
    hasHyphens &&
    (text.length !== 36 || !HYPHEN_POSITIONS.every((position) => text[position] === "-"))
  ) {
    return {
      ok: false,
      error:
        "ハイフンの位置が違います。8-4-4-4-12桁で区切るか、ハイフンなしの32桁で入力してください",
    };
  }

  const normalized = withHyphens(hex);
  if (/^0+$/.test(hex)) {
    return { ok: true, info: { normalized, special: "nil", variant: "ncs", version: 0 } };
  }
  if (/^f+$/.test(hex)) {
    return { ok: true, info: { normalized, special: "max", variant: "reserved", version: 15 } };
  }
  const version = Number.parseInt(hex[12], 16);
  const variant = variantOf(Number.parseInt(hex[16], 16));
  const timestampMs = variant === "rfc9562" ? timestampOf(hex, version) : undefined;
  return {
    ok: true,
    info: { normalized, variant, version, ...(timestampMs !== undefined && { timestampMs }) },
  };
};
