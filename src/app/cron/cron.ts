import { timeZoneOffsetMs, toWallTime } from "../unix-timestamp/timestamp";

// 5フィールドの cron 式(分 時 日 月 曜日)。Vixie cron(Linux の crontab)の書き方に合わせる

export type CronFieldName = "minute" | "hour" | "dayOfMonth" | "month" | "dayOfWeek";

interface FieldSpec {
  name: CronFieldName;
  label: string;
  min: number;
  max: number;
  // 名前で書ける値(JAN・MON など)。添字 + offset が値
  names?: string[];
  namesOffset?: number;
}

const MONTH_NAMES = [
  "JAN",
  "FEB",
  "MAR",
  "APR",
  "MAY",
  "JUN",
  "JUL",
  "AUG",
  "SEP",
  "OCT",
  "NOV",
  "DEC",
];
const WEEKDAY_NAMES = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];

const FIELDS: FieldSpec[] = [
  { name: "minute", label: "分", min: 0, max: 59 },
  { name: "hour", label: "時", min: 0, max: 23 },
  { name: "dayOfMonth", label: "日", min: 1, max: 31 },
  { name: "month", label: "月", min: 1, max: 12, names: MONTH_NAMES, namesOffset: 1 },
  // 0 と 7 はどちらも日曜日
  { name: "dayOfWeek", label: "曜日", min: 0, max: 7, names: WEEKDAY_NAMES, namesOffset: 0 },
];

// @hourly などの別名(Vixie cron と同じ)
export const CRON_ALIASES: Record<string, string> = {
  "@yearly": "0 0 1 1 *",
  "@annually": "0 0 1 1 *",
  "@monthly": "0 0 1 * *",
  "@weekly": "0 0 * * 0",
  "@daily": "0 0 * * *",
  "@midnight": "0 0 * * *",
  "@hourly": "0 * * * *",
};

// フィールドの1項目。* は start = min, end = max, all = true。
// 「5/10」のように範囲のない値にステップを付けたものは end = max, open = true
export interface CronItem {
  start: number;
  end: number;
  step: number;
  all: boolean;
  open: boolean;
}

export interface CronField {
  text: string;
  items: CronItem[];
  // 当てはまる値(曜日の 7 は 0 にまとめる)
  values: Set<number>;
}

export interface CronSchedule {
  // 別名を展開した5フィールドの式
  expression: string;
  minute: CronField;
  hour: CronField;
  dayOfMonth: CronField;
  month: CronField;
  dayOfWeek: CronField;
}

export type ParseCronResult = { ok: true; schedule: CronSchedule } | { ok: false; error: string };

type ParseFieldResult = { ok: true; field: CronField } | { ok: false; error: string };

const parseValue = (token: string, spec: FieldSpec): number | string => {
  let value: number;
  if (/^\d+$/.test(token)) {
    value = Number(token);
  } else {
    const index = spec.names?.indexOf(token.toUpperCase()) ?? -1;
    if (index < 0) {
      return spec.names
        ? `「${token}」は数値か名前(${spec.names[0]}〜${spec.names[spec.names.length - 1]})で書きます`
        : `「${token}」は数値ではありません`;
    }
    value = index + (spec.namesOffset ?? 0);
  }
  if (value < spec.min || value > spec.max) {
    return `${spec.min}〜${spec.max}の範囲で指定します(「${token}」)`;
  }
  return value;
};

