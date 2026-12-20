"use client";
import { useState } from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CancelIcon from "@mui/icons-material/Cancel";
import CopyButton from "../CopyButton";
import ToolPage from "../ToolPage";
import { monoInput } from "../inputStyles";
import { findTool } from "../tools";
import { toolGuides } from "../toolGuides";
import {
  checkContrast,
  colorName,
  contrastRatio,
  formatHex,
  formatHsl,
  formatRatio,
  formatRgb,
  parseColor,
  type Color,
} from "./color";

const { name, description } = findTool("/color");

// 半透明の色が分かるよう、見本の下に市松模様を敷く
const CHECKERBOARD = "repeating-conic-gradient(#c8c8c8 0% 25%, #ffffff 0% 50%) 0 0 / 16px 16px";

const swatchSx = (color: Color | undefined) => ({
  border: 1,
  borderColor: "divider",
  borderRadius: 1,
  background: color
    ? `linear-gradient(${formatRgb(color)}, ${formatRgb(color)}), ${CHECKERBOARD}`
    : CHECKERBOARD,
});

// <input type="color"> は #rrggbb(不透明)だけを扱う
const pickerValue = (color: Color | undefined) =>
  color ? formatHex({ ...color, a: 1 }) : "#000000";

function ColorInput({
  label,
  ariaLabel,
  value,
  onChange,
  color,
  placeholder,
}: {
  label: string;
  ariaLabel: string;
  value: string;
  onChange: (value: string) => void;
  color: Color | undefined;
  placeholder?: string;
}) {
  return (
    <Stack direction="row" spacing={1.5} sx={{ alignItems: "flex-start" }}>
      <TextField
        fullWidth
        label={label}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        autoComplete="off"
        slotProps={{ htmlInput: { "aria-label": ariaLabel, spellCheck: false } }}
        sx={monoInput}
      />
      <Box
        component="input"
        type="color"
        value={pickerValue(color)}
        onChange={(e: React.ChangeEvent<HTMLInputElement>) => onChange(e.target.value)}
        aria-label={`${label}をパレットから選ぶ`}
        sx={{
          flexShrink: 0,
          width: 56,
          height: 56,
          p: 0.5,
          border: 1,
          borderColor: "divider",
          borderRadius: 1,
          bgcolor: "background.paper",
          cursor: "pointer",
        }}
      />
    </Stack>
  );
}

const rowSx = {
  display: "grid",
  gridTemplateColumns: { xs: "1fr auto", sm: "4rem 1fr auto" },
  alignItems: "center",
  columnGap: 2,
  rowGap: 0.25,
  py: 1,
  borderBottom: 1,
  borderColor: "divider",
  "&:last-of-type": { borderBottom: 0 },
} as const;

function Conversions({ color }: { color: Color }) {
  const rows = [
    { label: "HEX", text: formatHex(color) },
    { label: "RGB", text: formatRgb(color) },
    { label: "HSL", text: formatHsl(color) },
  ];
  const named = colorName(color);
  if (named) rows.push({ label: "色名", text: named });
  return (
    <Paper variant="outlined" sx={{ px: { xs: 2, sm: 2.5 }, py: 1 }}>
      <Stack direction={{ xs: "column", sm: "row" }} spacing={2} sx={{ py: 1 }}>
        <Box
          role="img"
          aria-label={`色の見本: ${formatHex(color)}`}
          sx={{ ...swatchSx(color), width: { xs: "100%", sm: 96 }, height: 96, flexShrink: 0 }}
        />
        <Box component="dl" sx={{ m: 0, flexGrow: 1, minWidth: 0 }}>
          {rows.map(({ label, text }) => (
            <Box key={label} sx={rowSx}>
              <Typography
                component="dt"
                variant="body2"
                sx={{ color: "text.secondary", gridColumn: { xs: "1 / -1", sm: "auto" } }}
              >
                {label}
              </Typography>
              <Box
                component="dd"
                sx={{
                  m: 0,
                  fontFamily: "var(--font-mono)",
                  fontSize: "0.875rem",
                  overflowWrap: "anywhere",
                  minWidth: 0,
                }}
              >
                {text}
              </Box>
              <Box component="dd" sx={{ m: 0, display: "flex", alignItems: "center" }}>
                <CopyButton text={text} label={`${label}をコピー`} />
              </Box>
            </Box>
          ))}
        </Box>
      </Stack>
    </Paper>
  );
}

const SIZE_LABELS = { normal: "通常の文字", large: "大きな文字" } as const;

