import type { Page } from "@playwright/test";
import {
  GITHUB_URL,
  PRIVACY_POLICY_PATH,
  SITE_URL,
  tools,
  toolsByCategory,
} from "../src/app/tools";
import { expect, isMobile, openNav, test } from "./fixtures";

const pages = [
  { href: "/", name: "デベロッパーツール" },
  ...tools,
  { href: PRIVACY_POLICY_PATH, name: "プライバシーポリシー" },
];

test.describe("サイト全体", () => {
  test("ホームに全ツールのカードがあり、開くとツールのページに移る", async ({ page }) => {
    await page.goto("/");
    for (const tool of tools) {
      await expect(page.getByRole("link", { name: new RegExp(tool.name) }).last()).toHaveAttribute(
        "href",
        tool.href
      );
    }

    const tool = tools[1];
    await page
      .getByRole("main")
      .getByRole("link", { name: new RegExp(tool.name) })
      .click();
    await expect(page).toHaveURL(tool.href);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(tool.name);
  });

  test("ホームとナビで、ツールが分類の見出しごとに並ぶ", async ({ page }) => {
    await page.goto("/");
    const main = page.getByRole("main");
    await expect(main.getByRole("heading", { level: 2 })).toHaveText(
      toolsByCategory.map((category) => category.name)
    );
    for (const category of toolsByCategory) {
      await expect(
        main.getByRole("region", { name: category.name }).getByRole("heading", { level: 3 })
      ).toHaveText(category.tools.map((tool) => tool.name));
    }

    const nav = await openNav(page);
    for (const category of toolsByCategory) {
      await expect(nav.getByRole("list", { name: category.name }).getByRole("link")).toHaveText(
        category.tools.map((tool) => tool.name)
      );
    }
  });

  test("ナビから各ツールに移動でき、現在のページが示される", async ({ page }) => {
    await page.goto("/");
    for (const tool of tools) {
      const nav = await openNav(page);
      await nav.getByRole("link", { name: tool.name }).click();
      await expect(page).toHaveURL(tool.href);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(tool.name);
      await expect(page).toHaveTitle(`${tool.name} | デベロッパーツール`);

      if (isMobile(page)) {
        // 移動したらメニューは閉じる
        await expect(
          page.getByRole("navigation", { name: "ツール" }).filter({ visible: true })
        ).toHaveCount(0);
      }
      const current = (await openNav(page)).getByRole("link", { name: tool.name });
      await expect(current).toHaveAttribute("aria-current", "page");
      if (isMobile(page)) await page.keyboard.press("Escape");
    }
  });

  test("ナビにGitHubリポジトリへのリンクがある", async ({ page }) => {
    await page.goto("/");
    await openNav(page);
    // フッターはナビ(<nav>)の外にあるので、表示中のドロワーから探す
    const link = page
      .getByRole("link", { name: "GitHub（ソースコード）" })
      .filter({ visible: true });
    await expect(link).toHaveAttribute("href", GITHUB_URL);
    await expect(link).toHaveAttribute("target", "_blank");
  });

  test("新しいタブで開くリンクは、そのことを読み上げる", async ({ page }) => {
    // WCAG G201(#83)。隠れた要素にはアクセシブルな名前がないので、狭い画面ではメニューを開いて表示中のリンクを見る
    for (const href of [...pages.map((p) => p.href), "/404.html"]) {
      await page.goto(href);
      // 本文のリンク(プライバシーポリシーなど)は、狭い画面でメニューを開くと隠れる(aria-hidden)ので先に見る
      for (const link of await page.locator('main a[target="_blank"]').all()) {
        await expect(link, href).toHaveAccessibleName(/新しいタブ/);
      }
      await openNav(page);
      const links = page.locator('a[target="_blank"]:not(main a)').filter({ visible: true });
      // サイドバーのフッターに Ko-fi と GitHub がある
      expect(await links.count(), href).toBeGreaterThanOrEqual(2);
      for (const link of await links.all()) {
        await expect(link, href).toHaveAccessibleName(/新しいタブ/);
      }
    }
  });

  test("メニューを開いたまま画面が広がると、メニューを閉じて本文を操作できる", async ({ page }) => {
    // タブレットを横に回したときなど。閉じないと Modal がスクロールを止め、本文を隠したままにする(#142)
    await page.setViewportSize({ width: 820, height: 1180 });
    await page.goto("/");
    await openNav(page);
    const hiddenMain = page.locator('[aria-hidden="true"] main, main[aria-hidden="true"]');
    await expect(hiddenMain).toHaveCount(1);

    // ページの高さが画面より必ず高くなるよう、横に回した先は低くする
    await page.setViewportSize({ width: 1180, height: 600 });
    await expect(hiddenMain).toHaveCount(0);
    await expect(page.locator("body")).not.toHaveCSS("overflow", "hidden");
    await expect(page.getByRole("main")).toBeVisible();

    // 幅を戻しても、メニューは勝手に開かない
    await page.setViewportSize({ width: 820, height: 1180 });
    await expect(page.getByRole("button", { name: "メニューを開く" })).toHaveAttribute(
      "aria-expanded",
      "false"
    );
  });

  test("最初の Tab でスキップリンクにフォーカスし、Enter で本文に移る", async ({ page }) => {
    await page.goto(tools[0].href);
    const skip = page.getByRole("link", { name: "本文へスキップ" });
    await page.keyboard.press("Tab");
    await expect(skip).toBeFocused();
    await expect(skip).toBeInViewport();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("main")).toBeFocused();
    // 次の Tab はナビを飛ばして本文の中に進む
    await page.keyboard.press("Tab");
    expect(await page.evaluate(() => !!document.activeElement?.closest("main"))).toBe(true);
  });

  test("サイドバーのフッターから、このサイトのプライバシーポリシーを同じタブで開ける", async ({
    page,
  }) => {
    await page.goto("/");
    await openNav(page);
    const link = page.getByRole("link", { name: "プライバシーポリシー" });
    await expect(link).toHaveAttribute("href", PRIVACY_POLICY_PATH);
    await expect(link).not.toHaveAttribute("target", /.*/);
    await link.click();
    await expect(page).toHaveURL(PRIVACY_POLICY_PATH);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("プライバシーポリシー");
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      "href",
      `${SITE_URL}${PRIVACY_POLICY_PATH}`
    );
    await expect(page.getByRole("main")).toContainText("送信されることはありません");
  });

  test("404ページを表示し、一覧に戻れる", async ({ page }) => {
    // ホスティングは存在しないURLに 404.html を返す(vite preview はそうしないので直接開く)
    await page.goto("/404.html");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("ページが見つかりません");
    await page.getByRole("link", { name: "ツール一覧に戻る" }).click();
    await expect(page).toHaveURL("/");
  });

  for (const { href, name } of pages) {
    test(`${name}: 見出しが1つで、横スクロールが出ない`, async ({ page }) => {
      await page.goto(href);
      await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
      // サイドバーやヘッダーの見出しがページの h1 より前に来ない
      await expect(page.getByRole("heading").first()).toHaveText(name);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth
      );
      expect(overflow).toBeLessThanOrEqual(0);
    });
  }

  for (const { href, name } of tools) {
    test(`${name}: 使い方と用語の解説がある`, async ({ page }) => {
      await page.goto(href);
      const guide = page.getByRole("complementary", { name: "使い方と用語の解説" });
      await expect(guide.getByRole("heading", { level: 2, name: "使い方" })).toBeVisible();
      await expect(guide.getByRole("heading", { level: 2, name: "用語の解説" })).toBeVisible();
      const flow = guide.getByRole("list", { name: "処理の流れ" });
      await expect(flow.getByRole("listitem")).toHaveCount(3);
      await expect(guide.locator("ol li").nth(3)).toBeVisible();
      await expect(guide.locator("dt").first()).toBeVisible();
    });
  }
});

