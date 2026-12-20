import { describe, expect, it } from "vitest";
import { CASE_STYLES, convertAll, convertCase, splitWords } from "./caseConvert";

describe("splitWords", () => {
  it.each([
    ["userId", ["user", "id"]],
    ["UserId", ["user", "id"]],
    ["user_id", ["user", "id"]],
    ["USER_ID", ["user", "id"]],
    ["user-id", ["user", "id"]],
    ["User-Id", ["user", "id"]],
    ["user.id", ["user", "id"]],
    ["user id", ["user", "id"]],
    ["  user \t id  ", ["user", "id"]],
  ])("区切りと大文字の境目で分ける: %s", (input, words) => {
    expect(splitWords(input)).toEqual(words);
  });

  it("大文字の連続(略語)は、小文字が続く最後の大文字の前で分ける", () => {
    expect(splitWords("XMLHttpRequest")).toEqual(["xml", "http", "request"]);
    expect(splitWords("userID")).toEqual(["user", "id"]);
    expect(splitWords("getHTMLElement")).toEqual(["get", "html", "element"]);
    expect(splitWords("ID")).toEqual(["id"]);
  });

  it("略語の複数形(大文字の連続の後ろの s 1文字)は略語と一緒に1語にする", () => {
    expect(splitWords("userIDs")).toEqual(["user", "ids"]);
    expect(splitWords("APIs")).toEqual(["apis"]);
    expect(splitWords("PDFs")).toEqual(["pdfs"]);
    expect(splitWords("getURLsForIDs")).toEqual(["get", "urls", "for", "ids"]);
    expect(splitWords("IDs_list")).toEqual(["ids", "list"]);
    expect(splitWords("APIs2")).toEqual(["apis2"]);
    // s の後ろに小文字が続けば、これまでどおり略語の終わりで分ける
    expect(splitWords("XMLHttpRequest")).toEqual(["xml", "http", "request"]);
    expect(splitWords("HTTPServer")).toEqual(["http", "server"]);
    expect(splitWords("JSONSchema")).toEqual(["json", "schema"]);
  });

  it("数字は直前の単語にくっつける", () => {
    expect(splitWords("version2Id")).toEqual(["version2", "id"]);
    expect(splitWords("utf8String")).toEqual(["utf8", "string"]);
    expect(splitWords("HTML5Parser")).toEqual(["html5", "parser"]);
    expect(splitWords("base64")).toEqual(["base64"]);
    expect(splitWords("2fa_code")).toEqual(["2fa", "code"]);
    expect(splitWords("item_2")).toEqual(["item", "2"]);
  });

  it("日本語などは単語の一部として残し、大文字の前では分ける", () => {
    expect(splitWords("ユーザーId")).toEqual(["ユーザー", "id"]);
    expect(splitWords("userユーザー")).toEqual(["userユーザー"]);
    expect(splitWords("ユーザー_名前")).toEqual(["ユーザー", "名前"]);
    expect(splitWords("ÉcoleNormale")).toEqual(["école", "normale"]);
  });

  it("前後や連続した区切りは捨てる", () => {
    expect(splitWords("__init__")).toEqual(["init"]);
    expect(splitWords("_private--name")).toEqual(["private", "name"]);
    expect(splitWords("$el")).toEqual(["el"]);
    expect(splitWords("")).toEqual([]);
    expect(splitWords("___")).toEqual([]);
  });
});

describe("convertCase", () => {
  it("各命名規則に変換する", () => {
    const results = Object.fromEntries(
      CASE_STYLES.map((style) => [style, convertCase("XMLHttpRequest", style)])
    );
    expect(results).toEqual({
      camel: "xmlHttpRequest",
      pascal: "XmlHttpRequest",
      snake: "xml_http_request",
      constant: "XML_HTTP_REQUEST",
      kebab: "xml-http-request",
      train: "Xml-Http-Request",
      dot: "xml.http.request",
      space: "xml http request",
    });
  });

  it("1語なら区切りは付かない", () => {
    expect(convertCase("name", "pascal")).toBe("Name");
    expect(convertCase("NAME", "camel")).toBe("name");
  });

  it("日本語の単語は大文字・小文字を変えない", () => {
    expect(convertCase("ユーザー_id", "pascal")).toBe("ユーザーId");
    expect(convertCase("ユーザー_id", "constant")).toBe("ユーザー_ID");
  });

  it("数字で始まる単語は大文字にしない", () => {
    expect(convertCase("item_2nd", "camel")).toBe("item2nd");
  });
});

describe("convertAll", () => {
  it("1行ずつ変換し、空行はそのまま残す", () => {
    const results = convertAll("userId\r\n\ncreated_at\n---");
    expect(results.snake).toBe("user_id\n\ncreated_at\n");
    expect(results.camel).toBe("userId\n\ncreatedAt\n");
    expect(results.constant).toBe("USER_ID\n\nCREATED_AT\n");
  });
});
