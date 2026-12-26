import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  BASE_URL,
  OG_LOCALE_MAP,
  getHreflangAlternates,
  isNonDefaultLocale,
  localizePath,
} from '@/i18n/config';

export async function generateMetadata({
  params,
}: {
  params: { locale: string };
}): Promise<Metadata> {
  if (!isNonDefaultLocale(params.locale)) return {};
  const isJa = params.locale === 'ja';
  const title = isJa ? 'プライバシーポリシー' : 'Privacy Policy';
  const description = isJa
    ? 'VERAのCookie、Google AdSense、Google Analytics 4（GA4）、ローカルストレージの取り扱いについて説明します。'
    : 'VERA privacy disclosures covering cookies, Google AdSense advertising, Google Analytics 4, and client-side browser storage.';
  const canonicalUrl = `${BASE_URL}${localizePath('/privacy', params.locale)}`;

  return {
    title,
    description,
    alternates: {
      canonical: canonicalUrl,
      ...getHreflangAlternates('/privacy', ['ko', 'en', 'ja']),
    },
    openGraph: {
      title,
      description,
      url: canonicalUrl,
      locale: OG_LOCALE_MAP[params.locale],
      type: 'website',
    },
  };
}

export default function LocalizedPrivacyPage({ params }: { params: { locale: string } }) {
  if (!isNonDefaultLocale(params.locale)) notFound();
  const locale = params.locale;
  const isJa = locale === 'ja';

  return (
    <main className="flex-1 max-w-6xl mx-auto px-3 sm:px-4 py-12 w-full">
      <div className="bg-white rounded-3xl p-8 sm:p-12 shadow-sm border border-slate-200 space-y-8">
        <div>
          <h1 className="text-3xl font-black text-slate-900 mb-2">
            {isJa ? 'プライバシーポリシー' : 'Privacy Policy'}
          </h1>
          <p className="text-sm text-slate-500 border-b border-slate-100 pb-4">
            {isJa ? '最終更新日: 2026年12月26日' : 'Last updated: December 26, 2026'}
          </p>
        </div>

        <div className="space-y-6 text-slate-700 text-sm sm:text-base leading-relaxed">
          <section>
            <h2 className="text-xl font-bold text-slate-900 mb-2">
              {isJa ? '1. 情報保護の基本方針' : '1. Overview'}
            </h2>
            <p>
              {isJa
                ? 'VERAは利用者のプライバシーを尊重し、Cookie・アクセス解析・広告配信・ローカルストレージの利用状況を透明に開示します。'
                : 'VERA respects your privacy and transparently discloses how cookies, advertising partners, analytics, and local browser storage operate across this website.'}
            </p>
          </section>

          <section className="bg-blue-50/70 border border-blue-100 rounded-2xl p-6 space-y-3">
            <h2 className="text-xl font-bold text-blue-900">
              {isJa ? '2. CookieおよびGoogle AdSense広告について' : '2. Cookies & Google AdSense'}
            </h2>
            <ul className="list-disc pl-5 space-y-2 text-sm text-slate-700">
              {isJa ? (
                <>
                  <li>Googleを含む第三者配信事業者は、過去のアクセス情報に基づいて適切な広告を配信するためCookieを使用します。</li>
                  <li>パーソナライズ広告は <a href="https://www.google.com/settings/ads" target="_blank" rel="noopener noreferrer" className="text-blue-600 underline font-semibold">Google 広告設定</a> または <a href="https://www.aboutads.info" target="_blank" rel="noopener noreferrer" className="text-blue-600 underline font-semibold">aboutads.info</a> からいつでも無効化できます。</li>
                </>
              ) : (
                <>
                  <li>Third-party vendors, including Google LLC, use cookies to serve ads based on a visitor&apos;s prior visits to this website or other websites on the internet.</li>
                  <li>Google&apos;s use of advertising cookies enables it and its partners to serve personalized ads. You may opt out at <a href="https://www.google.com/settings/ads" target="_blank" rel="noopener noreferrer" className="text-blue-600 underline font-semibold">Google Ads Settings</a> or <a href="https://www.aboutads.info" target="_blank" rel="noopener noreferrer" className="text-blue-600 underline font-semibold">www.aboutads.info</a>.</li>
                </>
              )}
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-bold text-slate-900 mb-2">
              {isJa ? '3. Google Analytics 4 (GA4) およびローカルストレージ' : '3. Google Analytics 4 & Local Browser Storage'}
            </h2>
            <ul className="list-disc pl-5 space-y-2 text-sm text-slate-700">
              {isJa ? (
                <>
                  <li>サイト改善のために<strong>Google Analytics 4 (GA4)</strong>を使用し、匿名化された利用統計を取得します。<a href="https://tools.google.com/dlpage/gaoptout" target="_blank" rel="noopener noreferrer" className="text-blue-600 underline font-semibold">Google Analytics オプトアウト アドオン</a>で無効化できます。</li>
                  <li>アラーム設定、聖書の読書記録、ゲームスコア、言語選択Cookie（<code>vera_locale</code>）などは端末のブラウザ（LocalStorage / IndexedDB）で処理されます。</li>
                </>
              ) : (
                <>
                  <li>We use <strong>Google Analytics 4 (GA4)</strong> to understand aggregate site traffic and improve usability. You may opt out via the <a href="https://tools.google.com/dlpage/gaoptout" target="_blank" rel="noopener noreferrer" className="text-blue-600 underline font-semibold">Google Analytics Opt-out Browser Add-on</a>.</li>
                  <li>Alarm schedules, Bible reading progress, game high scores, and your language preference cookie (<code>vera_locale</code>) are stored client-side in your browser&apos;s LocalStorage / IndexedDB.</li>
                </>
              )}
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-bold text-slate-900 mb-2">
              {isJa ? '4. お問い合わせ窓口' : '4. Contact'}
            </h2>
            <div className="bg-slate-100 rounded-xl p-4 text-sm">
              <p><strong>{isJa ? '運営' : 'Operator'}:</strong> VERA</p>
              <p><strong>Email:</strong> contact@veranex.app</p>
            </div>
          </section>
        </div>

        <div className="pt-6 border-t border-slate-100 flex items-center justify-between gap-3">
          <Link
            href={localizePath('/', locale)}
            className="px-5 py-2.5 rounded-xl border border-slate-200 text-slate-700 font-bold text-xs sm:text-sm hover:bg-slate-50"
          >
            {isJa ? 'ホームへ戻る' : 'Back to Home'}
          </Link>
          <Link
            href={localizePath('/terms', locale)}
            className="px-5 py-2.5 rounded-xl bg-blue-600 text-white font-bold text-xs sm:text-sm hover:bg-blue-700"
          >
            {isJa ? '利用規約' : 'Terms of Service'}
          </Link>
        </div>
      </div>
    </main>
  );
}