test.describe("配色", () => {
  for (const colorScheme of ["light", "dark"] as const) {
    test(`${colorScheme}: 背景・本文・補足の文字色がテーマどおりになる`, async ({ page }) => {
      await page.emulateMedia({ colorScheme });
      await page.goto("/jwt-decoder");

      const color = (selector: string, property: "color" | "backgroundColor" = "color") =>
        page
          .locator(selector)
          .first()
          .evaluate((el, prop) => getComputedStyle(el)[prop], property);

      const background = await color("body", "backgroundColor");
      const heading = await color("h1");
      const description = await color("h1 + p");

      const luminance = (rgb: string) => {
        const [r, g, b] = rgb.match(/\d+/g)!.map(Number);
        return (r * 299 + g * 587 + b * 114) / 1000;
      };
      if (colorScheme === "dark") {
        expect(luminance(background)).toBeLessThan(50);
        expect(luminance(heading)).toBeGreaterThan(200);
      } else {
        expect(luminance(background)).toBeGreaterThan(200);
        expect(luminance(heading)).toBeLessThan(50);
      }
      // 説明文は見出しより控えめな色(text.secondary)になる。MUI の system props 廃止で一度崩れた箇所
      expect(description).not.toBe(heading);
    });
  }
});

// 本番のホスト名(SITE_URL)への通信を手元のサーバーに中継し、本番で開いたときの動き(GA の読み込み)を確かめる。
// fixtures のルートより後に登録したルートが優先される
const openAsProduction = async (page: Page, baseURL: string, href: string) => {
  await page.route(`${SITE_URL}/**`, async (route) => {
    const url = new URL(route.request().url());
    try {
      const response = await route.fetch({ url: new URL(url.pathname + url.search, baseURL).href });
      await route.fulfill({ response });
    } catch {
      // テストが終わってページを閉じた後に、先読み(prefetch)などの中継が終わることがある
    }
  });
  await page.goto(`${SITE_URL}${href}`);
};

