"use client";
import { useState, useSyncExternalStore } from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import ToggleButton from "@mui/material/ToggleButton";
import ToggleButtonGroup from "@mui/material/ToggleButtonGroup";
import Typography from "@mui/material/Typography";
import CopyButton from "../CopyButton";
import ToolPage from "../ToolPage";
import { monoInput } from "../inputStyles";
import { findTool } from "../tools";
import { toolGuides } from "../toolGuides";
import { formatDateTime, formatOffset, formatRelative } from "../unix-timestamp/timestamp";
import { describeCron, MAX_SEARCH_YEARS, nextRuns, parseCron } from "./cron";

const { name, description } = findTool("/cron");

const RUN_COUNT = 10;
// 見えるラベルと読み上げる名前をそろえ、フィールドの順も伝える (WCAG 2.5.3, #130)
const INPUT_LABEL = "cron式(分 時 日 月 曜日)";

type ZoneChoice = "Asia/Tokyo" | "UTC" | "local";

// ブラウザのタイムゾーンはサーバーでの事前レンダリング時には分からないので、
// クライアントでだけ読む(サーバーでは null)
const subscribeNothing = () => () => {};
const useLocalTimeZone = () =>
  useSyncExternalStore(
    subscribeNothing,
    () => Intl.DateTimeFormat().resolvedOptions().timeZone,
    () => null
  );

export default function CronPage() {
  const [input, setInput] = useState("");
  const [zone, setZone] = useState<ZoneChoice>("Asia/Tokyo");
  // 次の実行日時の基準。入力やタイムゾーンを変えたときの時刻にする
  const [now, setNow] = useState(0);
  const localTimeZone = useLocalTimeZone();
  const timeZone = zone === "local" ? (localTimeZone ?? "UTC") : zone;

  // 入力から毎回計算するので、入力を変えると前の結果やエラーは残らない
  const result = input.trim() ? parseCron(input) : null;
  const meaning = result?.ok ? describeCron(result.schedule) : "";
  const runs = result?.ok ? nextRuns(result.schedule, new Date(now), timeZone, RUN_COUNT) : [];

  return (
    <ToolPage
      title={name}
      guide={toolGuides["/cron"]}
      description={`${description}。入力はブラウザ内で処理され、送信されません。`}
    >
      <Stack spacing={2}>
        <Paper variant="outlined" sx={{ p: { xs: 2, sm: 2.5 } }}>
          <Stack spacing={2}>
            <TextField
              fullWidth
              label={INPUT_LABEL}
              placeholder="例: */15 9-18 * * 1-5 または @daily"
              value={input}
              onChange={(e) => {
                setInput(e.target.value);
                setNow(Date.now());
              }}
              autoComplete="off"
              slotProps={{ htmlInput: { "aria-label": INPUT_LABEL, spellCheck: false } }}
              sx={monoInput}
            />
            <Stack spacing={0.5}>
              <ToggleButtonGroup
                size="small"
                exclusive
                color="primary"
                value={zone}
                onChange={(_, value: ZoneChoice | null) => {
                  if (!value) return;
                  setZone(value);
                  setNow(Date.now());
                }}
                aria-label="タイムゾーン"
                sx={{ alignSelf: "flex-start", flexWrap: "wrap" }}
              >
                <ToggleButton value="Asia/Tokyo" sx={{ px: 2 }}>
                  日本時間
                </ToggleButton>
                <ToggleButton value="UTC" sx={{ px: 2 }}>
                  UTC
                </ToggleButton>
                <ToggleButton value="local" sx={{ px: 2 }}>
                  ブラウザ{localTimeZone ? `(${localTimeZone})` : ""}
                </ToggleButton>
              </ToggleButtonGroup>
              <Typography variant="body2" sx={{ color: "text.secondary" }}>
                GitHub Actions の schedule や Cloudflare Workers の Cron Triggers は UTC で動きます
              </Typography>
            </Stack>
          </Stack>
        </Paper>
        {result && !result.ok && <Alert severity="error">{result.error}</Alert>}
        {result?.ok && (
          <Paper variant="outlined" sx={{ p: { xs: 2, sm: 2.5 } }}>
            <Stack spacing={2}>
              <Box>
                <Typography variant="body2" sx={{ color: "text.secondary" }}>
                  意味
                </Typography>
                <Stack direction="row" sx={{ alignItems: "center", gap: 1 }}>
                  <Typography component="p" sx={{ fontWeight: 500 }}>
                    {meaning}
                  </Typography>
                  <CopyButton text={meaning} label="意味をコピー" />
                </Stack>
                {result.schedule.expression !== input.trim() && (
                  <Typography
                    variant="body2"
                    sx={{ color: "text.secondary", fontFamily: "var(--font-mono)" }}
                  >
                    = {result.schedule.expression}
                  </Typography>
                )}
              </Box>
              <Box>
                <Typography
                  component="h2"
                  variant="body2"
                  sx={{ color: "text.secondary", mb: 0.5 }}
                >
                  次の実行日時({timeZone})
                </Typography>
                {runs.length === 0 ? (
                  <Alert severity="info">
                    {MAX_SEARCH_YEARS}
                    年以内に実行される日時がありません(2月30日のような存在しない日を指定している可能性があります)
                  </Alert>
                ) : (
                  <Box
                    component="ol"
                    aria-label="次の実行日時"
                    sx={{ m: 0, pl: 3, fontFamily: "var(--font-mono)", fontSize: "0.875rem" }}
                  >
                    {runs.map((run) => (
                      <Box component="li" key={run.getTime()} sx={{ py: 0.25 }}>
                        {formatDateTime(run, timeZone).slice(0, 16)}
                        <Box component="span" sx={{ color: "text.secondary" }}>
                          {` (${formatOffset(run, timeZone)}、${formatRelative(run, now)})`}
                        </Box>
                      </Box>
                    ))}
                  </Box>
                )}
              </Box>
            </Stack>
          </Paper>
        )}
      </Stack>
    </ToolPage>
  );
}
