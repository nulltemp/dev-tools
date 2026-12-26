"use client";
import { Fragment, useEffect, useId, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import AppBar from "@mui/material/AppBar";
import Box from "@mui/material/Box";
import Divider from "@mui/material/Divider";
import Drawer from "@mui/material/Drawer";
import IconButton from "@mui/material/IconButton";
import List from "@mui/material/List";
import ListItemButton from "@mui/material/ListItemButton";
import ListItemText from "@mui/material/ListItemText";
import Toolbar from "@mui/material/Toolbar";
import Typography from "@mui/material/Typography";
import { useTheme } from "@mui/material/styles";
import MenuIcon from "@mui/icons-material/Menu";
import ExternalLink from "./ExternalLink";
import { GITHUB_URL, KOFI_URL, PRIVACY_POLICY_PATH, SITE_NAME, toolsByCategory } from "./tools";

const DRAWER_WIDTH = 240;

// ページの <h1> より前に見出しが来ないよう、サイト名は見出しにしない
function SiteName({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <Typography
      component={Link}
      href="/"
      onClick={onNavigate}
      sx={{
        fontWeight: 700,
        fontSize: "1.0625rem",
        color: "inherit",
        textDecoration: "none",
      }}
    >
      {SITE_NAME}
    </Typography>
  );
}

function DrawerContent({ onNavigate }: { onNavigate?: () => void }) {
  // 現在地の判定(aria-current)に usePathname が必要なため、クライアントコンポーネントにしている
  const pathname = usePathname();
  // ドロワーは狭い画面用と広い画面用の2つがあるので、分類の見出しの id が重ならないようにする
  const id = useId();

  return (
    <Box sx={{ display: "flex", flexDirection: "column", height: "100%" }}>
      <Toolbar>
        <SiteName onNavigate={onNavigate} />
      </Toolbar>
      <Divider />
      <Box component="nav" aria-label="ツール" sx={{ flex: 1, overflowY: "auto" }}>
        {toolsByCategory.map((category) => (
          <Fragment key={category.id}>
            {/* ページの <h1> より前に見出しが来ないよう、見出し(h2 など)にはせず、リストの名前にする */}
            <Typography
              id={`${id}-${category.id}`}
              sx={{
                px: 3,
                pt: 1.5,
                pb: 0.5,
                fontSize: "0.8125rem",
                fontWeight: 700,
                color: "text.secondary",
              }}
            >
              {category.name}
            </Typography>
            <List aria-labelledby={`${id}-${category.id}`} sx={{ px: 1, pt: 0 }}>
              {category.tools.map((tool) => {
                const current = pathname === tool.href;
                return (
                  <li key={tool.href}>
                    <ListItemButton
                      component={Link}
                      href={tool.href}
                      selected={current}
                      aria-current={current ? "page" : undefined}
                      onClick={onNavigate}
                      sx={{
                        borderRadius: 1,
                        mb: 0.5,
                        "&.Mui-selected": { color: "primary.main" },
                      }}
                    >
                      <ListItemText
                        primary={tool.name}
                        slotProps={{
                          primary: {
                            sx: { fontSize: "0.9375rem", fontWeight: current ? 700 : 400 },
                          },
                        }}
                      />
                    </ListItemButton>
                  </li>
                );
              })}
            </List>
          </Fragment>
        ))}
      </Box>
      <Divider />
      <Box
        component="footer"
        sx={{
          p: 2,
          display: "flex",
          flexDirection: "column",
          fontSize: "0.8125rem",
          // 文字の高さだけだとリンクが小さく近すぎるので、押せる範囲を高さ 24px 以上にする(WCAG 2.5.8)
          "& a": {
            color: "text.secondary",
            textDecoration: "none",
            minHeight: 24,
            display: "inline-flex",
            alignItems: "center",
            alignSelf: "flex-start",
          },
          "& a:hover": { color: "primary.main", textDecoration: "underline" },
        }}
      >
        <ExternalLink href={KOFI_URL}>Ko-fiで支援する</ExternalLink>
        <ExternalLink href={GITHUB_URL}>GitHub（ソースコード）</ExternalLink>
        <a href={PRIVACY_POLICY_PATH}>プライバシーポリシー</a>
      </Box>
    </Box>
  );
}

// 広い画面では左に固定のサイドバー、狭い画面では上部のバーとメニューボタンで開くドロワーにする
export default function AppShell({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  const desktopQuery = useTheme().breakpoints.up("md").replace("@media ", "");

  // メニューを開いたまま幅が md 以上になる(画面を横に回すなど)と、ドロワーは display: none で見えなくなるが、
  // 開いたままの Modal がスクロールを止め、本文を aria-hidden にし続けるので、閉じる(#142)
  useEffect(() => {
    const desktop = window.matchMedia(desktopQuery);
    const closeOnDesktop = () => {
      if (desktop.matches) setOpen(false);
    };
    desktop.addEventListener("change", closeOnDesktop);
    return () => desktop.removeEventListener("change", closeOnDesktop);
  }, [desktopQuery]);

  return (
    <Box sx={{ display: "flex", minHeight: "100vh" }}>
      {/* キーボード操作でナビを毎回たどらずに済むよう、最初の Tab で本文へ飛べるようにする(WCAG 2.4.1)。
          普段は画面外に置き、フォーカスされたときだけ表示する */}
      <Box
        component="a"
        href="#main"
        sx={{
          position: "absolute",
          left: 8,
          top: 8,
          zIndex: "tooltip",
          px: 2,
          py: 1,
          borderRadius: 1,
          bgcolor: "background.paper",
          color: "primary.main",
          boxShadow: 3,
          fontWeight: 700,
          transform: "translateY(-200%)",
          "&:focus": { transform: "none" },
        }}
      >
        本文へスキップ
      </Box>
      <AppBar
        position="fixed"
        color="inherit"
        elevation={0}
        sx={{
          display: { md: "none" },
          borderBottom: 1,
          borderColor: "divider",
          bgcolor: "background.paper",
        }}
      >
        <Toolbar>
          <IconButton
            edge="start"
            onClick={() => setOpen(true)}
            aria-label="メニューを開く"
            aria-expanded={open}
            sx={{ mr: 1 }}
          >
            <MenuIcon />
          </IconButton>
          <SiteName />
        </Toolbar>
      </AppBar>

      <Drawer
        variant="temporary"
        open={open}
        onClose={close}
        ModalProps={{ keepMounted: true }}
        sx={{
          display: { xs: "block", md: "none" },
          "& .MuiDrawer-paper": { width: DRAWER_WIDTH },
        }}
      >
        <DrawerContent onNavigate={close} />
      </Drawer>
      <Drawer
        variant="permanent"
        sx={{
          display: { xs: "none", md: "block" },
          width: DRAWER_WIDTH,
          flexShrink: 0,
          "& .MuiDrawer-paper": { width: DRAWER_WIDTH, boxSizing: "border-box" },
        }}
      >
        <DrawerContent />
      </Drawer>

      <Box
        component="main"
        id="main"
        tabIndex={-1}
        sx={{
          flex: 1,
          minWidth: 0,
          outline: "none",
          px: { xs: 2, sm: 3, md: 5 },
          py: { xs: 3, md: 5 },
        }}
      >
        {/* 狭い画面で固定の AppBar に隠れないよう、その高さぶん空ける */}
        <Toolbar sx={{ display: { md: "none" } }} />
        {children}
      </Box>
    </Box>
  );
}
