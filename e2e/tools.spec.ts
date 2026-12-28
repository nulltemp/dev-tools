import { definition, errorAlert, expect, resultBlock, test } from "./fixtures";

// 読み上げ専用の role="status"(StatusMessage)
const announced = (page: import("@playwright/test").Page) => page.getByRole("status");

test.describe("文字数カウンター", () => {
  test("絵文字の結合も1文字として数える", async ({ page }) => {
    await page.goto("/char-count");
    await page.getByLabel("文字数を数えるテキスト").fill("こんにちは👨‍👩‍👧");
    await expect(page.getByText("文字数", { exact: true }).locator("..")).toHaveText("文字数6");
  });

  test("空白・改行を除いた文字数、行数、バイト数を表示する", async ({ page }) => {
    await page.goto("/char-count");
    await page.getByLabel("文字数を数えるテキスト").fill("あい う\nab");
    const stat = (label: string) => page.getByText(label, { exact: true }).locator("..");
    await expect(stat("文字数")).toHaveText("文字数7");
    await expect(stat("空白・改行を除いた文字数")).toHaveText("空白・改行を除いた文字数5");
    await expect(stat("行数")).toHaveText("行数2");
    await expect(stat("バイト数（UTF-8）")).toHaveText("バイト数（UTF-8）13");
  });
});

test.describe("JSON整形", () => {
  test("整形した結果を表示してコピーできる", async ({ page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.goto("/json-formatter");
    await page.getByLabel("整形するJSON").fill('{"a":1,"b":[true,null]}');
    await page.getByRole("button", { name: "整形" }).click();

    const expected = '{\n  "a": 1,\n  "b": [\n    true,\n    null\n  ]\n}';
    const result = resultBlock(page, "整形結果");
    await expect(result.locator("pre")).toHaveText(expected);

    await result.getByRole("button", { name: "整形結果をコピー" }).click();
    await expect(result.getByRole("button", { name: "コピーしました" })).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(expected);
  });

  test("インデント幅を選び、Ctrl+Enter で整形できる", async ({ page }) => {
    await page.goto("/json-formatter");
    await page.getByRole("button", { name: "4スペース" }).click();
    const input = page.getByLabel("整形するJSON");
    await input.fill('{"a":[1]}');
    await input.press("Control+Enter");
    const result = resultBlock(page, "整形結果");
    await expect(result.locator("pre")).toHaveText('{\n    "a": [\n        1\n    ]\n}');

    await page.getByRole("button", { name: "2スペース" }).click();
    await expect(result.locator("pre")).toHaveText('{\n  "a": [\n    1\n  ]\n}');
  });

  test("圧縮した結果を表示する", async ({ page }) => {
    await page.goto("/json-formatter");
    await page.getByLabel("整形するJSON").fill('{\n  "a": 1,\n  "b": [ true ]\n}');
    await page.getByRole("button", { name: "圧縮" }).click();
    await expect(resultBlock(page, "圧縮結果").locator("pre")).toHaveText('{"a":1,"b":[true]}');
  });

  test("不正なJSONはエラーを表示し、入力を変えると消える", async ({ page }) => {
    await page.goto("/json-formatter");
    const input = page.getByLabel("整形するJSON");
    await input.fill('{"a":1');
    await page.getByRole("button", { name: "整形" }).click();
    await expect(errorAlert(page)).toBeVisible();

    await input.fill('{"a":1}');
    await expect(errorAlert(page)).toHaveCount(0);

    // 見えない文字はコードポイントと名前で示す(#109)
    await input.fill('{"a":\u30001}');
    await page.getByRole("button", { name: "整形" }).click();
    await expect(errorAlert(page)).toContainText("予期しない文字U+3000(全角スペース)があります");
  });
});

test.describe("JWTデコーダー", () => {
  test("ヘッダー・ペイロードと有効期限を表示する", async ({ page }) => {
    await page.goto("/jwt-decoder");
    // {"alg":"HS256","typ":"JWT"}.{"sub":"1234567890","iat":1516239022,"exp":1516239022}
    await page
      .getByLabel("デコードするJWT")
      .fill(
        "Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwiaWF0IjoxNTE2MjM5MDIyLCJleHAiOjE1MTYyMzkwMjJ9.sig"
      );
    await page.getByRole("button", { name: "デコード" }).click();

    await expect(resultBlock(page, "ヘッダー").locator("pre")).toContainText('"alg": "HS256"');
    await expect(resultBlock(page, "ペイロード").locator("pre")).toContainText(
      '"sub": "1234567890"'
    );
    await expect(resultBlock(page, "ペイロード")).toContainText(
      "有効期限(exp): 2018/1/18 10:30:22(期限切れ)"
    );
    await expect(resultBlock(page, "署名").locator("pre")).toHaveText("sig");
  });

  test("JWTでない入力はエラーにする", async ({ page }) => {
    await page.goto("/jwt-decoder");
    await page.getByLabel("デコードするJWT").fill("not-a-jwt");
    await page.getByRole("button", { name: "デコード" }).click();
    await expect(errorAlert(page)).toBeVisible();
    await expect(resultBlock(page, "ヘッダー")).toHaveCount(0);
  });
});

test.describe("Unixタイムスタンプ変換", () => {
  test("タイムスタンプを日時に変換する", async ({ page }) => {
    await page.goto("/unix-timestamp");
    await page.getByLabel("変換するUnixタイムスタンプ").fill("1700000000");
    await expect(definition(page, "ローカル(Asia/Tokyo)")).toHaveText("2023-11-15 07:13:20");
    await expect(definition(page, "UTC")).toHaveText("2023-11-14 22:13:20");
    await expect(page.getByText("秒として解釈しました")).toBeVisible();

    await page.getByRole("button", { name: "ミリ秒", exact: true }).click();
    await expect(definition(page, "UTC")).toHaveText("1970-01-20 16:13:20");
  });

  test("マイクロ秒の値を桁数から自動判定する", async ({ page }) => {
    await page.goto("/unix-timestamp");
    await page.getByLabel("変換するUnixタイムスタンプ").fill("1700000000000000");
    await expect(definition(page, "UTC")).toHaveText("2023-11-14 22:13:20");
    await expect(page.getByText("マイクロ秒として解釈しました")).toBeVisible();
  });

  test("日時をタイムスタンプに変換する(タイムゾーンを切り替えられる)", async ({ page }) => {
    await page.goto("/unix-timestamp");
    await page.getByLabel("変換する日時").fill("2023-11-15 07:13:20");
    await expect(definition(page, "秒")).toHaveText("1700000000");

    await page.getByRole("button", { name: "UTC", exact: true }).click();
    await expect(definition(page, "秒")).toHaveText("1700032400");
  });

  test("数値でない入力はエラーにする", async ({ page }) => {
    await page.goto("/unix-timestamp");
    await page.getByLabel("変換するUnixタイムスタンプ").fill("abc");
    await expect(errorAlert(page)).toBeVisible();
  });
});

test.describe("Base64エンコード・デコード", () => {
  test("エンコードし、結果を入力に移してデコードで戻せる", async ({ page }) => {
    await page.goto("/base64");
    await page.getByLabel("エンコードするテキスト").fill("こんにちは 👍");
    await expect(resultBlock(page, "エンコード結果").locator("pre")).toHaveText(
      "44GT44KT44Gr44Gh44GvIPCfkY0="
    );

    await page.getByLabel("URLセーフ(Base64URL)").check();
    await expect(resultBlock(page, "エンコード結果").locator("pre")).toHaveText(
      "44GT44KT44Gr44Gh44GvIPCfkY0"
    );

    await page.getByRole("button", { name: "結果を入力にしてデコード" }).click();
    await expect(page.getByLabel("デコードするテキスト")).toHaveValue(
      "44GT44KT44Gr44Gh44GvIPCfkY0"
    );
    await expect(resultBlock(page, "デコード結果").locator("pre")).toHaveText("こんにちは 👍");
  });

  test("Base64でない入力はエラーにする", async ({ page }) => {
    await page.goto("/base64");
    await page.getByRole("button", { name: "デコード", exact: true }).click();
    await page.getByLabel("デコードするテキスト").fill("abc*");
    await expect(errorAlert(page)).toContainText("「*」");
  });

  test("ファイルを Base64 と data URL にする", async ({ page, externalRequests }) => {
    await page.goto("/base64");
    await page.waitForLoadState("networkidle");
    // ページ読み込み時の計測タグ(本番ビルドの GA)は除き、操作中の通信だけを見る
    externalRequests.length = 0;
    await page.getByLabel("Base64にするファイル").setInputFiles({
      name: "pixel.png",
      mimeType: "image/png",
      buffer: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0xff]),
    });
    await expect(page.getByText("pixel.png(9 バイト、image/png)")).toBeVisible();
    await expect(resultBlock(page, "ファイルのBase64").locator("pre")).toHaveText("iVBORw0KGgr/");
    await expect(resultBlock(page, "data URL").locator("pre")).toHaveText(
      "data:image/png;base64,iVBORw0KGgr/"
    );
    // 結果が出たことをスクリーンリーダーにも伝える(#146)
    await expect(announced(page)).toHaveText("pixel.pngをBase64にしました");
    await page.getByLabel("URLセーフ(Base64URL)").check();
    await expect(resultBlock(page, "ファイルのBase64").locator("pre")).toHaveText("iVBORw0KGgr_");
    await page.waitForLoadState("networkidle");
    expect(externalRequests.filter((url) => url.includes("iVBORw0KGgr"))).toEqual([]);
  });

  test("先頭の BOM を残して知らせ、エンコードし直すと元に戻る", async ({ page }) => {
    await page.goto("/base64");
    await page.getByRole("button", { name: "デコード", exact: true }).click();
    await page.getByLabel("デコードするテキスト").fill("77u/aGk=");
    await expect(page.locator(".MuiAlert-colorInfo")).toContainText("BOM(EF BB BF)があります");
    await page.getByRole("button", { name: "結果を入力にしてエンコード" }).click();
    await expect(resultBlock(page, "エンコード結果").locator("pre")).toHaveText("77u/aGk=");
  });

  test("Shift_JIS のテキストを読み、16進ダンプも表示する", async ({ page }) => {
    await page.goto("/base64");
    await page.getByRole("button", { name: "デコード", exact: true }).click();
    await page.getByLabel("デコードするテキスト").fill("k/qWe4zq");
    await expect(errorAlert(page)).toHaveCount(0);
    await expect(resultBlock(page, "Shift_JISとして読んだ結果").locator("pre")).toHaveText(
      "日本語"
    );
    await expect(resultBlock(page, "16進ダンプ").locator("pre")).toHaveText(
      "00000000  93 fa 96 7b 8c ea"
    );
  });

  test("バイナリのデコード結果を16進ダンプで表示し、ファイルとして保存できる", async ({ page }) => {
    await page.goto("/base64");
    await page.getByRole("button", { name: "デコード", exact: true }).click();
    await page.getByLabel("デコードするテキスト").fill("data:application/octet-stream;base64,AP/+");
    await expect(errorAlert(page)).toHaveCount(0);
    await expect(page.getByText("3 バイト(application/octet-stream)")).toBeVisible();
    await expect(resultBlock(page, "16進ダンプ").locator("pre")).toHaveText("00000000  00 ff fe");

    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: /ファイルとして保存/ }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toBe("decoded.bin");
  });
});

