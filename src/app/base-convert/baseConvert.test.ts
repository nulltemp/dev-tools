import { describe, expect, it } from "vitest";
import {
  bitRange,
  formatBitPattern,
  formatInteger,
  fromTwosComplement,
  groupDigits,
  parseInteger,
  readWithBitWidth,
  toTwosComplement,
} from "./baseConvert";

const value = (input: string, base: 2 | 8 | 10 | 16) => {
  const result = parseInteger(input, base);
  if (!result?.ok) throw new Error(`parse failed: ${JSON.stringify(result)}`);
  return result.value;
};

const error = (input: string, base: 2 | 8 | 10 | 16) => {
  const result = parseInteger(input, base);
  if (!result || result.ok) throw new Error(`expected an error: ${JSON.stringify(result)}`);
  return result.error;
};

describe("parseInteger", () => {
  it("空の入力は null", () => {
    expect(parseInteger("", 10)).toBeNull();
    expect(parseInteger("  \n ", 16)).toBeNull();
  });

  it("0 を読む", () => {
    expect(value("0", 10)).toBe(0n);
    expect(value("-0", 2)).toBe(0n);
    expect(value("0x0", 16)).toBe(0n);
  });

  it("各進数を読む(16進数は大文字・小文字とも)", () => {
    expect(value("1010", 2)).toBe(10n);
    expect(value("777", 8)).toBe(511n);
    expect(value("255", 10)).toBe(255n);
    expect(value("fF", 16)).toBe(255n);
  });

  it("負の数と + 符号", () => {
    expect(value("-255", 10)).toBe(-255n);
    expect(value("- 0xff", 16)).toBe(-255n);
    expect(value("+10", 2)).toBe(2n);
  });

  it("2^64 を超える値も精度を落とさない", () => {
    expect(value("18446744073709551617", 10)).toBe(2n ** 64n + 1n);
    expect(value("1" + "0".repeat(100), 2)).toBe(2n ** 100n);
    expect(formatInteger(2n ** 64n + 1n, 16)).toBe("10000000000000001");
  });

  it("選んだ進数と一致する接頭辞を受け付ける", () => {
    expect(value("0x1F", 16)).toBe(31n);
    expect(value("0X1f", 16)).toBe(31n);
    expect(value("0b101", 2)).toBe(5n);
    expect(value("0o17", 8)).toBe(15n);
  });

  it("16進数では 0b… を数字として読む", () => {
    expect(value("0b1", 16)).toBe(0xb1n);
  });

  it("一致しない接頭辞はエラーにする", () => {
    expect(error("0x1F", 10)).toBe(
      "1文字目の接頭辞「0x」は16進数のものです。入力の進数を16進数にしてください"
    );
    expect(error("-0b1", 8)).toContain("2文字目の接頭辞「0b」は2進数のもの");
    expect(error("0o7", 16)).toContain("8進数のもの");
  });

  it("「_」と空白を桁区切りとして無視する", () => {
    expect(value("1_000_000", 10)).toBe(1000000n);
    expect(value(" 1010 0101 ", 2)).toBe(0b10100101n);
    expect(value("0xdead_beef", 16)).toBe(0xdeadbeefn);
  });

  it("その進数で使えない文字の位置(1始まり)を伝える", () => {
    expect(error("1012", 2)).toBe("4文字目の「2」は2進数の数字として使えません");
    expect(error("78", 8)).toBe("2文字目の「8」は8進数の数字として使えません");
    expect(error("12a", 10)).toBe("3文字目の「a」は10進数の数字として使えません");
    expect(error("0xfg", 16)).toBe("4文字目の「g」は16進数の数字として使えません");
    // 見えない文字はコードポイントと名前で示す
    expect(error("12\u200b3", 10)).toBe(
      "3文字目のU+200B(ゼロ幅スペース)は10進数の数字として使えません"
    );
    expect(error("1.5", 10)).toContain("2文字目の「.」");
    expect(error("--1", 10)).toContain("2文字目の「-」");
    // 絵文字(サロゲートペア)も1文字と数える
    expect(error("😀1x", 10)).toContain("1文字目の「😀」");
    expect(error("1😀x", 10)).toContain("2文字目");
  });

  it("数字がなければエラー", () => {
    expect(error("-", 10)).toBe("数字がありません");
    expect(error("0x", 16)).toBe("数字がありません");
    expect(error("__", 10)).toBe("数字がありません");
  });
});

describe("formatInteger", () => {
  it("各進数で表す", () => {
    expect(formatInteger(255n, 2)).toBe("11111111");
    expect(formatInteger(255n, 8)).toBe("377");
    expect(formatInteger(-255n, 10)).toBe("-255");
    expect(formatInteger(255n, 16)).toBe("ff");
    expect(formatInteger(255n, 16, { uppercaseHex: true })).toBe("FF");
  });

  it("2進数を4桁ごとに区切る", () => {
    expect(formatInteger(22n, 2, { groupBinary: true })).toBe("1 0110");
    expect(formatInteger(-255n, 2, { groupBinary: true })).toBe("-1111 1111");
    expect(formatInteger(0n, 2, { groupBinary: true })).toBe("0");
  });
});

