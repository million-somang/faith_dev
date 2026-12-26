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
    </main>
  );
}
