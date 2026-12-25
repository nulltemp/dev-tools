import type { Metadata } from "next";

export const SITE_URL = "https://dev-tools.nulltemp.com";
export const SITE_NAME = "デベロッパーツール";
// このサイトのプライバシーポリシー(src/app/privacy/page.tsx)
export const PRIVACY_POLICY_PATH = "/privacy";
// お問い合わせフォーム(nulltemp.com と共通の Google フォーム)
export const CONTACT_FORM_URL =
  "https://docs.google.com/forms/d/e/1FAIpQLSdDA-fXdX0pxWWJZY6KDD15joN2WCk6xoF1G3VnKciYL3uVKA/viewform";
export const KOFI_URL = "https://ko-fi.com/nulltemp";
export const GITHUB_URL = "https://github.com/nulltemp/dev-tools";
export const SITE_DESCRIPTION =
  "文字数カウント(バイト数・行数)、JSON整形、JWTデコーダー、Base64(画像・data URL)・URLエンコード、URL解析(クエリパラメーター)、HTMLエスケープ、UUID生成・解析、パスワード生成、ハッシュ生成(SHA-256)、Unixタイムスタンプ変換、テキスト差分、正規表現テスター、進数変換(2進数・16進数)、カラーコード変換(HEX・RGB・HSL・コントラスト比)、IPアドレス・サブネット計算(CIDR)、cron式の解説、和暦・西暦の変換(元号)、全角・半角変換、命名規則の変換(キャメルケース・スネークケース)、Unicode文字の解析・正規化(コードポイント・NFC/NFD)など、開発に便利なツール集";

// 静的ホスティングで Content-Type が正しく付くよう拡張子付きの静的画像を使う
export const OG_IMAGE = {
  url: "/og.png",
  width: 1200,
  height: 630,
  alt: SITE_NAME,
};

// ツールの分類。サイドバーとホームは、この順に見出しを付けて並べる(#115)
export const TOOL_CATEGORIES = [
  { id: "text", name: "テキスト・文字" },
  { id: "encode", name: "データ形式・エンコード" },
  { id: "generate", name: "生成・ハッシュ" },
  { id: "datetime", name: "日時" },
  { id: "value", name: "数値・色" },
] as const;

export type ToolCategoryId = (typeof TOOL_CATEGORIES)[number]["id"];

export interface Tool {
  href: string;
  name: string;
  category: ToolCategoryId;
  description: string;
}

