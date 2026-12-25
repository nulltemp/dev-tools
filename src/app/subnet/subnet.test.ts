import { describe, expect, it } from "vitest";
import {
  addressKind,
  containsAddress,
  describeSubnet,
  formatIp,
  parseIp,
  parseSubnet,
} from "./subnet";

const subnet = (input: string) => {
  const result = parseSubnet(input);
  if (!result.ok) throw new Error(result.error);
  return result.subnet;
};
const rows = (input: string) =>
  Object.fromEntries(describeSubnet(subnet(input)).map((row) => [row.label, row.value]));
const error = (input: string) => {
  const result = parseSubnet(input);
  return result.ok ? null : result.error;
};
const ip = (text: string) => {
  const result = parseIp(text);
  if (!result.ok) throw new Error(result.error);
  return result.address;
};

describe("IPv4のサブネット", () => {
  it("ネットワーク・ブロードキャスト・ホストの範囲・マスクを計算する", () => {
    expect(rows("192.168.10.5/23")).toEqual({
      CIDR表記: "192.168.10.0/23",
      ネットワークアドレス: "192.168.10.0",
      ブロードキャストアドレス: "192.168.11.255",
      ホストの範囲: "192.168.10.1 - 192.168.11.254",
      使えるホスト数: "510",
      アドレスの総数: "512",
      サブネットマスク: "255.255.254.0",
      ワイルドカードマスク: "0.0.1.255",
      "アドレス(2進数)": "11000000.10101000.00001010.00000101",
      "サブネットマスク(2進数)": "11111111.11111111.11111110.00000000",
      アドレスの種類: "プライベート",
    });
  });

  it.each([
    "192.168.10.5/255.255.254.0",
    "192.168.10.5 255.255.254.0",
    "  192.168.10.5 / 23 ",
    "192.168.10.5 23",
    "192.168.10.5\t255.255.254.0\n",
  ])("「%s」も同じ範囲として読む", (input) => {
    expect(rows(input)).toEqual(rows("192.168.10.5/23"));
  });

  it.each([
    ["0.0.0.0/0", "0.0.0.0", "255.255.255.255", "4294967294", "0.0.0.0"],
    ["10.1.2.3/8", "10.0.0.0", "10.255.255.255", "16777214", "255.0.0.0"],
    ["192.0.2.7/30", "192.0.2.4", "192.0.2.7", "2", "255.255.255.252"],
  ])("%s", (input, network, broadcast, hosts, mask) => {
    expect(rows(input)).toMatchObject({
      ネットワークアドレス: network,
      ブロードキャストアドレス: broadcast,
      使えるホスト数: hosts,
      サブネットマスク: mask,
    });
  });

  it("/31 と /32 は、ブロードキャストアドレスがなくすべてホストに使える", () => {
    expect(rows("192.0.2.7/31")).toMatchObject({
      ブロードキャストアドレス: "なし(/31)",
      ホストの範囲: "192.0.2.6 - 192.0.2.7",
      使えるホスト数: "2",
    });
    expect(rows("192.0.2.7/32")).toMatchObject({
      ブロードキャストアドレス: "なし(/32)",
      ホストの範囲: "192.0.2.7",
      使えるホスト数: "1",
      サブネットマスク: "255.255.255.255",
    });
  });

  it("すべてのプレフィックス長で、マスクから同じ範囲に戻る", () => {
    for (let prefix = 0; prefix <= 32; prefix++) {
      const byPrefix = rows(`203.0.113.77/${prefix}`);
      expect(rows(`203.0.113.77 ${byPrefix["サブネットマスク"]}`)).toEqual(byPrefix);
    }
  });

  it("プレフィックス長がなければアドレス1つの範囲にする", () => {
    expect(subnet("192.0.2.1")).toMatchObject({ prefix: 32, prefixOmitted: true });
    expect(subnet("::1")).toMatchObject({ prefix: 128, prefixOmitted: true });
    expect(subnet("192.0.2.1/32").prefixOmitted).toBe(false);
  });
});

describe("IPv6のサブネット", () => {
  it("範囲と、省略表記・完全表記を計算する", () => {
    expect(rows("2001:DB8::1/32")).toEqual({
      CIDR表記: "2001:db8::/32",
      最初のアドレス: "2001:db8::",
      最後のアドレス: "2001:db8:ffff:ffff:ffff:ffff:ffff:ffff",
      アドレスの総数: "79228162514264337593543950336",
      "アドレス(省略表記)": "2001:db8::1",
      "アドレス(完全表記)": "2001:0db8:0000:0000:0000:0000:0000:0001",
      アドレスの種類: "文書用(例示)",
    });
    expect(rows("::/0")).toMatchObject({
      最後のアドレス: "ffff:ffff:ffff:ffff:ffff:ffff:ffff:ffff",
      アドレスの総数: (2n ** 128n).toString(),
    });
  });

  // RFC 5952
  it.each([
    ["::", "::"],
    ["0:0:0:0:0:0:0:1", "::1"],
    ["1::", "1::"],
    ["2001:db8:0:0:1:0:0:1", "2001:db8::1:0:0:1"],
    ["2001:0:0:1:0:0:0:1", "2001:0:0:1::1"],
    ["2001:db8:0:1:1:1:1:1", "2001:db8:0:1:1:1:1:1"],
    ["2001:db8::1:1:1:1:1", "2001:db8:0:1:1:1:1:1"],
    ["::ffff:192.0.2.1", "::ffff:192.0.2.1"],
    ["::ffff:c000:201", "::ffff:192.0.2.1"],
    ["64:ff9b::192.0.2.33", "64:ff9b::c000:221"],
  ])("%s を %s と書く", (input, expected) => {
    expect(formatIp(ip(input))).toBe(expected);
  });

  it("書いたものを読み直すと同じ値になる", () => {
    // 16ビットごとに 0 かどうかの、すべての並び
    for (let pattern = 0; pattern < 256; pattern++) {
      const text = Array.from({ length: 8 }, (_, i) => ((pattern >> i) & 1 ? "a0" : "0")).join(":");
      const address = ip(text);
      expect(ip(formatIp(address))).toEqual(address);
    }
  });
});

