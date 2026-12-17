"use client";
import { useState } from "react";
import Alert from "@mui/material/Alert";
import Checkbox from "@mui/material/Checkbox";
import FormControlLabel from "@mui/material/FormControlLabel";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import ToggleButton from "@mui/material/ToggleButton";
import ToggleButtonGroup from "@mui/material/ToggleButtonGroup";
import Typography from "@mui/material/Typography";
import ResultTable, { type ResultRow } from "../ResultTable";
import ToolPage from "../ToolPage";
import { monoInput } from "../inputStyles";
import { findTool } from "../tools";
import { toolGuides } from "../toolGuides";
import {
  BASE_NAMES,
  BASES,
  BIT_WIDTHS,
  formatBitPattern,
  formatInteger,
  parseInteger,
  readWithBitWidth,
  type Base,
  type BitWidth,
  type FormatOptions,
} from "./baseConvert";

const { name, description } = findTool("/base-convert");

const PLACEHOLDERS: Record<Base, string> = {
  2: "例: 1010_0101 または 0b1010",
  8: "例: 755 または 0o755",
  10: "例: 255 または -1_000_000",
  16: "例: ff または 0xDEAD_BEEF",
};

type BitWidthChoice = BitWidth | "none";

// 結果の行。ビット幅を選んだときは、2・8・16進数を2の補数のビット列で表し、10進数は符号付き・符号なしの両方を出す
const resultRows = (
  value: bigint,
  bits: BitWidthChoice,
  options: FormatOptions
): { ok: true; rows: ResultRow[] } | { ok: false; error: string } => {
  if (bits === "none") {
    return {
      ok: true,
      rows: BASES.map((b) => ({ label: BASE_NAMES[b], value: formatInteger(value, b, options) })),
    };
  }
  const read = readWithBitWidth(value, bits);
  if (!read.ok) return read;
  const pattern = (b: Base) => ({
    label: BASE_NAMES[b],
    value: formatBitPattern(read.unsigned, b, bits, options),
  });
  return {
    ok: true,
    rows: [
      pattern(2),
      pattern(8),
      { label: "10進数(符号付き)", value: read.signed.toString() },
      { label: "10進数(符号なし)", value: read.unsigned.toString() },
      pattern(16),
    ],
  };
};

export default function BaseConvertPage() {
  const [input, setInput] = useState("");
  const [base, setBase] = useState<Base>(10);
  const [groupBinary, setGroupBinary] = useState(false);
  const [uppercaseHex, setUppercaseHex] = useState(false);
  const [bits, setBits] = useState<BitWidthChoice>("none");
  // 見えるラベルと読み上げる名前をそろえ、選んだ進数も伝える (WCAG 2.5.3, #123)
  const inputLabel = `${BASE_NAMES[base]}の値`;

  // 入力と進数から毎回計算するので、入力を変えると前の結果やエラーは残らない
  const parsed = parseInteger(input, base);
  const result = parsed?.ok
    ? resultRows(parsed.value, bits, { groupBinary, uppercaseHex })
    : parsed;

  return (
    <ToolPage
      title={name}
      guide={toolGuides["/base-convert"]}
      description={`${description}。BigInt で計算するので桁数が多くても精度は落ちません。入力はブラウザ内で変換され、送信されません。`}
    >
      <Stack spacing={2}>
        <Paper variant="outlined" sx={{ p: { xs: 2, sm: 2.5 } }}>
          <Stack spacing={2}>
            <ToggleButtonGroup
              size="small"
              exclusive
              color="primary"
              value={base}
              onChange={(_, value: Base | null) => value && setBase(value)}
              aria-label="入力の進数"
              sx={{ alignSelf: "flex-start", flexWrap: "wrap" }}
            >
              {BASES.map((b) => (
                <ToggleButton key={b} value={b} sx={{ px: 2 }}>
                  {BASE_NAMES[b]}
                </ToggleButton>
              ))}
            </ToggleButtonGroup>
            <TextField
              fullWidth
              label={inputLabel}
              placeholder={PLACEHOLDERS[base]}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              autoComplete="off"
              slotProps={{
                htmlInput: { "aria-label": inputLabel, spellCheck: false },
              }}
              helperText="接頭辞(0x・0b・0o)は選んだ進数と同じものだけ使えます。「_」と空白は桁区切りとして無視します"
              sx={monoInput}
            />
            <Stack spacing={0.5}>
              <Typography id="bit-width-label" variant="body2" sx={{ color: "text.secondary" }}>
                ビット幅(2の補数)
              </Typography>
              <ToggleButtonGroup
                size="small"
                exclusive
                color="primary"
                value={bits}
                onChange={(_, value: BitWidthChoice | null) => value && setBits(value)}
                aria-labelledby="bit-width-label"
                sx={{ alignSelf: "flex-start", flexWrap: "wrap" }}
              >
                <ToggleButton value="none" sx={{ px: 2 }}>
                  なし
                </ToggleButton>
                {BIT_WIDTHS.map((b) => (
                  <ToggleButton key={b} value={b} sx={{ px: 2 }}>
                    {b}ビット
                  </ToggleButton>
                ))}
              </ToggleButtonGroup>
              {bits !== "none" && (
                <Typography variant="body2" sx={{ color: "text.secondary" }}>
                  負の数は{bits}
                  ビットの2の補数で2・8・16進数に表し、10進数は符号付き・符号なしの両方で読みます
                </Typography>
              )}
            </Stack>
            <Stack direction="row" sx={{ flexWrap: "wrap", columnGap: 2 }}>
              <FormControlLabel
                control={
                  <Checkbox
                    size="small"
                    checked={groupBinary}
                    onChange={(e) => setGroupBinary(e.target.checked)}
                  />
                }
                label="2進数を4桁ごとに区切る"
              />
              <FormControlLabel
                control={
                  <Checkbox
                    size="small"
                    checked={uppercaseHex}
                    onChange={(e) => setUppercaseHex(e.target.checked)}
                  />
                }
                label="16進数を大文字にする"
              />
            </Stack>
          </Stack>
        </Paper>
        {result && !result.ok && <Alert severity="error">{result.error}</Alert>}
        {result?.ok && (
          <Paper variant="outlined" sx={{ px: { xs: 2, sm: 2.5 }, py: 1 }}>
            <ResultTable rows={result.rows} />
          </Paper>
        )}
      </Stack>
    </ToolPage>
  );
}
