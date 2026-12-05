export interface UrlPart {
  label: string;
  value: string;
}

export interface QueryParam {
  name: string;
  value: string;
}

export interface ParsedUrl {
  // ブラウザが正規化した URL(ホスト名の小文字化・国際化ドメイン名の punycode 化など)
  href: string;
  parts: UrlPart[];
  // クエリのパラメーター(デコード済み、出てきた順。同じ名前が複数あればそれぞれ並べる)
  params: QueryParam[];
}

export type ParseUrlResult = { ok: true; url: ParsedUrl } | { ok: false; error: string };

// パーセントエンコードを戻す。%ZZ のような不正な並びがあれば元のまま返す
const decodePercent = (text: string): string => {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
};

const SCHEME_PATTERN = /^[a-z][a-z0-9+.-]*:/i;

// 絶対 URL を、ブラウザ標準の URL で各部分に分ける
export const parseUrl = (input: string): ParseUrlResult => {
  const text = input.trim();
  if (!SCHEME_PATTERN.test(text)) {
    return {
      ok: false,
      error: "スキーム(https:// など)から始まる絶対URLを入力してください",
    };
  }
  let url: URL;
  try {
    url = new URL(text);
  } catch {
    return { ok: false, error: "URLとして解析できません(ホスト名やポート番号を確かめてください)" };
  }

  const parts: UrlPart[] = [{ label: "スキーム", value: url.protocol.replace(/:$/, "") }];
  if (url.username) parts.push({ label: "ユーザー名", value: decodePercent(url.username) });
  if (url.password) parts.push({ label: "パスワード", value: decodePercent(url.password) });
  if (url.hostname) parts.push({ label: "ホスト名", value: url.hostname });
  if (url.port) parts.push({ label: "ポート", value: url.port });
  if (url.origin !== "null") parts.push({ label: "オリジン", value: url.origin });
  if (url.pathname) {
    parts.push({ label: "パス", value: url.pathname });
    const decodedPath = decodePercent(url.pathname);
    if (decodedPath !== url.pathname) {
      parts.push({ label: "パス(デコード後)", value: decodedPath });
    }
  }
  if (url.search) parts.push({ label: "クエリ文字列", value: url.search.slice(1) });
  if (url.hash) {
    const fragment = url.hash.slice(1);
    parts.push({ label: "フラグメント", value: fragment });
    const decodedFragment = decodePercent(fragment);
    if (decodedFragment !== fragment) {
      parts.push({ label: "フラグメント(デコード後)", value: decodedFragment });
    }
  }

  const params = Array.from(url.searchParams, ([name, value]) => ({ name, value }));
  return { ok: true, url: { href: url.href, parts, params } };
};
