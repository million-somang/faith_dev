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
  const title = isJa ? 'お問い合わせ' : 'Contact Us';
  const description = isJa
    ? 'VERAへのご質問、コンテンツ訂正のご連絡、機能改善のご提案は公式メール（contact@veranex.app）までお気軽にどうぞ。'
    : 'Reach the VERA team at contact@veranex.app for support, guide corrections, feedback, or partnership inquiries.';
  const canonicalUrl = `${BASE_URL}${localizePath('/contact', params.locale)}`;

  return {
    title,
    description,
    alternates: {
      canonical: canonicalUrl,
      ...getHreflangAlternates('/contact', ['ko', 'en', 'ja']),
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

export default function LocalizedContactPage({ params }: { params: { locale: string } }) {
  if (!isNonDefaultLocale(params.locale)) notFound();
  const locale = params.locale;
  const isJa = locale === 'ja';

  return (
    <main className="flex-1 max-w-6xl mx-auto px-3 sm:px-4 py-12 w-full">
      <div className="bg-white rounded-3xl p-8 sm:p-12 shadow-sm border border-slate-200 space-y-8">
        <div>
          <h1 className="text-3xl font-black text-slate-900 mb-2">
            {isJa ? 'お問い合わせ (Contact Us)' : 'Contact Us'}
          </h1>
          <p className="text-sm text-slate-500 border-b border-slate-100 pb-4">
            {isJa
              ? 'サービスの不具合報告、ガイド記事の訂正依頼、ご要望は公式メールで承ります。'
              : 'Questions, bug reports, editorial corrections, and feature suggestions are always welcome via our official email.'}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="p-6 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2">
            <i className="fas fa-envelope text-blue-600 text-xl" aria-hidden="true"></i>
            <h2 className="font-bold text-slate-900 text-sm">
              {isJa ? '公式メールアドレス' : 'Official Email'}
            </h2>
            <a href="mailto:contact@veranex.app" className="block text-sm font-mono font-bold text-blue-700 hover:underline">
              contact@veranex.app
            </a>
          </div>

          <div className="p-6 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2">
            <i className="fas fa-clock text-blue-600 text-xl" aria-hidden="true"></i>
            <h2 className="font-bold text-slate-900 text-sm">
              {isJa ? '受付・返信時間' : 'Support Hours'}
            </h2>
            <p className="text-xs sm:text-sm text-slate-600">
              {isJa ? '平日 09:00〜18:00 (KST) / 原則1営業日以内に確認' : 'Mon–Fri 09:00–18:00 (KST) · Typically reviewed within 1 business day'}
            </p>
          </div>

          <div className="p-6 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2">
            <i className="fas fa-shield-check text-blue-600 text-xl" aria-hidden="true"></i>
            <h2 className="font-bold text-slate-900 text-sm">
              {isJa ? '記事訂正・検証依頼' : 'Editorial Corrections'}
            </h2>
            <p className="text-xs sm:text-sm text-slate-600">
              {isJa ? '計算式・リンク切れ・表現のご指摘もお気軽にお知らせください。' : 'Report outdated formulas, broken links, or factual updates anytime.'}
            </p>
          </div>
        </div>

        <div className="pt-6 border-t border-slate-100 flex items-center justify-between gap-3">
          <Link
            href={localizePath('/', locale)}
            className="px-5 py-2.5 rounded-xl border border-slate-200 text-slate-700 font-bold text-xs sm:text-sm hover:bg-slate-50"
          >
            {isJa ? 'ホームへ戻る' : 'Back to Home'}
          </Link>
          <a
            href="mailto:contact@veranex.app"
            className="px-5 py-2.5 rounded-xl bg-blue-600 text-white font-bold text-xs sm:text-sm hover:bg-blue-700"
          >
            {isJa ? 'メールを送る' : 'Email Us'}
          </a>
        </div>
      </div>
    </main>
  );
}
