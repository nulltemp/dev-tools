"use client";
import { useState } from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import CopyButton from "../CopyButton";
import ResultTable from "../ResultTable";
import ToolPage from "../ToolPage";
import { monoInput } from "../inputStyles";
import { findTool } from "../tools";
import { toolGuides } from "../toolGuides";
import { parseUrl, type QueryParam } from "./urlParse";

const { name, description } = findTool("/url-parse");

// 画面には出さず、読み上げだけされるようにする(ExternalLink.tsx と同じ値)
const visuallyHidden = {
  border: 0,
  clipPath: "inset(50%)",
  height: "1px",
  margin: "-1px",
  overflow: "hidden",
  padding: 0,
  position: "absolute",
  whiteSpace: "nowrap",
  width: "1px",
} as const;

const cellSx = {
  py: 1,
  px: 1,
  borderBottom: 1,
  borderColor: "divider",
  textAlign: "left",
  verticalAlign: "top",
  overflowWrap: "anywhere",
} as const;

function QueryParamTable({ params }: { params: QueryParam[] }) {
  return (
    <Box
      component="table"
      aria-labelledby="url-params-heading"
      sx={{ width: "100%", tableLayout: "fixed", borderCollapse: "collapse", fontSize: "0.875rem" }}
    >
      <thead>
        <tr>
          <Box
            component="th"
            scope="col"
            sx={{ ...cellSx, width: "35%", color: "text.secondary" }}
          >
            名前
          </Box>
          <Box component="th" scope="col" sx={{ ...cellSx, color: "text.secondary" }}>
            値(デコード後)
          </Box>
          <Box component="th" scope="col" sx={{ ...cellSx, width: 48 }}>
            <Box component="span" sx={visuallyHidden}>
              コピー
            </Box>
          </Box>
        </tr>
      </thead>
      <tbody>
        {params.map((param, i) => (
          <tr key={i}>
            <Box component="td" sx={{ ...cellSx, fontFamily: "var(--font-mono)" }}>
              {param.name}
            </Box>
            <Box component="td" sx={{ ...cellSx, fontFamily: "var(--font-mono)" }}>
              {param.value}
            </Box>
            <Box component="td" sx={{ ...cellSx, py: 0.5 }}>
              <CopyButton text={param.value} label={`${param.name}の値をコピー`} />
            </Box>
          </tr>
        ))}
      </tbody>
    </Box>
  );
}

export default function UrlParsePage() {
  const [input, setInput] = useState("");
  // 入力から直接計算するので、入力と食い違った古い結果は残らない
  const result = input.trim() ? parseUrl(input) : null;

  return (
    <ToolPage
      title={name}
      guide={toolGuides["/url-parse"]}
      description={`${description}。ブラウザ標準の URL で解析し、入力したURLは送信されません。`}
    >
      <Stack spacing={2}>
        <TextField
          multiline
          minRows={3}
          fullWidth
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="例: https://example.com:8080/path?q=%E3%81%82&page=2#section"
          slotProps={{ htmlInput: { "aria-label": "解析するURL", spellCheck: false } }}
          sx={monoInput}
        />
        {result && !result.ok && <Alert severity="error">{result.error}</Alert>}
        {result?.ok && (
          <>
            <Paper
              component="section"
              variant="outlined"
              aria-labelledby="url-parts-heading"
              sx={{ p: { xs: 2, sm: 2.5 } }}
            >
              <Typography variant="h2" id="url-parts-heading" sx={{ mb: 1 }}>
                URLの構成
              </Typography>
              <ResultTable rows={result.url.parts} />
            </Paper>
            {result.url.params.length > 0 && (
              <Paper
                component="section"
                variant="outlined"
                aria-labelledby="url-params-heading"
                sx={{ p: { xs: 2, sm: 2.5 } }}
              >
                <Typography variant="h2" id="url-params-heading" sx={{ mb: 1 }}>
                  クエリパラメーター({result.url.params.length}件)
                </Typography>
                <QueryParamTable params={result.url.params} />
              </Paper>
            )}
          </>
        )}
      </Stack>
    </ToolPage>
  );
}
