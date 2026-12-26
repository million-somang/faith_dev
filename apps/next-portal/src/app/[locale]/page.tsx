import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  BASE_URL,
  IN_LANGUAGE_MAP,
  OG_LOCALE_MAP,
  getHreflangAlternates,
  isNonDefaultLocale,
  localizePath,
} from '@/i18n/config';
import {
  GLOBAL_GAME_SLUGS,
  GLOBAL_TOOL_SLUGS,
} from '@/i18n/contentRegistry';
import {
  DICTIONARIES,
  GLOBAL_GAME_COPY,
  GLOBAL_TOOL_COPY,
} from '@/i18n/dictionaries';
import { getLocalizedGuides } from '@/data/guidesLocalized';
import { TOOLS_DATA } from '@/data/toolsData';
import { GAMES_DATA } from '@/data/gamesData';
import { getGlobalGameCardImage, getGlobalToolVisual } from '@/i18n/visualAssets';
import { LocalizedLaunchButton } from '@/components/i18n/LocalizedLaunchButton';

export async function generateMetadata({
  params,
}: {
  params: { locale: string };
}): Promise<Metadata> {
  if (!isNonDefaultLocale(params.locale)) return {};
  const locale = params.locale;
  const dict = DICTIONARIES[locale].home;
  const canonicalUrl = `${BASE_URL}${localizePath('/', locale)}`;

  return {
    title: dict.metaTitle,
    description: dict.metaDescription,
    alternates: {
      canonical: canonicalUrl,
      ...getHreflangAlternates('/', ['ko', 'en', 'ja']),
    },
    openGraph: {
      title: dict.metaTitle,
      description: dict.metaDescription,
      url: canonicalUrl,
      locale: OG_LOCALE_MAP[locale],
      type: 'website',
      siteName: 'VERA',
      images: [{ url: '/og-default.png', width: 1200, height: 630, alt: dict.metaTitle }],
    },
    twitter: {
      card: 'summary_large_image',
      title: dict.metaTitle,
      description: dict.metaDescription,
      images: ['/og-default.png'],
    },
  };
}

