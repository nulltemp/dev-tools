import { describe, expect, it } from "vitest";
import {
  dateToWareki,
  ERAS,
  formatEraYear,
  formatWarekiDate,
  formatWarekiDateShort,
  lastEraYear,
  monthToWareki,
  parseSeireki,
  parseWareki,
  warekiToSeireki,
  weekdayOf,
  yearToWareki,
  type Result,
} from "./wareki";

const unwrap = <T>(result: Result<T>): T => {
  if (!result.ok) throw new Error(result.error);
  return result.value;
};

const eraOf = (name: string) => ERAS.find((e) => e.name === name)!;

// 年月日を和暦の文字列にする
const wareki = (year: number, month: number, day: number) => {
  const { era, year: eraYear } = unwrap(dateToWareki({ year, month, day }));
  return formatEraYear(era, eraYear);
};

// 和暦の文字列を西暦にする
const seireki = (input: string) => unwrapWithWarning(warekiToSeireki(unwrap(parseWareki(input))));
const unwrapWithWarning = <T>(result: Result<T>) => {
  if (!result.ok) throw new Error(result.error);
  return { ...result.value, warning: result.warning };
};

describe("dateToWareki", () => {
  it("改元日の前後で元号を切り替える", () => {
    expect(wareki(2019, 4, 30)).toBe("平成31年");
    expect(wareki(2019, 5, 1)).toBe("令和元年");
    expect(wareki(1989, 1, 7)).toBe("昭和64年");
    expect(wareki(1989, 1, 8)).toBe("平成元年");
    expect(wareki(1926, 12, 24)).toBe("大正15年");
    expect(wareki(1926, 12, 25)).toBe("昭和元年");
    expect(wareki(1912, 7, 29)).toBe("明治45年");
    expect(wareki(1912, 7, 30)).toBe("大正元年");
  });

  it("今の元号は年を数え続ける", () => {
    expect(wareki(2025, 1, 1)).toBe("令和7年");
    expect(wareki(2100, 12, 31)).toBe("令和82年");
  });

  it("明治6年(1873年)より前の月日は旧暦なので変換しない", () => {
    expect(wareki(1873, 1, 1)).toBe("明治6年");
    const result = dateToWareki({ year: 1872, month: 12, day: 31 });
    expect(result).toMatchObject({ ok: false, error: expect.stringContaining("旧暦") });
  });

  it("存在しない日付はエラーにする", () => {
    expect(dateToWareki({ year: 2023, month: 2, day: 29 })).toEqual({
      ok: false,
      error: "存在しない日付です",
    });
    expect(dateToWareki({ year: 2024, month: 2, day: 29 }).ok).toBe(true);
    expect(dateToWareki({ year: 2024, month: 13, day: 1 }).ok).toBe(false);
  });

  it("書式つきで表す", () => {
    expect(formatWarekiDate({ year: 2019, month: 5, day: 1 })).toBe("令和元年5月1日");
    expect(formatWarekiDateShort({ year: 2019, month: 4, day: 30 })).toBe("H31.4.30");
    expect(weekdayOf({ year: 2019, month: 5, day: 1 })).toBe("水曜日");
  });
});

describe("yearToWareki", () => {
  const describeYear = (year: number) =>
    unwrap(yearToWareki(year)).map(({ era, year: y, from, to }) => ({
      name: formatEraYear(era, y),
      from,
      to,
    }));

  it("改元のなかった年は1つの元号にする", () => {
    expect(describeYear(2025)).toEqual([{ name: "令和7年", from: undefined, to: undefined }]);
    expect(describeYear(1990)).toEqual([{ name: "平成2年", from: undefined, to: undefined }]);
  });

  it("改元のあった年は両方の元号を期間つきで返す", () => {
    expect(describeYear(2019)).toEqual([
      { name: "平成31年", from: undefined, to: { month: 4, day: 30 } },
      { name: "令和元年", from: { month: 5, day: 1 }, to: undefined },
    ]);
    expect(describeYear(1989)).toEqual([
      { name: "昭和64年", from: undefined, to: { month: 1, day: 7 } },
      { name: "平成元年", from: { month: 1, day: 8 }, to: undefined },
    ]);
    expect(describeYear(1926).map((e) => e.name)).toEqual(["大正15年", "昭和元年"]);
    expect(describeYear(1912).map((e) => e.name)).toEqual(["明治45年", "大正元年"]);
  });

  it("明治元年(1868年)から変換し、それより前はエラーにする", () => {
    expect(describeYear(1868)).toEqual([{ name: "明治元年", from: undefined, to: undefined }]);
    expect(yearToWareki(1867)).toMatchObject({
      ok: false,
      error: expect.stringContaining("明治より前"),
    });
    expect(yearToWareki(0).ok).toBe(false);
  });
});

