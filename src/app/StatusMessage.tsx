"use client";
import { useCallback, useState } from "react";
import Box from "@mui/material/Box";
import { visuallyHidden } from "./visuallyHidden";

type Status = { id: number; text: string };

// ボタンで結果を出すツールで、結果が出たことをスクリーンリーダーに伝える(WCAG 4.1.3、#138)。
// announce("") で消す。同じ文でも読み上げられるよう、announce のたびに id を変えて中身の要素を作り直す
export function useStatusMessage() {
  const [status, setStatus] = useState<Status>({ id: 0, text: "" });
  const announce = useCallback(
    (text: string) => setStatus((prev) => ({ id: prev.id + 1, text })),
    []
  );
  return [status, announce] as const;
}

// 読み上げ専用の領域。中身より先に DOM にないと読み上げられないことが多いので、常に置いておく
export default function StatusMessage({ status }: { status: Status }) {
  return (
    <Box role="status" sx={visuallyHidden}>
      {status.text && <span key={status.id}>{status.text}</span>}
    </Box>
  );
}
