import { describe, expect, it } from "vitest";
import {
  clampCount,
  formatUuid,
  generateUuids,
  MAX_COUNT,
  parseUuid,
  uuidV4,
  uuidV7,
} from "./uuid";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-([0-9a-f])[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

const fixedBytes = (value: number) => (length: number) => new Uint8Array(length).fill(value);

describe("uuidV4", () => {
  it("バージョン4・RFC 9562 のバリアントの形式になる", () => {
    for (let i = 0; i < 50; i++) {
      expect(uuidV4()).toMatch(UUID_PATTERN);
      expect(uuidV4()[14]).toBe("4");
    }
  });

  it("乱数のビットにバージョンとバリアントを上書きする", () => {
    expect(uuidV4(fixedBytes(0xff))).toBe("ffffffff-ffff-4fff-bfff-ffffffffffff");
    expect(uuidV4(fixedBytes(0))).toBe("00000000-0000-4000-8000-000000000000");
  });

  it("毎回違う値になる", () => {
    const set = new Set(Array.from({ length: 1000 }, () => uuidV4()));
    expect(set.size).toBe(1000);
  });
});

describe("uuidV7", () => {
  it("先頭48ビットがUnixミリ秒になる", () => {
    // RFC 9562 の例と同じ時刻 0x017F22E279B0
    const uuid = uuidV7(0x017f22e279b0, fixedBytes(0));
    expect(uuid).toBe("017f22e2-79b0-7000-8000-000000000000");
  });

  it("バージョン7・RFC 9562 のバリアントの形式になる", () => {
    const uuid = uuidV7();
    expect(uuid).toMatch(UUID_PATTERN);
    expect(uuid[14]).toBe("7");
  });

  it("時刻が後なら値も大きくなる", () => {
    expect(uuidV7(1000, fixedBytes(0xff)) < uuidV7(1001, fixedBytes(0))).toBe(true);
  });
});

describe("formatUuid", () => {
  const uuid = "017f22e2-79b0-7cc3-98c4-dc0c0c07398f";

  it("大文字にできる", () => {
    expect(formatUuid(uuid, { uppercase: true })).toBe("017F22E2-79B0-7CC3-98C4-DC0C0C07398F");
  });

  it("ハイフンを取り除ける", () => {
    expect(formatUuid(uuid, { hyphens: false })).toBe("017f22e279b07cc398c4dc0c0c07398f");
  });
});

describe("generateUuids", () => {
  it("指定した個数を生成する", () => {
    expect(generateUuids("v4", 5, {})).toHaveLength(5);
  });

  it("v7 は生成順(昇順)に並ぶ", () => {
    const uuids = generateUuids("v7", 50, {});
    expect(uuids).toEqual([...uuids].sort());
  });
});

describe("clampCount", () => {
  it("1〜上限の整数にする", () => {
    expect(clampCount("10")).toBe(10);
    expect(clampCount("2.7")).toBe(2);
    expect(clampCount("0")).toBe(1);
    expect(clampCount("-3")).toBe(1);
    expect(clampCount("abc")).toBe(1);
    expect(clampCount("")).toBe(1);
    expect(clampCount("100000")).toBe(MAX_COUNT);
  });
});

describe("parseUuid", () => {
  // RFC 9562 の付録の例。v1・v6・v7 はどれも 2022-02-22 14:22:22 -05:00 に作ったもの
  const EXAMPLE_MS = Date.UTC(2022, 1, 22, 19, 22, 22);

  const info = (input: string) => {
    const result = parseUuid(input);
    if (!result.ok) throw new Error(result.error);
    return result.info;
  };
  const error = (input: string) => {
    const result = parseUuid(input);
    if (result.ok) throw new Error("解析できてしまった");
    return result.error;
  };

  it("v7 のバージョン・バリアントと、先頭48ビットの時刻を読み出す", () => {
    expect(info("017f22e2-79b0-7cc3-98c4-dc0c0c07398f")).toEqual({
      normalized: "017f22e2-79b0-7cc3-98c4-dc0c0c07398f",
      variant: "rfc9562",
      version: 7,
      timestampMs: EXAMPLE_MS,
    });
  });

  it("v1・v6 の1582年起点の100ナノ秒単位の時刻をUnixミリ秒に直す", () => {
    expect(info("C232AB00-9414-11EC-B3C8-9F6BDECED846")).toMatchObject({
      version: 1,
      timestampMs: EXAMPLE_MS,
    });
    expect(info("1EC9414C-232A-6B00-B3C8-9F6BDECED846")).toMatchObject({
      version: 6,
      timestampMs: EXAMPLE_MS,
    });
  });

  it("1970年より前の v1 の時刻は負のミリ秒になる", () => {
    // 1582-10-15 00:00:00 UTC ちょうど
    expect(info("00000000-0000-1000-8000-000000000000").timestampMs).toBe(Date.UTC(1582, 9, 15));
  });

  it("時刻を含まないバージョンには時刻を付けない", () => {
    expect(info("919108f7-52d1-4320-9bac-f847db4148a8")).toEqual({
      normalized: "919108f7-52d1-4320-9bac-f847db4148a8",
      variant: "rfc9562",
      version: 4,
    });
  });

  it("大文字・ハイフンなし・波括弧・urn:uuid: 付き・前後の空白を受け付けて正規化する", () => {
    const normalized = "017f22e2-79b0-7cc3-98c4-dc0c0c07398f";
    for (const input of [
      "017F22E2-79B0-7CC3-98C4-DC0C0C07398F",
      "017f22e279b07cc398c4dc0c0c07398f",
      "{017f22e2-79b0-7cc3-98c4-dc0c0c07398f}",
      "urn:uuid:017f22e2-79b0-7cc3-98c4-dc0c0c07398f",
      "URN:UUID:017F22E279B07CC398C4DC0C0C07398F",
      "  017f22e2-79b0-7cc3-98c4-dc0c0c07398f\n",
    ]) {
      expect(info(input).normalized).toBe(normalized);
    }
  });

  it("バリアントを上位ビットで見分け、RFC 9562 以外では時刻を読まない", () => {
    expect(info("017f22e2-79b0-7cc3-18c4-dc0c0c07398f")).toMatchObject({ variant: "ncs" });
    expect(info("017f22e2-79b0-7cc3-c8c4-dc0c0c07398f")).toMatchObject({ variant: "microsoft" });
    const reserved = info("017f22e2-79b0-7cc3-e8c4-dc0c0c07398f");
    expect(reserved.variant).toBe("reserved");
    expect(reserved.timestampMs).toBeUndefined();
  });

  it("Nil UUID と Max UUID を見分ける", () => {
    expect(info("00000000-0000-0000-0000-000000000000").special).toBe("nil");
    expect(info("FFFFFFFF-FFFF-FFFF-FFFF-FFFFFFFFFFFF").special).toBe("max");
  });

  it("16進数でない文字の位置を示す", () => {
    expect(error("017f22e2-79b0-7cc3-98c4-dc0c0c07398g")).toBe(
      "36文字目の「g」は16進数(0〜9、a〜f)ではありません"
    );
    // urn:uuid: や空白を取り除く前の、入力の何文字目かで数える
    expect(error("017f22e2\u200b-79b0-7cc3-98c4-dc0c0c07398f")).toBe(
      "9文字目のU+200B(ゼロ幅スペース)は16進数(0〜9、a〜f)ではありません"
    );
    expect(error(" urn:uuid:z17f22e2-79b0-7cc3-98c4-dc0c0c07398f")).toMatch(/^11文字目の「z」/);
  });

  it("絵文字など BMP の外の文字は 1 文字として示し、位置も文字単位で数える", () => {
    expect(error("𠮷550e8400-e29b-41d4-a716-446655440000")).toBe(
      "1文字目の「𠮷」は16進数(0〜9、a〜f)ではありません"
    );
    // 「😀」は 2 つとも 1 文字ずつ数えるので、最初の「😀」が 1 文字目
    expect(error("😀😀x50e8400-e29b-41d4-a716-446655440000")).toMatch(/^1文字目の「😀」/);
    expect(error("{550e8400-e29b-41d4-a716-44665544000😀}")).toMatch(/^37文字目の「😀」/);
    expect(error(" urn:uuid:550e8400-e29b-41d4-a716-4466554400𠮷0")).toMatch(/^45文字目の「𠮷」/);
  });

  it("桁数・ハイフンの位置・波括弧の対応が違う入力を拒む", () => {
    expect(error("017f22e2-79b0-7cc3-98c4-dc0c0c07398")).toBe(
      "16進数が31桁あります。UUIDは32桁です"
    );
    expect(error("017f22e279b0-7cc3-98c4-dc0c-0c07398f")).toMatch(/ハイフンの位置が違います/);
    expect(error("{017f22e2-79b0-7cc3-98c4-dc0c0c07398f")).toBe("波括弧 { } の片方がありません");
  });
});
