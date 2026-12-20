import { defineConfig } from "vite";

// next build (output: "export") の out/ を本番と同じ静的ファイルとして配信する
export default defineConfig({
  appType: "mpa",
  build: { outDir: "out" },
  // 姉妹サイトの E2E と重ならないポート(4173: portfolio・life-game-vue、4183: proc-quest、
  // 4193: coin-catching-game)。Playwright は手元では既に動いているサーバーを再利用するため、
  // 同じポートだと別のサイトに対してテストしてしまう(#102)
  preview: {
    port: 4203, // playwright.config.ts の BASE_URL とそろえる
    // 使用中なら別のポートに逃げずに失敗させる
    strictPort: true,
    // localhost が ::1 に解決される環境でも同じアドレスで待ち受ける・接続する
    host: "127.0.0.1",
  },
});