test.describe("URLエンコード・デコード", () => {
  test("エンコードとフォーム形式の切り替え", async ({ page }) => {
    await page.goto("/url-encode");
    await page.getByLabel("エンコードするテキスト").fill("東京 a&b");
    const result = resultBlock(page, "エンコード結果").locator("pre");
    await expect(result).toHaveText("%E6%9D%B1%E4%BA%AC%20a%26b");

    await page.getByLabel(/フォーム形式/).check();
    await expect(result).toHaveText("%E6%9D%B1%E4%BA%AC+a%26b");
  });

  test("デコードと不正な%のエラー", async ({ page }) => {
    await page.goto("/url-encode");
    await page.getByRole("button", { name: "デコード", exact: true }).click();
    const input = page.getByLabel("デコードするテキスト");
    await input.fill("%E6%9D%B1%E4%BA%AC");
    await expect(resultBlock(page, "デコード結果").locator("pre")).toHaveText("東京");

    await input.fill("100%");
    await expect(errorAlert(page)).toContainText("4文字目");
  });
});

test.describe("HTMLエスケープ", () => {
  test("エスケープと ASCII 以外の数値文字参照", async ({ page }) => {
    await page.goto("/html-escape");
    await page.getByLabel("エンコードするテキスト").fill(`<a title="x">&あ👍</a>`);
    const result = resultBlock(page, "エンコード結果").locator("pre");
    await expect(result).toHaveText("&lt;a title=&quot;x&quot;&gt;&amp;あ👍&lt;/a&gt;");

    await page.getByLabel("ASCII以外の文字も数値文字参照にする").check();
    await expect(result).toHaveText(
      "&lt;a title=&quot;x&quot;&gt;&amp;&#x3042;&#x1F44D;&lt;/a&gt;"
    );

    await page.getByRole("button", { name: "結果を入力にしてデコード" }).click();
    await expect(resultBlock(page, "デコード結果").locator("pre")).toHaveText(
      `<a title="x">&あ👍</a>`
    );
  });

  test("デコードと不正な数値文字参照のエラー", async ({ page }) => {
    await page.goto("/html-escape");
    await page.getByRole("button", { name: "デコード", exact: true }).click();
    const input = page.getByLabel("デコードするテキスト");
    await input.fill("&lt;p&gt;&#12354;&copy;");
    await expect(resultBlock(page, "デコード結果").locator("pre")).toHaveText("<p>あ©");

    await input.fill("ab&#xD800;");
    await expect(errorAlert(page)).toContainText("3文字目");
  });
});

