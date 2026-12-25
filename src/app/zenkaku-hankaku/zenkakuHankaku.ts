// 全角・半角の変換。種類ごとに対象を選べるよう、normalize("NFKC") は使わずに表で変換する
// (NFKC は種類を選べず、㈱ → (株)、① → 1、ｶﾞ → ガ、ﾞ → スペース+結合文字のように対象外の文字まで変えてしまう)。
//
// 迷う文字の扱い(Unicode の全角形・半角形の対応 U+FF01〜U+FF5E ⇔ U+0021〜U+007E に従い、
// それ以外の「見た目が似ている文字」は変えない):
// - ＼(U+FF3C) ⇔ \、～(U+FF5E) ⇔ ~、＂(U+FF02) ⇔ "、＇(U+FF07) ⇔ ' は全角形なので変換する
// - ￥(U+FFE5) は円記号 ¥(U+00A5) の全角形で、バックスラッシュではない。ASCII にはないので変えない
//   (\ を ￥ にもしない。Shift_JIS の環境では 0x5C が円記号に見えるが、文字としては別物)
// - 〜(U+301C 波ダッシュ)は全角形ではないので変えない(~ は ～ に変える)
// - ”“(U+201D・U+201C)・’‘(U+2019・U+2018)は引用符で、" ' の全角形ではないので変えない
// - ー(U+30FC 長音符)は「カタカナ」で ｰ と相互に変換する。－(U+FF0D)は「記号」で - と相互に変換する
// - 句読点とかぎ括弧・中点(。「」、・)は、半角カタカナと同じ JIS X 0201 の文字(｡｢｣､･)なので「カタカナ」で変換する
// - ヰ・ヱ・ヮ・ヵ・ヶには半角がないので、全角→半角では変えない
// - 濁点・半濁点: 半角→全角では前の文字と合成できるとき(ｶﾞ→ガ、ﾊﾟ→パ、ｳﾞ→ヴ、ﾜﾞ→ヷ、ｦﾞ→ヺ)だけ1文字にし、
//   単独の ﾞ・ﾟ や合成できない組み合わせ(ｱﾞ など)はそのまま残す。
//   全角→半角では ゛゜(U+309B・U+309C)と結合文字の濁点・半濁点(U+3099・U+309A)も、直前の文字が
//   半角カタカナに変わったとき(NFD の カ+U+3099 → ｶﾞ、カ゛ → ｶﾞ)だけ ﾞ ﾟ にする。ひらがな(NFD の か+U+3099)や
//   半角のない ヰ などの後ろ、先頭や英数字の後ろの単独のものは変えない(ひらがなは変わらず濁点だけ半角になる「かﾞ」は、
//   全角に戻しても「が」にならないため、#128)

export type ZenkakuHankakuTarget = "alnum" | "symbol" | "space" | "katakana";

export const TARGETS: readonly ZenkakuHankakuTarget[] = ["alnum", "symbol", "space", "katakana"];

export const TARGET_LABELS: Record<ZenkakuHankakuTarget, string> = {
  alnum: "英数字",
  symbol: "記号",
  space: "スペース",
  katakana: "カタカナ",
};

const FULLWIDTH_OFFSET = 0xff01 - 0x21;

// ASCII の英数字・記号(スペースを除く 0x21〜0x7E)の種類
const asciiKind = (code: number): "alnum" | "symbol" | null => {
  if (code < 0x21 || code > 0x7e) return null;
  const isAlnum =
    (code >= 0x30 && code <= 0x39) ||
    (code >= 0x41 && code <= 0x5a) ||
    (code >= 0x61 && code <= 0x7a);
  return isAlnum ? "alnum" : "symbol";
};

// 半角カタカナ(U+FF61〜U+FF9D)と、対応する全角の文字(同じ並び)
const HALF_KANA = "｡｢｣､･ｦｧｨｩｪｫｬｭｮｯｰｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄﾅﾆﾇﾈﾉﾊﾋﾌﾍﾎﾏﾐﾑﾒﾓﾔﾕﾖﾗﾘﾙﾚﾛﾜﾝ";
const FULL_KANA =
  "。「」、・ヲァィゥェォャュョッーアイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワン";