test.describe("サイトマップ", () => {
  test("sitemap.xml にホーム・全ツール・プライバシーポリシーの URL がある", async ({ request }) => {
    const response = await request.get("/sitemap.xml");
    expect(response.ok()).toBe(true);
    const xml = await response.text();
    for (const href of ["", ...tools.map((tool) => tool.href), PRIVACY_POLICY_PATH]) {
      expect(xml).toContain(`<loc>${SITE_URL}${href}</loc>`);
    }
  });
});

test.describe("アイコン", () => {
  test("ファビコン・SVG アイコン・apple-touch-icon が出力され、画像を返す", async ({
    page,
    request,
  }) => {
    await page.goto("/");
    for (const [selector, contentType] of [
      ['link[rel="icon"][href*="favicon.ico"]', "image/x-icon"],
      ['link[rel="icon"][type="image/svg+xml"]', "image/svg+xml"],
      ['link[rel="apple-touch-icon"]', "image/png"],
    ]) {
      const href = await page.locator(selector).getAttribute("href");
      expect(href, selector).toBeTruthy();
      const response = await request.get(href!);
      expect(response.status(), selector).toBe(200);
      expect(response.headers()["content-type"], selector).toContain(contentType);
    }
  });
});

test.describe("入力が送信されない", () => {
  test("ツールを使っても外部への通信が起きない", async ({ page, externalRequests }) => {
    await page.goto("/jwt-decoder");
    await page.waitForLoadState("networkidle");
    // ページ読み込み時の計測タグ(本番ビルドの GA)は除き、操作中の通信だけを見る
    externalRequests.length = 0;

    await page
      .getByLabel("デコードするJWT")
      .fill(
        "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.dozjgNryP4J3jVmNHl0w5N_XgL0n3I9PlFUP0THsR8U"
      );
    await page.getByRole("button", { name: "デコード" }).click();
    await page.goto("/base64");
    await page.getByLabel("エンコードするテキスト").fill("secret");
    await page.waitForLoadState("networkidle");

    expect(externalRequests.filter((url) => url.includes("secret") || url.includes("eyJ"))).toEqual(
      []
    );
  });

  test("Google Analytics の読み込みと送信は CSP で止まらない", async ({ page, baseURL }) => {
    // 本物の gtag.js の代わりに、GA4 と同じ送信先へ通信するスクリプトを返す。
    // 送信自体は fixtures が中断するので計測は届かず、CSP 違反だけが fixtures のチェックで検出される
    const collect = [
      "https://www.google-analytics.com/g/collect",
      "https://region1.google-analytics.com/g/collect",
      "https://region1.analytics.google.com/g/collect",
    ];
    await page.route("https://www.googletagmanager.com/gtag/js*", (route) =>
      route.fulfill({
        contentType: "text/javascript",
        body: `window.__gaStub = Promise.allSettled(${JSON.stringify(collect)}.flatMap((url) => [
          fetch(url, { method: "POST" }),
          new Promise((resolve) => { const img = new Image(); img.onload = img.onerror = resolve; img.src = url; }),
        ]).concat(fetch("https://analytics.google.com/g/collect", { method: "POST" })));`,
      })
    );
    await openAsProduction(page, baseURL!, "/jwt-decoder");
    await page.waitForFunction(() => "__gaStub" in window);
    await page.evaluate(() => (window as unknown as { __gaStub: Promise<unknown> }).__gaStub);
  });

  test("本番以外のホスト名(127.0.0.1)では Google Analytics を読み込まない", async ({
    page,
    externalRequests,
  }) => {
    await page.goto("/jwt-decoder");
    await page.waitForLoadState("networkidle");
    expect(externalRequests.filter((url) => url.includes("googletagmanager.com"))).toEqual([]);
  });

  test("本番のホスト名では Google Analytics を読み込む", async ({ page, baseURL }) => {
    const gtag = new Promise<string>((resolve) =>
      page.route("https://www.googletagmanager.com/gtag/js*", (route) => {
        resolve(route.request().url());
        return route.fulfill({ contentType: "text/javascript", body: "" });
      })
    );
    await openAsProduction(page, baseURL!, "/jwt-decoder");
    expect(await gtag).toContain("id=G-");
    // gtag.js が受け取る初期化の呼び出し(配列ではなく arguments オブジェクト)が 1 回ずつ積まれている
    const calls = await page.evaluate(() =>
      (window as unknown as { dataLayer: IArguments[] }).dataLayer.map((call) => [
        Object.prototype.toString.call(call),
        call[0],
        String(call[1]).slice(0, 2),
      ])
    );
    expect(calls).toEqual([
      ["[object Arguments]", "js", expect.any(String)],
      ["[object Arguments]", "config", "G-"],
    ]);
  });

  test("CSP の script-src に 'unsafe-inline' がなく、差し込まれたインラインスクリプトが動かない", async ({
    page,
    request,
    pageErrors,
  }) => {
    for (const path of ["/", ...tools.map((tool) => tool.href), PRIVACY_POLICY_PATH, "/404.html"]) {
      const html = await (await request.get(path)).text();
      const policy = html.match(/http-equiv="Content-Security-Policy" content="([^"]*)"/)?.[1];
      const scriptSrc = policy
        ?.replaceAll("&#x27;", "'")
        .split("; ")
        .find((directive) => directive.startsWith("script-src"));
      expect(scriptSrc, path).toContain("sha256-");
      expect(scriptSrc, path).not.toContain("unsafe-inline");
    }

    await page.goto("/jwt-decoder");
    const ran = await page.evaluate(() => {
      const script = document.createElement("script");
      script.textContent = "window.__injected = true";
      document.body.append(script);
      return "__injected" in window;
    });
    expect(ran).toBe(false);
    // 意図した違反なので、fixtures の CSP 違反チェックからは外す
    await expect.poll(() => pageErrors.length).toBe(1);
    expect(pageErrors[0]).toContain("inline script");
    pageErrors.length = 0;
  });

  test("CSP で自サイトと Google Analytics 以外への通信が禁止されている", async ({
    page,
    externalRequests,
    pageErrors,
  }) => {
    await page.goto("/jwt-decoder");
    // 意図的に違反させ、ページ内で違反イベントを受け取る
    const blocked = await page.evaluate(async () => {
      const violation = new Promise<string>((resolve) =>
        document.addEventListener("securitypolicyviolation", (e) =>
          resolve(`${e.effectiveDirective} ${e.blockedURI}`)
        )
      );
      await fetch("https://example.com/collect").catch(() => {});
      return violation;
    });
    expect(blocked).toBe("connect-src https://example.com/collect");
    // CSP で止まり、ブラウザから送信されていない
    expect(externalRequests).not.toContain("https://example.com/collect");
    // 意図した違反なので、fixtures の CSP 違反チェックからは外す
    expect(pageErrors.length).toBeGreaterThan(0);
    for (const error of pageErrors) expect(error).toContain("example.com/collect");
    pageErrors.length = 0;
  });
});

