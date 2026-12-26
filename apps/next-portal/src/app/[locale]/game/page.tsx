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
import { GAME_HERO_BANNER, getGlobalGameCardImage } from '@/i18n/visualAssets';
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
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-950 via-indigo-950 to-purple-950 text-white p-5 sm:p-8 shadow-xl border border-white/10">
        <div className="absolute -top-24 -right-20 w-80 h-80 rounded-full bg-violet-500/25 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -left-20 w-80 h-80 rounded-full bg-cyan-500/20 blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div className="min-w-0 flex-1 space-y-2.5">
            <nav className="flex items-center gap-1.5 text-xs font-semibold text-indigo-200/80">
              <Link href={localizePath('/', locale)} className="hover:text-white transition-colors">
                {dict.breadcrumbHome}
              </Link>
              <span>/</span>
              <span className="text-white font-bold">{dict.hubTitle}</span>
            </nav>
            <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
              {dict.hubTitle}
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 max-w-2xl leading-relaxed">
              {dict.hubSubtitle}
            </p>
          </div>
          <div className="w-full sm:w-64 lg:w-72 shrink-0 aspect-[16/9] rounded-2xl overflow-hidden border border-white/15 shadow-2xl bg-slate-900/60">
            <img
              src={GAME_HERO_BANNER}
              alt={dict.hubTitle}
              width={480}
              height={270}
              loading="eager"
              decoding="async"
              className="w-full h-full object-cover object-center"
            />
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {items.map(({ slug, meta, copy }, idx) => {
          const cardImage = getGlobalGameCardImage(slug);
          return (
            <article
              key={slug}
              className="group overflow-hidden bg-white rounded-3xl border border-slate-200/90 hover:border-violet-300 shadow-sm hover:shadow-lg transition-all flex flex-col justify-between"
            >
              <div>
                <Link
                  href={localizePath(`/game/${slug}`, locale)}
                  className="relative block h-44 w-full overflow-hidden bg-slate-100"
                >
                  <img
                    src={cardImage}
                    alt={copy.name}
                    width={960}
                    height={540}
                    loading={idx < 3 ? 'eager' : 'lazy'}
                    decoding="async"
                    className="h-full w-full object-cover object-center transition-transform duration-500 group-hover:scale-105"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-slate-950/35 via-slate-950/10 to-transparent"
                  />
                  <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-slate-950/75 backdrop-blur-sm text-white text-[10px] font-bold uppercase tracking-wide border border-white/15">
                    {copy.categoryLabel}
                  </span>
                </Link>

                <div className="p-5 pb-3 space-y-2">
                  <Link href={localizePath(`/game/${slug}`, locale)} className="block">
                    <h2 className="text-base font-black text-slate-900 group-hover:text-violet-700 transition-colors truncate">
                      {copy.name}
                    </h2>
                  </Link>
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed line-clamp-3">
                    {copy.summary}
                  </p>
                </div>
              </div>

              <div className="px-5 pb-5 pt-2 flex flex-wrap gap-2">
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
          );
        })}
      </div>
    </main>
  );
}