test.describe("IPアドレス・サブネット計算", () => {
  test("範囲とマスクを計算し、アドレスが含まれるか調べる", async ({ page }) => {
    await page.goto("/subnet");
    const input = page.getByLabel("IPアドレスとプレフィックス長");
    await input.fill("192.168.10.5 255.255.254.0");
    await expect(definition(page, "CIDR表記")).toHaveText("192.168.10.0/23");
    await expect(definition(page, "ホストの範囲")).toHaveText("192.168.10.1 - 192.168.11.254");
    await expect(definition(page, "使えるホスト数")).toHaveText("510");

    const target = page.getByLabel("範囲に含まれるか調べるアドレス");
    await target.fill("192.168.11.20");
    await expect(page.getByText("192.168.11.20 はこの範囲に含まれます。")).toBeVisible();
    await target.fill("192.168.12.1");
    await expect(page.getByText("192.168.12.1 はこの範囲に含まれません。")).toBeVisible();
    await target.fill("");

    await input.fill("2001:db8::1/32");
    await expect(definition(page, "アドレス(完全表記)")).toHaveText(
      "2001:0db8:0000:0000:0000:0000:0000:0001"
    );

    await input.fill("192.168.10.5/33");
    await expect(errorAlert(page)).toContainText("0〜32");
    await expect(definition(page, "CIDR表記")).toHaveCount(0);
  });
});

test.describe("URL解析", () => {
  test("URLを分解し、クエリパラメーターをデコードして並べる", async ({ page }) => {
    await page.goto("/url-parse");
    const input = page.getByLabel("解析するURL");
    await input.fill("https://User@Example.com:8080/a%20b?q=%E3%81%82+x&a=1&a=2#top");

    await expect(definition(page, "スキーム")).toHaveText("https");
    await expect(definition(page, "ホスト名")).toHaveText("example.com");
    await expect(definition(page, "ポート")).toHaveText("8080");
    await expect(definition(page, "パス(デコード後)")).toHaveText("/a b");
    await expect(definition(page, "フラグメント")).toHaveText("top");

    const params = page.getByRole("table", { name: /クエリパラメーター/ });
    await expect(page.getByRole("heading", { name: "クエリパラメーター(3件)" })).toBeVisible();
    const rows = params.locator("tbody tr");
    await expect(rows).toHaveCount(3);
    await expect(rows.nth(0).locator("td").nth(0)).toHaveText("q");
    await expect(rows.nth(0).locator("td").nth(1)).toHaveText("あ x");
    await expect(rows.nth(2).locator("td").nth(1)).toHaveText("2");

    await input.fill("example.com/?a=1");
    await expect(errorAlert(page)).toContainText("スキーム");
    await expect(definition(page, "スキーム")).toHaveCount(0);

    await input.fill("localhost:3000");
    await expect(errorAlert(page)).toContainText("https://localhost:3000 のようにスキームを付けて");
    await expect(definition(page, "スキーム")).toHaveCount(0);
  });
});

test.describe("UUID生成", () => {
  const V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
  const V7_COMPACT_UPPER = /^[0-9A-F]{12}7[0-9A-F]{3}[89AB][0-9A-F]{15}$/;

  const generated = async (page: import("@playwright/test").Page) =>
    (await resultBlock(page, /生成結果/)
      .locator("pre")
      .textContent())!.split("\n");

  test("指定した個数の v4 を生成する", async ({ page }) => {
    await page.goto("/uuid");
    await page.getByLabel("個数").fill("3");
    await page.getByRole("button", { name: "生成", exact: true }).click();

    const uuids = await generated(page);
    expect(uuids).toHaveLength(3);
    for (const uuid of uuids) expect(uuid).toMatch(V4);
    expect(new Set(uuids).size).toBe(3);
  });

  test("v7 を書式を変えて表示し、個数は上限で止める", async ({ page }) => {
    await page.goto("/uuid");
    await page.getByRole("button", { name: "v7" }).click();
    await page.getByLabel("個数").fill("1000");
    await page.getByRole("button", { name: "生成", exact: true }).click();
    await expect(page.getByLabel("個数")).toHaveValue("100");

    await page.getByLabel("大文字").check();
    await page.getByLabel("ハイフンを入れる").uncheck();
    const uuids = await generated(page);
    expect(uuids).toHaveLength(100);
    for (const uuid of uuids) expect(uuid).toMatch(V7_COMPACT_UPPER);
    expect(uuids).toEqual([...uuids].sort());
  });

  test("バージョンを変えると前の結果は消える", async ({ page }) => {
    await page.goto("/uuid");
    await page.getByRole("button", { name: "生成", exact: true }).click();
    await expect(resultBlock(page, /生成結果/)).toBeVisible();
    await page.getByRole("button", { name: "v7" }).click();
    await expect(resultBlock(page, /生成結果/)).toHaveCount(0);
  });

  test("UUIDを解析し、v7 の生成日時を表示する", async ({ page }) => {
    await page.goto("/uuid");
    const input = page.getByLabel("解析するUUID");
    await input.fill("urn:uuid:017F22E2-79B0-7CC3-98C4-DC0C0C07398F");
    await expect(definition(page, "正規化した表記")).toHaveText(
      "017f22e2-79b0-7cc3-98c4-dc0c0c07398f"
    );
    await expect(definition(page, "バージョン")).toHaveText("v7(Unixミリ秒の時刻とランダム)");
    await expect(definition(page, "バリアント")).toHaveText("RFC 9562(標準)");
    // E2E のタイムゾーンは Asia/Tokyo
    await expect(definition(page, "生成日時(Asia/Tokyo)")).toHaveText("2022-02-23 04:22:22");
    await expect(definition(page, "生成日時(ISO 8601)")).toHaveText("2022-02-22T19:22:22Z");
    await expect(definition(page, "Unixミリ秒")).toHaveText("1645557742000");

    await input.fill("017f22e2-79b0-7cc3-98c4-dc0c0c07398g");
    await expect(errorAlert(page)).toContainText("36文字目の「g」");
    await expect(definition(page, "正規化した表記")).toHaveCount(0);

    await input.fill("00000000-0000-0000-0000-000000000000");
    await expect(definition(page, "種類")).toContainText("Nil UUID");
  });
});