test.describe("レスポンスヘッダー", () => {
  // npm run start(vite preview)は _headers を読まないので、出力された out/_headers の規則を確かめる
  test("_headers で nosniff・Referrer-Policy・フレーム埋め込みの禁止を全パスに、immutable をハッシュ付きの /_next/static/* だけに付ける", async ({
    request,
  }) => {
    const response = await request.get("/_headers");
    expect(response.ok()).toBe(true);
    const rules = new Map<string, string[]>();
    let current: string[] | undefined;
    for (const line of (await response.text()).split("\n")) {
      if (!line.trim() || line.trim().startsWith("#")) continue;
      if (/^\s/.test(line)) current?.push(line.trim());
      else rules.set(line.trim(), (current = []));
    }
    expect(rules.get("/*")).toEqual(
      expect.arrayContaining([
        "X-Content-Type-Options: nosniff",
        "Referrer-Policy: strict-origin-when-cross-origin",
        "X-Frame-Options: DENY",
        "Content-Security-Policy: frame-ancestors 'none'",
      ])
    );
    expect(rules.get("/_next/static/*")).toContain(
      "Cache-Control: public, max-age=31536000, immutable"
    );
    for (const [path, headers] of rules) {
      if (path === "/_next/static/*") continue;
      expect(headers.join("\n")).not.toContain("immutable");
    }
  });
});
