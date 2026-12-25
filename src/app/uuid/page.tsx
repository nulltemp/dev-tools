"use client";
import { useState, useSyncExternalStore } from "react";
import AutorenewIcon from "@mui/icons-material/Autorenew";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Checkbox from "@mui/material/Checkbox";
import FormControlLabel from "@mui/material/FormControlLabel";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import ToggleButton from "@mui/material/ToggleButton";
import ToggleButtonGroup from "@mui/material/ToggleButtonGroup";
import Typography from "@mui/material/Typography";
import CodeBlock from "../CodeBlock";
import StatusMessage, { useStatusMessage } from "../StatusMessage";
import ToolPage from "../ToolPage";
import { findTool } from "../tools";
import { monoInput } from "../inputStyles";
import ResultTable, { type ResultRow } from "../ResultTable";
import { toolGuides } from "../toolGuides";
import { formatDateTime, formatIso } from "../unix-timestamp/timestamp";
import {
  clampCount,
  formatUuid,
  generateUuids,
  MAX_COUNT,
  parseUuid,
  UUID_VARIANT_LABELS,
  UUID_VERSION_LABELS,
  type UuidInfo,
  type UuidVersion,
} from "./uuid";

const { name, description } = findTool("/uuid");

const VERSION_NOTES: Record<UuidVersion, string> = {
  v4: "v4: すべてランダム。一般的な識別子に。",
  v7: "v7: 先頭が生成時刻(ミリ秒)で、作った順に並ぶ。データベースの主キーに向いています。",
};

// ブラウザのタイムゾーンはサーバーでの事前レンダリング時には分からないので、
// クライアントでだけ読む(サーバーでは null)
const subscribeNothing = () => () => {};
const useLocalTimeZone = () =>
  useSyncExternalStore(
    subscribeNothing,
    () => Intl.DateTimeFormat().resolvedOptions().timeZone,
    () => null
  );

const infoRows = (info: UuidInfo, timeZone: string): ResultRow[] => {
  const rows: ResultRow[] = [{ label: "正規化した表記", value: info.normalized }];
  if (info.special) {
    rows.push({
      label: "種類",
      copyable: false,
      value:
        info.special === "nil"
          ? "Nil UUID(すべてのビットが0。値がないことを表す)"
          : "Max UUID(すべてのビットが1)",
    });
    return rows;
  }
  rows.push({ label: "バリアント", value: UUID_VARIANT_LABELS[info.variant], copyable: false });
  rows.push({
    label: "バージョン",
    copyable: false,
    value:
      info.variant === "rfc9562"
        ? (UUID_VERSION_LABELS[info.version] ?? `${info.version}(未定義)`)
        : "なし(RFC 9562 のバリアントではないため)",
  });
  if (info.timestampMs !== undefined) {
    const date = new Date(info.timestampMs);
    if (!Number.isNaN(date.getTime())) {
      rows.push({ label: `生成日時(${timeZone})`, value: formatDateTime(date, timeZone) });
      rows.push({ label: "生成日時(ISO 8601)", value: formatIso(date, "UTC") });
      rows.push({ label: "Unixミリ秒", value: String(info.timestampMs) });
    }
  }
  return rows;
};

function UuidInspector() {
  const timeZone = useLocalTimeZone() ?? "UTC";
  const [input, setInput] = useState("");
  // 入力から直接計算するので、入力と食い違った古い結果は残らない
  const result = input.trim() ? parseUuid(input) : null;

  return (
    <Paper component="section" variant="outlined" sx={{ p: { xs: 2, sm: 2.5 } }}>
      <Typography variant="h2" sx={{ mb: 1 }}>
        UUIDの解析
      </Typography>
      <Typography variant="body2" sx={{ color: "text.secondary", mb: 2 }}>
        手元のUUIDのバージョン・バリアントと、v1・v6・v7 なら埋め込まれた生成日時を表示します。
      </Typography>
      <TextField
        fullWidth
        size="small"
        value={input}
        onChange={(e) => setInput(e.target.value)}
        placeholder="例: 017f22e2-79b0-7cc3-98c4-dc0c0c07398f"
        slotProps={{ htmlInput: { "aria-label": "解析するUUID", spellCheck: false } }}
        sx={monoInput}
      />
      {result && !result.ok && (
        <Alert severity="error" sx={{ mt: 2 }}>
          {result.error}
        </Alert>
      )}
      {result?.ok && (
        <Box sx={{ mt: 1 }}>
          <ResultTable rows={infoRows(result.info, timeZone)} />
        </Box>
      )}
    </Paper>
  );
}