describe("groupDigits", () => {
  it("右から区切る", () => {
    expect(groupDigits("1234567", 3)).toBe("1 234 567");
    expect(groupDigits("1234")).toBe("1234");
  });
});

describe("bitRange", () => {
  it("符号付き・符号なしの範囲", () => {
    expect(bitRange(8)).toEqual({ signedMin: -128n, signedMax: 127n, unsignedMax: 255n });
    expect(bitRange(64)).toEqual({
      signedMin: -(2n ** 63n),
      signedMax: 2n ** 63n - 1n,
      unsignedMax: 2n ** 64n - 1n,
    });
  });
});

describe("toTwosComplement", () => {
  it("負の数を2の補数のビット列にする", () => {
    expect(toTwosComplement(-1n, 32)).toBe(0xffffffffn);
    expect(toTwosComplement(-128n, 8)).toBe(0x80n);
    expect(toTwosComplement(-2n, 32)).toBe(0xfffffffen);
    expect(toTwosComplement(-1n, 128)).toBe(2n ** 128n - 1n);
  });

  it("0 以上の値はそのまま", () => {
    expect(toTwosComplement(0n, 8)).toBe(0n);
    expect(toTwosComplement(127n, 8)).toBe(127n);
    expect(toTwosComplement(255n, 8)).toBe(255n);
  });

  it("境界値: -2^(n-1) と 2^n-1 は収まり、その外は null", () => {
    for (const bits of [8, 16, 32, 64, 128]) {
      const { signedMin, unsignedMax } = bitRange(bits);
      expect(toTwosComplement(signedMin, bits)).toBe(1n << BigInt(bits - 1));
      expect(toTwosComplement(unsignedMax, bits)).toBe(unsignedMax);
      expect(toTwosComplement(signedMin - 1n, bits)).toBeNull();
      expect(toTwosComplement(unsignedMax + 1n, bits)).toBeNull();
    }
  });
});

describe("fromTwosComplement", () => {
  it("最上位ビットが1なら負の数として読む", () => {
    expect(fromTwosComplement(0xfffffffen, 32)).toBe(-2n);
    expect(fromTwosComplement(0x8000n, 16)).toBe(-32768n);
    expect(fromTwosComplement(0x80n, 8)).toBe(-128n);
    expect(fromTwosComplement(0xffn, 8)).toBe(-1n);
  });

  it("最上位ビットが0ならそのまま", () => {
    expect(fromTwosComplement(0x7fn, 8)).toBe(127n);
    expect(fromTwosComplement(0x7fffn, 16)).toBe(32767n);
    expect(fromTwosComplement(0n, 64)).toBe(0n);
  });

  it("ビット列の範囲外は null", () => {
    expect(fromTwosComplement(-1n, 8)).toBeNull();
    expect(fromTwosComplement(256n, 8)).toBeNull();
  });

  it("toTwosComplement と往復する", () => {
    for (const v of [-128n, -1n, 0n, 1n, 127n]) {
      expect(fromTwosComplement(toTwosComplement(v, 8)!, 8)).toBe(v);
    }
  });
});

describe("readWithBitWidth", () => {
  it("符号付き・符号なしの両方で読む", () => {
    expect(readWithBitWidth(0xfffffffen, 32)).toEqual({
      ok: true,
      unsigned: 4294967294n,
      signed: -2n,
    });
    expect(readWithBitWidth(-1n, 8)).toEqual({ ok: true, unsigned: 255n, signed: -1n });
    expect(readWithBitWidth(100n, 8)).toEqual({ ok: true, unsigned: 100n, signed: 100n });
  });

  it("収まらない値は範囲を添えたエラー", () => {
    expect(readWithBitWidth(-129n, 8)).toEqual({
      ok: false,
      error: "-129 は8ビットに収まりません(符号付きは -128〜127、符号なしは 0〜255)",
    });
    const result = readWithBitWidth(2n ** 16n, 16);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain("65536 は16ビットに収まりません");
  });
});

describe("formatBitPattern", () => {
  it("2進数はビット幅、16進数は n/4 桁までゼロ埋めする", () => {
    expect(formatBitPattern(0x80n, 2, 8)).toBe("10000000");
    expect(formatBitPattern(5n, 2, 16)).toBe("0000000000000101");
    expect(formatBitPattern(5n, 16, 32)).toBe("00000005");
    expect(formatBitPattern(0xffffffffn, 16, 32, { uppercaseHex: true })).toBe("FFFFFFFF");
  });

  it("8進数・10進数は埋めない", () => {
    expect(formatBitPattern(255n, 8, 32)).toBe("377");
    expect(formatBitPattern(255n, 10, 32)).toBe("255");
  });

  it("2進数を4桁ごとに区切る", () => {
    expect(formatBitPattern(0x8000n, 2, 16, { groupBinary: true })).toBe("1000 0000 0000 0000");
  });
});
