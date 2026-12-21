"use client";
import { useState } from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import CodeBlock from "../CodeBlock";
import { monoInput } from "../inputStyles";
import ResultTable from "../ResultTable";
import ToolPage from "../ToolPage";
import { findTool } from "../tools";
import { toolGuides } from "../toolGuides";
import { analyze, MAX_CHARS, normalizeAll, type CharInfo } from "./unicode";

const { name, description } = findTool("/unicode");

const mono = { fontFamily: "var(--font-mono)" } as const;

function CharCell({ info }: { info: CharInfo }) {
  if (info.special) {
    // 見えない文字は記号・略称を枠で囲み、普通の文字と区別する
    return (
      <Box
        component="span"
        sx={{
          ...mono,
          display: "inline-block",
          px: 0.5,
          border: 1,
          borderStyle: "dashed",
          borderColor: "text.secondary",
          borderRadius: 0.5,
          fontSize: "0.8125rem",
          whiteSpace: "nowrap",
        }}
      >
        {info.special.symbol}
      </Box>
    );
  }
  return (
    <Box component="span" sx={{ fontSize: "1.25rem" }}>
      {info.char}
    </Box>
  );
}

export default function UnicodePage() {
  const [input, setInput] = useState("");

  // 入力が変わるたびに解析し直すので、古い結果は残らない
  const analysis = input ? analyze(input) : null;
  const normalization = input ? normalizeAll(input) : null;
  const sameForms = normalization?.results.filter((r) => r.same).map((r) => r.form) ?? [];

  return (
    <ToolPage
      title={name}
      guide={toolGuides["/unicode"]}
      description={`${description}。入力はブラウザ内で処理され、送信されません。`}
    >
      <Stack spacing={2}>
        <TextField
          multiline
          minRows={4}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="解析するテキストを入力してください(例: が・ｶﾞ・😀・ゼロ幅スペースを含む文字列)"
          slotProps={{ htmlInput: { "aria-label": "解析するテキスト" } }}
          sx={monoInput}
        />
        {analysis && normalization && (
          <>
            <ResultTable
              rows={[
                {
                  label: "文字数(コードポイント)",
                  value: analysis.codePointCount.toLocaleString(),
                  copyable: false,
                },
                {
                  label: "UTF-16 のコード単位数",
                  value: analysis.utf16Length.toLocaleString(),
                  copyable: false,
                },
                {
                  label: "UTF-8 のバイト数",
                  value: analysis.utf8Bytes.toLocaleString(),
                  copyable: false,
                },
              ]}
            />
            {analysis.notableCount > 0 && (
              <Alert severity="warning">
                見えない文字・注意が必要な文字が {analysis.notableCount.toLocaleString()}{" "}
                個含まれます:{" "}
                {analysis.notable
                  .map((n) => `${n.label} ${n.count.toLocaleString()} 個`)
                  .join("、")}
              </Alert>
            )}
            <Paper component="section" variant="outlined" aria-labelledby="char-table-title">
              <Box sx={{ px: 2, py: 1, borderBottom: 1, borderColor: "divider" }}>
                <Typography id="char-table-title" variant="h2" sx={{ fontSize: "1rem" }}>
                  文字の一覧
                </Typography>
                {analysis.truncated && (
                  <Typography variant="body2" sx={{ color: "text.secondary" }}>
                    先頭の {MAX_CHARS.toLocaleString()} 文字だけを表示しています(全{" "}
                    {analysis.codePointCount.toLocaleString()} 文字)
                  </Typography>
                )}
              </Box>
              {/* スクロールする領域はキーボードでも動かせるよう tabIndex を付ける */}
              <TableContainer tabIndex={0} sx={{ maxHeight: 480 }}>
                <Table size="small" stickyHeader aria-labelledby="char-table-title">
                  <TableHead>
                    <TableRow>
                      <TableCell>#</TableCell>
                      <TableCell>文字</TableCell>
                      <TableCell>コードポイント</TableCell>
                      <TableCell>UTF-8</TableCell>
                      <TableCell>UTF-16</TableCell>
                      <TableCell>説明</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {analysis.chars.map((info, i) => (
                      <TableRow key={i}>
                        <TableCell sx={{ color: "text.secondary" }}>{i + 1}</TableCell>
                        <TableCell>
                          <CharCell info={info} />
                        </TableCell>
                        <TableCell sx={{ ...mono, whiteSpace: "nowrap" }}>{info.hex}</TableCell>
                        <TableCell sx={{ ...mono, whiteSpace: "nowrap" }}>
                          {info.utf8 ?? "(なし)"}
                        </TableCell>
                        <TableCell sx={{ ...mono, whiteSpace: "nowrap" }}>{info.utf16}</TableCell>
                        <TableCell>{info.special?.name ?? ""}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            </Paper>
            <Typography variant="h2" sx={{ fontSize: "1.125rem", pt: 1 }}>
              Unicode 正規化
            </Typography>
            <Typography>
              {sameForms.length > 0
                ? `入力は ${sameForms.join("・")} で正規化済みです(正規化しても変わりません)。`
                : "入力は NFC・NFD・NFKC・NFKD のどれで正規化しても変わります。"}
            </Typography>
            {normalization.nfcReasons.map((reason) => (
              <Alert key={reason} severity="info">
                {reason}
              </Alert>
            ))}
            {normalization.compatChars.length > 0 && (
              <Alert severity="info">
                NFKC・NFKD
                で別の文字に変わる互換文字(全角英数字・半角カタカナ・丸数字など)が含まれます:{" "}
                {normalization.compatChars.join(" ")}
              </Alert>
            )}
            {normalization.results.map((r) => (
              <CodeBlock
                key={r.form}
                title={`${r.form}(${r.same ? "入力と同じ" : "入力と異なる"})`}
                text={r.text}
                copyLabel={`${r.form} の結果をコピー`}
              />
            ))}
          </>
        )}
      </Stack>
    </ToolPage>
  );
}