export default function UuidPage() {
  const [version, setVersion] = useState<UuidVersion>("v4");
  const [countInput, setCountInput] = useState("5");
  const [uppercase, setUppercase] = useState(false);
  const [hyphens, setHyphens] = useState(true);
  // 書式を変えても作り直さずに済むよう、生成した値はハイフン付き小文字で持つ
  const [uuids, setUuids] = useState<string[]>([]);
  const [status, announce] = useStatusMessage();

  const handleGenerate = () => {
    const count = clampCount(countInput);
    setCountInput(String(count));
    setUuids(generateUuids(version, count, {}));
    announce(`${count}件生成しました`);
  };

  const handleVersionChange = (value: UuidVersion | null) => {
    if (!value) return;
    setVersion(value);
    // 表示中の値が選んだバージョンと食い違わないよう消す
    setUuids([]);
    announce("");
  };

  const output = uuids.map((uuid) => formatUuid(uuid, { uppercase, hyphens })).join("\n");

  return (
    <ToolPage
      title={name}
      guide={toolGuides["/uuid"]}
      description={`${description}。ブラウザの暗号論的乱数(crypto.getRandomValues)を使い、生成した値は送信されません。`}
    >
      <Stack spacing={2}>
        <Paper variant="outlined" sx={{ p: { xs: 2, sm: 2.5 } }}>
          <Stack spacing={2}>
            <Stack
              direction={{ xs: "column", sm: "row" }}
              spacing={1.5}
              sx={{ alignItems: { sm: "center" } }}
            >
              <ToggleButtonGroup
                size="small"
                exclusive
                color="primary"
                value={version}
                onChange={(_, value: UuidVersion | null) => handleVersionChange(value)}
                aria-label="UUIDのバージョン"
                sx={{ alignSelf: "flex-start" }}
              >
                <ToggleButton value="v4" sx={{ px: 2 }}>
                  v4
                </ToggleButton>
                <ToggleButton value="v7" sx={{ px: 2 }}>
                  v7
                </ToggleButton>
              </ToggleButtonGroup>
              <TextField
                size="small"
                type="number"
                label="個数"
                value={countInput}
                onChange={(e) => setCountInput(e.target.value)}
                onBlur={() => setCountInput(String(clampCount(countInput)))}
                slotProps={{ htmlInput: { min: 1, max: MAX_COUNT } }}
                helperText={`1〜${MAX_COUNT}`}
                sx={{ width: { sm: 120 } }}
              />
            </Stack>
            <Typography variant="body2" sx={{ color: "text.secondary" }}>
              {VERSION_NOTES[version]}
            </Typography>
            <Stack direction="row" sx={{ flexWrap: "wrap", columnGap: 2 }}>
              <FormControlLabel
                control={
                  <Checkbox
                    size="small"
                    checked={uppercase}
                    onChange={(e) => setUppercase(e.target.checked)}
                  />
                }
                label="大文字"
              />
              <FormControlLabel
                control={
                  <Checkbox
                    size="small"
                    checked={hyphens}
                    onChange={(e) => setHyphens(e.target.checked)}
                  />
                }
                label="ハイフンを入れる"
              />
            </Stack>
            <Button
              variant="contained"
              startIcon={<AutorenewIcon />}
              onClick={handleGenerate}
              sx={{ alignSelf: "flex-start" }}
            >
              生成
            </Button>
          </Stack>
        </Paper>
        {uuids.length > 0 && (
          <CodeBlock
            title={`生成結果(${uuids.length}件)`}
            text={output}
            copyLabel="生成したUUIDをすべてコピー"
          />
        )}
        <UuidInspector />
      </Stack>
      <StatusMessage status={status} />
    </ToolPage>
  );
}
