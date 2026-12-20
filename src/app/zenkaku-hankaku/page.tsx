"use client";
import { useState } from "react";
import Alert from "@mui/material/Alert";
import Checkbox from "@mui/material/Checkbox";
import FormControl from "@mui/material/FormControl";
import FormControlLabel from "@mui/material/FormControlLabel";
import FormGroup from "@mui/material/FormGroup";
import FormLabel from "@mui/material/FormLabel";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import ToggleButton from "@mui/material/ToggleButton";
import ToggleButtonGroup from "@mui/material/ToggleButtonGroup";
import CodeBlock from "../CodeBlock";
import { monoInput } from "../inputStyles";
import ToolPage from "../ToolPage";
import { findTool } from "../tools";
import { toolGuides } from "../toolGuides";
import {
  TARGET_LABELS,
  TARGETS,
  toHankaku,
  toZenkaku,
  type ZenkakuHankakuTarget,
} from "./zenkakuHankaku";

const { name, description } = findTool("/zenkaku-hankaku");

type Direction = "hankaku" | "zenkaku";

const DIRECTION_LABELS: Record<Direction, string> = {
  hankaku: "全角→半角",
  zenkaku: "半角→全角",
};

export default function ZenkakuHankakuPage() {
  const [direction, setDirection] = useState<Direction>("hankaku");
  const [targets, setTargets] = useState<ZenkakuHankakuTarget[]>([...TARGETS]);
  const [input, setInput] = useState("");

  const toggleTarget = (target: ZenkakuHankakuTarget, checked: boolean) =>
    setTargets((prev) =>
      // 表示の順にそろえておく
      TARGETS.filter((t) => (t === target ? checked : prev.includes(t)))
    );

  // 入力・向き・対象が変わるたびに変換し直すので、古い結果は残らない
  const result =
    input && targets.length > 0
      ? (direction === "hankaku" ? toHankaku : toZenkaku)(input, targets)
      : null;

  return (
    <ToolPage
      title={name}
      guide={toolGuides["/zenkaku-hankaku"]}
      description={`${description}。入力はブラウザ内で変換され、送信されません。`}
    >
      <Stack spacing={2}>
        <ToggleButtonGroup
          size="small"
          exclusive
          color="primary"
          value={direction}
          // 選択中のボタンをもう一度押すと null になるので、そのときは変えない
          onChange={(_, value: Direction | null) => value && setDirection(value)}
          aria-label="変換の向き"
          sx={{ alignSelf: "flex-start" }}
        >
          {(Object.keys(DIRECTION_LABELS) as Direction[]).map((d) => (
            <ToggleButton key={d} value={d} sx={{ px: 2 }}>
              {DIRECTION_LABELS[d]}
            </ToggleButton>
          ))}
        </ToggleButtonGroup>
        <FormControl component="fieldset">
          <FormLabel component="legend" sx={{ fontSize: "0.875rem" }}>
            変換する文字
          </FormLabel>
          <FormGroup row sx={{ columnGap: 2 }}>
            {TARGETS.map((target) => (
              <FormControlLabel
                key={target}
                control={
                  <Checkbox
                    size="small"
                    checked={targets.includes(target)}
                    onChange={(e) => toggleTarget(target, e.target.checked)}
                  />
                }
                label={TARGET_LABELS[target]}
              />
            ))}
          </FormGroup>
        </FormControl>
        <TextField
          multiline
          minRows={6}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={
            direction === "hankaku"
              ? "半角にするテキストを入力してください(例: ＡＢＣ１２３　ｶﾞ ガギグ)"
              : "全角にするテキストを入力してください(例: ABC123 ｶﾞｷﾞｸﾞ)"
          }
          slotProps={{
            htmlInput: { "aria-label": `${DIRECTION_LABELS[direction]}に変換するテキスト` },
          }}
          sx={monoInput}
        />
        {targets.length === 0 && (
          <Alert severity="error">変換する文字の種類を1つ以上選んでください</Alert>
        )}
        {result !== null && (
          <CodeBlock title="変換結果" text={result} copyLabel="変換結果をコピー" />
        )}
      </Stack>
    </ToolPage>
  );
}
