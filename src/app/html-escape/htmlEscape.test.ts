import { describe, expect, it } from "vitest";
import { decodeHtml, encodeHtml } from "./htmlEscape";

describe("encodeHtml", () => {
  it("& < > \" ' をエスケープする", () => {
    expect(encodeHtml(`<a href="x?a=1&b=2">It's</a>`)).toEqual({
      ok: true,
      text: "&lt;a href=&quot;x?a=1&amp;b=2&quot;&gt;It&#39;s&lt;/a&gt;",
    });
  });

  it("& だけの入力もエスケープする", () => {
    expect(encodeHtml("&")).toEqual({ ok: true, text: "&amp;" });
  });

  it("既定では ASCII 以外の文字をそのまま残す", () => {
    expect(encodeHtml("あ👍")).toEqual({ ok: true, text: "あ👍" });
  });

  it("オプションで ASCII 以外の文字を数値文字参照にし、サロゲートペアは1つの参照にする", () => {
    expect(encodeHtml("a<あ👍", { nonAscii: true })).toEqual({
      ok: true,
      text: "a&lt;&#x3042;&#x1F44D;",
    });
  });

  it("対になっていないサロゲートは位置を示してエラーにする", () => {
    expect(encodeHtml("ab\ud83d", { nonAscii: true })).toEqual({
      ok: false,
      error: "3文字目に対になっていないサロゲート(壊れた絵文字など)があります",
    });
  });
});

describe("decodeHtml", () => {
  it("名前付き文字参照を戻す", () => {
    expect(decodeHtml("&lt;p&gt;&quot;A&amp;B&quot; &apos;x&apos;&nbsp;&copy;")).toEqual({
      ok: true,
      text: "<p>\"A&B\" 'x' ©",
    });
  });

  it("アクセント付きの文字・ギリシャ文字・数学記号など、HTML 4 の名前付き文字参照を戻す", () => {
    expect(
      decodeHtml("h&ocirc;tel &icirc;le o&ugrave; S&atilde;o &Eacute;&Egrave; &mu;&Sigma; &sum;")
    ).toEqual({
      ok: true,
      text: "h\u00f4tel \u00eele o\u00f9 S\u00e3o \u00c9\u00c8 \u03bc\u03a3 \u2211",
    });
    // 大文字と小文字で別の文字になる
    expect(decodeHtml("&Scaron;&scaron;&OElig;&oelig;")).toEqual({
      ok: true,
      text: "\u0160\u0161\u0152\u0153",
    });
    // 今のブラウザと同じ文字(HTML 4 では U+2329・U+232A)
    expect(decodeHtml("&lang;&rang;")).toEqual({ ok: true, text: "\u27e8\u27e9" });
  });

  it("10進・16進の数値文字参照を戻す(絵文字も)", () => {
    expect(decodeHtml("&#12354;&#x3042;&#X3042;&#x1F44D;&#39;")).toEqual({
      ok: true,
      text: "あああ👍'",
    });
  });

  it("0x80〜0x9F の数値文字参照はブラウザと同じく Windows-1252 の文字として戻す", () => {
    expect(decodeHtml("&#150;&#x92;&#128;&#133;&#X9F;")).toEqual({
      ok: true,
      text: "\u2013\u2019\u20ac\u2026\u0178",
    });
  });

  it("Windows-1252 に対応する文字のない 0x81 などはそのまま戻す", () => {
    expect(decodeHtml("&#x81;&#141;")).toEqual({ ok: true, text: "\u0081\u008d" });
  });

  it("エンコード結果をデコードすると元に戻る", () => {
    const source = `<script>alert("x & 'y'")</script> 東京👍`;
    for (const nonAscii of [false, true]) {
      const encoded = encodeHtml(source, { nonAscii });
      expect(encoded.ok).toBe(true);
      if (encoded.ok) expect(decodeHtml(encoded.text)).toEqual({ ok: true, text: source });
    }
  });

  it("文字参照でない & や未知の名前、; のない参照はそのまま残す", () => {
    expect(decodeHtml("&")).toEqual({ ok: true, text: "&" });
    expect(decodeHtml("a & b &unknown; &amp &#; ?a=1&b=2")).toEqual({
      ok: true,
      text: "a & b &unknown; &amp &#; ?a=1&b=2",
    });
  });

  it("二重にエスケープされたものは1段だけ戻す", () => {
    expect(decodeHtml("&amp;lt;")).toEqual({ ok: true, text: "&lt;" });
  });

  it("範囲外・サロゲート・0 の数値文字参照は位置を示してエラーにする", () => {
    expect(decodeHtml("あa&#x110000;")).toEqual({
      ok: false,
      error: "3文字目の「&#x110000;」は文字に変換できない数値文字参照です",
    });
    expect(decodeHtml("&#xD800;")).toMatchObject({ ok: false });
    expect(decodeHtml("&#0;")).toMatchObject({ ok: false });
    expect(decodeHtml("&#99999999999999999999999;")).toMatchObject({ ok: false });
  });

  it("Object のプロパティ名は名前付き文字参照として扱わない", () => {
    expect(decodeHtml("&constructor;&toString;")).toEqual({
      ok: true,
      text: "&constructor;&toString;",
    });
  });
});
