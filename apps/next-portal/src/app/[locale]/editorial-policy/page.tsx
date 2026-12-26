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
  const title = isJa ? '編集・ファクトチェック方針' : 'Editorial & Fact-Check Policy';
  const description = isJa
    ? 'VERAのコンテンツ執筆基準、一次資料によるファクトチェック手順、修正ポリシーについてご案内します。'
    : 'Read how VERA researches, fact-checks, updates, and maintains original guides and browser utilities.';
  const canonicalUrl = `${BASE_URL}${localizePath('/editorial-policy', params.locale)}`;

  return {
    title,
    description,
    alternates: {
      canonical: canonicalUrl,
      ...getHreflangAlternates('/editorial-policy', ['ko', 'en', 'ja']),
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

export default function LocalizedEditorialPolicyPage({
  params,
}: {
  params: { locale: string };
}) {
  if (!isNonDefaultLocale(params.locale)) notFound();
  const locale = params.locale;
  const isJa = locale === 'ja';

  return (
    <main className="flex-1 max-w-6xl mx-auto px-3 sm:px-4 py-12 w-full">
      <div className="bg-white rounded-3xl p-8 sm:p-12 shadow-sm border border-slate-200 space-y-8">
        <div>
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-teal-50 text-teal-700 text-xs font-bold mb-4 border border-teal-200">
            E-E-A-T STANDARDS &amp; EDITORIAL POLICY
          </div>
          <h1 className="text-3xl sm:text-4xl font-black text-slate-900 mb-3">
            {isJa ? '編集・ファクトチェック方針' : 'Editorial & Fact-Check Policy'}
          </h1>
          <p className="text-sm text-slate-500 border-b border-slate-100 pb-4">
            {isJa ? '最終改定日: 2026年12月26日 · VERA 編集部' : 'Last updated: December 26, 2026 · VERA Editorial Team'}
          </p>
        </div>

        <div className="space-y-6 text-slate-700 text-sm sm:text-base leading-relaxed">
          <section>
            <h2 className="text-xl font-bold text-slate-900 mb-2">
              {isJa ? '1. オリジナル制作の原則' : '1. Original Creation Standards'}
            </h2>
            <p>
              {isJa
                ? 'VERAは他サイトの単純コピーや自動量産ページを一切掲載しません。すべてのガイド記事とブラウザツールは、実際の仕様・公式ドキュメント・公開データをもとに独自に設計・検証して公開しています。'
                : 'VERA does not republish scraped articles or mass-produced low-value pages. Every guide and browser utility is independently built, tested, and edited for real practical usefulness.'}
            </p>
          </section>

          <section className="bg-slate-50 p-6 rounded-2xl border border-slate-200">
            <h2 className="text-xl font-bold text-slate-900 mb-2">
              {isJa ? '2. 一次資料による事実確認' : '2. Primary Source Verification'}
            </h2>
            <ul className="list-disc pl-5 space-y-1.5 text-sm text-slate-600">
              {isJa ? (
                <>
                  <li><strong>金融・投資分野：</strong> 金融庁・中央銀行・指数算出機関（S&amp;P DJI等）の公開資料。</li>
                  <li><strong>Web技術・標準規格：</strong> IETF RFC（RFC 8259, RFC 4648等）、W3C、Google web.dev公式ガイド。</li>
                  <li><strong>計算ツール検算：</strong> 記事内の数式・例題と実際のツール出力が一致するか定期確認。</li>
                </>
              ) : (
                <>
                  <li><strong>Finance &amp; Investing:</strong> Official filings, central bank publications, and index-provider documentation (e.g., S&amp;P Dow Jones Indices, Vanguard Research).</li>
                  <li><strong>Web Engineering:</strong> Authoritative standards including IETF RFCs (RFC 8259, RFC 4648), W3C specs, and Google web.dev documentation.</li>
                  <li><strong>Tool Alignment:</strong> Regular cross-checks between guide formulas and the live browser utilities we publish.</li>
                </>
              )}
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-bold text-slate-900 mb-2">
              {isJa ? '3. 訂正・更新およびお問い合わせ' : '3. Corrections & Feedback'}
            </h2>
            <p>
              {isJa
                ? '制度改定や技術仕様の変更を確認した場合は速やかに本文を改定し、更新日を明記します。内容の誤りや改善提案は下記公式窓口までご連絡ください。'
                : 'When standards, formulas, or references change, we revise affected guides promptly and update the modified date. Please report corrections directly to our official contact address:'}
            </p>
            <div className="bg-teal-50/60 border border-teal-200 rounded-xl p-4 mt-3 text-sm text-teal-900">
              <p><strong>Email:</strong> contact@veranex.app</p>
              <p>{isJa ? '対応時間: 平日 09:00〜18:00 (KST)' : 'Support hours: Mon–Fri 09:00–18:00 (KST)'}</p>
            </div>
          </section>
        </div>

        <div className="pt-6 border-t border-slate-100 flex items-center justify-between gap-3">
          <Link
            href={localizePath('/guides', locale)}
            className="px-5 py-2.5 rounded-xl border border-slate-200 text-slate-700 font-bold text-xs sm:text-sm hover:bg-slate-50"
          >
            {isJa ? 'ガイド一覧へ' : 'Browse Guides'}
          </Link>
          <Link
            href={localizePath('/', locale)}
            className="px-5 py-2.5 rounded-xl bg-blue-600 text-white font-bold text-xs sm:text-sm hover:bg-blue-700"
          >
            {isJa ? 'ホームへ戻る' : 'Back to Home'}
          </Link>
        </div>
      </div>
    </main>
  );
}
