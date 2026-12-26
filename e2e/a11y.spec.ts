import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { PRIVACY_POLICY_PATH, tools } from "../src/app/tools";
import { definition, errorAlert, expect, resultBlock, test } from "./fixtures";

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
  {
    // エラーの Alert(ダークテーマの文字色を含む)。各ツールで同じ Alert を使うので代表して調べる
    name: "JSON整形のエラー",
    path: "/json-formatter",
    fill: async (page) => {
      await page.getByLabel("整形するJSON").fill('{"a":1');
      await page.getByRole("button", { name: "整形" }).click();
      await expect(errorAlert(page)).toBeVisible();
    },
  },
  {
    // EncodeDecodeTool のエラー(base64・url-encode・html-escape で共通)
    name: "URLエンコード・デコードのエラー",
    path: "/url-encode",
    fill: async (page) => {
      await page.getByRole("button", { name: "デコード", exact: true }).click();
      await page.getByLabel("デコードするテキスト").fill("100%");
      await expect(errorAlert(page)).toContainText("4文字目");
    },
  },
  {
    // EncodeDecodeTool の notice(結果の上の info の Alert)
    name: "Base64の BOM の通知",
    path: "/base64",
    fill: async (page) => {
      await page.getByRole("button", { name: "デコード", exact: true }).click();
      await page.getByLabel("デコードするテキスト").fill("77u/aGk=");
      await expect(page.locator(".MuiAlert-colorInfo")).toContainText("BOM(EF BB BF)があります");
    },
  },
  {
    // EncodeDecodeTool の severity: "info" の結果と、Shift_JIS の読み・16進ダンプ
    name: "Base64の Shift_JIS の読み",
    path: "/base64",
    fill: async (page) => {
      await page.getByRole("button", { name: "デコード", exact: true }).click();
      await page.getByLabel("デコードするテキスト").fill("k/qWe4zq");
      await expect(resultBlock(page, "Shift_JISとして読んだ結果").locator("pre")).toHaveText(
        "日本語"
      );
      await expect(resultBlock(page, "16進ダンプ")).toBeVisible();
    },
  },
  {
    // BinaryResult の画像のプレビュー・16進ダンプ・保存ボタン(1×1 の PNG)
    name: "Base64のバイナリ(画像)の結果",
    path: "/base64",
    fill: async (page) => {
      await page.getByRole("button", { name: "デコード", exact: true }).click();
      await page
        .getByLabel("デコードするテキスト")
        .fill(
          "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=="
        );
      await expect(page.getByRole("img", { name: "デコードした画像のプレビュー" })).toBeVisible();
      await expect(page.getByRole("button", { name: /ファイルとして保存/ })).toBeVisible();
    },
  },
  {
    // ビット幅の選択と、符号付き・符号なしの10進数を含む結果
    name: "進数変換の2の補数",
    path: "/base-convert",
    fill: async (page) => {
      await page.getByRole("button", { name: "32ビット" }).click();
      await page.getByLabel("10進数の値").fill("-2");
      await expect(definition(page, "16進数")).toHaveText("fffffffe");
    },
  },
  {
    name: "JWTデコーダーの結果",
    path: "/jwt-decoder",
    fill: async (page) => {
      await page
        .getByLabel("デコードするJWT")
        .fill(
          "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwiaWF0IjoxNTE2MjM5MDIyLCJleHAiOjE1MTYyMzkwMjJ9.sig"
        );
      await page.getByRole("button", { name: "デコード" }).click();
      await expect(resultBlock(page, "ペイロード")).toContainText("期限切れ");
    },
  },
  {
    name: "カラーコード変換の結果",
    path: "/color",
    fill: async (page) => {
      // 色名の行も出る色
      await page.getByLabel("変換するカラーコード").fill("rebeccapurple");
      await expect(definition(page, "HEX")).toHaveText("#663399");
      await expect(definition(page, "色名")).toHaveText("rebeccapurple");
      // 合格と不合格の両方が出る組み合わせ(4.47:1)。利用者が選んだ色で描くサンプル文字は
      // aria-hidden なので axe のコントラストの検査の対象外で、除外しなくても違反にならない
      await page.getByLabel("文字色", { exact: true }).fill("#777777");
      await page.getByLabel("背景色", { exact: true }).fill("#ffffff");
      await expect(definition(page, "AA 通常の文字(4.5:1以上)")).toHaveText("不合格");
    },
  },
  {
    name: "cron式の解説の結果",
    path: "/cron",
    fill: async (page) => {
      await page.getByLabel("cron式(分 時 日 月 曜日)").fill("*/15 9-18 * * 1-5");
      await expect(
        page.getByRole("list", { name: "次の実行日時" }).getByRole("listitem")
      ).toHaveCount(10);
    },
  },
  {
    name: "サブネット計算の結果",
    path: "/subnet",
    fill: async (page) => {
      await page.getByLabel("IPアドレスとプレフィックス長").fill("192.168.10.5");
      await page.getByLabel("範囲に含まれるか調べるアドレス").fill("192.168.10.6");
      await expect(page.getByText("この範囲に含まれません")).toBeVisible();
    },
  },
  {
    name: "URL解析の結果",
    path: "/url-parse",
    fill: async (page) => {
      await page
        .getByLabel("解析するURL")
        .fill("https://example.com:8080/path?q=%E3%81%82&a=1#top");
      await expect(page.getByRole("table", { name: /クエリパラメーター/ })).toBeVisible();
    },
  },
  {
    name: "命名規則の変換の結果",
    path: "/case-convert",
    fill: async (page) => {
      await page.getByLabel("変換する名前").fill("userId\ncreated_at");
      await expect(page.getByRole("heading", { name: "変換結果" })).toBeVisible();
    },
  },
  {
    name: "UUID生成の結果",
    path: "/uuid",
    fill: async (page) => {
      await page.getByLabel("個数").fill("3");
      await page.getByRole("button", { name: "生成", exact: true }).click();
      await expect(resultBlock(page, /生成結果/)).toBeVisible();
    },
  },
  {
    name: "UUIDの解析結果",
    path: "/uuid",
    fill: async (page) => {
      await page.getByLabel("解析するUUID").fill("017f22e2-79b0-7cc3-98c4-dc0c0c07398f");
      await expect(definition(page, "Unixミリ秒")).toHaveText("1645557742000");
    },
  },
  {
    name: "和暦・西暦変換の結果と警告",
    path: "/wareki",
    fill: async (page) => {
      await page.getByLabel("変換する西暦").fill("2019");
      await page.getByLabel("変換する和暦").fill("平成31年5月1日");
      await expect(page.locator(".MuiAlert-colorWarning")).toBeVisible();
      await expect(definition(page, "和暦(5月1日から)")).toHaveText("令和元年");
    },
  },
  {
    name: "和暦・西暦変換の年月の結果と警告",
    path: "/wareki",
    fill: async (page) => {
      await page.getByLabel("変換する西暦").fill("1989年1月");
      await page.getByLabel("変換する和暦").fill("令和元年4月");
      await expect(page.locator(".MuiAlert-colorWarning")).toBeVisible();
      await expect(definition(page, "和暦(1月8日から)")).toHaveText("平成元年1月");
    },
  },
  {
    // 文字の一覧の表(見えない文字の枠)・見えない文字の警告・正規化の説明と結果
    name: "Unicode文字の解析・正規化の結果",
    path: "/unicode",
    fill: async (page) => {
      await page.getByLabel("解析するテキスト").fill("ｶﾞか\u3099\u200b\ufeff😀");
      await expect(page.getByRole("table", { name: "文字の一覧" })).toBeVisible();
      await expect(page.locator(".MuiAlert-colorWarning")).toBeVisible();
      await expect(resultBlock(page, "NFKC(入力と異なる)")).toBeVisible();
    },
  },
  {
    name: "パスワード生成の結果",
    path: "/password",
    fill: async (page) => {
      await page.getByRole("button", { name: "生成", exact: true }).click();
      await expect(resultBlock(page, /生成結果/)).toBeVisible();
    },
  },
];

test.describe("アクセシビリティ(axe)", () => {
  // テーマは OS の配色設定に従う(colorSchemeSelector: "media")ので、ライト・ダークの両方で調べる
  for (const colorScheme of ["light", "dark"] as const) {
    for (const path of ["/", ...tools.map((tool) => tool.href), PRIVACY_POLICY_PATH, "/404.html"]) {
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
