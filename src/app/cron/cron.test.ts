import { describe, expect, it } from "vitest";
import { formatDateTime } from "../unix-timestamp/timestamp";
import {
  describeCron,
  MAX_SEARCH_YEARS,
  nextRuns,
  parseCron,
  usesDayOr,
  type CronSchedule,
} from "./cron";

const parse = (input: string): CronSchedule => {
  const result = parseCron(input);
  if (!result.ok) throw new Error(result.error);
  return result.schedule;
};

const values = (input: string, field: keyof Omit<CronSchedule, "expression">) =>
  [...parse(input)[field].values].sort((a, b) => a - b);

// now より後の実行日時を、timeZone の現地時刻の文字列で返す
const runs = (input: string, now: string, timeZone = "UTC", count = 5) =>
  nextRuns(parse(input), new Date(now), timeZone, count).map((d) =>
    formatDateTime(d, timeZone).slice(0, 16)
  );

describe("parseCron", () => {
  it("*・数値・範囲・リスト・ステップを読む", () => {
    expect(values("*/15 * * * *", "minute")).toEqual([0, 15, 30, 45]);
    expect(values("0 9-12 * * *", "hour")).toEqual([9, 10, 11, 12]);
    expect(values("0 0 1,15 * *", "dayOfMonth")).toEqual([1, 15]);
    expect(values("10-30/10 * * * *", "minute")).toEqual([10, 20, 30]);
    // 「5/20」は 5 から最大値まで
    expect(values("5/20 * * * *", "minute")).toEqual([5, 25, 45]);
  });

  it("月と曜日の名前を大文字小文字を問わず読み、曜日の 7 は日曜日", () => {
    expect(values("0 0 * jan,Mar-may *", "month")).toEqual([1, 3, 4, 5]);
    expect(values("0 0 * * mon-FRI", "dayOfWeek")).toEqual([1, 2, 3, 4, 5]);
    expect(values("0 0 * * 5-7", "dayOfWeek")).toEqual([0, 5, 6]);
  });

  it("別名を展開する", () => {
    expect(parse("@daily").expression).toBe("0 0 * * *");
    expect(parse("@HOURLY").expression).toBe("0 * * * *");
    expect(parse("@yearly").expression).toBe("0 0 1 1 *");
    expect(parse("@weekly").expression).toBe("0 0 * * 0");
  });

  it("前後と間の余分な空白を許す", () => {
    expect(parse("  0   9 *\t* 1-5 ").expression).toBe("0 9 * * 1-5");
  });

  it("どのフィールドの何が不正かを示す", () => {
    expect(parseCron("60 * * * *")).toEqual({
      ok: false,
      error: "分(1つ目のフィールド): 0〜59の範囲で指定します(「60」)",
    });
    expect(parseCron("0 0 0 * *")).toMatchObject({ error: expect.stringContaining("日(3つ目") });
    expect(parseCron("0 0 * 13 *")).toMatchObject({ error: expect.stringContaining("1〜12") });
    expect(parseCron("0 0 * * 8")).toMatchObject({ error: expect.stringContaining("曜日(5つ目") });
    expect(parseCron("0 0 * FOO *")).toEqual({
      ok: false,
      error: "月(4つ目のフィールド): 「FOO」は数値か名前(JAN〜DEC)で書きます",
    });
    expect(parseCron("0 x * * *")).toEqual({
      ok: false,
      error: "時(2つ目のフィールド): 「x」は数値ではありません",
    });
    expect(parseCron("0 5-1 * * *")).toMatchObject({
      error: expect.stringContaining("小さい値から"),
    });
    expect(parseCron("*/0 * * * *")).toMatchObject({
      error: expect.stringContaining("1以上の整数"),
    });
    expect(parseCron("1,,2 * * * *")).toMatchObject({ error: expect.stringContaining("「,」") });
    expect(parseCron("1-2-3 * * * *")).toMatchObject({
      error: expect.stringContaining("「1-2-3」"),
    });
  });

  it("フィールドの数が5つでなければエラーにする", () => {
    expect(parseCron("0 0 * *")).toEqual({
      ok: false,
      error: "cron式は「分 時 日 月 曜日」の5つのフィールドを空白で区切って書きます(4個あります)",
    });
    expect(parseCron("0 0 0 * * *")).toMatchObject({ error: expect.stringContaining("6個") });
    expect(parseCron("  ")).toEqual({ ok: false, error: "cron式を入力してください" });
  });

  it("@reboot と知らない別名はエラーにする", () => {
    expect(parseCron("@reboot")).toMatchObject({ error: expect.stringContaining("起動したとき") });
    expect(parseCron("@often")).toMatchObject({ error: expect.stringContaining("「@often」") });
  });
});

describe("usesDayOr", () => {
  it("日と曜日がどちらも「*」で始まらないときだけ OR", () => {
    expect(usesDayOr(parse("0 0 1 * 1"))).toBe(true);
    expect(usesDayOr(parse("0 0 * * 1"))).toBe(false);
    expect(usesDayOr(parse("0 0 */2 * 1"))).toBe(false);
  });
});