test.describe("パスワード生成", () => {
  const generated = async (page: import("@playwright/test").Page) =>
    (await resultBlock(page, /生成結果/)
      .locator("pre")
      .textContent())!.split("\n");

  test("指定した長さ・個数で、選んだ種類の文字を必ず含めて生成する", async ({ page }) => {
    await page.goto("/password");
    await page.getByLabel("長さ").fill("12");
    await page.getByLabel("個数").fill("3");
    await page.getByRole("button", { name: "生成", exact: true }).click();

    const passwords = await generated(page);
    expect(passwords).toHaveLength(3);
    for (const password of passwords) {
      expect(password).toHaveLength(12);
      expect(password).toMatch(/[A-Z]/);
      expect(password).toMatch(/[a-z]/);
      expect(password).toMatch(/[0-9]/);
      expect(password).toMatch(/[^A-Za-z0-9]/);
    }
    expect(new Set(passwords).size).toBe(3);
  });

  test("数字だけ・紛らわしい文字を除いて生成し、エントロピーを表示する", async ({ page }) => {
    await page.goto("/password");
    await page.getByLabel("英大文字(A-Z)").uncheck();
    await page.getByLabel("英小文字(a-z)").uncheck();
    await page.getByLabel("記号(!#$%など)").uncheck();
    await page.getByLabel("紛らわしい文字(0 O o 1 l I |)を除く").check();
    await page.getByLabel("長さ").fill("20");
    // 8種類の数字で20文字: 20 × log2(8) = 60ビット
    await expect(page.getByText("エントロピー: 約60ビット")).toBeVisible();
    await page.getByRole("button", { name: "生成", exact: true }).click();

    for (const password of await generated(page)) expect(password).toMatch(/^[2-9]{20}$/);
  });

  test("種類をすべて外すと生成できず、条件を変えると前の結果は消える", async ({ page }) => {
    await page.goto("/password");
    await page.getByRole("button", { name: "生成", exact: true }).click();
    await expect(resultBlock(page, /生成結果/)).toBeVisible();
    await page.getByLabel("数字(0-9)").uncheck();
    await expect(resultBlock(page, /生成結果/)).toHaveCount(0);

    await page.getByLabel("英大文字(A-Z)").uncheck();
    await page.getByLabel("英小文字(a-z)").uncheck();
    await page.getByLabel("記号(!#$%など)").uncheck();
    await expect(errorAlert(page)).toHaveText("文字の種類を1つ以上選んでください");
    await expect(page.getByRole("button", { name: "生成", exact: true })).toBeDisabled();
  });
});

test.describe("ハッシュ生成", () => {
  test("SHA-256 などを計算し、出力形式を切り替えられる", async ({ page }) => {
    await page.goto("/hash");
    await page.getByLabel("ハッシュを計算するテキスト").fill("abc");
    const sha256 = resultBlock(page, "SHA-256").locator("pre");
    await expect(sha256).toHaveText(
      "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"
    );
    await expect(resultBlock(page, "SHA-1").locator("pre")).toHaveText(
      "a9993e364706816aba3e25717850c26c9cd0d89d"
    );

    await page.getByRole("button", { name: "16進(大文字)" }).click();
    await expect(sha256).toHaveText(
      "BA7816BF8F01CFEA414140DE5DAE2223B00361A396177A9CB410FF61F20015AD"
    );
    await page.getByRole("button", { name: "Base64" }).click();
    await expect(sha256).toHaveText("ungWv48Bz+pBQUDeXa4iI7ADYaOWF3qctBD/YfIAFa0=");
  });

  test("HMAC を計算し、入力を消すと結果も消える", async ({ page }) => {
    await page.goto("/hash");
    const input = page.getByLabel("ハッシュを計算するテキスト");
    await input.fill("what do ya want for nothing?");
    await page.getByLabel("HMAC", { exact: true }).check();
    await page.getByLabel("HMACの秘密鍵").fill("Jefe");
    await expect(resultBlock(page, "HMAC-SHA-256").locator("pre")).toHaveText(
      "5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843"
    );

    await input.fill("");
    await expect(resultBlock(page, "HMAC-SHA-256")).toHaveCount(0);
  });

  test("HMAC の秘密鍵が空なら、エラーではなく鍵の入力を案内する", async ({ page }) => {
    await page.goto("/hash");
    await page.getByLabel("ハッシュを計算するテキスト").fill("abc");
    await page.getByLabel("HMAC", { exact: true }).check();
    await expect(page.getByLabel("HMACの秘密鍵")).toBeFocused();
    await expect(page.getByText("秘密鍵を入力してください")).toBeVisible();
    await expect(errorAlert(page)).toHaveCount(0);
    await expect(resultBlock(page, "HMAC-SHA-256")).toHaveCount(0);
  });

  test("ファイルのハッシュを計算し、貼り付けた値と照合する", async ({ page, externalRequests }) => {
    await page.goto("/hash");
    await page.waitForLoadState("networkidle");
    // ページ読み込み時の計測タグ(本番ビルドの GA)は除き、操作中の通信だけを見る
    externalRequests.length = 0;
    await page.getByRole("button", { name: "ファイル", exact: true }).click();
    await page.getByLabel("ハッシュを計算するファイル").setInputFiles({
      name: "abc.txt",
      mimeType: "text/plain",
      buffer: Buffer.from("abc"),
    });
    await expect(page.getByText("abc.txt(3 バイト)")).toBeVisible();
    await expect(resultBlock(page, "SHA-256").locator("pre")).toHaveText(
      "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"
    );
    await expect(resultBlock(page, "SHA-1").locator("pre")).toHaveText(
      "a9993e364706816aba3e25717850c26c9cd0d89d"
    );

    // 計算が終わったことをスクリーンリーダーにも伝える(#146)
    await expect(announced(page)).toHaveText("abc.txtのハッシュを計算しました");

    const expected = page.getByLabel("照合する値");
    await expected.fill("BA7816BF8F01CFEA414140DE5DAE2223B00361A396177A9CB410FF61F20015AD");
    await expect(page.getByText("SHA-256 の値と一致しました。")).toBeVisible();
    await expected.fill("deadbeef");
    await expect(page.getByText("どのアルゴリズムの値とも一致しません。")).toBeVisible();

    // テキストに戻すとファイルの結果は出さない
    await page.getByRole("button", { name: "テキスト", exact: true }).click();
    await expect(resultBlock(page, "SHA-256")).toHaveCount(0);
    await expect(announced(page)).toBeEmpty();
    await page.waitForLoadState("networkidle");
    expect(externalRequests).toEqual([]);
  });
});

