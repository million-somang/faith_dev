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
    ? 'ベラアラーム - インストール不要のWebアラーム・タイマー・ポモドーロ・卓上時計'
    : 'Vera Alarm - Free Web Alarm, Timer, Pomodoro & Desk Clock';
  const description = isJa
    ? '登録・インストール不要で1秒起動。目覚ましアラーム、ワンクリックタイマー、ポモドーロ集中、温かみのある卓上時計を450×850ポップアップで利用できます。'
    : 'Zero-install browser alarm clock built for focus and daily routines. Includes smart wake-up missions, preset timers, Pomodoro sessions with ambient noise, and a warm desk clock.';
  const canonicalUrl = `${BASE_URL}${localizePath('/apps/alarm', params.locale)}`;

  return {
    title,
    description,
    alternates: {
      canonical: canonicalUrl,
      ...getHreflangAlternates('/apps/alarm', ['ko', 'en', 'ja']),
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

export default function LocalizedAlarmPage({ params }: { params: { locale: string } }) {
  if (!isNonDefaultLocale(params.locale)) notFound();
  const locale = params.locale;
  const isJa = locale === 'ja';

  const features = isJa
    ? [
        { title: 'スマートアラーム', body: '計算・タイピング解除ミッション、段階的な音量アップ、平日/週末の繰り返し設定に対応。' },
        { title: 'ワンクリックタイマー', body: 'カップ麺・昼寝20分・休憩5分・調理時間など、よく使う時間をワンタップで即カウントダウン。' },
        { title: 'ポモドーロ集中モード', body: '25分集中＋5分休憩のサイクルに集中音を組み合わせて、通知に邪魔されない作業リズムを作ります。' },
        { title: '卓上時計（全画面対応）', body: '作業画面の横に置ける450×850ポップアップ表示と、目に優しいウォームライト全画面時計。' },
      ]
    : [
        { title: 'Smart Wake-Up Alarms', body: 'Set recurring schedules with gradual volume ramp-up and optional math or typing dismissal missions.' },
        { title: 'Quick Preset Timers', body: 'Launch 5-minute breaks, 20-minute power naps, or custom countdowns in a single click.' },
        { title: 'Pomodoro Focus Sessions', body: 'Alternate 25-minute deep work blocks with calm breaks and optional ambient audio inside your browser.' },
        { title: 'Warm Desk Clock', body: 'Dock it as a compact 450×850 side window or switch to full-screen clock view for clean desk readability.' },
      ];

  return (
    <main className="flex-1 max-w-6xl mx-auto px-3 sm:px-4 py-6 sm:py-8 w-full space-y-6">
      <nav className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
        <Link href={localizePath('/', locale)} className="hover:text-indigo-700">
          {isJa ? 'ホーム' : 'Home'}
        </Link>
        <span>/</span>
        <Link href={localizePath('/apps', locale)} className="hover:text-indigo-700">
          {isJa ? 'Webアプリ' : 'Apps'}
        </Link>
        <span>/</span>
        <span className="text-slate-900 font-bold">{isJa ? 'ベラアラーム' : 'Vera Alarm'}</span>
      </nav>

      <section className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 sm:p-10 space-y-5">
        <div className="space-y-2">
          <span className="inline-block px-3 py-1 rounded-full bg-indigo-50 text-indigo-700 text-xs font-extrabold border border-indigo-200">
            {isJa ? '450×850 ポップアップ対応' : '450×850 Pop-Out Ready'}
          </span>
          <h1 className="text-2xl sm:text-4xl font-black text-slate-900 tracking-tight">
            {isJa ? 'ベラアラーム (Vera Alarm)' : 'Vera Alarm'}
          </h1>
          <p className="text-sm sm:text-base text-slate-600 max-w-2xl leading-relaxed">
            {isJa
              ? 'インストールも会員登録も不要。ブラウザ上で即座に使えるアラーム・マルチタイマー・ポモドーロ・卓上時計のオールインワンWebアプリです。'
              : 'Launch an all-in-one browser alarm, timer, Pomodoro focus tracker, and warm desk clock instantly with zero downloads or sign-ups.'}
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <LocalizedLaunchButton
            url="/app/alarm/"
            appId="vera-alarm"
            locale={locale}
            label={isJa ? 'ベラアラームを起動' : 'Launch Vera Alarm'}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold shadow-sm transition-colors cursor-pointer"
          />
          <Link
            href={localizePath('/guides/d-day-time-management-and-goal-setting-guide', locale)}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-sm font-bold"
          >
            {isJa ? '時間管理ガイドを読む' : 'Read Time Management Guide'}
          </Link>
        </div>
      </section>

      <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {features.map((f) => (
          <div key={f.title} className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-1.5">
            <h2 className="text-base font-black text-slate-900">{f.title}</h2>
            <p className="text-sm text-slate-600 leading-relaxed">{f.body}</p>
          </div>
        ))}
      </section>

      <section className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 sm:p-8 space-y-3 text-sm text-slate-600 leading-relaxed">
        <h2 className="text-base sm:text-lg font-black text-slate-900">
          {isJa ? 'プライバシーと保存仕組みについて' : 'Privacy & Local Storage'}
        </h2>
        <p>
          {isJa
            ? '設定したアラーム時刻・タイマー履歴・ポモドーロ記録はすべてご利用の端末のブラウザストレージ（LocalStorage）内だけに保存され、外部サーバーへ送信されません。ブラウザをタブで開いたままにしておくと、作業中でも確実に通知音でお知らせします。'
            : 'All alarm schedules, timer presets, and Pomodoro logs stay strictly inside your local browser storage—no account or cloud upload is required. Keep the pop-out window or tab open for reliable audio alerts while you work.'}
        </p>
      </section>
    </main>
  );
}
