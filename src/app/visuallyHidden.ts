// 画面には出さず、読み上げだけされるようにする sx(@mui/utils の visuallyHidden と同じ値。
// @mui/utils は直接の依存ではないので、ここに書いている)
export const visuallyHidden = {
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