test.describe("テキスト差分", () => {
  test("追加・削除された行と変更された文字を表示し、unified diff でコピーできる", async ({
    page,
    context,
  }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.goto("/diff");
    await page.getByLabel("変更前のテキスト").fill("host: a\nport: 8080\nold");
    await page.getByLabel("変更後のテキスト").fill("host: a\nport: 8081");

    const result = resultBlock(page, "差分");
    await expect(result.getByText("追加 1 行・削除 2 行")).toBeVisible();
    const rows = result.locator("tbody tr");
    await expect(rows).toHaveText(["11host: a", "2-port: 8080", "3-old", "2+port: 8081"]);
    await expect(rows.nth(1).locator("mark")).toHaveText("0");
    await expect(rows.nth(3).locator("mark")).toHaveText("1");

    await result.getByRole("button", { name: "unified diff 形式でコピー" }).click();
    await expect(result.getByRole("button", { name: "コピーしました" })).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
      "--- 変更前\n+++ 変更後\n@@ -1,3 +1,2 @@\n host: a\n-port: 8080\n-old\n+port: 8081\n"
    );
  });

  test("変更から離れた変更のない行を畳み、展開・すべて表示できる", async ({ page }) => {
    await page.goto("/diff");
    const before = Array.from({ length: 20 }, (_, i) => `line ${i + 1}`);
    const after = before.map((line, i) => (i === 9 ? "changed" : line));
    await page.getByLabel("変更前のテキスト").fill(before.join("\n"));
    await page.getByLabel("変更後のテキスト").fill(after.join("\n"));

    const result = resultBlock(page, "差分");
    const rows = result.locator("tbody tr");
    // 10行目の変更(2行)と前後3行ずつ、その前後の6行・7行は畳む
    await expect(rows).toHaveCount(10);
    await expect(rows.first()).toHaveText("… 6 行の変更なし(表示する)");
    await expect(rows.last()).toHaveText("… 7 行の変更なし(表示する)");

    await result.getByRole("button", { name: "… 6 行の変更なし(表示する)" }).click();
    await expect(rows).toHaveCount(15);
    await expect(rows.first()).toHaveText("11line 1");

    await result.getByLabel("変更のない行もすべて表示").check();
    await expect(rows).toHaveCount(21);
    await expect(result.locator('tbody tr[data-type="skip"]')).toHaveCount(0);
  });

  test("畳んだ行をキーボードで展開すると、開いた最初の行にフォーカスが移る(#149)", async ({
    page,
  }) => {
    await page.goto("/diff");
    const before = Array.from({ length: 60 }, (_, i) => `line ${i + 1}`);
    const after = before.map((line, i) => (i === 5 || i === 50 ? "changed" : line));
    await page.getByLabel("変更前のテキスト").fill(before.join("\n"));
    const afterField = page.getByLabel("変更後のテキスト");
    await afterField.fill(after.join("\n"));

    const result = resultBlock(page, "差分");
    const middle = result.getByRole("button", { name: "… 38 行の変更なし(表示する)" });
    await middle.press("Enter");
    const firstOpened = result.locator("tbody tr", { hasText: /^1010line 10$/ });
    await expect(firstOpened).toBeFocused();
    await expect(firstOpened).toHaveCSS("outline-style", "solid");
    await page.keyboard.press("Tab");
    await expect(result.getByRole("button", { name: "… 6 行の変更なし(表示する)" })).toBeFocused();

    // 差分を作り直すと畳み直し、フォーカスは入力欄に残る。同じ位置をもう一度開いても移る
    await afterField.fill(`${after.join("\n")}!`);
    await expect(middle).toBeVisible();
    await expect(afterField).toBeFocused();
    await middle.press("Enter");
    await expect(firstOpened).toBeFocused();
  });

  test("空白・大文字小文字の違いを無視でき、差分がなければそう表示する", async ({ page }) => {
    await page.goto("/diff");
    await page.getByLabel("変更前のテキスト").fill("Hello  World");
    await page.getByLabel("変更後のテキスト").fill("hello world");
    await expect(resultBlock(page, "差分").getByText("追加 1 行・削除 1 行")).toBeVisible();

    await page.getByLabel("空白の違いを無視").check();
    await page.getByLabel("大文字・小文字を無視").check();
    await expect(page.getByText("差分はありません。")).toBeVisible();
    await expect(resultBlock(page, "差分")).toHaveCount(0);

    await page.getByLabel("変更前のテキスト").fill("");
    await page.getByLabel("変更後のテキスト").fill("");
    await expect(page.getByText("差分はありません。")).toHaveCount(0);
  });
});

test.describe("正規表現テスター", () => {
  test("一致した箇所とキャプチャグループを表示し、置換結果をコピーできる", async ({
    page,
    context,
  }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.goto("/regex");
    await page.getByLabel("正規表現のパターン").fill("(?<year>\\d{4})-(\\d{2})");
    await page.getByLabel("テスト文字列").fill("from 2026-11 to 2027-01");

    const highlighted = page.getByRole("region", { name: "一致した箇所" });
    await expect(highlighted.getByRole("status")).toHaveText("2 件一致");
    await expect(highlighted.locator("mark")).toHaveText(["2026-11", "2027-01"]);
    const list = page.getByRole("region", { name: "一致の一覧" });
    await expect(list.getByRole("listitem").first()).toContainText("位置 5〜12");
    await expect(list.getByRole("listitem").first()).toContainText('グループ <year>"2026"');

    // g を外すと最初の1件だけになる
    await page.getByRole("button", { name: "全体(g)" }).click();
    await expect(highlighted.getByRole("status")).toHaveText("1 件一致");
    await page.getByRole("button", { name: "全体(g)" }).click();

    await page.getByLabel("置換する").check();
    await page.getByLabel("置換文字列").fill("$2/$<year>");
    const replaced = resultBlock(page, "置換結果");
    await expect(replaced.locator("pre")).toHaveText("from 11/2026 to 01/2027");
    await replaced.getByRole("button", { name: "置換結果をコピー" }).click();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
      "from 11/2026 to 01/2027"
    );
  });

  test("構文エラーを表示し、パターンを直すと消える", async ({ page }) => {
    await page.goto("/regex");
    await page.getByLabel("テスト文字列").fill("abc");
    const pattern = page.getByLabel("正規表現のパターン");
    await pattern.fill("(a");
    await expect(errorAlert(page)).toContainText("正規表現が正しくありません");
    await pattern.fill("(a)");
    await expect(errorAlert(page)).toHaveCount(0);
    await expect(page.getByRole("region", { name: "一致した箇所" }).locator("mark")).toHaveText(
      "a"
    );
  });

  test("u と v のフラグは片方を選ぶともう片方が外れる", async ({ page }) => {
    await page.goto("/regex");
    await page.getByLabel("正規表現のパターン").fill("a");
    await page.getByLabel("テスト文字列").fill("a");
    const u = page.getByRole("button", { name: "Unicode(u)" });
    const v = page.getByRole("button", { name: "Unicode 集合(v)" });
    await u.click();
    await expect(u).toHaveAttribute("aria-pressed", "true");
    await v.click();
    await expect(v).toHaveAttribute("aria-pressed", "true");
    await expect(u).toHaveAttribute("aria-pressed", "false");
    await expect(errorAlert(page)).toHaveCount(0);
    await expect(page.getByRole("region", { name: "一致した箇所" }).getByRole("status")).toHaveText(
      "1 件一致"
    );
    await u.click();
    await expect(v).toHaveAttribute("aria-pressed", "false");
  });

  test("終わらない照合の途中で直したパターンは、中断を待たずに照合できる(#148)", async ({
    page,
  }) => {
    await page.goto("/regex");
    await page.getByLabel("テスト文字列").fill(`${"a".repeat(40)}!`);
    const pattern = page.getByLabel("正規表現のパターン");
    await pattern.fill("(a+)+$");
    // 照合が始まって Worker が動けなくなるのを待つ(中断の 2 秒より短く)
    await page.waitForTimeout(500);
    await pattern.fill("a+");
    await expect(page.getByRole("region", { name: "一致した箇所" }).getByRole("status")).toHaveText(
      "1 件一致"
    );
    await expect(errorAlert(page)).toHaveCount(0);
  });

  test("終わらない照合は中断し、次の入力では照合できる", async ({ page }) => {
    await page.goto("/regex");
    await page.getByLabel("テスト文字列").fill(`${"a".repeat(40)}!`);
    const pattern = page.getByLabel("正規表現のパターン");
    await pattern.fill("(a+)+$");
    await expect(errorAlert(page)).toContainText("中断しました", { timeout: 10_000 });
    await pattern.fill("a+");
    await expect(page.getByRole("region", { name: "一致した箇所" }).getByRole("status")).toHaveText(
      "1 件一致"
    );
  });
});

