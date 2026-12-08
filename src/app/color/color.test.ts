import { describe, expect, it } from "vitest";
import {
  checkContrast,
  colorName,
  contrastRatio,
  formatHex,
  formatHsl,
  formatRatio,
  formatRgb,
  parseColor,
  relativeLuminance,
  type Color,
} from "./color";
import { NAMED_COLORS } from "./namedColors";

const NAMED_COLORS_COUNT = Object.keys(NAMED_COLORS).length;

const color = (input: string): Color => {
  const result = parseColor(input);
  if (!result?.ok) throw new Error(`parse failed: ${JSON.stringify(result)}`);
  return result.color;
};

const error = (input: string): string => {
  const result = parseColor(input);
  if (!result || result.ok) throw new Error(`expected an error: ${JSON.stringify(result)}`);
  return result.error;
};

const all = (input: string) => {
  const c = color(input);
  return [formatHex(c), formatRgb(c), formatHsl(c)];
};

describe("parseColor", () => {
  it("空の入力は null", () => {
    expect(parseColor("")).toBeNull();
    expect(parseColor("   ")).toBeNull();
  });

  it("#rrggbb を読む(大文字・「#」なしも可)", () => {
    expect(color("#336699")).toEqual({ r: 0x33, g: 0x66, b: 0x99, a: 1 });
    expect(color(" #FF8000 ")).toEqual({ r: 255, g: 128, b: 0, a: 1 });
    expect(color("ff8000")).toEqual({ r: 255, g: 128, b: 0, a: 1 });
  });

  it("3桁・4桁の16進数は各桁を2回繰り返して読む", () => {
    expect(color("#f80")).toEqual({ r: 0xff, g: 0x88, b: 0x00, a: 1 });
    expect(color("#f808")).toEqual({ r: 0xff, g: 0x88, b: 0x00, a: 0x88 / 255 });
  });

  it("#rrggbbaa の透明度を読む", () => {
    expect(color("#00000080").a).toBeCloseTo(128 / 255);
    expect(color("#000000ff").a).toBe(1);
  });

  it("rgb() を「,」区切り・空白区切り・パーセントで読む", () => {
    expect(color("rgb(255, 128, 0)")).toEqual({ r: 255, g: 128, b: 0, a: 1 });
    expect(color("RGB(255 128 0)")).toEqual({ r: 255, g: 128, b: 0, a: 1 });
    expect(color("rgb(100%, 50%, 0%)")).toEqual({ r: 255, g: 127.5, b: 0, a: 1 });
  });

  it("rgba() と「/」の後の透明度を読む", () => {
    expect(color("rgba(255, 0, 0, 0.5)").a).toBe(0.5);
    expect(color("rgb(255 0 0 / 50%)").a).toBe(0.5);
    expect(color("rgba(255 0 0 / .25)").a).toBe(0.25);
    expect(color("rgba(255, 0, 0)").a).toBe(1);
  });

  it("hsl() と hsla() を読む", () => {
    expect(all("hsl(210, 50%, 40%)")).toEqual([
      "#336699",
      "rgb(51, 102, 153)",
      "hsl(210, 50%, 40%)",
    ]);
    expect(all("hsl(120deg 100% 25%)")).toEqual([
      "#008000",
      "rgb(0, 128, 0)",
      "hsl(120, 100%, 25%)",
    ]);
    // HEX から求めた HSL は小数1桁まで表示する
    expect(formatHsl(color("#008000"))).toBe("hsl(120, 100%, 25.1%)");
    expect(formatHsl(color("hsla(0, 100%, 50%, 0.3)"))).toBe("hsla(0, 100%, 50%, 0.3)");
    // 色相は360度で回る
    expect(formatHex(color("hsl(-120, 100%, 50%)"))).toBe("#0000ff");
    expect(formatHex(color("hsl(480, 100%, 50%)"))).toBe("#00ff00");
  });

  it("範囲外の値はどの値かを示してエラーにする", () => {
    expect(error("rgb(300, 0, 0)")).toBe("R の「300」は0〜255の範囲にしてください");
    expect(error("rgb(0 -1 0)")).toBe("G の「-1」は0〜255の範囲にしてください");
    expect(error("rgb(0, 0, 101%)")).toBe("B の「101%」は0%〜100%の範囲にしてください");
    expect(error("rgba(0, 0, 0, 1.5)")).toBe(
      "透明度の「1.5」は0〜1(または0%〜100%)の範囲にしてください"
    );
    expect(error("hsl(0, 120%, 50%)")).toBe("S(彩度)の「120%」は0%〜100%の範囲にしてください");
  });

  it("読めない入力は理由を示してエラーにする", () => {
    expect(error("#12345")).toBe("16進数のカラーコードは3・4・6・8桁です(入力は5桁です)");
    expect(error("#ggg")).toBe("「g」は16進数のカラーコードに使えません(0〜9・a〜f だけです)");
    expect(error("reddish")).toBe(
      "「reddish」という CSS の色名はありません。#rrggbb・rgb()・hsl()・色名(red など)のいずれかの形式で入力してください"
    );
    expect(error("red green")).toContain("「red green」はカラーコードとして読めません");
    expect(error("lab(50% 0 0)")).toContain("lab() には対応していません");
    expect(error("rgb(1, 2)")).toContain("R・G・B の3つの値が必要です");
    expect(error("rgb(a, 0, 0)")).toBe("R の「a」は数値ではありません");
    expect(error("rgb(1, 2, 3 / 0.5)")).toContain("4つ目の値として");
    expect(error("hsl(red, 0%, 0%)")).toContain("H(色相)の「red」");
  });
});

