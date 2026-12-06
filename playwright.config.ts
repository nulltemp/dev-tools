import { defineConfig, devices } from "@playwright/test";

// npm run start(vite.preview.config.mts の preview)が待ち受けるアドレス。変えるときは両方そろえる。
// 姉妹サイトの E2E(4173・4183・4193)と重ならないポートにしている(#102)
const BASE_URL = "http://127.0.0.1:4203";

// 本番と同じ静的エクスポート(out/)を配信して確かめる。先に npm run build が必要
export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: BASE_URL,
    // 日時の表示を環境によらず一定にする
    locale: "ja-JP",
    timezoneId: "Asia/Tokyo",
    trace: process.env.CI ? "retain-on-failure" : "off",
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["Pixel 7"] } },
  ],
  webServer: {
    command: "npm run start",
    url: BASE_URL,
    reuseExistingServer: !process.env.CI,
  },
});
