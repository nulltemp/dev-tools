import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { hashInlineScripts, inlineScriptHashes } from "./inlineScriptHashes.mjs";

const sha256 = (code: string) => `sha256-${createHash("sha256").update(code).digest("base64")}`;

const page = (scriptSrc: string, body: string) =>
  `<head><meta http-equiv="Content-Security-Policy" content="default-src &#x27;self&#x27;; script-src ${scriptSrc}; style-src &#x27;self&#x27; &#x27;unsafe-inline&#x27;"/></head><body>${body}</body>`;

describe("inlineScriptHashes", () => {
  it("インラインスクリプトの中身をそのまま(改行・日本語も)ハッシュにし、重複を除く", () => {
    const code = 'self.__next_f.push([1,"文字数\\n"])\n';
    expect(
      inlineScriptHashes(
        `<script>${code}</script><script id="_R_">a()</script><script>${code}</script>`
      )
    ).toEqual([sha256(code), sha256("a()")]);
  });

  it("src のあるスクリプトと JSON-LD は除く", () => {
    expect(
      inlineScriptHashes(
        '<script src="/a.js" async=""></script><script type="application/ld+json">{"a":1}</script>'
      )
    ).toEqual([]);
  });
});

describe("hashInlineScripts", () => {
  const unsafe = "&#x27;self&#x27; &#x27;unsafe-inline&#x27; https://*.googletagmanager.com";

  it("script-src の 'unsafe-inline' だけをハッシュに置き換え、ほかは変えない", () => {
    const body = "<script>a($&)</script>";
    expect(hashInlineScripts(page(unsafe, body))).toBe(
      page(`&#x27;self&#x27; &#x27;${sha256("a($&)")}&#x27; https://*.googletagmanager.com`, body)
    );
  });

  it("CSP の <meta> や 'unsafe-inline' が見つからなければ例外にする", () => {
    expect(() => hashInlineScripts("<script>a()</script>")).toThrow("0 個");
    expect(() => hashInlineScripts(page("&#x27;self&#x27;", ""))).toThrow("unsafe-inline");
  });
});
