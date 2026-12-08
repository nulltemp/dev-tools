import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import CopyButton from "./CopyButton";

export interface ResultRow {
  label: string;
  value: string;
  // 省略時はコピーボタンを付ける
  copyable?: boolean;
  // 値の改行を表示に残す(複数行の結果)
  multiline?: boolean;
}

// 項目名と値を並べた結果(<dl>)。狭い画面では項目名を上の行に、値とコピーボタンを下の行に並べる
export default function ResultTable({ rows }: { rows: ResultRow[] }) {
  return (
    <Box component="dl" sx={{ m: 0 }}>
      {rows.map((row) => (
        <Box
          key={row.label}
          sx={{
            display: "grid",
            gridTemplateColumns: { xs: "1fr auto", sm: "minmax(8rem, max-content) 1fr auto" },
            alignItems: "center",
            columnGap: 2,
            rowGap: 0.25,
            py: 1,
            borderBottom: 1,
            borderColor: "divider",
            "&:last-of-type": { borderBottom: 0 },
          }}
        >
          <Typography
            component="dt"
            variant="body2"
            sx={{ color: "text.secondary", gridColumn: { xs: "1 / -1", sm: "auto" } }}
          >
            {row.label}
          </Typography>
          <Box
            component="dd"
            sx={{
              m: 0,
              fontFamily: "var(--font-mono)",
              fontSize: "0.875rem",
              overflowWrap: "anywhere",
              minWidth: 0,
              whiteSpace: row.multiline ? "pre-wrap" : undefined,
            }}
          >
            {row.value}
          </Box>
          <Box component="dd" sx={{ m: 0, minHeight: 30, display: "flex", alignItems: "center" }}>
            {row.copyable !== false && (
              <CopyButton text={row.value} label={`${row.label}をコピー`} />
            )}
          </Box>
        </Box>
      ))}
    </Box>
  );
}
