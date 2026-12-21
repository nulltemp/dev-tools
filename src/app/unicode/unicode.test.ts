import { describe, expect, it } from "vitest";
import {
  quoteChar,
  analyze,
  charInfo,
  formatCodePoint,
  MAX_CHARS,
  normalizeAll,
  specialChar,
} from "./unicode";

describe("charInfo", () => {
  it("コードポイント・UTF-8・UTF-16 を求める", () => {
    expect(charInfo("A")).toMatchObject({
      codePoint: 0x41,
      hex: "U+0041",
      utf8: "41",
      utf16: "0041",
      special: null,
    });
    expect(charInfo("é")).toMatchObject({ hex: "U+00E9", utf8: "C3 A9", utf16: "00E9" });
    expect(charInfo("あ")).toMatchObject({ hex: "U+3042", utf8: "E3 81 82", utf16: "3042" });
  });

  it("BMP の外の文字はサロゲートペアと4バイトになる", () => {
    expect(charInfo("😀")).toMatchObject({
      codePoint: 0x1f600,
      hex: "U+1F600",
      utf8: "F0 9F 98 80",
      utf16: "D83D DE00",
    });
    expect(charInfo("𠮷")).toMatchObject({
      hex: "U+20BB7",
      utf8: "F0 A0 AE B7",
      utf16: "D842 DFB7",
    });
  });

  it("単独のサロゲートは UTF-8 にできない", () => {
    const info = charInfo("\ud83d");
    expect(info).toMatchObject({ hex: "U+D83D", utf8: null, utf16: "D83D" });
    expect(info.special?.name).toContain("サロゲート");
  });
});

describe("specialChar", () => {
  it("よく問題になる見えない文字に名前を付ける", () => {
    expect(specialChar(0x200b)).toMatchObject({ name: "ゼロ幅スペース", symbol: "ZWSP" });
    expect(specialChar(0xfeff)?.symbol).toBe("BOM");
    expect(specialChar(0xa0)?.name).toBe("ノーブレークスペース");
    expect(specialChar(0x3000)?.name).toBe("全角スペース");
    expect(specialChar(0x3099)).toMatchObject({ name: "結合用濁点", symbol: "◌゙" });
  });

  it("普通のスペース・タブ・改行は名前を付けるが、注意の対象にしない", () => {
    for (const cp of [0x20, 0x09, 0x0a, 0x0d]) {
      expect(specialChar(cp)?.notable).toBe(false);
    }
  });

  it("名前のない文字は一般カテゴリでまとめる", () => {
    expect(specialChar(0x01)).toMatchObject({ name: "制御文字", symbol: "␁" });
    expect(specialChar(0x85)?.name).toBe("制御文字");
    expect(specialChar(0x2003)?.name).toBe("スペース類");
    expect(specialChar(0xe0041)?.name).toBe("書式制御文字");
    expect(specialChar(0x301)).toMatchObject({ name: "結合文字", symbol: "◌́" });
    expect(specialChar(0xe000)?.name).toContain("私用領域");
  });

  it("異体字セレクタに番号を付ける", () => {
    expect(specialChar(0xfe0f)).toMatchObject({ name: "異体字セレクタ", symbol: "VS16" });
    expect(specialChar(0xe0100)?.symbol).toBe("VS17");
    expect(specialChar(0xe01ef)?.symbol).toBe("VS256");
  });

  it("普通の文字は null", () => {
    for (const ch of ["A", "あ", "漢", "😀", "!"]) {
      expect(specialChar(ch.codePointAt(0)!)).toBeNull();
    }
  });
});

describe("quoteChar", () => {
  it("普通の文字は「」に入れる", () => {
    expect(quoteChar("a")).toBe("「a」");
    expect(quoteChar("😀")).toBe("「😀」");
  });

  it("見えない文字・空白はコードポイントと名前で示す", () => {
    expect(quoteChar("\u3000")).toBe("U+3000(全角スペース)");
    expect(quoteChar("\u00a0")).toBe("U+00A0(ノーブレークスペース)");
    expect(quoteChar("\u200b")).toBe("U+200B(ゼロ幅スペース)");
    expect(quoteChar("\ufeff")).toBe("U+FEFF(BOM)");
    expect(quoteChar("\u2003")).toBe("U+2003(スペース類)");
  });
});

describe("formatCodePoint", () => {
  it("4桁未満は0で埋める", () => {
    expect(formatCodePoint(0)).toBe("U+0000");
    expect(formatCodePoint(0x10ffff)).toBe("U+10FFFF");
  });
});