test.describe("進数変換", () => {
  test("10進数を各進数に変換し、16進数の入力と不正な文字のエラー", async ({ page }) => {
    await page.goto("/base-convert");
    await page.getByLabel("10進数の値").fill("18446744073709551617");
    await expect(definition(page, "2進数")).toHaveText(`1${"0".repeat(63)}1`);
    await expect(definition(page, "8進数")).toHaveText("2000000000000000000001");
    await expect(definition(page, "16進数")).toHaveText("10000000000000001");
    await expect(page.getByRole("button", { name: "16進数をコピー" })).toBeVisible();

    // 入力欄の名前は見えるラベルと同じで、選んだ進数を含む (#123)
    await page.getByRole("button", { name: "16進数", exact: true }).click();
    await expect(page.getByRole("textbox", { name: "10進数の値" })).toHaveCount(0);
    const input = page.getByRole("textbox", { name: "16進数の値" });
    await input.fill("-0xFF_FF");
    await expect(definition(page, "10進数")).toHaveText("-65535");
    await page.getByLabel("2進数を4桁ごとに区切る").check();
    await expect(definition(page, "2進数")).toHaveText("-1111 1111 1111 1111");

    await input.fill("0xfg");
    await expect(errorAlert(page)).toContainText("4文字目の「g」");
    await expect(page.getByRole("button", { name: "10進数をコピー" })).toHaveCount(0);
  });

  test("ビット幅を選ぶと2の補数で表し、符号付き・符号なしの両方で読む", async ({ page }) => {
    await page.goto("/base-convert");
    const bitWidth = page.getByRole("group", { name: "ビット幅(2の補数)" });
    await bitWidth.getByRole("button", { name: "32ビット" }).click();
    await page.getByLabel("10進数の値").fill("-1");
    await expect(definition(page, "16進数")).toHaveText("ffffffff");
    await expect(definition(page, "2進数")).toHaveText("1".repeat(32));
    await expect(definition(page, "10進数(符号なし)")).toHaveText("4294967295");
    await expect(page.getByRole("button", { name: "10進数(符号付き)をコピー" })).toBeVisible();

    await page.getByRole("button", { name: "16進数", exact: true }).click();
    const input = page.getByLabel("16進数の値");
    await input.fill("0xFFFFFFFE");
    await expect(definition(page, "10進数(符号付き)")).toHaveText("-2");
    await expect(definition(page, "10進数(符号なし)")).toHaveText("4294967294");

    await bitWidth.getByRole("button", { name: "8ビット", exact: true }).click();
    await input.fill("80");
    await expect(definition(page, "10進数(符号付き)")).toHaveText("-128");
    await page.getByLabel("2進数を4桁ごとに区切る").check();
    await expect(definition(page, "2進数")).toHaveText("1000 0000");

    await input.fill("100");
    await expect(errorAlert(page)).toContainText("256 は8ビットに収まりません");

    // なしに戻すと「-」付きの表示に戻る
    await bitWidth.getByRole("button", { name: "なし" }).click();
    await input.fill("-ff");
    await expect(definition(page, "10進数")).toHaveText("-255");
  });
});

test.describe("カラーコード変換", () => {
  test("HEX・RGB・HSL に変換し、読めない入力はエラーにする", async ({ page }) => {
    await page.goto("/color");
    const input = page.getByLabel("変換するカラーコード");
    await input.fill("#369");
    await expect(definition(page, "HEX")).toHaveText("#336699");
    await expect(definition(page, "RGB")).toHaveText("rgb(51, 102, 153)");
    await expect(definition(page, "HSL")).toHaveText("hsl(210, 50%, 40%)");
    await expect(page.getByRole("button", { name: "HEXをコピー" })).toBeVisible();
    await expect(page.getByRole("img", { name: "色の見本: #336699" })).toBeVisible();
    await expect(definition(page, "色名")).toHaveCount(0);

    // CSS の色名を読み、一致する色名も表示する
    await input.fill("RebeccaPurple");
    await expect(definition(page, "HEX")).toHaveText("#663399");
    await expect(definition(page, "色名")).toHaveText("rebeccapurple");
    await input.fill("#808080");
    await expect(definition(page, "色名")).toHaveText("gray");
    await input.fill("reddish");
    await expect(errorAlert(page)).toContainText("「reddish」という CSS の色名はありません");

    await input.fill("rgb(255 0 0 / 50%)");
    await expect(definition(page, "HEX")).toHaveText("#ff000080");
    await expect(definition(page, "HSL")).toHaveText("hsla(0, 100%, 50%, 0.5)");

    await input.fill("rgb(300, 0, 0)");
    await expect(errorAlert(page)).toHaveText("R の「300」は0〜255の範囲にしてください");
    await expect(page.getByRole("button", { name: "HEXをコピー" })).toHaveCount(0);

    // パレットで選んだ色が入力欄に入る
    await page.getByLabel("カラーコードをパレットから選ぶ").fill("#00ff00");
    await expect(input).toHaveValue("#00ff00");
    await expect(definition(page, "RGB")).toHaveText("rgb(0, 255, 0)");
  });

  test("文字色と背景色のコントラスト比と WCAG の合否を表示する", async ({ page }) => {
    await page.goto("/color");
    const text = page.getByLabel("文字色", { exact: true });
    const background = page.getByLabel("背景色", { exact: true });
    await text.fill("#000");
    await background.fill("#fff");
    await expect(definition(page, "コントラスト比")).toHaveText("21:1");
    await expect(definition(page, "AAA 通常の文字(7:1以上)")).toHaveText("合格");

    await text.fill("#777777");
    await expect(definition(page, "コントラスト比")).toHaveText("4.47:1");
    await expect(definition(page, "AA 通常の文字(4.5:1以上)")).toHaveText("不合格");
    await expect(definition(page, "AA 大きな文字(3:1以上)")).toHaveText("合格");

    await background.fill("#ffff");
    await expect(definition(page, "コントラスト比")).toHaveText("4.47:1");
    await background.fill("white");
    await expect(definition(page, "コントラスト比")).toHaveText("4.47:1");
    await background.fill("whitish");
    await expect(errorAlert(page)).toContainText(
      "背景色: 「whitish」という CSS の色名はありません"
    );
    await expect(definition(page, "コントラスト比")).toHaveCount(0);
  });
});

