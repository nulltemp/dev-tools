import type { Metadata } from "next";

export const SITE_URL = "https://dev-tools.nulltemp.com";
export const SITE_NAME = "デベロッパーツール";
export const PRIVACY_POLICY_URL = "https://nulltemp.com/privacy/";
export const KOFI_URL = "https://ko-fi.com/nulltemp";
export const GITHUB_URL = "https://github.com/nulltemp/dev-tools";
export const SITE_DESCRIPTION =
  "JSON整形、JWTデコーダー、Base64(画像・data URL)・URLエンコード、HTMLエスケープ、UUID・パスワード生成、ハッシュ生成(SHA-256)、Unixタイムスタンプ変換、テキスト差分、正規表現テスター、進数変換(2進数・16進数)、カラーコード変換(HEX・RGB・HSL・コントラスト比)、cron式の解説、全角・半角変換など、開発に便利なツール集";

// 静的ホスティングで Content-Type が正しく付くよう拡張子付きの静的画像を使う
export const OG_IMAGE = {
  url: "/og.png",
  width: 1200,
  height: 630,
  alt: SITE_NAME,
};

export interface Tool {
  href: string;
  name: string;
  description: string;
}

// サイドバー・ホームのカード・各ページのメタデータ・サイトマップはこの一覧から生成する
export const tools: Tool[] = [
  {
    href: "/char-count",
    name: "文字数カウンター",
    description: "テキストの文字数をカウントします",
  },
  {
    href: "/json-formatter",
    name: "JSON整形",
    description: "JSONデータを整形して表示します",
  },
  {
    href: "/jwt-decoder",
    name: "JWTデコーダー",
    description: "JWTのヘッダーとペイロードをデコードして表示します",
  },
  {
    href: "/unix-timestamp",
    name: "Unixタイムスタンプ変換",
    description: "Unixタイムスタンプと日時を相互に変換します",
  },
  {
    href: "/base64",
    name: "Base64エンコード・デコード",
    description:
      "テキストや画像などのファイルをBase64・data URLにエンコード、Base64をテキストやファイルにデコードします",
  },
  {
    href: "/url-encode",
    name: "URLエンコード・デコード",
    description: "テキストをパーセントエンコード、またはデコードします",
  },
  {
    href: "/html-escape",
    name: "HTMLエスケープ",
    description: "HTMLの特殊文字(<・>・&など)を文字参照にエスケープ、または文字参照を元の文字に戻します",
  },
  {
    href: "/uuid",
    name: "UUID生成",
    description: "UUID(v4・v7)をまとめて生成します",
  },
  {
    href: "/password",
    name: "パスワード生成",
    description: "長さと文字の種類を指定して、ランダムなパスワードをまとめて生成します",
  },
  {
    href: "/hash",
    name: "ハッシュ生成",
    description: "テキストやファイルのSHA-1・SHA-256・SHA-384・SHA-512ハッシュ(HMACも)を計算します",
  },
  {
    href: "/diff",
    name: "テキスト差分",
    description: "2つのテキストの差分(diff)を行単位で表示し、変更された文字も強調します",
  },
  {
    href: "/regex",
    name: "正規表現テスター",
    description: "正規表現をテキストに当て、一致した箇所・キャプチャグループ・置換結果を表示します",
  },
  {
    href: "/base-convert",
    name: "進数変換",
    description: "整数を2進数・8進数・10進数・16進数に相互に変換します",
  },
  {
    href: "/color",
    name: "カラーコード変換",
    description:
      "カラーコードをHEX・RGB・HSLに相互に変換し、文字色と背景色のコントラスト比(WCAG)を確かめます",
  },
  {
    href: "/cron",
    name: "cron式の解説",
    description: "cron式の意味を日本語で説明し、次の実行日時を一覧にします",
  },
  {
    href: "/zenkaku-hankaku",
    name: "全角・半角変換",
    description: "英数字・記号・スペース・カタカナを、種類を選んで全角から半角、半角から全角に変換します",
  },
];

export const findTool = (href: string): Tool => {
  const tool = tools.find((t) => t.href === href);
  if (!tool) {
    throw new Error(`Unknown tool: ${href}`);
  }
  return tool;
};

// openGraph は親レイアウトとマージされず丸ごと置き換わるため、共通項目もここで指定する
export const toolMetadata = (href: string): Metadata => {
  const tool = findTool(href);
  const title = `${tool.name} | ${SITE_NAME}`;
  return {
    title: tool.name,
    description: tool.description,
    alternates: { canonical: href },
    openGraph: {
      type: "website",
      siteName: SITE_NAME,
      locale: "ja_JP",
      url: href,
      title,
      description: tool.description,
      images: [OG_IMAGE],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description: tool.description,
    },
  };
};

export const toolJsonLd = (href: string) => {
  const tool = findTool(href);
  return {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: tool.name,
    description: tool.description,
    url: `${SITE_URL}${href}`,
    applicationCategory: "DeveloperApplication",
    operatingSystem: "Any",
    inLanguage: "ja",
    offers: { "@type": "Offer", price: "0", priceCurrency: "JPY" },
    isPartOf: { "@type": "WebSite", name: SITE_NAME, url: SITE_URL },
  };
};

export const siteJsonLd = () => ({
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: SITE_NAME,
  description: SITE_DESCRIPTION,
  url: SITE_URL,
  inLanguage: "ja",
});
