import type { ResultRow } from "../ResultTable";
import { quoteChar } from "../unicode/unicode";

// IPv4・IPv6 のアドレスとサブネット(CIDR)の計算。IPv6 の 128 ビットも正確に扱えるよう、
// アドレスはどちらも BigInt の整数で持つ
type Version = 4 | 6;

export interface IpAddress {
  version: Version;
  value: bigint;
}

export interface Subnet {
  address: IpAddress;
  prefix: number;
  network: bigint;
  // 範囲の最後のアドレス。IPv4 の /30 以下(広い側)ではブロードキャストアドレス
  last: bigint;
  // 入力にプレフィックス長もマスクもなく、アドレス1つ(/32・/128)として扱った
  prefixOmitted: boolean;
}

type Result<T> = ({ ok: true } & T) | { ok: false; error: string };

const fail = (error: string) => ({ ok: false, error }) as const;

const bitsOf = (version: Version) => (version === 4 ? 32 : 128);

const maskOf = (version: Version, prefix: number): bigint => {
  const bits = BigInt(bitsOf(version));
  return ((1n << BigInt(prefix)) - 1n) << (bits - BigInt(prefix));
};

const parseIpv4 = (text: string): Result<{ value: bigint }> => {
  const invalid = text.match(/[^0-9.]/u);
  if (invalid) return fail(`IPv4アドレスに使えない文字 ${quoteChar(invalid[0])} があります`);
  const octets = text.split(".");
  if (octets.length !== 4 || octets.includes("")) {
    return fail(`IPv4アドレスは 192.168.0.1 のように、4つの数を「.」で区切ってください`);
  }
  let value = 0n;
  for (const octet of octets) {
    // 010 を8進数(8)と読む実装と10進数(10)と読む実装があり、別のアドレスになりうるので受け付けない
    if (octet.length > 1 && octet.startsWith("0")) {
      return fail(
        `「${octet}」の先頭の0を取ってください(8進数として読む実装があり、別のアドレスになることがあります)`
      );
    }
    if (octet.length > 3 || Number(octet) > 255) {
      return fail(`「${octet}」は範囲外です。IPv4アドレスの各部分は0〜255です`);
    }
    value = (value << 8n) | BigInt(octet);
  }
  return { ok: true, value };
};

const parseIpv6 = (text: string): Result<{ value: bigint }> => {
  if (text.includes("%")) {
    return fail("「%」から後ろのゾーンID(インターフェース名)を取ってください");
  }
  const invalid = text.match(/[^0-9a-f:.]/iu);
  if (invalid) return fail(`IPv6アドレスに使えない文字 ${quoteChar(invalid[0])} があります`);

  // 末尾の32ビットは IPv4 の書き方もできる(::ffff:192.0.2.1)。16進数の2つに直してから読む
  let source = text;
  const lastColon = text.lastIndexOf(":");
  const tail = text.slice(lastColon + 1);
  if (tail.includes(".")) {
    const ipv4 = parseIpv4(tail);
    if (!ipv4.ok) return ipv4;
    const hex = `${(ipv4.value >> 16n).toString(16)}:${(ipv4.value & 0xffffn).toString(16)}`;
    source = text.slice(0, lastColon + 1) + hex;
  }
  if (source.includes(".")) {
    return fail("IPv6アドレスの中のIPv4の書き方は、末尾にだけ使えます");
  }

  const halves = source.split("::");
  if (halves.length > 2) return fail("「::」は1つのIPv6アドレスに1回しか使えません");
  const [head, rest] = halves.map((half) => (half === "" ? [] : half.split(":")));
  const groups = [...head, ...(rest ?? [])];
  if (groups.includes("")) return fail("IPv6アドレスの「:」の位置が正しくありません");
  const long = groups.find((group) => group.length > 4);
  if (long) return fail(`「${long}」が長すぎます。IPv6アドレスの各部分は16進数で4桁までです`);
  if (rest === undefined && groups.length !== 8) {
    return fail(
      `IPv6アドレスは16進数の8つの部分を「:」で区切ってください(今は${groups.length}つ。0が続く部分は「::」で省略できます)`
    );
  }
  // 「::」は1つ以上の 0 の部分を表す
  if (rest !== undefined && groups.length > 7) {
    return fail("IPv6アドレスの部分が多すぎます(「::」を含めて8つまでです)");
  }
  const zeros = Array<string>(8 - groups.length).fill("0");
  const full = rest === undefined ? groups : [...head, ...zeros, ...rest];
  return { ok: true, value: BigInt(`0x${full.map((g) => g.padStart(4, "0")).join("")}`) };
};