describe("monthToWareki", () => {
  const describeMonth = (year: number, month: number) =>
    unwrap(monthToWareki({ year, month })).map(({ era, year: y, from, to }) => ({
      name: formatEraYear(era, y),
      from,
      to,
    }));

  it("1つの元号に入る月は期間なしで返す(月の境目で改元された2019年も)", () => {
    expect(describeMonth(2019, 4)).toEqual([{ name: "平成31年", from: undefined, to: undefined }]);
    expect(describeMonth(2019, 5)).toEqual([{ name: "令和元年", from: undefined, to: undefined }]);
    expect(describeMonth(1989, 2)).toEqual([{ name: "平成元年", from: undefined, to: undefined }]);
    expect(describeMonth(1926, 11).map((e) => e.name)).toEqual(["大正15年"]);
  });

  it("月の途中で改元のあった月は両方の元号を期間つきで返す", () => {
    expect(describeMonth(1989, 1)).toEqual([
      { name: "昭和64年", from: undefined, to: { month: 1, day: 7 } },
      { name: "平成元年", from: { month: 1, day: 8 }, to: undefined },
    ]);
    expect(describeMonth(1926, 12)).toEqual([
      { name: "大正15年", from: undefined, to: { month: 12, day: 24 } },
      { name: "昭和元年", from: { month: 12, day: 25 }, to: undefined },
    ]);
    expect(describeMonth(1912, 7)).toEqual([
      { name: "明治45年", from: undefined, to: { month: 7, day: 29 } },
      { name: "大正元年", from: { month: 7, day: 30 }, to: undefined },
    ]);
  });

  it("すべての月で、初日と末日の元号と一致する", () => {
    for (let year = 1873; year <= 2030; year++) {
      for (let month = 1; month <= 12; month++) {
        const names = describeMonth(year, month).map((e) => e.name);
        const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
        expect(names).toEqual([...new Set([wareki(year, month, 1), wareki(year, month, lastDay)])]);
      }
    }
  });

  it("旧暦の年月と存在しない月はエラーにする", () => {
    expect(monthToWareki({ year: 1872, month: 12 })).toMatchObject({
      ok: false,
      error: expect.stringContaining("旧暦"),
    });
    expect(monthToWareki({ year: 2019, month: 0 }).ok).toBe(false);
    expect(monthToWareki({ year: 2019, month: 13 }).ok).toBe(false);
  });
});

describe("parseSeireki", () => {
  it("年だけ・年月日のいろいろな書き方を読む", () => {
    expect(unwrap(parseSeireki("2019"))).toEqual({ year: 2019 });
    expect(unwrap(parseSeireki(" ２０１９年 "))).toEqual({ year: 2019 });
    const date = { year: 2019, month: 5, day: 1 };
    for (const input of ["2019-05-01", "2019/5/1", "2019.5.1", "2019年5月1日", "20190501"]) {
      expect(unwrap(parseSeireki(input))).toEqual(date);
    }
  });

  it("日のない年月を読む(#124)", () => {
    for (const input of ["2019-05", "2019/5", "2019.5", "2019年5月", "２０１９年５月"]) {
      expect(unwrap(parseSeireki(input))).toEqual({ year: 2019, month: 5 });
    }
  });

  it("読めない入力はエラーにする", () => {
    expect(parseSeireki("令和7年").ok).toBe(false);
    expect(parseSeireki("201905").ok).toBe(false);
    expect(parseSeireki("2019-05-").ok).toBe(false);
  });
});

