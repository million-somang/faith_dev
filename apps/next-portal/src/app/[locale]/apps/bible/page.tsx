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
import { LocalizedLaunchButton } from '@/components/i18n/LocalizedLaunchButton';

export async function generateMetadata({
  params,
}: {
  params: { locale: string };
}): Promise<Metadata> {
  if (!isNonDefaultLocale(params.locale)) return {};
  const isJa = params.locale === 'ja';
  const title = isJa
    ? 'ベラバイブル - 66巻スワイプ聖書・KJV対照閲覧・読書プラン'
    : 'Vera Bible - Clean 66-Book KJV & Parallel Verse Reader';
  const description = isJa
    ? 'インストール不要で全66巻を1節ずつ静かに読めるWeb聖書。KJV英語聖書との対照閲覧、7・30・90日読書プラン、ローカルブックマーク対応。'
    : 'Read all 66 books calmly in a warm paper-style browser reader. Includes King James Version (KJV), parallel view, 7/30/90-day reading plans, and local bookmarks.';
  const canonicalUrl = `${BASE_URL}${localizePath('/apps/bible', params.locale)}`;

  return {
    title,
    description,
    alternates: {
      canonical: canonicalUrl,
      ...getHreflangAlternates('/apps/bible', ['ko', 'en', 'ja']),
    },
    openGraph: {
      title,
      description,
      url: canonicalUrl,
      locale: OG_LOCALE_MAP[params.locale],
      type: 'website',
      images: [{ url: '/og-default.png', width: 1200, height: 630, alt: title }],
    },
  };
}

export default function LocalizedBiblePage({ params }: { params: { locale: string } }) {
  if (!isNonDefaultLocale(params.locale)) notFound();
  const locale = params.locale;
  const isJa = locale === 'ja';

  const features = isJa
    ? [
        { title: '1節ずつ集中できる縦スワイプ', body: '余計な装飾を省いた温かい紙面デザインで、朝や寝る前に1節ずつ落ち着いて味わえます。' },
        { title: 'KJV・対照閲覧モード', body: '全66巻・31,102節をKJV（King James Version）および対照表示ですぐに読み比べられます。' },
        { title: '7日・30日・90日読書プラン', body: '毎日の目標進捗をブラウザ内に記録し、無理のないペースで通読を継続できます。' },
        { title: '登録不要のローカルメモ', body: 'ハイライトや黙想ノートは端末内ストレージに保存され、すぐに見返せます。' },
      ]
    : [
        { title: 'Calm Verse-by-Verse Swipe Feed', body: 'Warm paper-like typography designed for quiet morning reading without visual clutter.' },
        { title: 'Full 66 Books in KJV & Parallel View', body: 'Browse all 31,102 verses across the Old and New Testaments with instant side-by-side comparison.' },
        { title: '7, 30 & 90-Day Reading Plans', body: 'Track steady daily progress automatically in your browser without mandatory account setup.' },
        { title: 'Local Highlights & Notes', body: 'Bookmark meaningful verses and store personal reflections directly in browser storage.' },
      ];

  return (
    <main className="flex-1 max-w-6xl mx-auto px-3 sm:px-4 py-6 sm:py-8 w-full space-y-6">
      <nav className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
        <Link href={localizePath('/', locale)} className="hover:text-amber-700">
          {isJa ? 'ホーム' : 'Home'}
        </Link>
        <span>/</span>
        <Link href={localizePath('/apps', locale)} className="hover:text-amber-700">
          {isJa ? 'Webアプリ' : 'Apps'}
        </Link>
        <span>/</span>
        <span className="text-slate-900 font-bold">{isJa ? 'ベラバイブル' : 'Vera Bible'}</span>
      </nav>

      <section className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 sm:p-10 space-y-5">
        <div className="space-y-2">
          <span className="inline-block px-3 py-1 rounded-full bg-amber-50 text-amber-800 text-xs font-extrabold border border-amber-200">
            {isJa ? '全66巻 · KJV収録' : '66 Books · KJV Included'}
          </span>
          <h1 className="text-2xl sm:text-4xl font-black text-slate-900 tracking-tight">
            {isJa ? 'ベラバイブル (Vera Bible)' : 'Vera Bible'}
          </h1>
          <p className="text-sm sm:text-base text-slate-600 max-w-2xl leading-relaxed">
            {isJa
              ? 'インストールやログインなしですぐ開けるWeb聖書リーダー。静かな紙面UIで1節ごとの黙想と計画的な通読をサポートします。'
              : 'A calm, zero-install browser Bible reader covering all 66 books in KJV with parallel reading, structured plans, and local bookmarks.'}
          </p>
        </div>

        <LocalizedLaunchButton
          url="/app/bible/"
          appId="vera-bible"
          locale={locale}
          label={isJa ? 'ベラバイブルを起動' : 'Launch Vera Bible'}
          className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-sm font-bold shadow-sm transition-colors cursor-pointer"
        />
      </section>

      <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {features.map((f) => (
          <div key={f.title} className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-1.5">
            <h2 className="text-base font-black text-slate-900">{f.title}</h2>
            <p className="text-sm text-slate-600 leading-relaxed">{f.body}</p>
          </div>
        ))}
      </section>

      <section className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 sm:p-8 space-y-4">
        <h2 className="text-base sm:text-lg font-black text-slate-900">
          {isJa ? '収録訳・プライバシーに関するFAQ' : 'Translation & Privacy FAQ'}
        </h2>
        <div className="space-y-4 text-sm text-slate-600 leading-relaxed">
          <div>
            <h3 className="font-bold text-slate-900">
              {isJa ? 'Q. どのような聖書訳を収録していますか？' : 'Q. Which Bible translation is included?'}
            </h3>
            <p className="mt-1">
              {isJa
                ? '旧約・新約の全66巻・31,102節について、パブリックドメインのKJV（King James Version）を収録しています。対照閲覧モードで元の文脈を確認しながら落ち着いて読み進められます。'
                : 'Vera Bible includes the complete public-domain King James Version (KJV) covering all 66 books and 31,102 verses across the Old and New Testaments, with a parallel reading mode for easy comparison.'}
            </p>
          </div>
          <div>
            <h3 className="font-bold text-slate-900">
              {isJa ? 'Q. 読書記録やメモを残すのにアカウント登録は必要ですか？' : 'Q. Do I need an account to save bookmarks or reading plans?'}
            </h3>
            <p className="mt-1">
              {isJa
                ? 'いいえ。ログインなしでも、7日・30日・90日プランの進捗やハイライト・黙想ノートはお使いのブラウザ内（LocalStorage / IndexedDB）に自動で保存されます。'
                : 'No. Your 7-, 30-, and 90-day reading progress, verse bookmarks, and personal reflections are stored directly inside your browser via LocalStorage and IndexedDB.'}
            </p>
          </div>
          <div>
            <h3 className="font-bold text-slate-900">
              {isJa ? 'Q. PCとスマートフォンの両方で快適に読めますか？' : 'Q. Does Vera Bible work smoothly on both desktop and mobile?'}
            </h3>
            <p className="mt-1">
              {isJa
                ? 'はい。PCでは作業の合間に開けるスリムなポップアップ画面として、スマートフォンでは縦スワイプで1節ずつ読める画面として最適化されています。'
                : 'Yes. On desktop it opens as a calm companion window alongside your daily workflow, and on phones it adapts to a full-screen vertical swipe reader.'}
            </p>
          </div>
        </div>
      </section>
    </main>
  );
}
