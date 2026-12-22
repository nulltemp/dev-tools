// 和暦(元号)と西暦の変換。
// Intl.DateTimeFormat("ja-JP-u-ca-japanese") は「元年」の扱いや略記がブラウザによって違うため、
// 元号の表から計算する(#103)。
//
// 対応は明治以降。明治5年(1872年)までの日本は太陰太陽暦(旧暦)を使っており、
// 月日がグレゴリオ暦と一致しないので、月日まで変換するのは明治6年(1873年)1月1日以降に限る。
// 年だけならそれより前(明治元年 = 1868年)も変換する。

export interface Era {
  name: string;
  /** 略記のアルファベット(M・T・S・H・R) */
  letter: string;
  /** 元号の始まった日(グレゴリオ暦)。年は元年に当たる西暦 */
  start: { year: number; month: number; day: number };
}

// 新しい元号が始まった日の前日が、前の元号の最後の日
export const ERAS: Era[] = [
  // 明治への改元(1868年10月23日)は慶応4年1月1日にさかのぼって適用されたので、1868年は明治元年として扱う。
  // 月日の変換は1873年からなので、この元号の始まりの月日は使わない
  { name: "明治", letter: "M", start: { year: 1868, month: 1, day: 1 } },
  { name: "大正", letter: "T", start: { year: 1912, month: 7, day: 30 } },
  { name: "昭和", letter: "S", start: { year: 1926, month: 12, day: 25 } },
  { name: "平成", letter: "H", start: { year: 1989, month: 1, day: 8 } },
  { name: "令和", letter: "R", start: { year: 2019, month: 5, day: 1 } },
];

/** 西暦の年だけを変換できる最初の年(明治元年) */
export const MIN_YEAR = ERAS[0].start.year;
/** 月日まで変換できる最初の日(グレゴリオ暦の採用、明治6年1月1日) */
export const MIN_DATE = { year: 1873, month: 1, day: 1 };
export const MAX_YEAR = 9999;

export interface YmdDate {
  year: number;
  month: number;
  day: number;
}

/** 日のない年月(「2019年5月」など、#124) */
export interface YearMonth {
  year: number;
  month: number;
}

/** ある西暦年(または月)のうち、1つの元号に当たる部分 */
export interface EraYear {
  era: Era;
  /** 元号の年(1が元年) */
  year: number;
  /** その年(月)の途中で始まったときの初日 */
  from?: { month: number; day: number };
  /** その年(月)の途中で終わったときの最後の日 */
  to?: { month: number; day: number };
}

export type Result<T> = { ok: true; value: T; warning?: string } | { ok: false; error: string };

const fail = (error: string): { ok: false; error: string } => ({ ok: false, error });

const compareDate = (a: YmdDate, b: YmdDate) =>
  a.year - b.year || a.month - b.month || a.day - b.day;

const isValidDate = ({ year, month, day }: YmdDate) => {
  if (month < 1 || month > 12 || day < 1) return false;
  const date = new Date(Date.UTC(2000, month - 1, day));
  date.setUTCFullYear(year);
  return date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
};

const lastDayOfMonth = ({ year, month }: YearMonth) => {
  const date = new Date(Date.UTC(2000, month, 0));
  date.setUTCFullYear(year, month, 0);
  return date.getUTCDate();
};

// 元号の最後の日(次の元号の始まりの前日)。今の元号には無い
const eraEnd = (index: number): YmdDate | undefined => {
  const next = ERAS[index + 1];
  if (!next) return undefined;
  const date = new Date(Date.UTC(2000, next.start.month - 1, next.start.day - 1));
  date.setUTCFullYear(next.start.year);
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1, day: date.getUTCDate() };
};

/** その元号の最後の年(平成なら31)。今の元号には無い */
export const lastEraYear = (era: Era): number | undefined => {
  const end = eraEnd(ERAS.indexOf(era));
  return end && end.year - era.start.year + 1;
};

export const formatEraYearNumber = (year: number) => (year === 1 ? "元" : String(year));

/** 「令和元年」 */
export const formatEraYear = (era: Era, year: number) =>
  `${era.name}${formatEraYearNumber(year)}年`;

/** 「R1」 */
export const formatEraYearShort = (era: Era, year: number) => `${era.letter}${year}`;

const WEEKDAYS = ["日", "月", "火", "水", "木", "金", "土"];

export const weekdayOf = ({ year, month, day }: YmdDate) => {
  const date = new Date(Date.UTC(2000, month - 1, day));
  date.setUTCFullYear(year);
  return `${WEEKDAYS[date.getUTCDay()]}曜日`;
};

export const formatSeirekiDate = ({ year, month, day }: YmdDate) => `${year}年${month}月${day}日`;

