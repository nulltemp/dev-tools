export type UrlConvertResult = { ok: true; text: string } | { ok: false; error: string };

// form は application/x-www-form-urlencoded 形式(スペースを + で表す)
interface Options {
  form?: boolean;
}

// encodeURIComponent が残す記号のうち、フォーム形式(WHATWG URL Standard の
// application/x-www-form-urlencoded、URLSearchParams やフォームの送信と同じ)ではエンコードするもの。
// フォーム形式で残るのは英数字と * - . _ だけ(#88)
const FORM_EXTRA_CHARS = /[!'()~]/g;

// 通常は encodeURIComponent と同じく、英数字と - _ . ! ~ * ' ( ) 以外をすべてパーセントエンコードする。
// フォーム形式は URLSearchParams と同じ結果にする。ただし URLSearchParams は対になっていない
// サロゲートを U+FFFD に置き換えてしまうので使わず、encodeURIComponent の結果を置き換えて作る
export const encodeUrl = (text: string, { form = false }: Options = {}): UrlConvertResult => {
  try {
    const encoded = encodeURIComponent(text);
    if (!form) return { ok: true, text: encoded };
    return {
      ok: true,
      text: encoded
        .replace(/%20/g, "+")
        .replace(
          FORM_EXTRA_CHARS,
          (c) => `%${c.charCodeAt(0).toString(16).toUpperCase().padStart(2, "0")}`
        ),
    };
  } catch {
    // 対になっていないサロゲート(壊れた絵文字など)は UTF-8 にできない
    return { ok: false, error: "UTF-8に変換できない文字が含まれています" };
  }
};

export const decodeUrl = (text: string, { form = false }: Options = {}): UrlConvertResult => {
  const source = form ? text.replace(/\+/g, " ") : text;

  const malformed = source.search(/%(?![0-9A-Fa-f]{2})/);
  if (malformed !== -1) {
    return {
      ok: false,
      // 位置は UTF-16 単位でなく文字(コードポイント)で数える
      error: `${[...source.slice(0, malformed)].length + 1}文字目の「%」の後に2桁の16進数がありません`,
    };
  }

  try {
    return { ok: true, text: decodeURIComponent(source) };
  } catch {
    return { ok: false, error: "UTF-8として正しくないバイト列が含まれています" };
  }
};