export const parseIp = (text: string): Result<{ address: IpAddress }> => {
  const version: Version = text.includes(":") ? 6 : 4;
  const parsed = version === 6 ? parseIpv6(text) : parseIpv4(text);
  return parsed.ok ? { ok: true, address: { version, value: parsed.value } } : parsed;
};

const formatIpv4 = (value: bigint): string =>
  [24n, 16n, 8n, 0n].map((shift) => (value >> shift) & 0xffn).join(".");

const ipv6Groups = (value: bigint): string[] =>
  value.toString(16).padStart(32, "0").match(/.{4}/g)!;

const isIpv4Mapped = (value: bigint) => value >> 32n === 0xffffn;

// RFC 5952 の省略表記: 小文字で先頭の0を取り、最も長く続く0(2つ以上。同じ長さなら先)を「::」にする
const formatIpv6 = (value: bigint): string => {
  // IPv4射影アドレスは末尾を IPv4 の書き方にする(RFC 5952 の5節)
  if (isIpv4Mapped(value)) return `::ffff:${formatIpv4(value & 0xffffffffn)}`;
  const groups = ipv6Groups(value).map((group) => group.replace(/^0{1,3}/, ""));
  let start = -1;
  let length = 1;
  for (let i = 0; i < 8; i++) {
    let end = i;
    while (end < 8 && groups[end] === "0") end++;
    if (end - i > length) {
      start = i;
      length = end - i;
    }
    if (end > i) i = end;
  }
  if (start < 0) return groups.join(":");
  return `${groups.slice(0, start).join(":")}::${groups.slice(start + length).join(":")}`;
};

export const formatIp = ({ version, value }: IpAddress): string =>
  version === 4 ? formatIpv4(value) : formatIpv6(value);

const parsePrefix = (text: string, version: Version): Result<{ prefix: number }> => {
  const bits = bitsOf(version);
  if (version === 4 && text.includes(".")) {
    const mask = parseIpv4(text);
    if (!mask.ok) return fail(`サブネットマスク: ${mask.error}`);
    for (let prefix = 0; prefix <= 32; prefix++) {
      if (maskOf(4, prefix) === mask.value) return { ok: true, prefix };
    }
    return fail(
      `「${text}」はサブネットマスクとして使えません。2進数で左から1が続き、その後がすべて0になる値(255.255.254.0 など)にしてください`
    );
  }
  if (!/^\d+$/.test(text) || Number(text) > bits) {
    return fail(
      `プレフィックス長「${text}」が正しくありません。IPv${version}では0〜${bits}の整数です`
    );
  }
  return { ok: true, prefix: Number(text) };
};

// 「192.168.10.5/23」「192.168.10.5/255.255.254.0」「192.168.10.5 255.255.254.0」「2001:db8::/32」と、
// プレフィックス長のないアドレスだけの入力を読む
export const parseSubnet = (input: string): Result<{ subnet: Subnet }> => {
  const parts = input.trim().split(/\s*\/\s*|\s+/);
  if (parts.length > 2) {
    return fail("アドレスとプレフィックス長(またはサブネットマスク)を1組だけ入力してください");
  }
  const [addressText, prefixText] = parts;
  if (!addressText) return fail("「/」の前にIPアドレスを入力してください");
  const parsed = parseIp(addressText);
  if (!parsed.ok) return parsed;
  const { address } = parsed;
  if (prefixText === "") {
    return fail("「/」の後ろにプレフィックス長(24 など)を入力してください");
  }
  const bits = bitsOf(address.version);
  const prefix =
    prefixText === undefined
      ? ({ ok: true, prefix: bits } as const)
      : parsePrefix(prefixText, address.version);
  if (!prefix.ok) return prefix;

  const mask = maskOf(address.version, prefix.prefix);
  const network = address.value & mask;
  return {
    ok: true,
    subnet: {
      address,
      prefix: prefix.prefix,
      network,
      last: network + (1n << BigInt(bits - prefix.prefix)) - 1n,
      prefixOmitted: prefixText === undefined,
    },
  };
};

