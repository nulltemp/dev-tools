import { describe, expect, it } from "vitest";
import { TARGETS, toHankaku, toZenkaku } from "./zenkakuHankaku";

const ALL = TARGETS;

describe("toHankaku", () => {
  it("全角の英数字・記号・スペースを半角にする", () => {
    expect(toHankaku("ＡＢＣ　ａｂｃ　０１２３", ALL)).toBe("ABC abc 0123");
    expect(toHankaku("！＂＃＄％＆＇（）＊＋，－．／：；＜＝＞？＠［＼］＾＿｀｛｜｝～", ALL)).toBe(
      "!\"#$%&'()*+,-./:;<=>?@[\\]^_`{|}~"
    );
  });

  it("全角カタカナを半角にし、濁点・半濁点は2文字に分ける", () => {
    expect(toHankaku("アイウエオ ガギグゲゴ パピプペポ ヴ ヷ ヺ ー ッ ァ", ALL)).toBe(
      "ｱｲｳｴｵ ｶﾞｷﾞｸﾞｹﾞｺﾞ ﾊﾟﾋﾟﾌﾟﾍﾟﾎﾟ ｳﾞ ﾜﾞ ｦﾞ ｰ ｯ ｧ"
    );
    expect(toHankaku("「テスト」、。・", ["katakana"])).toBe("｢ﾃｽﾄ｣､｡･");
  });

  it("半角カタカナにした文字の後ろの濁点・半濁点(結合文字・゛゜)も半角にする", () => {
    expect(toHankaku("カ\u3099ハ\u309a", ALL)).toBe("ｶﾞﾊﾟ");
    expect(toHankaku("カ゛ハ゜", ALL)).toBe("ｶﾞﾊﾟ");
    // NFD のカタカナ(ウ・ワ・ヲ + 濁点も)
    expect(toHankaku("ガパヴヷヺ".normalize("NFD"), ["katakana"])).toBe("ｶﾞﾊﾟｳﾞﾜﾞｦﾞ");
    // 半角にすると全角に戻る
    const half = toHankaku("ガパ_ドキュメント.pdf".normalize("NFD"), ["katakana"]);
    expect(toZenkaku(half, ["katakana"])).toBe("ガパ_ドキュメント.pdf");
  });

  it("半角カタカナにしなかった文字の後ろや単独の濁点・半濁点は変えない (#128)", () => {
    // NFD のひらがな(macOS のファイル名など)
    const hiragana = "がぎぐ_ぱぴ.pdf".normalize("NFD");
    expect(toHankaku(hiragana, ALL)).toBe(hiragana);
    expect(toHankaku(hiragana, ["katakana"])).toBe(hiragana);
    // 半角のないカタカナ(ヸ = ヰ + U+3099)
    expect(toHankaku("ヸ".normalize("NFD"), ALL)).toBe("ヰ\u3099");
    expect(toHankaku("か゛ぱ゜", ALL)).toBe("か゛ぱ゜");
    expect(toHankaku("゛゜\u3099", ALL)).toBe("゛゜\u3099");
    // カタカナを選ばないときは変えない
    expect(toHankaku("カ\u3099", ["alnum", "symbol", "space"])).toBe("カ\u3099");
  });

  it("選んだ種類だけを変換する", () => {
    const text = "Ａ１！　カ";
    expect(toHankaku(text, ["alnum"])).toBe("A1！　カ");
    expect(toHankaku(text, ["symbol"])).toBe("Ａ１!　カ");
    expect(toHankaku(text, ["space"])).toBe("Ａ１！ カ");
    expect(toHankaku(text, ["katakana"])).toBe("Ａ１！　ｶ");
    expect(toHankaku(text, [])).toBe(text);
  });

  it("対応する半角がない文字や、全角形でない似た文字は変えない", () => {
    const text = "ひらがな漢字ヰヱヮヵヶ￥〜”“’‘㈱①😀";
    expect(toHankaku(text, ALL)).toBe(text);
  });
});

describe("toZenkaku", () => {
  it("半角の英数字・記号・スペースを全角にする", () => {
    expect(toZenkaku("ABC abc 0123", ALL)).toBe("ＡＢＣ　ａｂｃ　０１２３");
    expect(toZenkaku("\\~\"'", ALL)).toBe("＼～＂＇");
  });

  it("半角カタカナを全角にし、濁点・半濁点を合成する", () => {
    expect(toZenkaku("ｶﾞｷﾞｸﾞ ﾊﾟﾋﾟﾌﾟﾍﾟﾎﾟ ｳﾞ ﾜﾞ ｦﾞ ｰ ｯ ｧ", ["katakana"])).toBe(
      "ガギグ パピプペポ ヴ ヷ ヺ ー ッ ァ"
    );
    expect(toZenkaku("｢ﾃｽﾄ｣､｡･", ["katakana"])).toBe("「テスト」、。・");
  });

  it("単独の ﾞ・ﾟ や合成できない組み合わせはそのまま残す", () => {
    expect(toZenkaku("ﾞﾟ", ALL)).toBe("ﾞﾟ");
    expect(toZenkaku("ｱﾞｶﾟﾏﾞ", ALL)).toBe("アﾞカﾟマﾞ");
    expect(toZenkaku("Aﾞ", ALL)).toBe("Ａﾞ");
  });

  it("選んだ種類だけを変換する", () => {
    const text = "A1! ｶﾞ";
    expect(toZenkaku(text, ["alnum"])).toBe("Ａ１! ｶﾞ");
    expect(toZenkaku(text, ["symbol"])).toBe("A1！ ｶﾞ");
    expect(toZenkaku(text, ["space"])).toBe("A1!　ｶﾞ");
    expect(toZenkaku(text, ["katakana"])).toBe("A1! ガ");
  });

  it("改行・タブ・ASCII 以外の文字は変えない", () => {
    const text = "\t\n¥€あ漢😀";
    expect(toZenkaku(text, ALL)).toBe(text);
  });
});

describe("往復", () => {
  it("ASCII の印字可能文字はすべて往復で元に戻る", () => {
    const ascii = Array.from({ length: 0x7f - 0x20 }, (_, i) => String.fromCharCode(0x20 + i)).join(
      ""
    );
    const full = toZenkaku(ascii, ALL);
    expect([...full].every((c) => c === "\u3000" || (c >= "\uff01" && c <= "\uff5e"))).toBe(true);
    expect(toHankaku(full, ALL)).toBe(ascii);
  });

  it("半角カタカナはすべて往復で元に戻る", () => {
    const half = Array.from({ length: 0xff9f - 0xff61 + 1 }, (_, i) =>
      String.fromCharCode(0xff61 + i)
    ).join("");
    expect(toHankaku(toZenkaku(half, ALL), ALL)).toBe(half);
  });

  it("全角カタカナ(半角があるもの)は往復で元に戻る", () => {
    const full = "アガパヴヷヺーッァ「」。、・";
    expect(toZenkaku(toHankaku(full, ALL), ALL)).toBe(full);
  });
});
