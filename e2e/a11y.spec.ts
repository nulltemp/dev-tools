import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { tools } from "../src/app/tools";
import { expect, resultBlock, test } from "./fixtures";

// axe-core でページ全体のアクセシビリティの問題(名前のないボタン、コントラスト不足、見出しの順序など)を
// まとめて検出する(#72)。WCAG 2.x の A・AA に当たるルールだけを使う
const WCAG_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

const expectNoViolations = async (page: Page) => {
  const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
  // 失敗したときにどの要素かわかるよう、ルール ID と対象のセレクターだけにまとめて比べる
  const violations = results.violations.map((v) => ({
    id: v.id,
    targets: v.nodes.map((node) => node.target.join(" ")),
  }));
  expect(violations).toEqual([]);
};

// 入力後に結果が出た状態。結果の表示(差分の色、一致箇所の強調など)はツールごとに違うので別に調べる
const resultStates: { name: string; path: string; fill: (page: Page) => Promise<void> }[] = [
  {
    name: "テキスト差分の結果",
    path: "/diff",
    fill: async (page) => {
      await page.getByLabel("変更前のテキスト").fill("host: a\nport: 8080\nold");
      await page.getByLabel("変更後のテキスト").fill("host: a\nport: 8081");
      await expect(resultBlock(page, "差分").getByText("追加 1 行・削除 2 行")).toBeVisible();
    },
  },
  {
    name: "正規表現テスターの一致",
    path: "/regex",
    fill: async (page) => {
      await page.getByLabel("正規表現のパターン").fill("(?<year>\\d{4})-(\\d{2})");
      await page.getByLabel("テスト文字列").fill("from 2026-11 to 2027-01");
      await expect(
        page.getByRole("region", { name: "一致した箇所" }).getByRole("status")
      ).toHaveText("2 件一致");
    },
  },
  {
    name: "ハッシュ生成の結果",
    path: "/hash",
    fill: async (page) => {
      await page.getByLabel("ハッシュを計算するテキスト").fill("abc");
      await expect(resultBlock(page, "SHA-256").locator("pre")).toHaveText(
        "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"
      );
    },
  },
];

test.describe("アクセシビリティ(axe)", () => {
  // テーマは OS の配色設定に従う(colorSchemeSelector: "media")ので、ライト・ダークの両方で調べる
  for (const colorScheme of ["light", "dark"] as const) {
    for (const path of ["/", ...tools.map((tool) => tool.href), "/404.html"]) {
      test(`${path}(${colorScheme})に axe の違反がない`, async ({ page }) => {
        await page.emulateMedia({ colorScheme });
        await page.goto(path);
        await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
        await expectNoViolations(page);
      });
    }

    for (const state of resultStates) {
      test(`${state.name}(${colorScheme})に axe の違反がない`, async ({ page }) => {
        await page.emulateMedia({ colorScheme });
        await page.goto(state.path);
        await state.fill(page);
        await expectNoViolations(page);
      });
    }
  }
});
