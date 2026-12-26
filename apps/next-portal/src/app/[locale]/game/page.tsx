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
import { GLOBAL_GAME_SLUGS } from '@/i18n/contentRegistry';
import { DICTIONARIES, GLOBAL_GAME_COPY } from '@/i18n/dictionaries';
import { GAMES_DATA } from '@/data/gamesData';
import { LocalizedLaunchButton } from '@/components/i18n/LocalizedLaunchButton';

export async function generateMetadata({
  params,
}: {
  params: { locale: string };
}): Promise<Metadata> {
  if (!isNonDefaultLocale(params.locale)) return {};
  const locale = params.locale;
  const dict = DICTIONARIES[locale].games;
  const canonicalUrl = `${BASE_URL}${localizePath('/game', locale)}`;

  return {
    title: dict.metaTitle,
    description: dict.metaDescription,
    alternates: {
      canonical: canonicalUrl,
      ...getHreflangAlternates('/game', ['ko', 'en', 'ja']),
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

export default function LocalizedGameHubPage({ params }: { params: { locale: string } }) {
  if (!isNonDefaultLocale(params.locale)) notFound();
  const locale = params.locale;
  const dict = DICTIONARIES[locale].games;
  const copyMap = GLOBAL_GAME_COPY[locale];

  const items = GLOBAL_GAME_SLUGS.map((slug) => ({
    slug,
    meta: GAMES_DATA[slug],
    copy: copyMap[slug],
  })).filter((item) => item.meta && item.copy);

  return (
    <main className="flex-1 max-w-6xl mx-auto px-3 sm:px-4 py-6 sm:py-8 w-full space-y-6">
      <div className="space-y-2">
        <nav className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
          <Link href={localizePath('/', locale)} className="hover:text-violet-700">
            {dict.breadcrumbHome}
          </Link>
          <span>/</span>
          <span className="text-slate-900 font-bold">{dict.hubTitle}</span>
        </nav>
        <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
          {dict.hubTitle}
        </h1>
        <p className="text-xs sm:text-sm text-slate-600">{dict.hubSubtitle}</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {items.map(({ slug, meta, copy }) => (
          <article
            key={slug}
            className="bg-white rounded-3xl border border-slate-200/90 shadow-sm p-5 flex flex-col justify-between gap-4"
          >
            <div className="space-y-2.5">
              <div className="flex items-center gap-3">
                <span
                  className={`w-11 h-11 rounded-2xl ${meta!.iconBg} ${meta!.iconColor} flex items-center justify-center shrink-0`}
                >
                  <i className={`${meta!.icon} text-lg`} aria-hidden="true"></i>
                </span>
                <div className="min-w-0">
                  <span className="text-[10px] font-bold text-violet-700 uppercase tracking-wide">
                    {copy.categoryLabel}
                  </span>
                  <h2 className="text-sm sm:text-base font-black text-slate-900 truncate">
                    {copy.name}
                  </h2>
                </div>
              </div>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed line-clamp-3">
                {copy.summary}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <LocalizedLaunchButton
                url={meta!.legacyAppUrl}
                appId={`game-${slug}`}
                locale={locale}
                label={dict.playBtn}
                iconClass="fas fa-play"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-bold transition-colors cursor-pointer"
              />
              <Link
                href={localizePath(`/game/${slug}`, locale)}
                className="px-4 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold"
              >
                {dict.detailsBtn}
              </Link>
            </div>
          </article>
        ))}
      </div>
    </main>
  );
}
