"use client";
import { useState } from "react";
import Alert from "@mui/material/Alert";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import ResultTable from "../ResultTable";
import ToolPage from "../ToolPage";
import { monoInput } from "../inputStyles";
import { findTool } from "../tools";
import { toolGuides } from "../toolGuides";
import { containsAddress, describeSubnet, parseSubnet } from "./subnet";

const { name, description } = findTool("/subnet");

export default function SubnetPage() {
  const [input, setInput] = useState("");
  const [target, setTarget] = useState("");
  // 入力から直接計算するので、入力と食い違った古い結果は残らない
  const result = input.trim() ? parseSubnet(input) : null;
  const contained = result?.ok && target.trim() ? containsAddress(result.subnet, target) : null;

  return (
    <ToolPage
      title={name}
      guide={toolGuides["/subnet"]}
      description={`${description}。入力したアドレスは送信されません。`}
    >
      <Stack spacing={2}>
        <TextField
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="例: 192.168.10.5/23、192.168.10.5 255.255.254.0、2001:db8::/32"
          slotProps={{
            htmlInput: { "aria-label": "IPアドレスとプレフィックス長", spellCheck: false },
          }}
          sx={monoInput}
        />
        {result && !result.ok && <Alert severity="error">{result.error}</Alert>}
        {result?.ok && (
          <>
            {result.subnet.prefixOmitted && (
              <Alert severity="info">
                プレフィックス長がないので、アドレス1つだけの範囲(/{result.subnet.prefix}
                )として計算しました。範囲を調べるには「/24」のように付けてください。
              </Alert>
            )}
            <Paper
              component="section"
              variant="outlined"
              aria-labelledby="subnet-heading"
              sx={{ p: { xs: 2, sm: 2.5 } }}
            >
              <Typography variant="h2" id="subnet-heading" sx={{ mb: 1 }}>
                計算結果(IPv{result.subnet.address.version})
              </Typography>
              <ResultTable rows={describeSubnet(result.subnet)} />
            </Paper>
            <TextField
              size="small"
              value={target}
              onChange={(e) => setTarget(e.target.value)}
              placeholder="この範囲に含まれるか調べるアドレス"
              slotProps={{
                htmlInput: { "aria-label": "範囲に含まれるか調べるアドレス", spellCheck: false },
              }}
              sx={monoInput}
            />
            {contained && !contained.ok && <Alert severity="error">{contained.error}</Alert>}
            {contained?.ok &&
              (contained.contains ? (
                <Alert severity="success">{target.trim()} はこの範囲に含まれます。</Alert>
              ) : (
                <Alert severity="warning">{target.trim()} はこの範囲に含まれません。</Alert>
              ))}
          </>
        )}
      </Stack>
    </ToolPage>
  );
}