test.describe("cron式の解説", () => {
  test("意味と次の実行日時をタイムゾーンを変えて表示し、不正な式はエラーにする", async ({
    page,
  }) => {
    // 2026-12-01 09:00 (日本時間、火曜日)
    await page.clock.setFixedTime(new Date("2026-12-01T00:00:00Z"));
    await page.goto("/cron");
    // 入力欄の名前は見えるラベルと同じで、フィールドの順も読み上げる (#130)
    const input = page.getByRole("textbox", { name: "cron式(分 時 日 月 曜日)", exact: true });
    await input.fill("*/15 9-18 * * 1-5");
    await expect(page.getByText("毎週月〜金曜日、9時〜18時台の15分ごと")).toBeVisible();
    const runs = page.getByRole("list", { name: "次の実行日時" }).getByRole("listitem");
    await expect(runs).toHaveCount(10);
    await expect(runs.first()).toHaveText("2026-12-01 09:15 (+09:00、15分後)");

    await page.getByRole("button", { name: "UTC" }).click();
    await expect(page.getByText("次の実行日時(UTC)")).toBeVisible();
    // UTC の 9:00 は日本時間の 18:00
    await expect(runs.first()).toHaveText("2026-12-01 09:00 (+00:00、9時間後)");

    await input.fill("@daily");
    await expect(page.getByText("= 0 0 * * *")).toBeVisible();

    await input.fill("0 0 30 2 *");
    await expect(page.locator(".MuiAlert-colorInfo")).toContainText(
      "50年以内に実行される日時がありません"
    );

    await input.fill("0 24 * * *");
    await expect(errorAlert(page)).toContainText("時(2つ目のフィールド)");
    await input.fill("");
    await expect(errorAlert(page)).toHaveCount(0);
  });
});

test.describe("和暦・西暦変換", () => {
  test("西暦の年・日付を和暦に、和暦を西暦に変換し、期間外の和暦は警告する", async ({ page }) => {
    await page.goto("/wareki");
    const seireki = page.getByLabel("変換する西暦");
    await seireki.fill("2019");
    await expect(definition(page, "和暦(4月30日まで)")).toHaveText("平成31年");
    await expect(definition(page, "和暦(5月1日から)")).toHaveText("令和元年");
    await expect(definition(page, "略記(5月1日から)")).toHaveText("R1");
    await expect(page.getByText("2019年は5月1日に平成から令和に改元されました")).toBeVisible();

    await seireki.fill("1989-01-07");
    await expect(definition(page, "和暦")).toHaveText("昭和64年1月7日");
    await seireki.fill("1989/1/8");
    await expect(definition(page, "和暦")).toHaveText("平成元年1月8日");
    await expect(definition(page, "曜日")).toHaveText("日曜日");

    await seireki.fill("1867");
    await expect(errorAlert(page)).toContainText("明治より前");
    await seireki.fill("");
    await expect(errorAlert(page)).toHaveCount(0);

    const wareki = page.getByLabel("変換する和暦");
    await wareki.fill("R7");
    await expect(definition(page, "西暦")).toHaveText("2025年");
    await wareki.fill("H31.4.30");
    await expect(definition(page, "西暦")).toHaveText("2019年4月30日");
    await expect(definition(page, "ISO 8601")).toHaveText("2019-04-30");

    await wareki.fill("平成32年");
    await expect(page.locator(".MuiAlert-colorWarning")).toContainText(
      "平成32年という年はありません"
    );
    await expect(definition(page, "西暦")).toHaveText("2020年");
    await expect(definition(page, "和暦")).toHaveText("令和2年");

    await wareki.fill("令和7年2月30日");
    await expect(errorAlert(page)).toContainText("存在しない日付です");
  });

  test("日のない年月を変換し、改元のあった月は両方の元号を示す(#124)", async ({ page }) => {
    await page.goto("/wareki");
    const seireki = page.getByLabel("変換する西暦");
    await seireki.fill("2019年5月");
    await expect(definition(page, "和暦")).toHaveText("令和元年5月");
    await expect(definition(page, "略記")).toHaveText("R1.5");
    await expect(definition(page, "ISO 8601")).toHaveText("2019-05");
    await seireki.fill("1989-01");
    await expect(definition(page, "和暦(1月7日まで)")).toHaveText("昭和64年1月");
    await expect(definition(page, "和暦(1月8日から)")).toHaveText("平成元年1月");
    await expect(page.getByText("1989年は1月8日に昭和から平成に改元されました")).toBeVisible();
    await seireki.fill("");

    const wareki = page.getByLabel("変換する和暦");
    await wareki.fill("平成31年3月");
    await expect(definition(page, "西暦")).toHaveText("2019年3月");
    await wareki.fill("令和元年4月");
    await expect(page.locator(".MuiAlert-colorWarning")).toContainText("より前の年月です");
    await expect(definition(page, "西暦")).toHaveText("2019年4月");
    await expect(definition(page, "和暦")).toHaveText("平成31年4月");
  });
});

test.describe("全角・半角変換", () => {
  test("全角を半角に、半角を全角に変換し、対象の種類を選べる", async ({ page }) => {
    await page.goto("/zenkaku-hankaku");
    await page.getByLabel("全角→半角に変換するテキスト").fill("ＡＢＣ１２３！　ガパ￥");
    const result = resultBlock(page, "変換結果").locator("pre");
    await expect(result).toHaveText("ABC123! ｶﾞﾊﾟ￥");
    // 濁点が分かれた(NFD の)カタカナは半角にし、ひらがなは濁点ごとそのまま残す (#128)
    await page.getByLabel("全角→半角に変換するテキスト").fill("ガ_が.pdf".normalize("NFD"));
    await expect(result).toHaveText("ｶﾞ_が.pdf".normalize("NFD"));
    await page.getByLabel("全角→半角に変換するテキスト").fill("ＡＢＣ１２３！　ガパ￥");

    await page.getByLabel("カタカナ").uncheck();
    await expect(result).toHaveText("ABC123! ガパ￥");

    await page.getByRole("button", { name: "半角→全角" }).click();
    await page.getByLabel("カタカナ").check();
    await page.getByLabel("半角→全角に変換するテキスト").fill("A1 ｶﾞﾊﾟｳﾞﾞ");
    await expect(result).toHaveText("Ａ１　ガパヴﾞ");

    for (const label of ["英数字", "記号", "スペース", "カタカナ"]) {
      await page.getByLabel(label).uncheck();
    }
    await expect(errorAlert(page)).toContainText("1つ以上選んでください");
    await expect(resultBlock(page, "変換結果")).toHaveCount(0);
  });
});

