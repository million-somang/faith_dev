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
import { DICTIONARIES } from '@/i18n/dictionaries';
import { LocalizedLaunchButton } from '@/components/i18n/LocalizedLaunchButton';

export async function generateMetadata({
  params,
}: {
  params: { locale: string };
}): Promise<Metadata> {
  if (!isNonDefaultLocale(params.locale)) return {};
  const locale = params.locale;
  const dict = DICTIONARIES[locale].apps;
  const canonicalUrl = `${BASE_URL}${localizePath('/apps', locale)}`;

  return {
    title: dict.metaTitle,
    description: dict.metaDescription,
    alternates: {
      canonical: canonicalUrl,
      ...getHreflangAlternates('/apps', ['ko', 'en', 'ja']),
    },
    openGraph: {
      title: dict.metaTitle,
      description: dict.metaDescription,
      url: canonicalUrl,
      locale: OG_LOCALE_MAP[locale],
      type: 'website',
      images: [{ url: '/og-default.png', width: 1200, height: 630, alt: dict.hubTitle }],
    },
  };
}

export default function LocalizedAppsHubPage({ params }: { params: { locale: string } }) {
  if (!isNonDefaultLocale(params.locale)) notFound();
  const locale = params.locale;
  const dict = DICTIONARIES[locale];

  return (
    <main className="flex-1 max-w-6xl mx-auto px-3 sm:px-4 py-6 sm:py-8 w-full space-y-6">
      <div className="space-y-2">
        <nav className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
          <Link href={localizePath('/', locale)} className="hover:text-indigo-700">
            {dict.nav.home}
          </Link>
          <span>/</span>
          <span className="text-slate-900 font-bold">{dict.apps.hubTitle}</span>
        </nav>
        <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
          {dict.apps.hubTitle}
        </h1>
        <p className="text-xs sm:text-sm text-slate-600">{dict.apps.hubSubtitle}</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <article className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 flex flex-col justify-between gap-5">
          <div className="flex items-start gap-4">
            <div className="w-14 h-14 rounded-2xl bg-indigo-50 border border-indigo-200 text-indigo-600 flex items-center justify-center shrink-0">
              <i className="fas fa-bell text-2xl" aria-hidden="true"></i>
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-black text-slate-900">{dict.apps.alarmName}</h2>
                <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-[10px] font-bold">
                  {dict.apps.alarmBadge}
                </span>
              </div>
              <p className="text-sm text-slate-600 leading-relaxed">{dict.apps.alarmSummary}</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <LocalizedLaunchButton
              url="/app/alarm/"
              appId="vera-alarm"
              locale={locale}
              label={dict.apps.launchPopup}
            />
            <Link
              href={localizePath('/apps/alarm', locale)}
              className="px-4 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-bold"
            >
              {dict.apps.openGuide}
            </Link>
          </div>
        </article>

        <article className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 flex flex-col justify-between gap-5">
          <div className="flex items-start gap-4">
            <div className="w-14 h-14 rounded-2xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center shrink-0">
              <i className="fas fa-book-bible text-2xl" aria-hidden="true"></i>
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-black text-slate-900">{dict.apps.bibleName}</h2>
                <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 text-[10px] font-bold">
                  {dict.apps.bibleBadge}
                </span>
              </div>
              <p className="text-sm text-slate-600 leading-relaxed">{dict.apps.bibleSummary}</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <LocalizedLaunchButton
              url="/app/bible/"
              appId="vera-bible"
              locale={locale}
              label={dict.apps.launchPopup}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs sm:text-sm font-bold transition-colors shadow-xs cursor-pointer"
            />
            <Link
              href={localizePath('/apps/bible', locale)}
              className="px-4 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-bold"
            >
              {dict.apps.openGuide}
            </Link>
          </div>
        </article>
      </div>

      <section className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 sm:p-8 space-y-2.5">
        <h2 className="text-base sm:text-lg font-black text-slate-900">
          {dict.apps.hubInfoTitle}
        </h2>
        <p className="text-sm text-slate-600 leading-relaxed">{dict.apps.hubInfoBody}</p>
      </section>

      <section className="space-y-4">
        <h2 className="text-base sm:text-lg font-black text-slate-900">
          {locale === 'ja' ? 'VERA Webアプリの特長' : 'How VERA Web Apps Work'}
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-2">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <i className="fas fa-bolt" aria-hidden="true"></i>
            </div>
            <h3 className="text-sm font-black text-slate-900">
              {locale === 'ja' ? 'インストール不要で即起動' : 'Zero-Install Browser Execution'}
            </h3>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              {locale === 'ja'
                ? 'アプリストアやアカウント登録なしで、モダンブラウザからクリックひとつでアラームや聖書リーダーを開けます。'
                : 'Open Vera Alarm or Vera Bible directly in any modern browser with no downloads, app store steps, or mandatory sign-up.'}
            </p>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-2">
            <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <i className="fas fa-shield-halved" aria-hidden="true"></i>
            </div>
            <h3 className="text-sm font-black text-slate-900">
              {locale === 'ja' ? '端末内ローカル保存' : 'Local-First Privacy'}
            </h3>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              {locale === 'ja'
                ? 'アラーム時刻、読書プランの進捗、ブックマークやメモはブラウザのローカルストレージ（LocalStorage / IndexedDB）に保存されます。'
                : 'Your alarm schedules, reading plan progress, highlights, and notes stay in your own browser via LocalStorage and IndexedDB.'}
            </p>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-2">
            <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <i className="fas fa-window-restore" aria-hidden="true"></i>
            </div>
            <h3 className="text-sm font-black text-slate-900">
              {locale === 'ja' ? 'PC・モバイル両対応ポップアップ' : 'Desktop & Mobile Friendly'}
            </h3>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              {locale === 'ja'
                ? 'PCでは作業画面の横に置けるコンパクトな450×850ウィンドウ、スマートフォンでは画面いっぱいの快適なレイアウトで動作します。'
                : 'Runs as a neat 450×850 companion popup beside your desktop workspace or as a full-screen touch experience on mobile devices.'}
            </p>
          </div>
        </div>
      </section>
    </main>
  );
}
