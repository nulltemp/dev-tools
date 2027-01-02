"use client";

import Script from "next/script";
import { useEffect, useSyncExternalStore } from "react";
import { SITE_URL } from "./tools";

const PRODUCTION_HOST = new URL(SITE_URL).hostname;

const subscribe = () => () => {};

// gtag.js が読む window.dataLayer に、初期化の 2 つの呼び出しを積む。@next/third-parties の GoogleAnalytics は
// これをインラインスクリプトで行い、CSP の script-src に止められるので使わない(#14)
function initDataLayer(gaId: string) {
  const target = window as typeof window & { dataLayer?: unknown[] };
  // 二重に積むとページビューが 2 回送られる
  if (target.dataLayer) return;
  const dataLayer: unknown[] = (target.dataLayer = []);
  // gtag.js は配列ではなく arguments オブジェクトだけを gtag の呼び出しとして扱う
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  function gtag(..._args: unknown[]) {
    // eslint-disable-next-line prefer-rest-params
    dataLayer.push(arguments);
  }
  gtag("js", new Date());
  gtag("config", gaId);
}

function GoogleAnalytics({ gaId }: { gaId: string }) {
  useEffect(() => initDataLayer(gaId), [gaId]);
  return <Script id="ga" src={`https://www.googletagmanager.com/gtag/js?id=${gaId}`} />;
}

// 静的エクスポートなのでビルド時には配信先が分からない。ブラウザで本番のホスト名のときだけ GA を読み込み、
// Cloudflare のプレビュー(*.workers.dev)や手元の npm run start(127.0.0.1)は計測しない
export default function Analytics({ gaId }: { gaId: string }) {
  const isProduction = useSyncExternalStore(
    subscribe,
    () => location.hostname === PRODUCTION_HOST,
    () => false
  );
  return isProduction ? <GoogleAnalytics gaId={gaId} /> : null;
}
