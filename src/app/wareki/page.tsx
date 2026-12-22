"use client";
import { useState } from "react";
import Alert from "@mui/material/Alert";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import ResultTable, { type ResultRow } from "../ResultTable";
import ToolPage from "../ToolPage";
import { monoInput } from "../inputStyles";
import { findTool } from "../tools";
import { toolGuides } from "../toolGuides";
import {
  dateToWareki,
  type EraYear,
  formatEraYear,
  formatEraYearShort,
  formatIsoDate,
  formatIsoMonth,
  formatSeirekiDate,
  formatSeirekiMonth,
  formatWarekiDate,
  formatWarekiDateShort,
  monthToWareki,
  parseSeireki,
  parseWareki,
  warekiToSeireki,
  weekdayOf,
  type YearMonth,
  yearToWareki,
  type YmdDate,
} from "./wareki";

const { name, description } = findTool("/wareki");

type Converted = { rows: ResultRow[]; warning?: string; note?: string } | { error: string };

// 改元のあった年(月)の、それぞれの元号の期間(「5月1日から」など)
const rangeOf = ({ from, to }: EraYear) =>
  from ? `${from.month}月${from.day}日から` : to ? `${to.month}月${to.day}日まで` : "";

const yearRows = (eraYears: EraYear[]): ResultRow[] =>
  eraYears.flatMap((eraYear) => {
    const range = rangeOf(eraYear);
    const suffix = range && `(${range})`;
    return [
      { label: `和暦${suffix}`, value: formatEraYear(eraYear.era, eraYear.year) },
      { label: `略記${suffix}`, value: formatEraYearShort(eraYear.era, eraYear.year) },
    ];
  });

// 日のない年月。改元のあった月は両方の元号を並べる
const monthRows = (month: YearMonth, eraYears: EraYear[]): ResultRow[] => [
  { label: "西暦", value: formatSeirekiMonth(month) },
  { label: "ISO 8601", value: formatIsoMonth(month) },
  ...eraYears.flatMap((eraYear) => {
    const range = rangeOf(eraYear);
    const suffix = range && `(${range})`;
    return [
      {
        label: `和暦${suffix}`,
        value: `${formatEraYear(eraYear.era, eraYear.year)}${month.month}月`,
      },
      {
        label: `略記${suffix}`,
        value: `${formatEraYearShort(eraYear.era, eraYear.year)}.${month.month}`,
      },
    ];
  }),
];

// 改元のあった年なら、いつ改元されたかを添える
const changeNote = (year: number, eraYears: EraYear[]) => {
  const next = eraYears.find((e) => e.from);
  const prev = eraYears.find((e) => e.to);
  if (!next || !prev) return undefined;
  return `${year}年は${next.from!.month}月${next.from!.day}日に${prev.era.name}から${next.era.name}に改元されました`;
};

const dateRows = (date: YmdDate): ResultRow[] => [
  { label: "西暦", value: formatSeirekiDate(date) },
  { label: "ISO 8601", value: formatIsoDate(date) },
  { label: "和暦", value: formatWarekiDate(date)! },
  { label: "略記", value: formatWarekiDateShort(date)! },
  { label: "曜日", value: weekdayOf(date), copyable: false },
];

const convertSeireki = (input: string): Converted => {
  const parsed = parseSeireki(input);
  if (!parsed.ok) return { error: parsed.error };
  if (!("month" in parsed.value)) {
    const { year } = parsed.value;
    const result = yearToWareki(year);
    if (!result.ok) return { error: result.error };
    return { rows: yearRows(result.value), note: changeNote(year, result.value) };
  }
  if (!("day" in parsed.value)) {
    const month = parsed.value;
    const result = monthToWareki(month);
    if (!result.ok) return { error: result.error };
    return {
      rows: monthRows(month, result.value).filter((row) => row.label !== "西暦"),
      note: changeNote(month.year, result.value),
    };
  }
  const date = parsed.value;
  const result = dateToWareki(date);
  if (!result.ok) return { error: result.error };
  return { rows: dateRows(date).filter((row) => row.label !== "西暦") };
};

const convertWareki = (input: string): Converted => {
  const parsed = parseWareki(input);
  if (!parsed.ok) return { error: parsed.error };
  const result = warekiToSeireki(parsed.value);
  if (!result.ok) return { error: result.error };
  const { year, month, date } = result.value;
  if (date) {
    // 和暦の欄は、元号の期間の外の入力(平成31年5月1日など)でもその日の本当の和暦になる
    return { rows: dateRows(date), warning: result.warning };
  }
  if (month) {
    // 年月日と同じく、和暦の欄はその月の本当の和暦
    const eraYears = monthToWareki(month);
    if (!eraYears.ok) return { error: eraYears.error };
    return {
      rows: monthRows(month, eraYears.value),
      warning: result.warning,
      note: changeNote(year, eraYears.value),
    };
  }
  const eraYears = yearToWareki(year);
  const rows: ResultRow[] = [{ label: "西暦", value: `${year}年` }];
  // 平成32年のように元号の期間の外なら、その年の本当の和暦を示す
  if (eraYears.ok && result.warning) rows.push(...yearRows(eraYears.value));
  return {
    rows,
    warning: result.warning,
    note: eraYears.ok ? changeNote(year, eraYears.value) : undefined,
  };
};

function ConverterSection({
  title,
  label,
  placeholder,
  value,
  onChange,
  converted,
}: {
  title: string;
  label: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
  converted: Converted | null;
}) {
  return (
    <Paper component="section" variant="outlined" sx={{ p: { xs: 2, sm: 2.5 } }}>
      <Typography variant="h2" sx={{ mb: 2 }}>
        {title}
      </Typography>
      <Stack spacing={1.5}>
        <TextField
          size="small"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          slotProps={{ htmlInput: { "aria-label": label } }}
          sx={{ ...monoInput, maxWidth: { sm: 360 } }}
        />
        {converted && "error" in converted && <Alert severity="error">{converted.error}</Alert>}
        {converted && "rows" in converted && (
          <>
            {converted.warning && <Alert severity="warning">{converted.warning}</Alert>}
            <ResultTable rows={converted.rows} />
            {converted.note && (
              <Typography variant="body2" sx={{ color: "text.secondary" }}>
                {converted.note}
              </Typography>
            )}
          </>
        )}
      </Stack>
    </Paper>
  );
}

export default function WarekiPage() {
  const [seirekiInput, setSeirekiInput] = useState("");
  const [warekiInput, setWarekiInput] = useState("");

  // 入力から直接計算するので、入力と食い違った古い結果は残らない
  const seirekiResult = seirekiInput.trim() ? convertSeireki(seirekiInput) : null;
  const warekiResult = warekiInput.trim() ? convertWareki(warekiInput) : null;

  return (
    <ToolPage
      title={name}
      guide={toolGuides["/wareki"]}
      description={`${description}。入力はブラウザ内で変換され、送信されません。`}
    >
      <Stack spacing={3}>
        <ConverterSection
          title="西暦 → 和暦"
          label="変換する西暦"
          placeholder="例: 2019、2019年5月、2019-05-01"
          value={seirekiInput}
          onChange={setSeirekiInput}
          converted={seirekiResult}
        />
        <ConverterSection
          title="和暦 → 西暦"
          label="変換する和暦"
          placeholder="例: 令和7年、R7、平成31年4月、H31.4.30"
          value={warekiInput}
          onChange={setWarekiInput}
          converted={warekiResult}
        />
      </Stack>
    </ToolPage>
  );
}