test.describe("命名規則の変換", () => {
  test("名前を各命名規則に変換し、複数行は1行ずつ変換する", async ({ page }) => {
    await page.goto("/case-convert");
    const input = page.getByLabel("変換する名前");
    await input.fill("XMLHttpRequest");
    await expect(definition(page, "camelCase")).toHaveText("xmlHttpRequest");
    await expect(definition(page, "PascalCase")).toHaveText("XmlHttpRequest");
    await expect(definition(page, "snake_case")).toHaveText("xml_http_request");
    await expect(definition(page, "CONSTANT_CASE")).toHaveText("XML_HTTP_REQUEST");
    await expect(definition(page, "kebab-case")).toHaveText("xml-http-request");
    await expect(definition(page, "Train-Case")).toHaveText("Xml-Http-Request");
    await expect(definition(page, "dot.case")).toHaveText("xml.http.request");
    await expect(definition(page, "空白区切り")).toHaveText("xml http request");

    await input.fill("userID\nversion2_id");
    await expect(definition(page, "snake_case")).toHaveText("user_id\nversion2_id");
    await expect(definition(page, "camelCase")).toHaveText("userId\nversion2Id");
    await expect(page.getByRole("button", { name: "camelCaseをコピー" })).toBeVisible();

    await input.fill("");
    await expect(definition(page, "camelCase")).toHaveCount(0);
  });
});

test.describe("Unicode文字の解析・正規化", () => {
  test("文字を1つずつ表にし、見えない文字を知らせ、正規化の結果を出す", async ({ page }) => {
    await page.goto("/unicode");
    // 「か」+ 結合用濁点、ゼロ幅スペース、絵文字(サロゲートペア)
    await page.getByLabel("解析するテキスト").fill("か\u3099\u200b😀");
    await expect(definition(page, "文字数(コードポイント)")).toHaveText("4");
    await expect(definition(page, "UTF-16 のコード単位数")).toHaveText("5");
    await expect(definition(page, "UTF-8 のバイト数")).toHaveText("13");

    const table = page.getByRole("table", { name: "文字の一覧" });
    const rows = table.locator("tbody tr");
    await expect(rows).toHaveCount(4);
    await expect(rows.nth(0)).toContainText("U+304B");
    await expect(rows.nth(0)).toContainText("E3 81 8B");
    await expect(rows.nth(1)).toContainText("結合用濁点");
    await expect(rows.nth(2)).toContainText("ZWSP");
    await expect(rows.nth(2)).toContainText("ゼロ幅スペース");
    await expect(rows.nth(3)).toContainText("D83D DE00");
    await expect(rows.nth(3)).toContainText("F0 9F 98 80");

    await expect(page.locator(".MuiAlert-colorWarning")).toContainText(
      "ゼロ幅スペース(U+200B) 1 個"
    );
    await expect(
      page.locator(".MuiAlert-colorInfo").filter({ hasText: "濁点・半濁点が分かれた文字" })
    ).toBeVisible();
    await expect(resultBlock(page, "NFC(入力と異なる)").locator("pre")).toHaveText("が\u200b😀");
    await expect(resultBlock(page, "NFD(入力と同じ)")).toBeVisible();

    await page.getByLabel("解析するテキスト").fill("ＡｶﾞA");
    await expect(page.locator(".MuiAlert-colorWarning")).toHaveCount(0);
    await expect(page.locator(".MuiAlert-colorInfo").filter({ hasText: "互換文字" })).toContainText(
      "Ａ ｶ ﾞ"
    );
    await expect(resultBlock(page, "NFKC(入力と異なる)").locator("pre")).toHaveText("AガA");

    await page.getByLabel("解析するテキスト").fill("");
    await expect(table).toHaveCount(0);
  });
});

// ボタンで結果を出すツールは、結果が出たことを読み上げ専用の role="status" で伝える(#138)
test.describe("結果の読み上げ", () => {
  for (const path of ["/password", "/uuid"]) {
    test(`${path} は生成した件数を、作り直すたびに伝える`, async ({ page }) => {
      await page.goto(path);
      const status = announced(page);
      await expect(status).toHaveCount(1);
      await expect(status).toBeEmpty();
      await page.getByLabel("個数").fill("3");
      const generate = page.getByRole("button", { name: "生成", exact: true });
      await generate.click();
      await expect(status).toHaveText("3件生成しました");

      // 古い要素に印を付け、同じ文でも作り直されることを確かめる
      await status.locator("span").evaluate((el) => el.setAttribute("data-old", ""));
      await generate.click();
      await expect(status.locator("[data-old]")).toHaveCount(0);
      await expect(status).toHaveText("3件生成しました");
    });
  }

  test("パスワードの条件・UUIDのバージョンを変えると消える", async ({ page }) => {
    await page.goto("/password");
    await page.getByRole("button", { name: "生成", exact: true }).click();
    await expect(announced(page)).toHaveText("5件生成しました");
    await page.getByLabel("数字(0-9)").uncheck();
    await expect(announced(page)).toBeEmpty();

    await page.goto("/uuid");
    await page.getByRole("button", { name: "生成", exact: true }).click();
    await expect(announced(page)).toHaveText("5件生成しました");
    await page.getByRole("button", { name: "v7" }).click();
    await expect(announced(page)).toBeEmpty();
  });

  test("JSON整形は整形・圧縮の成功だけを伝える", async ({ page }) => {
    await page.goto("/json-formatter");
    const status = announced(page);
    const input = page.getByLabel("整形するJSON");
    await input.fill('{"a":1}');
    await page.getByRole("button", { name: "整形" }).click();
    await expect(status).toHaveText("整形しました");
    await page.getByRole("button", { name: "圧縮" }).click();
    await expect(status).toHaveText("圧縮しました");

    await input.fill('{"a":');
    await expect(status).toBeEmpty();
    await page.getByRole("button", { name: "整形" }).click();
    await expect(errorAlert(page)).toBeVisible();
    await expect(status).toBeEmpty();
  });

  test("JWTデコーダーはデコードの成功だけを伝える", async ({ page }) => {
    await page.goto("/jwt-decoder");
    const status = announced(page);
    const input = page.getByLabel("デコードするJWT");
    await input.fill("eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.sig");
    await page.getByRole("button", { name: "デコード" }).click();
    await expect(status).toHaveText("デコードしました");

    await input.fill("not-a-jwt");
    await expect(status).toBeEmpty();
    await page.getByRole("button", { name: "デコード" }).click();
    await expect(errorAlert(page)).toBeVisible();
    await expect(status).toBeEmpty();
  });
});