describe("parseWareki / warekiToSeireki", () => {
  it("元号の名前・頭文字・アルファベットの略記と元年を読む", () => {
    for (const input of ["令和7年", "令和7", "令7", "R7", "r7", "Ｒ７"]) {
      expect(seireki(input)).toEqual({ year: 2025, warning: undefined });
    }
    expect(seireki("令和元年")).toMatchObject({ year: 2019 });
    expect(seireki("平成元年")).toMatchObject({ year: 1989 });
    expect(seireki("昭和64年")).toMatchObject({ year: 1989, warning: undefined });
    expect(seireki("大正元年")).toMatchObject({ year: 1912 });
    expect(seireki("明治元年")).toMatchObject({ year: 1868 });
  });

  it("年月日を読んで西暦の日付にする", () => {
    const date = { year: 2019, month: 4, day: 30 };
    for (const input of ["平成31年4月30日", "H31.4.30", "H31/04/30", "h31-4-30", "平31年4月30日"]) {
      expect(seireki(input)).toEqual({ year: 2019, date, warning: undefined });
    }
    expect(seireki("R01.05.01")).toEqual({
      year: 2019,
      date: { year: 2019, month: 5, day: 1 },
      warning: undefined,
    });
    expect(seireki("昭和64年1月7日").date).toEqual({ year: 1989, month: 1, day: 7 });
    expect(seireki("平成元年1月8日").warning).toBeUndefined();
  });

  it("元号の終わりより後の年は西暦を返して警告する(平成32年など)", () => {
    const result = seireki("平成32年");
    expect(result.year).toBe(2020);
    expect(result.warning).toBe("平成は31年(2019年4月30日)までで、平成32年という年はありません");
    expect(seireki("昭和65年").warning).toContain("昭和は64年");
    expect(lastEraYear(eraOf("平成"))).toBe(31);
    expect(lastEraYear(eraOf("令和"))).toBeUndefined();
  });

  it("元号の期間の外の日付は西暦を返して警告する", () => {
    const after = seireki("平成31年5月1日");
    expect(after.date).toEqual({ year: 2019, month: 5, day: 1 });
    expect(after.warning).toBe("平成31年5月1日は平成の終わり(平成31年4月30日)より後の日付です");
    expect(seireki("昭和64年1月8日").warning).toContain("昭和の終わり(昭和64年1月7日)");

    const before = seireki("令和元年4月30日");
    expect(before.date).toEqual({ year: 2019, month: 4, day: 30 });
    expect(before.warning).toBe("令和元年4月30日は令和の始まり(令和元年5月1日)より前の日付です");
    expect(seireki("平成元年1月7日").warning).toContain("平成の始まり");
  });

  it("日のない年月を読んで西暦の年月にする(#124)", () => {
    for (const input of ["令和元年5月", "R1.5", "R1/05", "r1-5", "令1年5月", "Ｒ１．５"]) {
      expect(seireki(input)).toEqual({
        year: 2019,
        month: { year: 2019, month: 5 },
        warning: undefined,
      });
    }
    // 改元のあった月は、どちらの元号で書いても期間の中
    expect(seireki("昭和64年1月")).toMatchObject({ year: 1989, warning: undefined });
    expect(seireki("平成元年1月")).toMatchObject({ year: 1989, warning: undefined });
  });

  it("元号の期間の外の年月は西暦を返して警告する", () => {
    const after = seireki("平成31年5月");
    expect(after.month).toEqual({ year: 2019, month: 5 });
    expect(after.warning).toBe("平成31年5月は平成の終わり(平成31年4月30日)より後の年月です");
    expect(seireki("昭和64年2月").warning).toContain("昭和の終わり(昭和64年1月7日)");
    expect(seireki("平成32年3月")).toMatchObject({
      year: 2020,
      warning: expect.stringContaining("より後の年月です"),
    });
    expect(seireki("令和元年4月").warning).toBe(
      "令和元年4月は令和の始まり(令和元年5月1日)より前の年月です"
    );
    expect(seireki("昭和元年11月").warning).toContain("昭和の始まり");
  });

  it("存在しない年月と旧暦の年月はエラーにする", () => {
    expect(warekiToSeireki(unwrap(parseWareki("令和7年13月")))).toEqual({
      ok: false,
      error: "存在しない年月です",
    });
    expect(warekiToSeireki(unwrap(parseWareki("明治5年12月")))).toMatchObject({
      ok: false,
      error: expect.stringContaining("旧暦"),
    });
    expect(seireki("明治6年1月").month).toEqual({ year: 1873, month: 1 });
  });

  it("存在しない年・日付と旧暦の月日はエラーにする", () => {
    expect(parseWareki("令和0年")).toMatchObject({
      ok: false,
      error: expect.stringContaining("元年"),
    });
    expect(warekiToSeireki(unwrap(parseWareki("令和7年2月30日")))).toEqual({
      ok: false,
      error: "存在しない日付です",
    });
    expect(warekiToSeireki(unwrap(parseWareki("明治5年12月2日")))).toMatchObject({
      ok: false,
      error: expect.stringContaining("旧暦"),
    });
    // 年だけなら明治元年から変換できる
    expect(seireki("明治5年")).toMatchObject({ year: 1872 });
  });

  it("元号でない入力はエラーにする", () => {
    for (const input of ["慶応3年", "2019", "令和", "X7", "令和75月", "令和7年5月日"]) {
      expect(parseWareki(input).ok).toBe(false);
    }
  });
});