export const formatIsoDate = ({ year, month, day }: YmdDate) =>
  `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;

/** 西暦の年を、その年に当たる元号(改元のあった年は2つ)に直す */
export const yearToWareki = (year: number): Result<EraYear[]> => {
  if (!Number.isInteger(year) || year > MAX_YEAR) return fail("西暦の年を正しく入力してください");
  if (year < MIN_YEAR) {
    return fail(`明治より前(${MIN_YEAR - 1}年以前)には対応していません`);
  }
  const value: EraYear[] = [];
  ERAS.forEach((era, index) => {
    const end = eraEnd(index);
    if (era.start.year > year || (end && end.year < year)) return;
    const eraYear: EraYear = { era, year: year - era.start.year + 1 };
    // 明治の始まりは年の途中として扱わない(表のコメントを参照)
    if (index > 0 && era.start.year === year) {
      eraYear.from = { month: era.start.month, day: era.start.day };
    }
    if (end && end.year === year) eraYear.to = { month: end.month, day: end.day };
    value.push(eraYear);
  });
  return { ok: true, value };
};

const OLD_CALENDAR_ERROR =
  "明治5年(1872年)以前の月日は旧暦(太陰太陽暦)のため、変換には対応していません。年だけなら変換できます";

/** 西暦の日付を、その日の元号の年に直す */
export const dateToWareki = (date: YmdDate): Result<{ era: Era; year: number }> => {
  if (!isValidDate(date) || date.year > MAX_YEAR) return fail("存在しない日付です");
  if (compareDate(date, MIN_DATE) < 0) return fail(OLD_CALENDAR_ERROR);
  const era = [...ERAS].reverse().find((e) => compareDate(date, e.start) >= 0)!;
  return { ok: true, value: { era, year: date.year - era.start.year + 1 } };
};

/**
 * 西暦の年月を、その月に当たる元号の年に直す。改元のあった月(1912年7月・1926年12月・1989年1月)は
 * 両方の元号を期間つきで返す。2019年は月の境目で改元されたので、4月は平成、5月は令和だけになる
 */
export const monthToWareki = ({ year, month }: YearMonth): Result<EraYear[]> => {
  if (month < 1 || month > 12 || year > MAX_YEAR) return fail("存在しない年月です");
  const first = { year, month, day: 1 };
  if (compareDate(first, MIN_DATE) < 0) return fail(OLD_CALENDAR_ERROR);
  const last = { year, month, day: lastDayOfMonth(first) };
  const value: EraYear[] = [];
  ERAS.forEach((era, index) => {
    const end = eraEnd(index);
    if (compareDate(era.start, last) > 0 || (end && compareDate(end, first) < 0)) return;
    const eraYear: EraYear = { era, year: year - era.start.year + 1 };
    if (compareDate(era.start, first) > 0) eraYear.from = { month, day: era.start.day };
    if (end && compareDate(end, last) < 0) eraYear.to = { month, day: end.day };
    value.push(eraYear);
  });
  return { ok: true, value };
};

/** 「2019年5月」 */
export const formatSeirekiMonth = ({ year, month }: YearMonth) => `${year}年${month}月`;

/** 「2019-05」 */
export const formatIsoMonth = ({ year, month }: YearMonth) =>
  `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}`;

/** 「令和元年5月1日」 */
export const formatWarekiDate = (date: YmdDate): string | undefined => {
  const result = dateToWareki(date);
  if (!result.ok) return undefined;
  return `${formatEraYear(result.value.era, result.value.year)}${date.month}月${date.day}日`;
};

/** 「R1.5.1」 */
export const formatWarekiDateShort = (date: YmdDate): string | undefined => {
  const result = dateToWareki(date);
  if (!result.ok) return undefined;
  return `${formatEraYearShort(result.value.era, result.value.year)}.${date.month}.${date.day}`;
};

// 全角の数字・英字やスペースをそろえる
const normalize = (input: string) => input.normalize("NFKC").replace(/\s+/g, "");

export type SeirekiInput = { year: number } | YearMonth | YmdDate;

/**
 * 「2019」「2019年」「2019-05」「2019年5月」「2019-05-01」「2019/5/1」「2019年5月1日」「20190501」を読む。
 * 区切りのない「201905」は年月と決められないので読まない
 */
export const parseSeireki = (input: string): Result<SeirekiInput> => {
  const text = normalize(input);
  const yearOnly = text.match(/^(\d{1,4})年?$/);
  if (yearOnly) return { ok: true, value: { year: Number(yearOnly[1]) } };
  const yearMonth = text.match(/^(\d{1,4})[-/.年](\d{1,2})月?$/);
  if (yearMonth) {
    return { ok: true, value: { year: Number(yearMonth[1]), month: Number(yearMonth[2]) } };
  }
  const date =
    text.match(/^(\d{1,4})[-/.年](\d{1,2})[-/.月](\d{1,2})日?$/) ??
    text.match(/^(\d{4})(\d{2})(\d{2})$/);
  if (date) {
    return {
      ok: true,
      value: { year: Number(date[1]), month: Number(date[2]), day: Number(date[3]) },
    };
  }
  return fail("西暦の年(例: 2019)・年月(例: 2019-05)・年月日(例: 2019-05-01)を入力してください");
};

export interface WarekiInput {
  era: Era;
  year: number;
  month?: number;
  day?: number;
}

// 元号の名前・頭文字の漢字・アルファベットのどれでも受け付ける
const ERA_ALIASES = new Map<string, Era>(
  ERAS.flatMap((era) => [
    [era.name, era],
    [era.name[0], era],
    [era.letter, era],
    [era.letter.toLowerCase(), era],
  ])
);

const ERA_PATTERN = [...ERA_ALIASES.keys()].sort((a, b) => b.length - a.length).join("|");
const WAREKI_PATTERN = new RegExp(
  `^(${ERA_PATTERN})(元|\\d{1,3})年?(?:[-/.]?(\\d{1,2})[-/.月](\\d{1,2})日?)?$`
);

// 日のない年月。「令和75月」のように年と月の境目が分からない書き方は読まない
const WAREKI_MONTH_PATTERN = new RegExp(`^(${ERA_PATTERN})(元|\\d{1,3})(?:年|[-/.])(\\d{1,2})月?$`);

/** 「令和7年」「令和元年」「R7」「平成31年4月」「R1.5」「H31.4.30」「平成31年4月30日」「昭64/1/7」を読む */
export const parseWareki = (input: string): Result<WarekiInput> => {
  const text = normalize(input);
  const match = text.match(WAREKI_PATTERN) ?? text.match(WAREKI_MONTH_PATTERN);
  if (!match) {
    return fail("元号と年(例: 令和7年、R7、平成31年4月、平成31年4月30日)を入力してください");
  }
  const era = ERA_ALIASES.get(match[1])!;
  const year = match[2] === "元" ? 1 : Number(match[2]);
  if (year < 1) return fail("元号の年は1(元年)以上を入力してください");
  const value: WarekiInput = { era, year };
  if (match[3] !== undefined) value.month = Number(match[3]);
  if (match[4] !== undefined) value.day = Number(match[4]);
  return { ok: true, value };
};

export interface SeirekiResult {
  /** 年だけの入力のときは、これだけ */
  year: number;
  /** 日のない年月を入力したとき */
  month?: YearMonth;
  /** 月日まで入力したとき */
  date?: YmdDate;
}

/**
 * 和暦を西暦に直す。元号の期間の外(平成32年、令和元年4月1日など)は、書類などで慣用的に
 * 使われることがあるので、年を数えて西暦を返したうえで warning を付ける
 */
export const warekiToSeireki = (input: WarekiInput): Result<SeirekiResult> => {
  const { era, year } = input;
  const seirekiYear = era.start.year + year - 1;
  if (seirekiYear > MAX_YEAR) return fail("元号の年が大きすぎます");
  const last = lastEraYear(era);
  const end = eraEnd(ERAS.indexOf(era));

  if (input.month === undefined) {
    const warning =
      last !== undefined && year > last
        ? `${era.name}は${last}年(${end!.year}年${end!.month}月${end!.day}日)までで、${formatEraYear(era, year)}という年はありません`
        : undefined;
    return { ok: true, value: { year: seirekiYear }, warning };
  }

  if (input.day === undefined) {
    const month = { year: seirekiYear, month: input.month };
    const eraYears = monthToWareki(month);
    if (!eraYears.ok) return eraYears;
    // 改元のあった月は、どちらの元号でも期間の中(平成元年1月・昭和64年1月)
    let warning: string | undefined;
    if (!eraYears.value.some((e) => e.era === era)) {
      const label = `${formatEraYear(era, year)}${month.month}月`;
      warning =
        compareDate({ ...month, day: 1 }, era.start) < 0
          ? `${label}は${era.name}の始まり(${formatEraYear(era, 1)}${era.start.month}月${era.start.day}日)より前の年月です`
          : `${label}は${era.name}の終わり(${formatEraYear(era, last!)}${end!.month}月${end!.day}日)より後の年月です`;
    }
    return { ok: true, value: { year: seirekiYear, month }, warning };
  }

  const date = { year: seirekiYear, month: input.month, day: input.day };
  if (!isValidDate(date)) return fail("存在しない日付です");
  if (compareDate(date, MIN_DATE) < 0) return fail(OLD_CALENDAR_ERROR);
  const label = `${formatEraYear(era, year)}${date.month}月${date.day}日`;
  let warning: string | undefined;
  if (compareDate(date, era.start) < 0) {
    warning = `${label}は${era.name}の始まり(${formatEraYear(era, 1)}${era.start.month}月${era.start.day}日)より前の日付です`;
  } else if (end && compareDate(date, end) > 0) {
    warning = `${label}は${era.name}の終わり(${formatEraYear(era, last!)}${end.month}月${end.day}日)より後の日付です`;
  }
  return { ok: true, value: { year: seirekiYear, date }, warning };
};