// サイドバー・ホームのカード・各ページのメタデータ・サイトマップはこの一覧から生成する
export const tools: Tool[] = [
  {
    href: "/char-count",
    name: "文字数カウンター",
    category: "text",
    description:
      "テキストの文字数を、空白・改行を除いた文字数、行数、UTF-8のバイト数とあわせてカウントします",
  },
  {
    href: "/json-formatter",
    name: "JSON整形",
    category: "encode",
    description:
      "JSONをインデント幅を選んで整形、または1行に圧縮(minify)し、構文エラーはその位置を示します",
  },
  {
    href: "/jwt-decoder",
    name: "JWTデコーダー",
    category: "encode",
    description:
      "JWTのヘッダーとペイロードをデコードして表示し、発行日時・有効期限(iat・nbf・exp)を日時に直します",
  },
  {
    href: "/unix-timestamp",
    name: "Unixタイムスタンプ変換",
    category: "datetime",
    description:
      "Unixタイムスタンプ(秒・ミリ秒・マイクロ秒・ナノ秒)と日時を、ローカル時刻・UTC・ISO 8601で相互に変換します",
  },
  {
    href: "/base64",
    name: "Base64エンコード・デコード",
    category: "encode",
    description:
      "テキストや画像などのファイルをBase64・data URLにエンコード、Base64をテキストやファイルにデコードします",
  },
  {
    href: "/url-encode",
    name: "URLエンコード・デコード",
    category: "encode",
    description:
      "テキストをURLのパーセントエンコード形式に変換、またはデコードします(スペースを「+」にするフォーム形式にも対応)",
  },
  {
    href: "/url-parse",
    name: "URL解析",
    category: "encode",
    description:
      "URLをスキーム・ホスト名・ポート・パス・クエリ・フラグメントに分け、クエリパラメーターをデコードして一覧にします",
  },
  {
    href: "/html-escape",
    name: "HTMLエスケープ",
    category: "encode",
    description:
      "HTMLの特殊文字(<・>・&など)を文字参照にエスケープ、または文字参照を元の文字に戻します",
  },
  {
    href: "/uuid",
    name: "UUID生成",
    category: "generate",
    description:
      "UUID(v4・v7)を大文字・ハイフンなしなどの書式でまとめて生成し、UUIDのバージョンやv7の生成日時を解析します",
  },
  {
    href: "/password",
    name: "パスワード生成",
    category: "generate",
    description: "長さと文字の種類を指定して、ランダムなパスワードをまとめて生成します",
  },
  {
    href: "/hash",
    name: "ハッシュ生成",
    category: "generate",
    description: "テキストやファイルのSHA-1・SHA-256・SHA-384・SHA-512ハッシュ(HMACも)を計算します",
  },
  {
    href: "/diff",
    name: "テキスト差分",
    category: "text",
    description: "2つのテキストの差分(diff)を行単位で表示し、変更された文字も強調します",
  },
  {
    href: "/regex",
    name: "正規表現テスター",
    category: "text",
    description: "正規表現をテキストに当て、一致した箇所・キャプチャグループ・置換結果を表示します",
  },
  {
    href: "/base-convert",
    name: "進数変換",
    category: "value",
    description:
      "整数を2進数・8進数・10進数・16進数に相互に変換します(大きな整数・負の数・2の補数・0xなどの接頭辞・桁区切りに対応)",
  },
  {
    href: "/color",
    name: "カラーコード変換",
    category: "value",
    description:
      "カラーコードや色名をHEX・RGB・HSLに相互に変換し、文字色と背景色のコントラスト比(WCAG)を確かめます",
  },
  {
    href: "/subnet",
    name: "IPアドレス・サブネット計算",
    category: "value",
    description:
      "IPv4・IPv6のアドレスとプレフィックス長(CIDR)から、範囲・ホスト数・サブネットマスクなどを計算します",
  },
  {
    href: "/cron",
    name: "cron式の解説",
    category: "datetime",
    description: "cron式の意味を日本語で説明し、次の実行日時を一覧にします",
  },
  {
    href: "/wareki",
    name: "和暦・西暦変換",
    category: "datetime",
    description:
      "西暦と和暦(明治〜令和の元号)を相互に変換し、年月日なら改元日の前後も正しく元号を判定します",
  },
  {
    href: "/zenkaku-hankaku",
    name: "全角・半角変換",
    category: "text",
    description:
      "英数字・記号・スペース・カタカナを、種類を選んで全角から半角、半角から全角に変換します",
  },
  {
    href: "/case-convert",
    name: "命名規則の変換",
    category: "text",
    description:
      "変数名などをcamelCase・PascalCase・snake_case・CONSTANT_CASE・kebab-caseなどの命名規則にまとめて変換します",
  },
  {
    href: "/unicode",
    name: "Unicode文字の解析・正規化",
    category: "text",
    description:
      "文字列を1文字ずつコードポイント・UTF-8・UTF-16に分解して見えない文字を示し、NFC・NFD・NFKC・NFKDに正規化します",
  },
];

// 分類ごとのツール。分類の中は tools に書いた順
export const toolsByCategory = TOOL_CATEGORIES.map((category) => ({
  ...category,
  tools: tools.filter((tool) => tool.category === category.id),
}));

export const findTool = (href: string): Tool => {
  const tool = tools.find((t) => t.href === href);
  if (!tool) {
    throw new Error(`Unknown tool: ${href}`);
  }
  return tool;
};

// 検索結果・SNS向けの説明には、どのツールにも共通する特長(入力を送信しないこと)を添える
export const META_DESCRIPTION_SUFFIX = "。ブラウザ内で処理し、データは送信されません。";

// openGraph は親レイアウトとマージされず丸ごと置き換わるため、共通項目もここで指定する
export const toolMetadata = (href: string): Metadata => {
  const tool = findTool(href);
  const title = `${tool.name} | ${SITE_NAME}`;
  const description = `${tool.description}${META_DESCRIPTION_SUFFIX}`;
  return {
    title: tool.name,
    description,
    alternates: { canonical: href },
    openGraph: {
      type: "website",
      siteName: SITE_NAME,
      locale: "ja_JP",
      url: href,
      title,
      description,
      images: [OG_IMAGE],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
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
