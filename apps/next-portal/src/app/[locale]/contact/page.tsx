import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import ContactForm from '@/components/contact/ContactForm';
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

        <section className="rounded-2xl border border-slate-200/80 bg-slate-50/50 p-6 sm:p-8 space-y-4">
          <h2 className="text-lg font-black text-slate-900">
            {isJa ? 'お問い合わせフォーム' : 'Send Us a Message'}
          </h2>
          <ContactForm locale={locale} />
        </section>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
          <section className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-6 space-y-3">
            <h2 className="text-base font-black text-slate-900">
              {isJa ? 'お問い合わせ時にお知らせいただきたい内容' : 'What to Include in Your Message'}
            </h2>
            <ul className="list-disc pl-5 space-y-2 text-xs sm:text-sm text-slate-600 leading-relaxed">
              {isJa ? (
                <>
                  <li><strong>該当ページのURL：</strong>不具合や訂正依頼のある記事・ツール・アプリの正確なアドレス。</li>
                  <li><strong>ご利用環境：</strong>端末（PC / iPhone / Android）およびブラウザ名（Chrome / Safari / Edgeなど）。</li>
                  <li><strong>内容の詳細：</strong>再現手順や確認された表記ミス、または改善をご希望のポイント。</li>
                  <li><strong>個人情報の取り扱い：</strong>パスワードや決済情報など機密性の高い情報はメールに記載しないでください。</li>
                </>
              ) : (
                <>
                  <li><strong>Page URL:</strong> The exact link to the guide, tool, game, or web app you are writing about.</li>
                  <li><strong>Device & Browser:</strong> Your platform (desktop, iOS, or Android) and browser name (e.g., Chrome, Safari, Edge).</li>
                  <li><strong>Details:</strong> Brief steps to reproduce an issue, the specific passage to review, or your feature suggestion.</li>
                  <li><strong>Privacy Note:</strong> Please never send passwords, account secrets, or payment information via email.</li>
                </>
              )}
            </ul>
          </section>

          <section className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-6 space-y-3">
            <h2 className="text-base font-black text-slate-900">
              {isJa ? 'よくあるご質問 (FAQ)' : 'Frequently Asked Questions'}
            </h2>
            <div className="space-y-3 text-xs sm:text-sm text-slate-600 leading-relaxed">
              <div>
                <h3 className="font-bold text-slate-900">
                  {isJa ? 'Q. ツールやアプリは無料で使えますか？' : 'Q. Are VERA tools and web apps free to use?'}
                </h3>
                <p className="mt-0.5">
                  {isJa
                    ? 'はい。公開中のガイド、ブラウザ完結型ユーティリティ、Webアプリ、HTML5ゲームは登録不要で無料にてご利用いただけます。'
                    : 'Yes. All public guides, client-side utilities, web apps, and HTML5 games are free to access without creating an account.'}
                </p>
              </div>
              <div>
                <h3 className="font-bold text-slate-900">
                  {isJa ? 'Q. 入力したデータや画像はサーバーに送信されますか？' : 'Q. Are files or notes uploaded to your servers?'}
                </h3>
                <p className="mt-0.5">
                  {isJa
                    ? '画像変換・OCR・アラーム設定・聖書のメモなどは原則としてお使いのブラウザ内（ローカル）で処理・保存されます。'
                    : 'Core utilities such as image resizing, OCR, alarms, and Bible bookmarks run locally in your browser storage without mandatory server uploads.'}
                </p>
              </div>
              <div>
                <h3 className="font-bold text-slate-900">
                  {isJa ? 'Q. 記事の誤りや古い数式はどう修正されますか？' : 'Q. How are factual or formula corrections handled?'}
                </h3>
                <p className="mt-0.5">
                  {isJa
                    ? '編集チームが一次情報と計算式を再検証の上、該当記事を更新し、更新日を明記します。'
                    : 'Our editorial team verifies reported passages against primary references, updates the page promptly, and records the latest revision date.'}
                </p>
              </div>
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
