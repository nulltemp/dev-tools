// next build のあとに、out/ の各 HTML の CSP(<meta>)の script-src から 'unsafe-inline' を外し、
// そのページのインラインスクリプトの SHA-256 ハッシュに置き換える(#14)。
// Next.js の App Router が出力するインラインスクリプト(self.__next_f.push(...) など)はページごとに内容が違い、
// 書き出した後でないとハッシュが決まらないので、ビルドの最後に行う。
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const CSP_META = /<meta http-equiv="Content-Security-Policy" content="([^"]*)"\/?>/g;
const SCRIPT = /<script\b([^>]*)>([\s\S]*?)<\/script>/g;
const UNSAFE_INLINE = "'unsafe-inline'";

// React は属性値の ' を &#x27; と書き出す。; を含み、CSP の区切りと紛らわしいので、戻してから扱う
const unescape = (/** @type {string} */ value) => value.replaceAll("&#x27;", "'");
const escape = (/** @type {string} */ value) => value.replaceAll("'", "&#x27;");

/**
 * 実行されるインラインスクリプトの CSP のハッシュ(重複なし)。src のあるものと、JSON-LD などのデータは除く
 * @param {string} html
 * @returns {string[]}
 */
export function inlineScriptHashes(html) {
  const hashes = [...html.matchAll(SCRIPT)]
    .filter(([, attributes]) => !/\ssrc=/.test(attributes))
    .filter(([, attributes]) => !/\stype="application\/(ld\+)?json"/.test(attributes))
    .map(([, , code]) => `sha256-${createHash("sha256").update(code).digest("base64")}`);
  return [...new Set(hashes)];
}

/**
 * CSP の <meta> の script-src の 'unsafe-inline' を、ページのインラインスクリプトのハッシュに置き換える。
 * 置き換える場所が見つからないときは、緩い CSP のまま公開しないように例外にする
 * @param {string} html
 * @returns {string}
 */
export function hashInlineScripts(html) {
  const metas = [...html.matchAll(CSP_META)];
  if (metas.length !== 1) throw new Error(`CSP の <meta> が ${metas.length} 個ある(1 個のはず)`);
  const [meta, policy] = metas[0];
  const directives = unescape(policy).split("; ");
  const index = directives.findIndex((directive) => directive.startsWith("script-src "));
  if (!directives[index]?.includes(UNSAFE_INLINE)) {
    throw new Error("CSP の script-src に置き換える 'unsafe-inline' がない");
  }
  const hashes = inlineScriptHashes(html).map((hash) => `'${hash}'`);
  directives[index] = directives[index].replace(UNSAFE_INLINE, hashes.join(" "));
  // 置き換え後の文字列に含まれる $ が特別扱いされないよう、関数で渡す
  return html.replace(meta, () => meta.replace(policy, () => escape(directives.join("; "))));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const outDir = fileURLToPath(new URL("../out/", import.meta.url));
  const files = readdirSync(outDir, { recursive: true, encoding: "utf8" }).filter((file) =>
    file.endsWith(".html")
  );
  if (files.length === 0) throw new Error("out/ に HTML がない");
  for (const file of files) {
    const path = join(outDir, file);
    try {
      writeFileSync(path, hashInlineScripts(readFileSync(path, "utf8")));
    } catch (error) {
      throw new Error(`${file} の CSP を置き換えられない`, { cause: error });
    }
  }
  console.log(`CSP: ${files.length} 個の HTML の script-src をハッシュに置き換えた`);
}
