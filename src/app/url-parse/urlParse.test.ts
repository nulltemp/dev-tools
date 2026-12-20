import { describe, expect, it } from "vitest";
import { parseUrl } from "./urlParse";

const parsed = (input: string) => {
  const result = parseUrl(input);
  if (!result.ok) throw new Error(result.error);
  return result.url;
};

const partsOf = (input: string) =>
  Object.fromEntries(parsed(input).parts.map((part) => [part.label, part.value]));

describe("parseUrl", () => {
  it("URLをスキーム・ホスト・ポート・パス・クエリ・フラグメントに分ける", () => {
    expect(partsOf("https://user:p%40ss@Example.com:8080/a/b?x=1&y=2#top")).toEqual({
      スキーム: "https",
      ユーザー名: "user",
      パスワード: "p@ss",
      ホスト名: "example.com",
      ポート: "8080",
      オリジン: "https://example.com:8080",
      パス: "/a/b",
      クエリ文字列: "x=1&y=2",
      フラグメント: "top",
    });
  });

  it("既定のポート・空のクエリやフラグメントは表示しない", () => {
    expect(Object.keys(partsOf("https://example.com:443/?#"))).toEqual([
      "スキーム",
      "ホスト名",
      "オリジン",
      "パス",
    ]);
  });

  it("クエリのパラメーターをデコードし、同じ名前や空の値もそのまま順に並べる", () => {
    expect(parsed("https://example.com/?a=1&a=2&q=%E3%81%82+b&empty=&flag").params).toEqual([
      { name: "a", value: "1" },
      { name: "a", value: "2" },
      { name: "q", value: "あ b" },
      { name: "empty", value: "" },
      { name: "flag", value: "" },
    ]);
  });

  it("エンコードされたパスとフラグメントは、デコードした値も添える", () => {
    expect(
      partsOf("https://example.com/%E6%97%A5%E6%9C%AC#%E8%A6%8B%E5%87%BA%E3%81%97")
    ).toMatchObject({
      パス: "/%E6%97%A5%E6%9C%AC",
      "パス(デコード後)": "/日本",
      フラグメント: "%E8%A6%8B%E5%87%BA%E3%81%97",
      "フラグメント(デコード後)": "見出し",
    });
  });

  it("不正なパーセントエンコードは元のまま表示する", () => {
    const url = parsed("https://example.com/%ZZ?a=%ZZ");
    expect(url.parts.find((part) => part.label === "パス(デコード後)")).toBeUndefined();
    expect(url.params).toEqual([{ name: "a", value: "%ZZ" }]);
  });

  it("国際化ドメイン名は punycode にする", () => {
    expect(partsOf("https://日本語.jp/").ホスト名).toBe("xn--wgv71a119e.jp");
  });

  it("前後の空白を取り除き、http 以外のスキームも分ける", () => {
    expect(partsOf("  mailto:someone@example.com?subject=hi \n")).toEqual({
      スキーム: "mailto",
      パス: "someone@example.com",
      クエリ文字列: "subject=hi",
    });
  });

  it("スキームのない入力や解析できない入力はエラーにする", () => {
    expect(parseUrl("example.com/?a=1")).toEqual({
      ok: false,
      error: "スキーム(https:// など)から始まる絶対URLを入力してください",
    });
    expect(parseUrl("/path?a=1").ok).toBe(false);
    expect(parseUrl("https://exa mple.com/")).toMatchObject({ ok: false });
    expect(parseUrl("http://example.com:99999/")).toMatchObject({ ok: false });
  });

  it("スキームを付け忘れたホスト名とポートは、スキームを付けるよう案内する", () => {
    expect(parseUrl("localhost:3000")).toEqual({
      ok: false,
      error: "スキームがありません。https://localhost:3000 のようにスキームを付けてください",
    });
    expect(parseUrl("example.com:8080/api?x=1")).toEqual({
      ok: false,
      error: "スキームがありません。https://example.com:8080 のようにスキームを付けてください",
    });
    expect(parseUrl("LOCALHOST:8080#top")).toMatchObject({ ok: false });
    expect(parseUrl("127.0.0.1:3000")).toMatchObject({
      ok: false,
      error: expect.stringContaining("https://127.0.0.1:3000"),
    });
  });

  it("数字が続く URL でも、ホスト名とポートの形でなければスキームとして分ける", () => {
    expect(partsOf("tel:0312345678")).toEqual({ スキーム: "tel", パス: "0312345678" });
    expect(partsOf("tel:+81312345678").スキーム).toBe("tel");
    expect(partsOf("urn:isbn:9784000000000").スキーム).toBe("urn");
    expect(partsOf("mailto:x@example.com").スキーム).toBe("mailto");
    expect(partsOf("data:text/plain,1").スキーム).toBe("data");
    expect(partsOf("http://localhost:3000/").ポート).toBe("3000");
  });
});
