# dev-tools

小さな独立したデベロッパー向けユーティリティツール集です。Next.js (App Router) 製で、以下のURLに公開されています。

https://dev-tools.nulltemp.com

## 現在のツール

- 文字数カウンター (`/char-count`) — テキストの文字数を、空白・改行を除いた文字数、行数、UTF-8のバイト数とあわせてカウントします
- JSON整形 (`/json-formatter`) — JSONをインデント幅を選んで整形、または1行に圧縮(minify)し、構文エラーはその位置を示します
- JWTデコーダー (`/jwt-decoder`) — JWTのヘッダーとペイロードをデコードして表示し、発行日時・有効期限(iat・nbf・exp)を日時に直します（署名の検証は行いません）
- Unixタイムスタンプ変換 (`/unix-timestamp`) — Unixタイムスタンプ(秒・ミリ秒・マイクロ秒・ナノ秒)と日時を、ローカル時刻・UTC・ISO 8601で相互に変換します
- Base64エンコード・デコード (`/base64`) — テキストや画像などのファイルをBase64・data URLにエンコード、Base64をテキストやファイルにデコードします
- URLエンコード・デコード (`/url-encode`) — テキストをURLのパーセントエンコード形式に変換、またはデコードします(スペースを「+」にするフォーム形式にも対応)
- URL解析 (`/url-parse`) — URLをスキーム・ホスト名・ポート・パス・クエリ・フラグメントに分け、クエリパラメーターをデコードして一覧にします(同じ名前の重複・空の値・国際化ドメイン名に対応)
- HTMLエスケープ (`/html-escape`) — HTMLの特殊文字(<・>・&など)を文字参照にエスケープ、または文字参照を元の文字に戻します
- UUID生成 (`/uuid`) — UUID(v4・v7)を大文字・ハイフンなしなどの書式でまとめて生成し、UUIDのバージョンやv7の生成日時を解析します
- パスワード生成 (`/password`) — 長さと文字の種類を指定して、ランダムなパスワードをまとめて生成します
- ハッシュ生成 (`/hash`) — テキストやファイルのSHA-1・SHA-256・SHA-384・SHA-512ハッシュ(HMACも)を計算します
- テキスト差分 (`/diff`) — 2つのテキストの差分(diff)を行単位で表示し、変更された文字も強調します
- 正規表現テスター (`/regex`) — 正規表現をテキストに当て、一致した箇所・キャプチャグループ・置換結果を表示します
- 進数変換 (`/base-convert`) — 整数を2進数・8進数・10進数・16進数に相互に変換します(大きな整数・負の数・2の補数・0xなどの接頭辞・桁区切りに対応)
- カラーコード変換 (`/color`) — カラーコードや色名をHEX・RGB・HSLに相互に変換し、文字色と背景色のコントラスト比(WCAG)を確かめます(#rgb〜#rrggbbaa・rgb()・hsl()・CSS の色名、透明度に対応し、AA・AAA の合否を表示)
- IPアドレス・サブネット計算 (`/subnet`) — IPv4・IPv6のアドレスとプレフィックス長(CIDR)から、範囲・ホスト数・サブネットマスクなどを計算します(アドレスが範囲に含まれるかの判定、アドレスの種類の表示にも対応)
- cron式の解説 (`/cron`) — cron式の意味を日本語で説明し、次の実行日時を一覧にします(分 時 日 月 曜日の5フィールド、範囲・リスト・ステップ・名前・@daily などの別名、日と曜日の OR、タイムゾーンに対応)
- 和暦・西暦変換 (`/wareki`) — 西暦と和暦(明治〜令和の元号)を相互に変換し、年月日なら改元日の前後も正しく元号を判定します(元年・R7 などの略記、2019年5月のような日のない年月、改元のあった年の両方の元号、平成32年のような期間外の年の警告に対応)
- 全角・半角変換 (`/zenkaku-hankaku`) — 英数字・記号・スペース・カタカナを、種類を選んで全角から半角、半角から全角に変換します(半角カタカナの濁点・半濁点の合成・分解に対応)
- 命名規則の変換 (`/case-convert`) — 変数名などをcamelCase・PascalCase・snake_case・CONSTANT_CASE・kebab-caseなどの命名規則にまとめて変換します(Train-Case・dot.case・空白区切りも。複数行は1行ずつ変換し、XMLHttpRequest のような略語や数字を含む名前にも対応)
- Unicode文字の解析・正規化 (`/unicode`) — 文字列を1文字ずつコードポイント・UTF-8・UTF-16に分解して見えない文字を示し、NFC・NFD・NFKC・NFKDに正規化します(ゼロ幅スペース・BOM・異体字セレクタ・結合文字などの見えない文字の件数、濁点が分かれた文字や互換文字の検出に対応)

## Getting Started

パッケージマネージャーは npm を使用しています。Node.js は 24 が必要です（`.node-version` で 24、`package.json` の `engines` で `>=24` を指定しています）。

```bash
npm install
npm run dev      # 開発サーバー起動 (Next.js + Turbopack) http://localhost:3000
npm run build    # 本番ビルド
npm run start    # 本番ビルド (out/) を http://127.0.0.1:4203 で配信（E2E が使うポート）
npm run lint     # ESLint (eslint .)
npm run format   # Prettier で整形 (npm run format:check は確かめるだけ。Markdown は対象外)
npm test         # テスト実行 (Vitest)
```

テストは Vitest で、各ツールのロジック（`src/app/<tool-name>/*.ts`）の隣に `*.test.ts` として置いています。

画面の操作を確かめる E2E テストは Playwright で、`e2e/` に置いています。本番と同じ静的ファイルに対して動かすため、先にビルドしてから実行します（初回はブラウザのインストールも必要です）。

```bash
npx playwright install chromium  # 初回のみ
npm run build
npm run test:e2e
```

## ツールの追加方法

1. `src/app/<tool-name>/page.tsx` に新しいルートを作成する
2. `src/app/tools.ts` の `tools` 配列にツール（`href`・`name`・`category`・`description`）を追加する（サイドバー・ホームのカード・サイトマップはここから自動生成されます。`category` は同じファイルの `TOOL_CATEGORIES` から選び、サイドバーとホームではその分類の見出しの下に並びます）
3. `src/app/<tool-name>/layout.tsx` を作成し、`export const metadata = toolMetadata("/<tool-name>");` でタイトル・canonical・OGPを設定し、`<JsonLd data={toolJsonLd("/<tool-name>")} />` で構造化データを出力する（既存ツールの `layout.tsx` を参照）
4. `src/app/toolGuides.ts` にツールの処理の流れ（`flow`）・使い方の手順（`usage`）・用語の解説（`terms`）を追加し、`ToolPage` に `guide={toolGuides["/<tool-name>"]}` を渡す（ツールの下に解説として表示されます。`src/app/tools.test.ts` と `e2e/site.spec.ts` が全ツールに解説があることを確かめるので、ないとテストが失敗します）

あわせて、次のことも守ってください。

- ページは `ToolPage` で包み、`findTool("/<tool-name>")` の `name`・`description` を渡す（見出しをナビゲーションと揃えるため）。入力欄には `aria-label` を付ける（見えるラベル `label` もあるときは、`aria-label` にその文字列を含める。WCAG 2.5.3 Label in Name）
- ボタンを押して結果を出すツールは、成功したことを `useStatusMessage`・`StatusMessage` でスクリーンリーダーに伝える（WCAG 4.1.3）
- ロジックは `page.tsx` に書かず、隣のモジュール（例: `jwt-decoder/decodeJwt.ts`）に切り出して `*.test.ts` で単体テストする
- 主な操作の E2E テストを `e2e/tools.spec.ts` に追加する（ナビゲーション・見出し・横はみ出しは `e2e/site.spec.ts` が全ツール分を確かめます）

詳しい手順と決まりごとは [CLAUDE.md](./CLAUDE.md) の「Adding a new tool」を参照してください。

各ツールページは `"use client"` の自己完結したコンポーネントで、独自の `useState` ベースのロジックのみを持ちます（ツール間の共有状態・APIレイヤー・データフェッチはありません）。

スタイリングは MUI (Material UI) に統一しています。配色・ダークモード・フォントなどは `src/app/theme.ts` で管理し、各ページは MUI コンポーネントと `sx` で組み立ててください。ページの外枠には `ToolPage`、コピー付きの整形済み表示には `CodeBlock` を使います。

詳細なアーキテクチャ方針は [CLAUDE.md](./CLAUDE.md) を参照してください。

未対応の改善点は [GitHub の Issue](https://github.com/nulltemp/dev-tools/issues) で管理しています。

## Cloudflare Workers への移行（#152）

いまの本番は Cloudflare Pages（`master` ブランチ）です。`wrangler.jsonc` は Workers で同じ `out/` を配信するための設定で、切り替えは次の順に行います。

1. Cloudflare のダッシュボードで Worker `dev-tools` を作り、このリポジトリをつなぐ。本番のブランチは `master`、ビルドコマンドは空欄、デプロイコマンドは `npx wrangler deploy`、`master` 以外のブランチのコマンドは `npx wrangler preview`
2. `*.workers.dev` の URL で表示・404・レスポンスヘッダーを確かめる
3. Pages のカスタムドメイン `dev-tools.nulltemp.com` を外し、残っている CNAME を消したら、すぐに Worker の Domains に足す（この間はつながらないことがある）
4. `wrangler.jsonc` に `routes`（`custom_domain: true`）と `"workers_dev": false` を足し、ドキュメントの「Cloudflare Pages」を直す

戻すときは Worker からドメインを外して Pages に付け直します。確認が終わるまで Pages のプロジェクトは消しません。手元では `npx wrangler dev` で `_headers` と 404 まで確かめられ、`npx wrangler deploy --dry-run` でデプロイせずに中身を確かめられます。