describe("入力の誤り", () => {
  it.each([
    ["192.168.0", "4つの数"],
    ["192.168..1/24", "4つの数"],
    ["192.168.0.1.2", "4つの数"],
    ["192.168.0.256/24", "「256」は範囲外"],
    ["010.0.0.1/8", "先頭の0"],
    ["192.168.0.x", "「x」"],
    ["192.168.0.1　24", null],
    ["１92.168.0.1/24", "「１」"],
    ["192.168.0.1/33", "0〜32"],
    ["192.168.0.1/-1", "0〜32"],
    ["192.168.0.1/", "「/」の後ろ"],
    ["/24", "「/」の前"],
    ["192.168.0.1/24 192.168.1.1", "1組だけ"],
    ["192.168.0.1 255.0.255.0", "サブネットマスクとして使えません"],
    ["192.168.0.1 0.0.0.255", "サブネットマスクとして使えません"],
    ["192.168.0.1 255.255.256.0", "サブネットマスク: 「256」"],
    ["2001:db8::/129", "0〜128"],
    ["2001:db8::1::/64", "1回しか"],
    ["2001:db8:1/64", "今は3つ"],
    ["1:2:3:4:5:6:7::8", "多すぎます"],
    ["2001:db8::12345", "4桁まで"],
    [":1:2:3:4:5:6:7", "「:」の位置"],
    ["::1:", "「:」の位置"],
    ["2001:db8::g", "「g」"],
    ["fe80::1%eth0/64", "ゾーンID"],
    ["::192.0.2.1:1", "末尾にだけ"],
    ["::ffff:192.0.2.300", "「300」は範囲外"],
    ["2001:db8:: 255.255.0.0", "0〜128"],
  ])("%s", (input, message) => {
    if (message === null) expect(error(input)).toBeNull();
    else expect(error(input)).toContain(message);
  });
});

describe("addressKind", () => {
  it.each([
    ["8.8.8.8", "グローバル"],
    ["172.15.255.255", "グローバル"],
    ["172.16.0.0", "プライベート"],
    ["172.31.255.255", "プライベート"],
    ["172.32.0.0", "グローバル"],
    ["100.64.0.1", "共有アドレス(キャリアグレードNAT用)"],
    ["127.0.0.1", "ループバック"],
    ["169.254.169.254", "リンクローカル"],
    ["224.0.0.1", "マルチキャスト"],
    ["240.0.0.1", "予約済み"],
    ["255.255.255.255", "限定ブロードキャスト"],
    ["0.0.0.0", "未指定アドレス"],
    ["::", "未指定アドレス"],
    ["::1", "ループバック"],
    ["::ffff:10.0.0.1", "IPv4射影アドレス"],
    ["fd00::1", "ユニークローカル(プライベートに相当)"],
    ["fe80::1", "リンクローカル"],
    ["ff02::1", "マルチキャスト"],
    ["2606:4700::1111", "グローバルユニキャスト"],
    ["4000::1", "予約済み"],
  ])("%s は%s", (text, kind) => {
    expect(addressKind(ip(text))).toBe(kind);
  });
});

describe("containsAddress", () => {
  it("範囲の両端は含み、その隣は含まない", () => {
    const range = subnet("192.168.10.5/23");
    for (const [text, contains] of [
      ["192.168.9.255", false],
      ["192.168.10.0", true],
      [" 192.168.11.255 ", true],
      ["192.168.12.0", false],
    ] as const) {
      expect(containsAddress(range, text)).toEqual({ ok: true, contains });
    }
    expect(containsAddress(subnet("2001:db8::/32"), "2001:DB8:1::1")).toEqual({
      ok: true,
      contains: true,
    });
  });

  it("版の違うアドレスやプレフィックス長付きの入力はエラーにする", () => {
    const range = subnet("192.168.10.5/23");
    expect(containsAddress(range, "::1")).toMatchObject({ ok: false });
    expect(containsAddress(range, "192.168.10.0/24")).toMatchObject({ ok: false });
    expect(containsAddress(range, "192.168.10")).toMatchObject({ ok: false });
  });
});
