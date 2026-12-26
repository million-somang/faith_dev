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
  const title = isJa ? 'VERAについて (About VERA)' : 'About VERA';
  const description = isJa
    ? 'VERAはブラウザで即座に使える実用ツール、Webアプリ、無料HTML5ゲーム、丁寧に検証された解説ガイドを提供するポータルです。'
    : 'VERA brings together privacy-first browser utilities, instant pop-out web apps, free HTML5 games, and fact-checked guides in one clean portal.';
  const canonicalUrl = `${BASE_URL}${localizePath('/about', params.locale)}`;

  return {
    title,
    description,
    alternates: {
      canonical: canonicalUrl,
      ...getHreflangAlternates('/about', ['ko', 'en', 'ja']),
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

export default function LocalizedAboutPage({ params }: { params: { locale: string } }) {
  if (!isNonDefaultLocale(params.locale)) notFound();
  const locale = params.locale;
  const isJa = locale === 'ja';

  const pillars = isJa
    ? [
        { icon: 'fa-bell', color: 'bg-indigo-600', bg: 'bg-indigo-50/70 border-indigo-100', title: '便利なWebアプリ（アラーム・バイブル）', body: 'インストール不要で作業画面の横に置けるポップアップ型のベラアラームと、KJV全66巻を静かに読めるベラバイブルを提供します。' },
        { icon: 'fa-book-open', color: 'bg-teal-600', bg: 'bg-teal-50/70 border-teal-100', title: '深掘り解説ガイド', body: '投資・生産性・Web開発・パズル戦略を一次資料に基づいて執筆・検証し、読みやすい日本語・英語・韓国語で公開しています。' },
        { icon: 'fa-screwdriver-wrench', color: 'bg-emerald-600', bg: 'bg-emerald-50/70 border-emerald-100', title: 'ローカル処理の実務ツール', body: 'QR生成、画像WebP変換、OCR、JSON整形、Base64/JWT、SVG変換、D-Day計算などをブラウザ内完結で高速提供します。' },
        { icon: 'fa-gamepad', color: 'bg-violet-600', bg: 'bg-violet-50/70 border-violet-100', title: 'インストール不要のHTML5ゲーム', body: 'ベラディフェンス、数独、2048、マインスイーパー、フリーセル、五目並べ、ビリヤードなど12種のゲームを無料で楽しめます。' },
      ]
    : [
        { icon: 'fa-bell', color: 'bg-indigo-600', bg: 'bg-indigo-50/70 border-indigo-100', title: 'Instant Pop-Out Web Apps', body: 'Companion apps you can dock beside your work: Vera Alarm (timer, Pomodoro, desk clock) and Vera Bible (66-book KJV reader).' },
        { icon: 'fa-book-open', color: 'bg-teal-600', bg: 'bg-teal-50/70 border-teal-100', title: 'Researched Knowledge Guides', body: 'Original, fact-checked articles covering personal finance, productivity, web engineering, and puzzle logic in English, Japanese, and Korean.' },
        { icon: 'fa-screwdriver-wrench', color: 'bg-emerald-600', bg: 'bg-emerald-50/70 border-emerald-100', title: 'Privacy-First Browser Utilities', body: 'QR Code Studio, WebP Image Resizer, OCR, JSON Formatter, Base64/JWT, SVG Tracer, and more—executed locally in your browser.' },
        { icon: 'fa-gamepad', color: 'bg-violet-600', bg: 'bg-violet-50/70 border-violet-100', title: 'Free HTML5 Game Arcade', body: 'Twelve crisp strategy, puzzle, and arcade games—including Vera Defense: Steel Front, Sudoku, 2048, and FreeCell—with zero downloads.' },
      ];

  return (
    <main className="flex-1 max-w-6xl mx-auto px-3 sm:px-4 py-12 w-full">
      <div className="bg-white rounded-3xl p-8 sm:p-12 shadow-sm border border-slate-200">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-violet-100 text-violet-700 text-xs font-bold mb-4">
          <i className="fas fa-compass" aria-hidden="true"></i> ABOUT VERA
        </div>
        <h1 className="text-3xl sm:text-4xl font-black text-slate-900 mb-4">
          {isJa
            ? '毎日の仕事と学びを軽やかにする、VERA'
            : 'Practical Tools, Calm Reading & Original Guides in One Place'}
        </h1>
        <p className="text-slate-600 text-base sm:text-lg mb-10 leading-relaxed max-w-3xl">
          {isJa
            ? 'VERAは、検証済みの解説ガイド、プライバシー重視のブラウザツール、インストール不要のWebゲームと日常アプリをシンプルにまとめた統合Webポータルです。'
            : 'VERA is an independent web portal combining fact-checked educational guides, local-first browser utilities, instant pop-out web apps, and clean HTML5 games without unnecessary clutter.'}
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 my-8">
          {pillars.map((p) => (
            <div key={p.title} className={`p-6 rounded-2xl border ${p.bg}`}>
              <div className={`w-12 h-12 rounded-xl ${p.color} text-white flex items-center justify-center text-xl font-bold mb-4`}>
                <i className={`fas ${p.icon}`} aria-hidden="true"></i>
              </div>
              <h2 className="text-lg font-bold text-slate-900 mb-2">{p.title}</h2>
              <p className="text-sm text-slate-600 leading-relaxed">{p.body}</p>
            </div>
          ))}
        </div>

        <div className="mt-10 pt-6 border-t border-slate-100 flex items-center justify-between gap-3">
          <Link
            href={localizePath('/', locale)}
            className="px-5 py-2.5 rounded-xl border border-slate-200 text-slate-700 font-bold text-xs sm:text-sm hover:bg-slate-50 transition-colors"
          >
            {isJa ? 'ホームへ戻る' : 'Back to Home'}
          </Link>
          <Link
            href={localizePath('/editorial-policy', locale)}
            className="px-5 py-2.5 rounded-xl bg-teal-600 text-white font-bold text-xs sm:text-sm hover:bg-teal-700 transition-colors shadow-sm"
          >
            {isJa ? '編集方針を確認' : 'Editorial Policy'}
          </Link>
        </div>
      </div>
    </main>
  );
}
