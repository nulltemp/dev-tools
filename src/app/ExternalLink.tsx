import Box from "@mui/material/Box";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";

// 画面には出さず、読み上げだけされるようにする(@mui/utils の visuallyHidden と同じ値。
// @mui/utils は直接の依存ではないので、ここに書いている)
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

// 新しいタブで開く外部リンク。開く前にそのことが分かるよう、アイコン(読み上げなし)と
// 読み上げ専用の「（新しいタブで開きます）」を付ける(WCAG G201、#83)
export default function ExternalLink({
  href,
  children,
}: {
  href: string;
  children: React.ReactNode;
}) {
  return (
    <a href={href} target="_blank" rel="noopener">
      {children}
      <OpenInNewIcon aria-hidden sx={{ fontSize: "1em", ml: 0.5 }} />
      <Box component="span" sx={visuallyHidden}>
        （新しいタブで開きます）
      </Box>
    </a>
  );
}