describe("analyze", () => {
  it("コードポイント数・UTF-16 の長さ・UTF-8 のバイト数を数える", () => {
    const result = analyze("aあ😀");
    expect(result.codePointCount).toBe(3);
    expect(result.utf16Length).toBe(4);
    expect(result.utf8Bytes).toBe(8);
    expect(result.chars.map((c) => c.char)).toEqual(["a", "あ", "😀"]);
    expect(result.truncated).toBe(false);
  });

  it("結合した絵文字はコードポイントに分ける", () => {
    expect(analyze("👨‍👩‍👧").chars.map((c) => c.hex)).toEqual([
      "U+1F468",
      "U+200D",
      "U+1F469",
      "U+200D",
      "U+1F467",
    ]);
  });

  it("見えない文字を種類ごとに数える", () => {
    const result = analyze("﻿a​b​ c\nが");
    expect(result.notableCount).toBe(4);
    expect(result.notable).toEqual([
      { label: "BOM(ゼロ幅ノーブレークスペース)(U+FEFF)", count: 1 },
      { label: "ゼロ幅スペース(U+200B)", count: 2 },
      { label: "結合用濁点(U+3099)", count: 1 },
    ]);
  });

  it("名前のない文字は種類の名前でまとめる", () => {
    expect(analyze("éö").notable).toEqual([{ label: "結合文字", count: 2 }]);
  });

  it("単独のサロゲートは UTF-8 の置換文字の3バイトとして数える", () => {
    expect(analyze("a\ud800").utf8Bytes).toBe(4);
  });

  it("表は MAX_CHARS 文字までにし、件数は全体で数える", () => {
    const text = "​".repeat(MAX_CHARS + 5);
    const result = analyze(text);
    expect(result.chars).toHaveLength(MAX_CHARS);
    expect(result.truncated).toBe(true);
    expect(result.codePointCount).toBe(MAX_CHARS + 5);
    expect(result.notableCount).toBe(MAX_CHARS + 5);
  });
});

describe("normalizeAll", () => {
  it("NFC・NFD・NFKC・NFKD に変換し、入力と同じかを示す", () => {
    const { results, nfcReasons, compatChars } = normalizeAll("が");
    expect(results.map((r) => [r.form, r.text, r.same])).toEqual([
      ["NFC", "が", true],
      ["NFD", "が", false],
      ["NFKC", "が", true],
      ["NFKD", "が", false],
    ]);
    expect(nfcReasons).toEqual([]);
    expect(compatChars).toEqual([]);
  });

  it("濁点が分かれた文字なら理由に濁点を挙げる", () => {
    const { results, nfcReasons } = normalizeAll("が");
    expect(results.find((r) => r.form === "NFC")?.text).toBe("が");
    expect(results.find((r) => r.form === "NFD")?.same).toBe(true);
    expect(nfcReasons).toHaveLength(1);
    expect(nfcReasons[0]).toContain("濁点");
  });

  it("その他の結合文字・置き換わる文字にも理由を付ける", () => {
    expect(normalizeAll("e\u0301").nfcReasons).toEqual([expect.stringContaining("結合文字")]);
    expect(normalizeAll("\u212b").nfcReasons).toEqual([expect.stringContaining("U+212B")]);
  });

  // #122: 理由は文字列全体でなく、NFC で実際に変わるまとまりから決める
  it("絵文字の異体字セレクタがあっても、実際に置き換わる文字を理由にする", () => {
    const { results, nfcReasons } = normalizeAll("\u2764\ufe0f \u212b");
    expect(results[0].text).toBe("\u2764\ufe0f \u00c5");
    expect(nfcReasons).toEqual([expect.stringContaining("U+212B")]);
  });

  it("単独の結合用濁点は NFC で変わらないので理由にしない", () => {
    expect(normalizeAll("\u3099\u212b").nfcReasons).toEqual([expect.stringContaining("U+212B")]);
    expect(normalizeAll("\u3099\u2764\ufe0f").nfcReasons).toEqual([]);
  });

  it("見つかった理由をすべて挙げる", () => {
    const reasons = normalizeAll("\u304b\u3099 e\u0301 \u212b \u2764\ufe0f").nfcReasons;
    expect(reasons).toHaveLength(3);
    expect(reasons[0]).toContain("濁点");
    expect(reasons[1]).toContain("結合文字");
    expect(reasons[2]).toContain("U+212B");
  });

  it("結合文字の並べ替えやハングルの字母の合成も結合文字の理由にする", () => {
    // 下に付く U+0323 は上に付く U+0301 より前に並べ替えられる
    expect(normalizeAll("a\u0301\u0323").nfcReasons).toEqual([expect.stringContaining("結合文字")]);
    expect(normalizeAll("\u1100\u1161\u11a8").nfcReasons).toEqual([
      expect.stringContaining("結合文字"),
    ]);
  });

  it("置き換わった文字がさらに結合文字とまとまるときは両方を挙げる", () => {
    // U+0340 は U+0300 に置き換わり、さらに e と合成されて è になる
    const reasons = normalizeAll("e\u0340").nfcReasons;
    expect(reasons).toHaveLength(2);
    expect(reasons[0]).toContain("結合文字");
    expect(reasons[1]).toContain("U+212B");
  });

  it("NFKC で変わる互換文字を重複なしで挙げる", () => {
    const { results, compatChars } = normalizeAll("ＡＡｶﾞ①㈱あ");
    expect(compatChars).toEqual(["Ａ", "ｶ", "ﾞ", "①", "㈱"]);
    expect(results.find((r) => r.form === "NFKC")?.text).toBe("AAガ1(株)あ");
  });
});
