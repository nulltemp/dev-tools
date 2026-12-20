"use client";
import { useState } from "react";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import ResultTable from "../ResultTable";
import ToolPage from "../ToolPage";
import { monoInput } from "../inputStyles";
import { findTool } from "../tools";
import { toolGuides } from "../toolGuides";
import { CASE_LABELS, CASE_STYLES, convertAll } from "./caseConvert";

const { name, description } = findTool("/case-convert");

export default function CaseConvertPage() {
  const [input, setInput] = useState("");
  // 入力から直接計算するので、入力と食い違った古い結果は残らない
  const results = input.trim() ? convertAll(input) : null;
  const multiline = input.includes("\n");

  return (
    <ToolPage
      title={name}
      guide={toolGuides["/case-convert"]}
      description={`${description}。複数行は1行ずつ変換します。入力はブラウザ内で変換され、送信されません。`}
    >
      <Stack spacing={2}>
        <TextField
          multiline
          minRows={4}
          fullWidth
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={
            "変換する名前を入力してください(例: userId、XMLHttpRequest、created_at)\n複数行は1行ずつ変換します"
          }
          slotProps={{ htmlInput: { "aria-label": "変換する名前", spellCheck: false } }}
          sx={monoInput}
        />
        {results && (
          <Paper
            component="section"
            variant="outlined"
            aria-labelledby="case-results-heading"
            sx={{ p: { xs: 2, sm: 2.5 } }}
          >
            <Typography variant="h2" id="case-results-heading" sx={{ mb: 1 }}>
              変換結果
            </Typography>
            <ResultTable
              rows={CASE_STYLES.map((style) => ({
                label: CASE_LABELS[style],
                value: results[style],
                multiline,
              }))}
            />
          </Paper>
        )}
      </Stack>
    </ToolPage>
  );
}