const parseField = (text: string, spec: FieldSpec): ParseFieldResult => {
  const items: CronItem[] = [];
  const values = new Set<number>();
  for (const part of text.split(",")) {
    if (part === "") return { ok: false, error: "「,」の前後に値がありません" };
    const match = /^([^/]+)(?:\/(.*))?$/.exec(part);
    if (!match) return { ok: false, error: `「${part}」を読めません` };
    const [, base, stepText] = match;
    let step = 1;
    if (stepText !== undefined) {
      if (!/^\d+$/.test(stepText) || Number(stepText) === 0) {
        return { ok: false, error: `「/」の後には1以上の整数を書きます(「${part}」)` };
      }
      step = Number(stepText);
    }
    let item: CronItem;
    if (base === "*") {
      item = { start: spec.min, end: spec.max, step, all: true, open: false };
    } else {
      const bounds = base.split("-");
      if (bounds.length > 2 || bounds.some((b) => b === "")) {
        return { ok: false, error: `「${base}」を読めません(範囲は「1-5」のように書きます)` };
      }
      const parsed = bounds.map((b) => parseValue(b, spec));
      const error = parsed.find((v) => typeof v === "string");
      if (typeof error === "string") return { ok: false, error };
      const [start, end = start] = parsed as number[];
      if (bounds.length === 2 && start > end) {
        return { ok: false, error: `範囲は小さい値から書きます(「${base}」)` };
      }
      // 「5/10」は 5 から最大値まで10おき(cronie などと同じ)
      const open = bounds.length === 1 && stepText !== undefined;
      item = { start, end: open ? spec.max : end, step, all: false, open };
    }
    items.push(item);
    for (let v = item.start; v <= item.end; v += item.step) {
      values.add(spec.name === "dayOfWeek" && v === 7 ? 0 : v);
    }
  }
  return { ok: true, field: { text, items, values } };
};

export const parseCron = (input: string): ParseCronResult => {
  const trimmed = input.trim();
  if (trimmed === "") return { ok: false, error: "cron式を入力してください" };
  let expression = trimmed;
  if (trimmed.startsWith("@")) {
    const alias = CRON_ALIASES[trimmed.toLowerCase()];
    if (!alias) {
      return {
        ok: false,
        error:
          trimmed.toLowerCase() === "@reboot"
            ? "@reboot は起動したときに1回だけ実行するもので、日時では表せません"
            : `「${trimmed}」は使えない別名です(@yearly・@monthly・@weekly・@daily・@hourly など)`,
      };
    }
    expression = alias;
  }
  const parts = expression.split(/\s+/);
  if (parts.length !== FIELDS.length) {
    return {
      ok: false,
      error: `cron式は「分 時 日 月 曜日」の5つのフィールドを空白で区切って書きます(${parts.length}個あります)`,
    };
  }
  const fields = {} as Record<CronFieldName, CronField>;
  for (const [i, spec] of FIELDS.entries()) {
    const result = parseField(parts[i], spec);
    if (!result.ok) {
      return { ok: false, error: `${spec.label}(${i + 1}つ目のフィールド): ${result.error}` };
    }
    fields[spec.name] = result.field;
  }
  return { ok: true, schedule: { expression: parts.join(" "), ...fields } };
};

// Vixie cron は、日と曜日のフィールドがどちらも「*」で始まらないとき、
// どちらかに当てはまる日に実行する(OR)。どちらかが「*」で始まれば両方に当てはまる日(AND)
export const usesDayOr = (schedule: CronSchedule): boolean =>
  !schedule.dayOfMonth.text.startsWith("*") && !schedule.dayOfWeek.text.startsWith("*");

const matchesDay = (schedule: CronSchedule, day: number, weekday: number): boolean => {
  const dom = schedule.dayOfMonth.values.has(day);
  const dow = schedule.dayOfWeek.values.has(weekday);
  return usesDayOr(schedule) ? dom || dow : dom && dow;
};

// ---- 日本語の説明 ----

const WEEKDAY_JA = ["日", "月", "火", "水", "木", "金", "土"];

const isEverything = (field: CronField) =>
  field.items.length === 1 && field.items[0].all && field.items[0].step === 1;

// 1項目を「9時〜17時」「15分ごと」などの言葉にする。
// every は「*」のときの言葉(毎分など)、stepUnit はステップの単位(分・時間・日・か月)
const describeItem = (
  item: CronItem,
  format: (n: number) => string,
  every: string,
  stepUnit: string
): string => {
  const steps = `${item.step}${stepUnit}ごと`;
  if (item.all) return item.step === 1 ? every : steps;
  const range =
    item.start === item.end ? format(item.start) : `${format(item.start)}〜${format(item.end)}`;
  if (item.step === 1) return range;
  return item.open ? `${format(item.start)}から${steps}` : `${range}の${steps}`;
};

