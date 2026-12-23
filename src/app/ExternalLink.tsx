import Box from "@mui/material/Box";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import { visuallyHidden } from "./visuallyHidden";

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