describe("describeCron", () => {
  it.each([
    ["* * * * *", "毎日、毎分"],
    ["*/15 9-18 * * 1-5", "毎週月〜金曜日、9時〜18時台の15分ごと"],
    ["0 9 * * *", "毎日、9:00"],
    ["0,30 9,18 * * *", "毎日、9:00・9:30・18:00・18:30"],
    ["30 * * * *", "毎日、毎時 30分"],
    ["0 */2 * * *", "毎日、2時間ごとの0分"],
    ["0 9-17/2 * * *", "毎日、9時〜17時の2時間ごとの0分"],
    ["0 0 1 */3 *", "3か月ごとの1日、0:00"],
    ["0 0 1 * *", "毎月1日、0:00"],
    ["0 0 1 1 *", "1月の1日、0:00"],
    ["0 0 * 1-3 *", "1月〜3月の毎日、0:00"],
    ["0 0 1,15 * 1", "毎月1日・15日、または月曜日、0:00"],
    ["0 0 */2 * 1", "2日ごとのうち月曜日に当たる日、0:00"],
    ["0 0 * * 6,0", "毎週土・日曜日、0:00"],
    ["0 0 * * */2", "毎週日・火・木・土曜日、0:00"],
    // 7 も日曜日なので、0 と重ねない(#84)
    ["0 9 * * 0-7", "毎週日〜土曜日、9:00"],
    ["0 9 * * 0,7", "毎週日曜日、9:00"],
    ["0 9 * * 1,7,0", "毎週日・月曜日、9:00"],
    ["0 9 * * 0-7/7", "毎週日曜日、9:00"],
    ["0 9 * * 5-7", "毎週金〜日曜日、9:00"],
    ["0 9 * * 1,6-7", "毎週土〜月曜日、9:00"],
    ["0 9 * * 7", "毎週日曜日、9:00"],
    ["5/20 * * * *", "毎日、毎時 5分から20分ごと"],
  ])("%s → %s", (input, expected) => {
    expect(describeCron(parse(input))).toBe(expected);
  });
});

describe("nextRuns", () => {
  it("now より後の実行日時を順に返す(now ちょうどは含めない)", () => {
    expect(runs("*/15 * * * *", "2026-12-01T00:00:00Z", "UTC", 3)).toEqual([
      "2026-12-01 00:15",
      "2026-12-01 00:30",
      "2026-12-01 00:45",
    ]);
    expect(runs("0 9 * * *", "2026-12-01T09:00:30Z", "UTC", 2)).toEqual([
      "2026-12-02 09:00",
      "2026-12-03 09:00",
    ]);
  });

  it("タイムゾーンの現地時刻で計算する", () => {
    // 2026-12-01T00:00Z は日本時間 9:00
    expect(runs("0 9 * * *", "2026-12-01T00:00:00Z", "Asia/Tokyo", 1)).toEqual([
      "2026-12-02 09:00",
    ]);
    expect(
      nextRuns(
        parse("0 9 * * *"),
        new Date("2026-12-01T00:00:00Z"),
        "Asia/Tokyo",
        1
      )[0].toISOString()
    ).toBe("2026-12-02T00:00:00.000Z");
  });

  it("月末を飛ばし、31日のない月には実行しない", () => {
    expect(runs("0 0 31 * *", "2026-01-31T12:00:00Z", "UTC", 3)).toEqual([
      "2026-03-31 00:00",
      "2026-05-31 00:00",
      "2026-07-31 00:00",
    ]);
  });

  it("うるう年の2月29日だけに実行する", () => {
    expect(runs("0 0 29 2 *", "2026-12-01T00:00:00Z", "UTC", 3)).toEqual([
      "2028-02-29 00:00",
      "2032-02-29 00:00",
      "2036-02-29 00:00",
    ]);
    // 2100年はうるう年ではない
    expect(runs("0 0 29 2 *", "2096-03-01T00:00:00Z", "UTC", 1)).toEqual(["2104-02-29 00:00"]);
  });

  it("日と曜日がどちらも指定されていれば、どちらかに当てはまる日に実行する", () => {
    // 2026-12-01 は火曜日。1日・15日または金曜日
    expect(runs("0 0 1,15 * 5", "2026-12-01T00:00:00Z", "UTC", 4)).toEqual([
      "2026-12-04 00:00",
      "2026-12-11 00:00",
      "2026-12-15 00:00",
      "2026-12-18 00:00",
    ]);
    // 日が「*」で始まれば両方に当てはまる日(奇数日の金曜日)
    expect(runs("0 0 */2 * 5", "2026-12-01T00:00:00Z", "UTC", 2)).toEqual([
      "2026-12-11 00:00",
      "2026-12-25 00:00",
    ]);
  });

  it("存在しない日は、上限の年数まで探して空を返す", () => {
    expect(runs("0 0 31 2 *", "2026-12-01T00:00:00Z")).toEqual([]);
    expect(runs("0 0 30 2 *", "2026-12-01T00:00:00Z")).toEqual([]);
    expect(MAX_SEARCH_YEARS).toBeGreaterThanOrEqual(28);
  });

  it("夏時間で飛ばされる時刻には実行せず、2回ある時刻は1回だけ実行する", () => {
    // New York: 2026-03-08 02:00 → 03:00、2026-11-01 02:00 → 01:00
    expect(runs("30 2 * * *", "2026-03-07T12:00:00Z", "America/New_York", 2)).toEqual([
      "2026-03-09 02:30",
      "2026-03-10 02:30",
    ]);
    const fallBack = nextRuns(
      parse("30 1 * * *"),
      new Date("2026-10-31T12:00:00Z"),
      "America/New_York",
      3
    ).map((d) => d.toISOString());
    // 11月1日の 1:30 は夏時間(-04:00)のほうの1回だけ
    expect(fallBack).toEqual([
      "2026-11-01T05:30:00.000Z",
      "2026-11-02T06:30:00.000Z",
      "2026-11-03T06:30:00.000Z",
    ]);
    // 東へずれるタイムゾーンでも早いほう(Berlin: 2026-10-25 03:00 → 02:00)
    expect(
      nextRuns(
        parse("30 2 25 10 *"),
        new Date("2026-10-01T00:00:00Z"),
        "Europe/Berlin",
        1
      )[0].toISOString()
    ).toBe("2026-10-25T00:30:00.000Z");
  });
});
