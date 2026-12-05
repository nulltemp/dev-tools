import ArrowDownwardIcon from "@mui/icons-material/ArrowDownward";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import EditNoteIcon from "@mui/icons-material/EditNote";
import LockOutlinedIcon from "@mui/icons-material/LockOutlined";
import TaskAltIcon from "@mui/icons-material/TaskAlt";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import type { ToolGuide } from "./toolGuides";

// ツールページ共通の外枠。見出しと説明文はナビと同じ tools.ts の内容を使う。
// guide(toolGuides.ts)を渡すと、ツールの下に使い方と用語の解説を出す
export default function ToolPage({
  title,
  description,
  guide,
  children,
}: {
  title: string;
  description?: React.ReactNode;
  guide?: ToolGuide;
  children: React.ReactNode;
}) {
  return (
    <Box sx={{ maxWidth: 960, mx: "auto" }}>
      <Box component="header" sx={{ mb: 3 }}>
        <Typography variant="h1">{title}</Typography>
        {description && (
          <Typography sx={{ color: "text.secondary", mt: 0.5 }}>
            {description}
          </Typography>
        )}
      </Box>
      {children}
      {guide && <Guide guide={guide} />}
    </Box>
  );
}

// 文章が続くと読みづらいため、流れ図・番号付きの手順・用語のカードに分けて見せる(#99)
function Guide({ guide }: { guide: ToolGuide }) {
  return (
    <Box
      component="aside"
      aria-label="使い方と用語の解説"
      sx={{ mt: 5, pt: 3, borderTop: 1, borderColor: "divider" }}
    >
      <Typography variant="h2">使い方</Typography>
      <Flow input={guide.flow.input} output={guide.flow.output} />
      <Steps steps={guide.usage} />
      <Typography variant="h2" sx={{ mt: 4 }}>
        用語の解説
      </Typography>
      <Terms terms={guide.terms} />
    </Box>
  );
}

// 入力 → ブラウザ内で処理 → 出力 の流れ図。矢印は飾りなので読み上げない
function Flow({ input, output }: ToolGuide["flow"]) {
  const items = [
    { label: "入力", text: input, icon: EditNoteIcon },
    { label: "処理", text: "ブラウザ内で処理(送信しない)", icon: LockOutlinedIcon },
    { label: "出力", text: output, icon: TaskAltIcon },
  ];
  return (
    <Box
      component="ol"
      aria-label="処理の流れ"
      sx={{
        listStyle: "none",
        p: 0,
        mt: 1.5,
        mb: 2.5,
        display: "flex",
        flexDirection: { xs: "column", sm: "row" },
        alignItems: "stretch",
        gap: 1,
      }}
    >
      {items.map(({ label, text, icon: Icon }, i) => (
        <Box
          component="li"
          key={label}
          sx={{
            display: "flex",
            flexDirection: { xs: "column", sm: "row" },
            alignItems: "center",
            gap: 1,
            flex: 1,
            minWidth: 0,
          }}
        >
          <Box
            sx={{
              display: "flex",
              alignItems: "center",
              gap: 1.25,
              width: "100%",
              height: "100%",
              px: 1.5,
              py: 1.25,
              border: 1,
              borderColor: "divider",
              borderRadius: 1,
              bgcolor: "background.paper",
            }}
          >
            <Icon aria-hidden sx={{ color: "primary.main", flexShrink: 0 }} />
            <Box sx={{ minWidth: 0 }}>
              <Typography
                variant="caption"
                component="div"
                sx={{ color: "text.secondary", lineHeight: 1.4 }}
              >
                {label}
              </Typography>
              <Typography variant="body2" sx={{ fontWeight: 700 }}>
                {text}
              </Typography>
            </Box>
          </Box>
          {i < items.length - 1 && (
            <Box aria-hidden sx={{ display: "flex", color: "text.secondary" }}>
              <ArrowForwardIcon sx={{ display: { xs: "none", sm: "block" } }} />
              <ArrowDownwardIcon sx={{ display: { xs: "block", sm: "none" } }} />
            </Box>
          )}
        </Box>
      ))}
    </Box>
  );
}

// 番号付きの手順。番号の丸は見た目だけで、順番は <ol> が伝える
function Steps({ steps }: { steps: ToolGuide["usage"] }) {
  return (
    <Box component="ol" sx={{ listStyle: "none", p: 0, m: 0 }}>
      {steps.map(({ title, text }, i) => (
        <Box
          component="li"
          key={title}
          sx={{
            display: "flex",
            gap: 1.5,
            position: "relative",
            pb: i < steps.length - 1 ? 2 : 0,
            // 番号どうしを縦線でつなぐ
            "&:not(:last-of-type)::before": {
              content: '""',
              position: "absolute",
              left: 13,
              top: 30,
              bottom: 2,
              borderLeft: 2,
              borderColor: "divider",
            },
          }}
        >
          <Box
            aria-hidden
            sx={{
              flexShrink: 0,
              width: 28,
              height: 28,
              borderRadius: "50%",
              bgcolor: "primary.main",
              color: "primary.contrastText",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: "0.875rem",
              fontWeight: 700,
            }}
          >
            {i + 1}
          </Box>
          <Box sx={{ minWidth: 0, pt: 0.25 }}>
            <Typography variant="body2" sx={{ fontWeight: 700, lineHeight: 1.6 }}>
              {title}
            </Typography>
            <Typography variant="body2" sx={{ color: "text.secondary", mt: 0.25 }}>
              {text}
            </Typography>
          </Box>
        </Box>
      ))}
    </Box>
  );
}

// 用語ごとのカード。<dl> の中で <div> が <dt>・<dd> をまとめる
function Terms({ terms }: { terms: ToolGuide["terms"] }) {
  return (
    <Box
      component="dl"
      sx={{
        mt: 1.5,
        mb: 0,
        display: "grid",
        gridTemplateColumns: { xs: "1fr", md: "repeat(2, 1fr)" },
        gap: 1.5,
      }}
    >
      {terms.map(({ term, text }) => (
        <Box
          key={term}
          sx={{
            p: 2,
            border: 1,
            borderColor: "divider",
            borderLeft: 4,
            borderLeftColor: "primary.main",
            borderRadius: 1,
            bgcolor: "background.paper",
          }}
        >
          <Typography component="dt" variant="body2" sx={{ fontWeight: 700, mb: 0.5 }}>
            {term}
          </Typography>
          <Typography component="dd" variant="body2" sx={{ m: 0, color: "text.secondary" }}>
            {text}
          </Typography>
        </Box>
      ))}
    </Box>
  );
}