const describeField = (
  field: CronField,
  format: (n: number) => string,
  every: string,
  stepUnit: string
) => field.items.map((item) => describeItem(item, format, every, stepUnit)).join("・");

// 0〜6 の曜日を、3日以上続くところは「月〜金」、それ以外は「土・日」のようにまとめる。
// 週をまたいで続く曜日(金・土・日)は「金〜日」とし、全曜日は「日〜土」
const describeWeekdayValues = (values: Set<number>): string[] => {
  const sorted = [...values].sort((a, b) => a - b);
  // 前の曜日が含まれない最初の曜日から並べる(全曜日なら日曜日から)
  const first = sorted.find((d) => !values.has((d + 6) % 7)) ?? 0;
  const days = [...sorted.filter((d) => d >= first), ...sorted.filter((d) => d < first)];
  const parts: string[] = [];
  for (let i = 0; i < days.length;) {
    let j = i;
    while (j + 1 < days.length && days[j + 1] === (days[j] + 1) % 7) j++;
    if (j - i >= 2) parts.push(`${WEEKDAY_JA[days[i]]}〜${WEEKDAY_JA[days[j]]}`);
    else parts.push(...days.slice(i, j + 1).map((d) => WEEKDAY_JA[d]));
    i = j + 1;
  }
  return parts;
};

const describeWeekdays = (field: CronField): string => {
  // 7 も日曜日なので、7 を含む項目があると項目ごとの言葉では日曜日が重なったり
  // 「日〜日」になったりする(#84)。そのときは値(0〜6、7 は 0 にまとめてある)から言葉にする
  if (field.items.some((item) => !item.all && item.end === 7)) {
    return describeWeekdayValues(field.values).join("・") + "曜日";
  }
  return (
    field.items
      .map((item) => {
        const name = (n: number) => WEEKDAY_JA[n % 7];
        // 「*」は日〜土(7 の日曜日は 0 と重なるので数えない)
        const end = item.all ? 6 : item.end;
        if (item.step !== 1) {
          return Array.from({ length: Math.floor((end - item.start) / item.step) + 1 }, (_, i) =>
            name(item.start + i * item.step)
          ).join("・");
        }
        return item.start === end ? name(item.start) : `${name(item.start)}〜${name(end)}`;
      })
      .join("・") + "曜日"
  );
};

const pad2 = (n: number) => String(n).padStart(2, "0");

// 分と時が値だけ(範囲・ステップなし)で、組み合わせが少なければ「9:00・18:30」のように時刻で書く
const describeTimes = (schedule: CronSchedule): string | undefined => {
  const single = (f: CronField) => f.items.every((i) => !i.all && i.start === i.end);
  if (!single(schedule.minute) || !single(schedule.hour)) return undefined;
  const hours = [...schedule.hour.values].sort((a, b) => a - b);
  const minutes = [...schedule.minute.values].sort((a, b) => a - b);
  if (hours.length * minutes.length > 6) return undefined;
  return hours.flatMap((h) => minutes.map((m) => `${h}:${pad2(m)}`)).join("・");
};

const describeTime = (schedule: CronSchedule): string => {
  const times = describeTimes(schedule);
  if (times) return times;
  const { minute, hour } = schedule;
  const minutePart = isEverything(minute)
    ? "毎分"
    : describeField(minute, (n) => `${n}分`, "毎分", "分");
  if (isEverything(hour)) return isEverything(minute) ? "毎分" : `毎時 ${minutePart}`;
  const hourPart = describeField(hour, (n) => `${n}時`, "毎時", "時間");
  // 「9時〜17時」の各時の何分か、が分かるよう「台」を付ける(「2時間ごと」の後には付けない)
  return `${hourPart}${hourPart.endsWith("ごと") ? "" : "台"}の${minutePart}`;
};

