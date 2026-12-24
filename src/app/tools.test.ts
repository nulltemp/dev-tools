import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { toolJsonLd, toolMetadata, tools, toolsByCategory } from "./tools";
import { toolGuides } from "./toolGuides";

describe("tools", () => {
  it("hrefが重複していない", () => {
    const hrefs = tools.map((t) => t.href);
    expect(new Set(hrefs).size).toBe(hrefs.length);
  });

  // サイドバーとホームは分類ごとに並べるので、分類から漏れたツールはどこにも出なくなる(#115)
  it("すべてのツールが分類のどれか1つに入り、空の分類がない", () => {
    const hrefs = toolsByCategory.flatMap((category) => category.tools.map((t) => t.href));
    expect([...hrefs].sort()).toEqual(tools.map((t) => t.href).sort());
    for (const category of toolsByCategory) {
      expect(category.tools.length, category.name).toBeGreaterThan(0);
    }
  });

  // 説明は h1 の下・ホームのカード・meta description に出る。短すぎると検索結果で
  // 本文から切り出されやすく、長すぎるとカードで読みにくい(#94)
  it.each(tools.map((t) => [t.href, t.description]))(
    "%s の説明が30〜80文字で、句点で終わらない",
    (_, description) => {
      expect(description.length).toBeGreaterThanOrEqual(30);
      expect(description.length).toBeLessThanOrEqual(80);
      // ページ側で「。」に続けて補足を足すため
      expect(description).not.toMatch(/。$/);
    }
  );

  it.each(tools.map((t) => [t.href]))("%s に page.tsx と layout.tsx が存在する", (href) => {
    const dir = path.join(__dirname, href);
    expect(existsSync(path.join(dir, "page.tsx"))).toBe(true);
    expect(existsSync(path.join(dir, "layout.tsx"))).toBe(true);
  });
});

describe("toolMetadata", () => {
  it("ツールの名前と説明をメタデータとして返す", () => {
    const metadata = toolMetadata("/json-formatter");
    expect(metadata.title).toBe("JSON整形");
    expect(metadata.description).toBe(
      "JSONをインデント幅を選んで整形、または1行に圧縮(minify)し、構文エラーはその位置を示します。ブラウザ内で処理し、データは送信されません。"
    );
    expect(metadata.openGraph?.description).toBe(metadata.description);
    expect(metadata.twitter?.description).toBe(metadata.description);
  });

  it("canonical と OGP をツールのURLで設定する", () => {
    const metadata = toolMetadata("/json-formatter");
    expect(metadata.alternates?.canonical).toBe("/json-formatter");
    expect(metadata.openGraph).toMatchObject({
      url: "/json-formatter",
      title: "JSON整形 | デベロッパーツール",
      siteName: "デベロッパーツール",
    });
  });

  it("未登録のhrefはエラーにする", () => {
    expect(() => toolMetadata("/unknown")).toThrow("Unknown tool: /unknown");
  });
});

describe("toolJsonLd", () => {
  it("WebApplication の構造化データを返す", () => {
    expect(toolJsonLd("/jwt-decoder")).toMatchObject({
      "@type": "WebApplication",
      name: "JWTデコーダー",
      url: "https://dev-tools.nulltemp.com/jwt-decoder",
      applicationCategory: "DeveloperApplication",
    });
  });
});

describe("toolGuides", () => {
  it.each(tools.map((t) => [t.href]))("%s に使い方と用語の解説がある", (href) => {
    const guide = toolGuides[href];
    expect(guide?.usage.length).toBeGreaterThan(0);
    expect(guide?.terms.length).toBeGreaterThan(0);
  });

  // 流れ図の枠と手順の見出しに収まるよう短く保つ(#99)
  it.each(tools.map((t) => [t.href]))("%s の流れ図と手順の見出しが短い", (href) => {
    const guide = toolGuides[href];
    for (const label of [guide.flow.input, guide.flow.output]) {
      expect(label.length).toBeGreaterThan(0);
      expect(label.length).toBeLessThanOrEqual(20);
    }
    for (const { title, text } of guide.usage) {
      expect(title.length).toBeLessThanOrEqual(20);
      expect(title).not.toMatch(/。$/);
      expect(text.length).toBeGreaterThan(0);
    }
  });

  it("ツール一覧にないページの解説はない", () => {
    const hrefs = new Set(tools.map((t) => t.href));
    expect(Object.keys(toolGuides).filter((href) => !hrefs.has(href))).toEqual([]);
  });
});

describe("README の「現在のツール」", () => {
  const readme = readFileSync(path.join(__dirname, "../../README.md"), "utf8");
  const section = readme.split("## 現在のツール")[1]?.split(/^## /m)[0] ?? "";
  const lines = section.split("\n").filter((line) => line.startsWith("- "));

  // README 側で説明のあとに補足を足すのは可
  it.each(tools.map((t) => [t.href, t]))("%s の行が tools.ts の名前と説明で始まる", (_, tool) => {
    const prefix = `- ${tool.name} (\`${tool.href}\`) — ${tool.description}`;
    expect(lines.filter((line) => line.startsWith(prefix))).toHaveLength(1);
  });

  it("tools.ts にないツールの行がない", () => {
    const hrefs = new Set(tools.map((t) => t.href));
    const readmeHrefs = lines.map((line) => line.match(/\(`([^`]+)`\)/)?.[1]);
    expect(readmeHrefs.filter((href) => !href || !hrefs.has(href))).toEqual([]);
    expect(readmeHrefs).toHaveLength(tools.length);
  });
});