// 濁点を付けられる文字と付けた文字、半濁点を付けられる文字と付けた文字(全角)
const DAKUTEN_BASE = "カキクケコサシスセソタチツテトハヒフヘホウワヲ";
const DAKUTEN_VOICED = "ガギグゲゴザジズゼゾダヂヅデドバビブベボヴヷヺ";
const HANDAKUTEN_BASE = "ハヒフヘホ";
const HANDAKUTEN_VOICED = "パピプペポ";
const HALF_DAKUTEN = "ﾞ";
const HALF_HANDAKUTEN = "ﾟ";

const zip = (from: string, to: string) => {
  const a = [...from];
  const b = [...to];
  if (a.length !== b.length) throw new Error("table length mismatch");
  return new Map(a.map((c, i) => [c, b[i]]));
};

const halfToFullKana = zip(HALF_KANA, FULL_KANA);
const fullToHalfKana = zip(FULL_KANA, HALF_KANA);
const addDakuten = zip(DAKUTEN_BASE, DAKUTEN_VOICED);
const addHandakuten = zip(HANDAKUTEN_BASE, HANDAKUTEN_VOICED);
for (const [base, voiced] of addDakuten) {
  fullToHalfKana.set(voiced, fullToHalfKana.get(base)! + HALF_DAKUTEN);
}
for (const [base, voiced] of addHandakuten) {
  fullToHalfKana.set(voiced, fullToHalfKana.get(base)! + HALF_HANDAKUTEN);
}
// 単独の濁点・半濁点(゛゜)と、結合文字の濁点・半濁点。直前の文字が半角カタカナに変わったときだけ使う
const fullToHalfMark = new Map([
  ["\u309b", HALF_DAKUTEN],
  ["\u3099", HALF_DAKUTEN],
  ["\u309c", HALF_HANDAKUTEN],
  ["\u309a", HALF_HANDAKUTEN],
]);

const toSet = (targets: Iterable<ZenkakuHankakuTarget>) => new Set(targets);

// 全角 → 半角
export const toHankaku = (text: string, targets: Iterable<ZenkakuHankakuTarget>): string => {
  const on = toSet(targets);
  let out = "";
  // 直前の文字を半角カタカナに変えたか(濁点・半濁点を ﾞ ﾟ にしてよいか)
  let afterHalfKana = false;
  for (const ch of text) {
    const code = ch.codePointAt(0)!;
    const wasAfterHalfKana = afterHalfKana;
    afterHalfKana = false;
    if (code >= 0xff01 && code <= 0xff5e) {
      const ascii = code - FULLWIDTH_OFFSET;
      const kind = asciiKind(ascii);
      if (kind && on.has(kind)) {
        out += String.fromCharCode(ascii);
        continue;
      }
    } else if (code === 0x3000 && on.has("space")) {
      out += " ";
      continue;
    } else if (on.has("katakana")) {
      const half =
        fullToHalfKana.get(ch) ?? (wasAfterHalfKana ? fullToHalfMark.get(ch) : undefined);
      if (half !== undefined) {
        out += half;
        afterHalfKana = true;
        continue;
      }
    }
    out += ch;
  }
  return out;
};

// 半角 → 全角
export const toZenkaku = (text: string, targets: Iterable<ZenkakuHankakuTarget>): string => {
  const on = toSet(targets);
  const chars = [...text];
  let out = "";
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    const code = ch.codePointAt(0)!;
    const kind = asciiKind(code);
    if (kind && on.has(kind)) {
      out += String.fromCharCode(code + FULLWIDTH_OFFSET);
      continue;
    }
    if (code === 0x20 && on.has("space")) {
      out += "　";
      continue;
    }
    if (on.has("katakana")) {
      const full = halfToFullKana.get(ch);
      if (full !== undefined) {
        // 後ろの濁点・半濁点と合成できるときは1文字にする
        const next = chars[i + 1];
        const composed =
          next === HALF_DAKUTEN
            ? addDakuten.get(full)
            : next === HALF_HANDAKUTEN
              ? addHandakuten.get(full)
              : undefined;
        if (composed !== undefined) {
          out += composed;
          i++;
        } else {
          out += full;
        }
        continue;
      }
      // 単独の ﾞ・ﾟ(前の文字と合成できなかったもの)はそのまま残す
    }
    out += ch;
  }
  return out;
};