describe("色名", () => {
  it("CSS の色名を大文字・小文字を区別せずに読む", () => {
    expect(NAMED_COLORS_COUNT).toBe(148);
    expect(color("red")).toEqual({ r: 255, g: 0, b: 0, a: 1 });
    expect(color(" White ")).toEqual({ r: 255, g: 255, b: 255, a: 1 });
    expect(color("RebeccaPurple")).toEqual({ r: 0x66, g: 0x33, b: 0x99, a: 1 });
    expect(color("grey")).toEqual(color("gray"));
    // 16進数の文字だけでない色名を16進数として読まない
    expect(formatHex(color("beige"))).toBe("#f5f5dc");
  });

  it("transparent は透明な黒", () => {
    expect(color("transparent")).toEqual({ r: 0, g: 0, b: 0, a: 0 });
    expect(colorName(color("Transparent"))).toBe("transparent");
  });

  it("色と一致する色名を返す(同じ色の別名はアルファベット順で先の名前)", () => {
    expect(colorName(color("#ff0000"))).toBe("red");
    expect(colorName(color("hsl(0, 100%, 50%)"))).toBe("red");
    expect(colorName(color("#808080"))).toBe("gray");
    expect(colorName(color("grey"))).toBe("gray");
    expect(colorName(color("cyan"))).toBe("aqua");
    expect(colorName(color("magenta"))).toBe("fuchsia");
    expect(colorName(color("#663399"))).toBe("rebeccapurple");
    expect(colorName(color("#336699"))).toBeNull();
    // 半透明の色は名前付き色と一致しない
    expect(colorName(color("#ff000080"))).toBeNull();
    expect(colorName(color("rgba(255, 0, 0, 0)"))).toBeNull();
  });
});

describe("format", () => {
  it("HEX・RGB・HSL を表示する", () => {
    expect(all("#ffffff")).toEqual(["#ffffff", "rgb(255, 255, 255)", "hsl(0, 0%, 100%)"]);
    expect(all("#000")).toEqual(["#000000", "rgb(0, 0, 0)", "hsl(0, 0%, 0%)"]);
    expect(all("#ff0000")).toEqual(["#ff0000", "rgb(255, 0, 0)", "hsl(0, 100%, 50%)"]);
  });

  it("半透明なら透明度も表示する", () => {
    expect(all("#ff000080")).toEqual([
      "#ff000080",
      "rgba(255, 0, 0, 0.502)",
      "hsla(0, 100%, 50%, 0.502)",
    ]);
    expect(formatHex(color("rgb(0 0 0 / 50%)"))).toBe("#00000080");
  });
});

describe("contrastRatio", () => {
  const black = color("#000");
  const white = color("#fff");

  it("黒と白は 21:1、同じ色は 1:1", () => {
    expect(contrastRatio(black, white)).toBeCloseTo(21);
    expect(contrastRatio(white, black)).toBeCloseTo(21);
    expect(formatRatio(contrastRatio(black, white))).toBe("21:1");
    expect(contrastRatio(color("#336699"), color("#336699"))).toBe(1);
    expect(formatRatio(1)).toBe("1:1");
  });

  it("相対輝度", () => {
    expect(relativeLuminance(black)).toBe(0);
    expect(relativeLuminance(white)).toBeCloseTo(1);
  });

  it("既知の組み合わせ", () => {
    // #767676 は白背景で 4.5:1 をわずかに超える灰色としてよく知られる
    expect(formatRatio(contrastRatio(color("#767676"), white))).toBe("4.54:1");
    expect(formatRatio(contrastRatio(color("#777777"), white))).toBe("4.47:1");
  });

  it("表示は小数2桁で切り捨てる", () => {
    expect(formatRatio(4.499)).toBe("4.49:1");
    expect(formatRatio(4.5)).toBe("4.5:1");
  });

  it("半透明の文字色は背景に重ねて計算する", () => {
    expect(contrastRatio(color("#00000000"), white)).toBe(1);
    expect(contrastRatio(color("rgb(0 0 0 / 50%)"), white)).toBeCloseTo(
      contrastRatio(color("#808080"), white),
      1
    );
  });
});

describe("checkContrast", () => {
  it("AA・AAA の通常の文字・大きな文字の基準で判定する", () => {
    const passes = (ratio: number) => checkContrast(ratio).map((c) => c.pass);
    // AA 通常, AA 大, AAA 通常, AAA 大
    expect(passes(21)).toEqual([true, true, true, true]);
    expect(passes(7)).toEqual([true, true, true, true]);
    expect(passes(4.5)).toEqual([true, true, false, true]);
    expect(passes(4.49)).toEqual([false, true, false, false]);
    expect(passes(3)).toEqual([false, true, false, false]);
    expect(passes(2.99)).toEqual([false, false, false, false]);
  });
});
