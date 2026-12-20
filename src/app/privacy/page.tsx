import type { Metadata } from "next";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import ExternalLink from "../ExternalLink";
import ToolPage from "../ToolPage";
import { CONTACT_FORM_URL, OG_IMAGE, PRIVACY_POLICY_PATH, SITE_NAME } from "../tools";

const TITLE = "プライバシーポリシー";
const DESCRIPTION =
  "デベロッパーツールのプライバシーポリシーです。入力したデータの扱いとアクセス解析について説明します。";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: PRIVACY_POLICY_PATH },
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    locale: "ja_JP",
    url: PRIVACY_POLICY_PATH,
    title: `${TITLE} | ${SITE_NAME}`,
    description: DESCRIPTION,
    images: [OG_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title: `${TITLE} | ${SITE_NAME}`,
    description: DESCRIPTION,
  },
};

// このサイトだけのプライバシーポリシー(以前は nulltemp.com の共通ページにリンクしていた)。
// GA に送る内容や、入力を送信しない・保存しないという扱いを変えたら、ここも直して最終更新日を更新する
export default function PrivacyPage() {
  return (
    <ToolPage title={TITLE}>
      <Box
        sx={{
          "& h2": { mt: 4, mb: 1 },
          "& p, & ul": { mt: 0, mb: 1.5, lineHeight: 1.8 },
          "& a": { color: "primary.main" },
        }}
      >
        <Typography variant="h2">適用範囲</Typography>
        <p>
          本プライバシーポリシーは、nulltemp が運営する「{SITE_NAME}
          」(https://dev-tools.nulltemp.com/、以下「本サイト」)に適用されます。運営者については
          <ExternalLink href="https://nulltemp.com/about/">
            nulltemp.com の「このサイトについて」
          </ExternalLink>
          をご覧ください。
        </p>

        <Typography variant="h2">入力したデータの扱いについて</Typography>
        <p>
          本サイトの各ツールに入力したテキストや選択したファイルは、すべてお使いのブラウザの中で処理され、運営者のサーバーや第三者に送信されることはありません。また、入力内容や結果をブラウザの保存領域(Cookie・localStorage
          など)に保存することもありません。ページを閉じたり再読み込みしたりすると消えます。
        </p>
        <p>
          コピーボタンを押すと、結果がお使いの端末のクリップボードにコピーされます。クリップボードの内容は本サイトから送信されません。
        </p>

        <Typography variant="h2">アクセス解析ツールについて</Typography>
        <p>
          本サイトでは、Googleによるアクセス解析ツール「Googleアナリティクス」を利用しています。Googleアナリティクスはトラフィックデータの収集のためにCookieを使用しています。このトラフィックデータは匿名で収集されており、個人を特定するものではありません。送信するのはページの閲覧の情報だけで、ツールに入力した内容やその結果は送信しません。
        </p>
        <p>
          この機能はCookieを無効にすることで収集を拒否することが出来ますので、お使いのブラウザの設定をご確認ください。また、
          <ExternalLink href="https://tools.google.com/dlpage/gaoptout">
            Googleアナリティクス オプトアウト アドオン
          </ExternalLink>
          を利用することでも収集を無効にできます。Googleによるデータの取り扱いについては、
          <ExternalLink href="https://policies.google.com/technologies/partner-sites">
            Googleのサービスを使用するサイトやアプリから収集した情報のGoogleによる使用
          </ExternalLink>
          をご確認ください。
        </p>

        <Typography variant="h2">お問い合わせについて</Typography>
        <p>
          お問い合わせはGoogleフォームを利用した
          <ExternalLink href={CONTACT_FORM_URL}>お問い合わせフォーム</ExternalLink>
          で受け付けています。本プライバシーポリシーに関するお問い合わせも、同じフォームで受け付けます。お問い合わせの際に入力いただいた情報は、お問い合わせへの回答のためにのみ利用し、法令に基づく場合を除き、第三者に提供することはありません。
        </p>

        <Typography variant="h2">免責事項</Typography>
        <p>
          本サイトのツールの結果や掲載している情報の正確性・安全性には可能な限り配慮していますが、その内容を保証するものではありません。本サイトの利用によって生じた損害等について、一切の責任を負いかねますのでご了承ください。また、本サイトからリンクしている外部サイトで提供される情報・サービス等についても、一切の責任を負いません。
        </p>

        <Typography variant="h2">プライバシーポリシーの変更について</Typography>
        <p>
          本プライバシーポリシーの内容は、必要に応じて予告なく変更することがあります。変更後の内容は本ページに掲載した時点から効力を生じるものとします。
        </p>

        <Typography sx={{ mt: 5, textAlign: "right", color: "text.secondary" }}>
          制定日：2026年12月12日
          <br />
          最終更新日：2026年12月12日
        </Typography>
      </Box>
    </ToolPage>
  );
}