// アドレスの種類(IANA の特別用途のアドレスのうち、よく出会うもの)。狭い範囲を先に書く
const KINDS: [cidr: string, name: string][] = [
  ["0.0.0.0/32", "未指定アドレス"],
  ["0.0.0.0/8", "「このネットワーク」用"],
  ["10.0.0.0/8", "プライベート"],
  ["100.64.0.0/10", "共有アドレス(キャリアグレードNAT用)"],
  ["127.0.0.0/8", "ループバック"],
  ["169.254.0.0/16", "リンクローカル"],
  ["172.16.0.0/12", "プライベート"],
  ["192.0.0.0/24", "IETFプロトコル用"],
  ["192.0.2.0/24", "文書用(例示)"],
  ["192.168.0.0/16", "プライベート"],
  ["198.18.0.0/15", "ベンチマーク用"],
  ["198.51.100.0/24", "文書用(例示)"],
  ["203.0.113.0/24", "文書用(例示)"],
  ["224.0.0.0/4", "マルチキャスト"],
  ["255.255.255.255/32", "限定ブロードキャスト"],
  ["240.0.0.0/4", "予約済み"],
  ["0.0.0.0/0", "グローバル"],
  ["::/128", "未指定アドレス"],
  ["::1/128", "ループバック"],
  ["::ffff:0:0/96", "IPv4射影アドレス"],
  ["64:ff9b::/96", "IPv4/IPv6変換用(NAT64)"],
  ["2001:db8::/32", "文書用(例示)"],
  ["3fff::/20", "文書用(例示)"],
  ["2002::/16", "6to4"],
  ["fc00::/7", "ユニークローカル(プライベートに相当)"],
  ["fe80::/10", "リンクローカル"],
  ["ff00::/8", "マルチキャスト"],
  ["2000::/3", "グローバルユニキャスト"],
  ["::/0", "予約済み"],
];

const kindRanges = KINDS.map(([cidr, name]) => {
  const parsed = parseSubnet(cidr);
  if (!parsed.ok) throw new Error(`Invalid CIDR: ${cidr}`);
  return { subnet: parsed.subnet, name };
});

const inRange = (subnet: Subnet, { version, value }: IpAddress) =>
  subnet.address.version === version && value >= subnet.network && value <= subnet.last;

export const addressKind = (address: IpAddress): string =>
  kindRanges.find(({ subnet }) => inRange(subnet, address))!.name;

const toBinary = (value: bigint) => value.toString(2).padStart(32, "0").match(/.{8}/g)!.join(".");

// 結果の表。/31 と /32 にはブロードキャストアドレスがなく、範囲のすべてをホストに使える(RFC 3021)
export const describeSubnet = ({ address, prefix, network, last }: Subnet): ResultRow[] => {
  const { version, value } = address;
  const format = (v: bigint) => formatIp({ version, value: v });
  const total = last - network + 1n;
  const cidr = { label: "CIDR表記", value: `${format(network)}/${prefix}` };
  const kind = { label: "アドレスの種類", value: addressKind(address), copyable: false };

  if (version === 6) {
    return [
      cidr,
      { label: "最初のアドレス", value: format(network) },
      { label: "最後のアドレス", value: format(last) },
      { label: "アドレスの総数", value: total.toString() },
      { label: "アドレス(省略表記)", value: format(value) },
      { label: "アドレス(完全表記)", value: ipv6Groups(value).join(":") },
      kind,
    ];
  }

  const hasBroadcast = prefix <= 30;
  const first = hasBroadcast ? network + 1n : network;
  const end = hasBroadcast ? last - 1n : last;
  const mask = maskOf(4, prefix);
  return [
    cidr,
    { label: "ネットワークアドレス", value: format(network) },
    hasBroadcast
      ? { label: "ブロードキャストアドレス", value: format(last) }
      : { label: "ブロードキャストアドレス", value: `なし(/${prefix})`, copyable: false },
    {
      label: "ホストの範囲",
      value: first === end ? format(first) : `${format(first)} - ${format(end)}`,
    },
    { label: "使えるホスト数", value: (end - first + 1n).toString() },
    { label: "アドレスの総数", value: total.toString() },
    { label: "サブネットマスク", value: format(mask) },
    { label: "ワイルドカードマスク", value: format(mask ^ 0xffffffffn) },
    { label: "アドレス(2進数)", value: toBinary(value) },
    { label: "サブネットマスク(2進数)", value: toBinary(mask) },
    kind,
  ];
};

// text のアドレスが subnet の範囲に入っているか
export const containsAddress = (subnet: Subnet, text: string): Result<{ contains: boolean }> => {
  const trimmed = text.trim();
  if (/[/\s]/.test(trimmed)) {
    return fail("プレフィックス長を付けずに、アドレスを1つだけ入力してください");
  }
  const parsed = parseIp(trimmed);
  if (!parsed.ok) return parsed;
  if (parsed.address.version !== subnet.address.version) {
    return fail(
      `範囲はIPv${subnet.address.version}ですが、IPv${parsed.address.version}のアドレスが入力されています`
    );
  }
  return { ok: true, contains: inRange(subnet, parsed.address) };
};
