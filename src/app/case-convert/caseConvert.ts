// 変数名・関数名などの命名規則(ケース)の変換(#111)。
//
// 名前を単語に分けてから、各命名規則の形につなぎ直す。単語への分け方:
// - 英字・数字・その他の文字(日本語など)以外の文字(_ - . 空白 / : など)は区切りとして捨てる。
//   そのため _private や __init__ の前後の _ は残らない
// - 大文字の前で分ける(userId → user, Id)。直前が数字や日本語でも分ける(ユーザーId → ユーザー, Id)
// - 大文字の連続(略語)は、最後の大文字の後ろが小文字ならその大文字の前で分ける
//   (XMLHttpRequest → XML, Http, Request)。後ろが小文字でなければ続けて1語(userID → user, ID)
// - ただし後ろの小文字が s 1文字だけ(その後が大文字・区切り・数字・末尾)なら略語の複数形とみて
//   分けない(userIDs → user, IDs、APIs → APIs、getURLsForIDs → get, URLs, For, IDs)(#121)
// - 数字は直前の単語にくっつける(version2Id → version2, Id、utf8String → utf8, String、
//   HTML5Parser → HTML5, Parser)。英字と数字の境目では分けない
// - 日本語など大文字・小文字のない文字は単語の一部としてそのまま残す(userユーザー は1語)
// 分けた単語は小文字にしてから、命名規則ごとに大文字にする(XML は camelCase では Xml になる)。

export const CASE_STYLES = [
  "camel",
  "pascal",
  "snake",
  "constant",
  "kebab",
  "train",
  "dot",
  "space",
] as const;

export type CaseStyle = (typeof CASE_STYLES)[number];

export const CASE_LABELS: Record<CaseStyle, string> = {
  camel: "camelCase",
  pascal: "PascalCase",
  snake: "snake_case",
  constant: "CONSTANT_CASE",
  kebab: "kebab-case",
  train: "Train-Case",
  dot: "dot.case",
  space: "空白区切り",
};

// 区切りでない文字(英字・日本語などの文字、結合文字、数字)の並び
const CHUNK = /[\p{L}\p{M}\p{N}]+/gu;
// 大文字の前で分ける位置:
//   大文字でない文字(小文字・数字・日本語など)の直後の大文字
//   大文字の直後で、後ろに小文字が続く大文字(略語の終わり)。ただし続く小文字が s 1文字だけなら
//   略語の複数形(IDs・APIs)なので分けない
const BOUNDARY =
  /(?<=[\p{L}\p{M}\p{N}])(?<!\p{Lu})(?=\p{Lu})|(?<=\p{Lu})(?=\p{Lu}\p{Ll})(?!\p{Lu}s(?!\p{Ll}))/u;

/** 1つの名前を小文字の単語に分ける */
export const splitWords = (name: string): string[] =>
  (name.match(CHUNK) ?? []).flatMap((chunk) => chunk.split(BOUNDARY)).map((w) => w.toLowerCase());

const capitalize = (word: string) => {
  const [first = "", ...rest] = word;
  return first.toUpperCase() + rest.join("");
};

/** 小文字の単語の並びを命名規則の形につなぐ */
export const joinWords = (words: string[], style: CaseStyle): string => {
  switch (style) {
    case "camel":
      return words.map((w, i) => (i === 0 ? w : capitalize(w))).join("");
    case "pascal":
      return words.map(capitalize).join("");
    case "snake":
      return words.join("_");
    case "constant":
      return words.map((w) => w.toUpperCase()).join("_");
    case "kebab":
      return words.join("-");
    case "train":
      return words.map(capitalize).join("-");
    case "dot":
      return words.join(".");
    case "space":
      return words.join(" ");
  }
};

/** 1つの名前を変換する */
export const convertCase = (name: string, style: CaseStyle): string =>
  joinWords(splitWords(name), style);

/** 複数行の入力を1行ずつ変換し、命名規則ごとの結果を返す。単語のない行は空行になる */
export const convertAll = (input: string): Record<CaseStyle, string> => {
  const lines = input.split(/\r?\n/).map(splitWords);
  return Object.fromEntries(
    CASE_STYLES.map((style) => [style, lines.map((words) => joinWords(words, style)).join("\n")])
  ) as Record<CaseStyle, string>;
};