export default function LocalizedHomePage({ params }: { params: { locale: string } }) {
  if (!isNonDefaultLocale(params.locale)) notFound();
  const locale = params.locale;
  const dict = DICTIONARIES[locale];
  const guides = getLocalizedGuides(locale);
  const toolCopy = GLOBAL_TOOL_COPY[locale];
  const gameCopy = GLOBAL_GAME_COPY[locale];

  const globalTools = GLOBAL_TOOL_SLUGS.map((slug) => ({
    slug,
    meta: TOOLS_DATA.find((t) => t.slug === slug),
    copy: toolCopy[slug],
  })).filter((item) => item.meta && item.copy);

  const globalGames = GLOBAL_GAME_SLUGS.map((slug) => ({
    slug,
    meta: GAMES_DATA[slug],
    copy: gameCopy[slug],
  })).filter((item) => item.meta && item.copy);

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        '@id': `${BASE_URL}/${locale}#website`,
        url: `${BASE_URL}/${locale}`,
        name: 'VERA',
        inLanguage: IN_LANGUAGE_MAP[locale],
        description: dict.home.metaDescription,
      },
      {
        '@type': 'Organization',
        '@id': `${BASE_URL}/#organization`,
        name: 'VERA',
        url: BASE_URL,
        logo: `${BASE_URL}/logo-512.png`,
      },
    ],
  };

  return (
    <main className="flex-1 max-w-6xl mx-auto px-3 sm:px-4 py-6 sm:py-8 w-full space-y-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      {/* Hero Section */}
      <section className="bg-white rounded-3xl border border-slate-200/90 shadow-sm p-6 sm:p-10">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 text-xs font-extrabold mb-4">
          <span>{dict.home.heroBadge}</span>
        </div>
        <h1 className="text-2xl sm:text-4xl font-black text-slate-900 tracking-tight leading-tight mb-3">
          {dict.home.heroTitle}
        </h1>
        <p className="text-sm sm:text-base text-slate-600 max-w-2xl leading-relaxed mb-6">
          {dict.home.heroSubtitle}
        </p>
        <div className="flex flex-wrap gap-3">
          <Link
            href={localizePath('/guides', locale)}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-bold transition-colors shadow-xs"
          >
            <i className="fas fa-book-open-reader" aria-hidden="true"></i>
            <span>{dict.home.exploreGuides}</span>
          </Link>
          <Link
            href={localizePath('/apps', locale)}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold transition-colors shadow-xs"
          >
            <i className="fas fa-bell" aria-hidden="true"></i>
            <span>{dict.home.exploreApps}</span>
          </Link>
        </div>
      </section>

      {/* Featured In-Depth Guides */}
      <section className="space-y-4">
        <div className="flex items-end justify-between gap-2">
          <div>
            <h2 className="text-lg sm:text-xl font-black text-slate-900">
              {dict.home.guidesSectionTitle}
            </h2>
            <p className="text-xs sm:text-sm text-slate-500">{dict.home.guidesSectionSub}</p>
          </div>
          <Link
            href={localizePath('/guides', locale)}
            className="text-xs sm:text-sm font-bold text-teal-700 hover:underline shrink-0"
          >
            {dict.home.viewAll} →
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {guides.slice(0, 6).map((guide) => (
            <Link
              key={guide.slug}
              href={localizePath(`/guides/${guide.slug}`, locale)}
              className="group bg-white rounded-3xl border border-slate-200/90 shadow-sm hover:border-teal-300 hover:shadow-md transition-all p-5 flex flex-col justify-between gap-3"
            >
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-[11px]">
                  <span className={`px-2 py-0.5 rounded-full font-bold border ${guide.categoryColor}`}>
                    {guide.categoryLabel}
                  </span>
                  <span className="text-slate-400">{guide.readTime}</span>
                </div>
                <h3 className="text-sm sm:text-base font-black text-slate-900 group-hover:text-teal-700 leading-snug line-clamp-2">
                  {guide.title}
                </h3>
                <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                  {guide.description}
                </p>
              </div>
              <span className="text-xs font-bold text-teal-700 inline-flex items-center gap-1">
                <span>{dict.home.readGuide}</span>
                <i className="fas fa-arrow-right text-[10px]"></i>
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* Instant Web Apps */}
      <section className="space-y-4">
        <div className="flex items-end justify-between gap-2">
          <div>
            <h2 className="text-lg sm:text-xl font-black text-slate-900">
              {dict.home.appsSectionTitle}
            </h2>
            <p className="text-xs sm:text-sm text-slate-500">{dict.home.appsSectionSub}</p>
          </div>
          <Link
            href={localizePath('/apps', locale)}
            className="text-xs sm:text-sm font-bold text-indigo-700 hover:underline shrink-0"
          >
            {dict.home.viewAll} →
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-white rounded-3xl border border-slate-200/90 shadow-sm p-5 sm:p-6 flex flex-col justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-indigo-50 border border-indigo-200 text-indigo-600 flex items-center justify-center shrink-0">
                <i className="fas fa-bell text-xl" aria-hidden="true"></i>
              </div>
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <h3 className="text-base font-black text-slate-900">{dict.apps.alarmName}</h3>
                  <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-[10px] font-bold">
                    {dict.apps.alarmBadge}
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                  {dict.apps.alarmSummary}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <LocalizedLaunchButton
                url="/app/alarm/"
                appId="vera-alarm"
                locale={locale}
                label={dict.home.openApp}
              />
              <Link
                href={localizePath('/apps/alarm', locale)}
                className="px-4 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-bold"
              >
                {dict.apps.openGuide}
              </Link>
            </div>
          </div>

          <div className="bg-white rounded-3xl border border-slate-200/90 shadow-sm p-5 sm:p-6 flex flex-col justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center shrink-0">
                <i className="fas fa-book-bible text-xl" aria-hidden="true"></i>
              </div>
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <h3 className="text-base font-black text-slate-900">{dict.apps.bibleName}</h3>
                  <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 text-[10px] font-bold">
                    {dict.apps.bibleBadge}
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                  {dict.apps.bibleSummary}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <LocalizedLaunchButton
                url="/app/bible/"
                appId="vera-bible"
                locale={locale}
                label={dict.home.openApp}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs sm:text-sm font-bold transition-colors shadow-xs cursor-pointer"
              />
              <Link
                href={localizePath('/apps/bible', locale)}
                className="px-4 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-bold"
              >
                {dict.apps.openGuide}
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Global Smart Tools */}
      <section className="space-y-4">
        <div className="flex items-end justify-between gap-2">
          <div>
            <h2 className="text-lg sm:text-xl font-black text-slate-900">
              {dict.home.toolsSectionTitle}
            </h2>
            <p className="text-xs sm:text-sm text-slate-500">{dict.home.toolsSectionSub}</p>
          </div>
          <Link
            href={localizePath('/lifestyle', locale)}
            className="text-xs sm:text-sm font-bold text-emerald-700 hover:underline shrink-0"
          >
            {dict.home.viewAll} →
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {globalTools.slice(0, 6).map(({ slug, copy }) => {
            const visual = getGlobalToolVisual(slug);
            return (
              <Link
                key={slug}
                href={localizePath(`/tools/${slug}`, locale)}
                className={`group bg-white rounded-2xl border border-slate-200/90 ${visual.borderHover} shadow-sm hover:shadow-md p-4 flex items-start gap-3.5 transition-all`}
              >
                <div
                  className={`w-14 h-14 rounded-2xl bg-gradient-to-br ${visual.visualBg} border border-slate-100 p-1.5 flex items-center justify-center shrink-0`}
                >
                  <img
                    src={visual.image}
                    alt={copy.name}
                    width={56}
                    height={56}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-contain drop-shadow-xs transition-transform duration-300 group-hover:scale-110"
                  />
                </div>
                <div className="min-w-0">
                  <span className="text-[10px] font-bold text-emerald-700 uppercase tracking-wide">
                    {copy.categoryLabel}
                  </span>
                  <h3 className="text-sm font-extrabold text-slate-900 group-hover:text-emerald-700 truncate">
                    {copy.name}
                  </h3>
                  <p className="text-xs text-slate-500 line-clamp-2 mt-0.5 leading-relaxed">
                    {copy.summary}
                  </p>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Global Game Arcade */}
      <section className="space-y-4">
        <div className="flex items-end justify-between gap-2">
          <div>
            <h2 className="text-lg sm:text-xl font-black text-slate-900">
              {dict.home.gamesSectionTitle}
            </h2>
            <p className="text-xs sm:text-sm text-slate-500">{dict.home.gamesSectionSub}</p>
          </div>
          <Link
            href={localizePath('/game', locale)}
            className="text-xs sm:text-sm font-bold text-violet-700 hover:underline shrink-0"
          >
            {dict.home.viewAll} →
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {globalGames.slice(0, 6).map(({ slug, copy }) => (
            <Link
              key={slug}
              href={localizePath(`/game/${slug}`, locale)}
              className="group overflow-hidden bg-white rounded-2xl border border-slate-200/90 hover:border-violet-300 shadow-sm hover:shadow-md flex flex-col transition-all"
            >
              <div className="relative h-32 sm:h-36 w-full overflow-hidden bg-slate-100">
                <img
                  src={getGlobalGameCardImage(slug)}
                  alt={copy.name}
                  width={480}
                  height={270}
                  loading="lazy"
                  decoding="async"
                  className="h-full w-full object-cover object-center transition-transform duration-500 group-hover:scale-105"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-slate-950/30 to-transparent"
                />
                <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-full bg-slate-950/75 backdrop-blur-sm text-white text-[10px] font-bold uppercase tracking-wide border border-white/15">
                  {copy.categoryLabel}
                </span>
              </div>
              <div className="p-4 min-w-0">
                <h3 className="text-sm font-extrabold text-slate-900 group-hover:text-violet-700 truncate">
                  {copy.name}
                </h3>
                <p className="text-xs text-slate-500 line-clamp-2 mt-1 leading-relaxed">
                  {copy.summary}
                </p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Trust & Editorial Summary */}
      <section className="bg-slate-900 text-white rounded-3xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1.5 max-w-2xl">
          <h2 className="text-base sm:text-lg font-black">{dict.home.trustTitle}</h2>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">{dict.home.trustBody}</p>
        </div>
        <Link
          href={localizePath('/editorial-policy', locale)}
          className="px-4 py-2.5 rounded-xl bg-white text-slate-900 hover:bg-slate-100 text-xs sm:text-sm font-bold transition-colors shrink-0 text-center"
        >
          {dict.footer.editorialPolicy}
        </Link>
      </section>
    </main>
  );
}