const describeDate = (schedule: CronSchedule): string => {
  const { dayOfMonth, month, dayOfWeek } = schedule;
  const monthPart = isEverything(month)
    ? ""
    : describeField(month, (n) => `${n}月`, "毎月", "か月");
  const domAll = isEverything(dayOfMonth);
  const dowAll = isEverything(dayOfWeek);
  const domPart = describeField(dayOfMonth, (n) => `${n}日`, "毎日", "日");
  const dowPart = describeWeekdays(dayOfWeek);
  const inMonth = (text: string) => (monthPart ? `${monthPart}の${text}` : text);

  if (domAll && dowAll) return inMonth("毎日");
  if (dowAll) return monthPart ? `${monthPart}の${domPart}` : `毎月${domPart}`;
  if (domAll) return monthPart ? `${monthPart}の${dowPart}` : `毎週${dowPart}`;
  if (usesDayOr(schedule)) {
    return `${monthPart ? `${monthPart}の` : "毎月"}${domPart}、または${dowPart}`;
  }
  return inMonth(`${domPart}のうち${dowPart}に当たる日`);
};

export const describeCron = (schedule: CronSchedule): string =>
  `${describeDate(schedule)}、${describeTime(schedule)}`;

// ---- 次の実行日時 ----

// 何年先まで探すか。2月29日と曜日の組み合わせでも見つかる長さにし、
// 存在しない日(2月31日など)の式で無限に探さないようにする
export const MAX_SEARCH_YEARS = 50;

const DAY_MS = 24 * 60 * 60 * 1000;

// timeZone での年月日・時分を、その時刻を表す Date にする。夏時間の切り替えで
// 存在しない時刻なら undefined、2回ある時刻なら早いほう
const fromWallTime = (
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  timeZone: string
): Date | undefined => {
  const asUtc = Date.UTC(year, month - 1, day, hour, minute);
  // 前後1日のオフセットで試し、現地時刻に戻して一致するものを選ぶ
  const candidates = [asUtc - DAY_MS, asUtc + DAY_MS]
    .map((probe) => asUtc - timeZoneOffsetMs(new Date(probe), timeZone))
    .filter((ms) => {
      const w = toWallTime(new Date(ms), timeZone);
      return (
        w.year === year &&
        w.month === month &&
        w.day === day &&
        w.hour === hour &&
        w.minute === minute
      );
    });
  return candidates.length > 0 ? new Date(Math.min(...candidates)) : undefined;
};

// now より後の実行日時を count 件まで返す。MAX_SEARCH_YEARS 年先までに見つからなければそこまで
export const nextRuns = (
  schedule: CronSchedule,
  now: Date,
  timeZone: string,
  count = 10
): Date[] => {
  const runs: Date[] = [];
  const start = toWallTime(now, timeZone);
  const hours = [...schedule.hour.values].sort((a, b) => a - b);
  const minutes = [...schedule.minute.values].sort((a, b) => a - b);
  const totalDays = MAX_SEARCH_YEARS * 366;
  for (let i = 0; i <= totalDays && runs.length < count; i++) {
    // 暦の計算は UTC の Date で行う(タイムゾーンの影響を受けない)
    const day = new Date(Date.UTC(start.year, start.month - 1, start.day + i));
    const [y, m, d] = [day.getUTCFullYear(), day.getUTCMonth() + 1, day.getUTCDate()];
    if (!schedule.month.values.has(m) || !matchesDay(schedule, d, day.getUTCDay())) continue;
    for (const h of hours) {
      // 開始日は、今の時刻より2時間以上前の時は調べない(夏時間のずれを見込んで余裕を持たせる)
      if (i === 0 && h < start.hour - 2) continue;
      for (const min of minutes) {
        const date = fromWallTime(y, m, d, h, min, timeZone);
        if (
          date &&
          date.getTime() > now.getTime() &&
          runs.every((r) => r.getTime() !== date.getTime())
        ) {
          runs.push(date);
          if (runs.length >= count) return runs.sort((a, b) => a.getTime() - b.getTime());
        }
      }
    }
  }
  return runs.sort((a, b) => a.getTime() - b.getTime());
};
