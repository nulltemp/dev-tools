"use client";
import EncodeDecodeTool from "../EncodeDecodeTool";
import ToolPage from "../ToolPage";
import { findTool } from "../tools";
import { toolGuides } from "../toolGuides";
import { decodeHtml, encodeHtml } from "./htmlEscape";

const { name, description } = findTool("/html-escape");

export default function HtmlEscapePage() {
  return (
    <ToolPage
      title={name}
      guide={toolGuides["/html-escape"]}
      description={`${description}。入力はブラウザ内で変換され、送信されません。`}
    >
      <EncodeDecodeTool
        encode={(text, nonAscii) => encodeHtml(text, { nonAscii })}
        decode={(text) => decodeHtml(text)}
        option={{ label: "ASCII以外の文字も数値文字参照にする", appliesTo: ["encode"] }}
        placeholders={{
          encode: "エスケープするテキストやHTMLを入力してください",
          decode: "デコードするテキストを入力してください(例: &lt;p&gt;&amp;&#x3042;)",
        }}
      />
    </ToolPage>
  );
}