function ContrastResult({ text, background }: { text: Color; background: Color }) {
  const ratio = contrastRatio(text, background);
  const checks = checkContrast(ratio);
  return (
    <Stack spacing={2}>
      {/* コントラスト比と同じく、半透明の背景は白の上に重ねて表示する */}
      <Box
        aria-hidden="true"
        sx={{
          p: 2,
          border: 1,
          borderColor: "divider",
          borderRadius: 1,
          background: `linear-gradient(${formatRgb(background)}, ${formatRgb(background)}), #ffffff`,
        }}
      >
        <Box sx={{ color: formatRgb(text) }}>
          <Typography sx={{ fontSize: "1.5rem", fontWeight: 700 }}>大きな文字のサンプル</Typography>
          <Typography variant="body2">通常の文字のサンプル(Sample text 0123)</Typography>
        </Box>
      </Box>
      <Box component="dl" sx={{ m: 0 }}>
        <Box sx={{ ...rowSx, gridTemplateColumns: { xs: "1fr auto", sm: "14rem 1fr auto" } }}>
          <Typography
            component="dt"
            variant="body2"
            sx={{ color: "text.secondary", gridColumn: { xs: "1 / -1", sm: "auto" } }}
          >
            コントラスト比
          </Typography>
          <Box component="dd" sx={{ m: 0, fontFamily: "var(--font-mono)", fontWeight: 700 }}>
            {formatRatio(ratio)}
          </Box>
          <Box component="dd" sx={{ m: 0, display: "flex", alignItems: "center" }}>
            <CopyButton text={formatRatio(ratio)} label="コントラスト比をコピー" />
          </Box>
        </Box>
        {checks.map((check) => (
          <Box
            key={`${check.level}-${check.size}`}
            sx={{ ...rowSx, gridTemplateColumns: { xs: "1fr auto", sm: "14rem 1fr" } }}
          >
            <Typography component="dt" variant="body2" sx={{ color: "text.secondary" }}>
              {`${check.level} ${SIZE_LABELS[check.size]}(${check.required}:1以上)`}
            </Typography>
            <Box
              component="dd"
              sx={{
                m: 0,
                display: "flex",
                alignItems: "center",
                gap: 0.5,
                fontWeight: 700,
                color: check.pass ? "success.main" : "error.main",
              }}
            >
              {check.pass ? (
                <CheckCircleIcon fontSize="small" aria-hidden="true" />
              ) : (
                <CancelIcon fontSize="small" aria-hidden="true" />
              )}
              {check.pass ? "合格" : "不合格"}
            </Box>
          </Box>
        ))}
      </Box>
    </Stack>
  );
}

export default function ColorPage() {
  const [input, setInput] = useState("");
  const [textInput, setTextInput] = useState("#333333");
  const [backgroundInput, setBackgroundInput] = useState("#ffffff");

  // 入力から毎回計算するので、入力を変えると前の結果やエラーは残らない
  const result = parseColor(input);
  const textResult = parseColor(textInput);
  const backgroundResult = parseColor(backgroundInput);
  const contrastErrors = [
    { label: "文字色", result: textResult },
    { label: "背景色", result: backgroundResult },
  ].flatMap(({ label, result }) => (result && !result.ok ? [`${label}: ${result.error}`] : []));

  return (
    <ToolPage
      title={name}
      guide={toolGuides["/color"]}
      description={`${description}。入力はブラウザ内で変換され、送信されません。`}
    >
      <Stack spacing={2}>
        <Paper variant="outlined" sx={{ p: { xs: 2, sm: 2.5 } }}>
          <Stack spacing={1}>
            <ColorInput
              label="カラーコード"
              ariaLabel="変換するカラーコード"
              placeholder="例: #336699、rgb(51 102 153 / 50%)、hsl(210, 50%, 40%)、red"
              value={input}
              onChange={setInput}
              color={result?.ok ? result.color : undefined}
            />
            <Typography variant="body2" sx={{ color: "text.secondary" }}>
              #rgb・#rgba・#rrggbb・#rrggbbaa、rgb()・rgba()、hsl()・hsla()、CSS
              の色名(red・transparent など)に対応しています(「,」区切りと空白区切りのどちらも可)
            </Typography>
          </Stack>
        </Paper>
        {result && !result.ok && <Alert severity="error">{result.error}</Alert>}
        {result?.ok && <Conversions color={result.color} />}

        <Typography variant="h2" sx={{ pt: 2 }}>
          コントラスト比のチェック
        </Typography>
        <Paper variant="outlined" sx={{ p: { xs: 2, sm: 2.5 } }}>
          <Stack spacing={2}>
            <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
              <Box sx={{ flex: 1 }}>
                <ColorInput
                  label="文字色"
                  ariaLabel="文字色"
                  value={textInput}
                  onChange={setTextInput}
                  color={textResult?.ok ? textResult.color : undefined}
                />
              </Box>
              <Box sx={{ flex: 1 }}>
                <ColorInput
                  label="背景色"
                  ariaLabel="背景色"
                  value={backgroundInput}
                  onChange={setBackgroundInput}
                  color={backgroundResult?.ok ? backgroundResult.color : undefined}
                />
              </Box>
            </Stack>
            {contrastErrors.map((error) => (
              <Alert key={error} severity="error">
                {error}
              </Alert>
            ))}
            {textResult?.ok && backgroundResult?.ok && (
              <ContrastResult text={textResult.color} background={backgroundResult.color} />
            )}
          </Stack>
        </Paper>
      </Stack>
    </ToolPage>
  );
}
