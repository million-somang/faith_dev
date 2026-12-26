import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  BASE_URL,
  NON_DEFAULT_LOCALES,
  OG_LOCALE_MAP,
  getHreflangAlternates,
  isNonDefaultLocale,
  localizePath,
} from '@/i18n/config';
import { GLOBAL_GAME_SLUGS, isGlobalGameSlug } from '@/i18n/contentRegistry';
import { DICTIONARIES, GLOBAL_GAME_COPY } from '@/i18n/dictionaries';
import { GAMES_DATA } from '@/data/gamesData';
import { LocalizedLaunchButton } from '@/components/i18n/LocalizedLaunchButton';

export function generateStaticParams() {
  const params: Array<{ locale: string; slug: string }> = [];
  for (const locale of NON_DEFAULT_LOCALES) {
    for (const slug of GLOBAL_GAME_SLUGS) {
      params.push({ locale, slug });
    }
  }
  return params;
}

export async function generateMetadata({
  params,
}: {
  params: { locale: string; slug: string };
}): Promise<Metadata> {
  if (!isNonDefaultLocale(params.locale) || !isGlobalGameSlug(params.slug)) return {};
  const copy = GLOBAL_GAME_COPY[params.locale][params.slug];
  if (!copy) return {};
  const canonicalUrl = `${BASE_URL}${localizePath(`/game/${params.slug}`, params.locale)}`;

  return {
    title: copy.name,
    description: copy.description,
    alternates: {
      canonical: canonicalUrl,
      ...getHreflangAlternates(`/game/${params.slug}`, ['ko', 'en', 'ja']),
    },
    openGraph: {
      title: `${copy.name} | VERA`,
      description: copy.description,
      url: canonicalUrl,
      locale: OG_LOCALE_MAP[params.locale],
      type: 'website',
      images: [{ url: '/og-default.png', width: 1200, height: 630, alt: copy.name }],
    },
  };
}

export default function LocalizedGameDetailPage({
  params,
}: {
  params: { locale: string; slug: string };
}) {
  if (!isNonDefaultLocale(params.locale) || !isGlobalGameSlug(params.slug)) {
    notFound();
  }
  const locale = params.locale;
  const dict = DICTIONARIES[locale].games;
  const meta = GAMES_DATA[params.slug];
  const copy = GLOBAL_GAME_COPY[locale][params.slug];
  if (!meta || !copy) notFound();

  const related = GLOBAL_GAME_SLUGS.filter((s) => s !== params.slug)
    .slice(0, 4)
    .map((s) => ({ slug: s, copy: GLOBAL_GAME_COPY[locale][s] }))
    .filter((item) => item.copy);

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'VideoGame',
    name: copy.name,
    description: copy.description,
    url: `${BASE_URL}${localizePath(`/game/${params.slug}`, locale)}`,
    genre: copy.categoryLabel,
    operatingSystem: 'Web Browser',
    applicationCategory: 'GameApplication',
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
  };

  return (
    <main className="flex-1 max-w-6xl mx-auto px-3 sm:px-4 py-6 sm:py-8 w-full space-y-6">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <nav className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
        <Link href={localizePath('/', locale)} className="hover:text-violet-700">
          {dict.breadcrumbHome}
        </Link>
        <span>/</span>
        <Link href={localizePath('/game', locale)} className="hover:text-violet-700">
          {dict.hubTitle}
        </Link>
        <span>/</span>
        <span className="text-slate-900 font-bold">{copy.name}</span>
      </nav>

      <section className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 sm:p-10 space-y-5">
        <div className="flex items-start gap-4">
          <span
            className={`w-14 h-14 rounded-2xl ${meta.iconBg} ${meta.iconColor} flex items-center justify-center shrink-0`}
          >
            <i className={`${meta.icon} text-2xl`} aria-hidden="true"></i>
          </span>
          <div className="space-y-1.5">
            <span className="inline-block px-2.5 py-0.5 rounded-full bg-violet-50 text-violet-700 text-xs font-bold border border-violet-200">
              {copy.categoryLabel}
            </span>
            <h1 className="text-2xl sm:text-3xl font-black text-slate-900">{copy.name}</h1>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-3xl">
              {copy.description}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <LocalizedLaunchButton
            url={meta.legacyAppUrl}
            appId={`game-${params.slug}`}
            locale={locale}
            label={dict.playBtn}
            iconClass="fas fa-play"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-sm font-bold shadow-sm transition-colors cursor-pointer"
          />
          <Link
            href={localizePath('/game', locale)}
            className="px-5 py-3 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-sm font-bold"
          >
            {dict.backToHub}
          </Link>
        </div>
      </section>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <section className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 space-y-3">
          <h2 className="text-base font-black text-slate-900">{dict.featuresTitle}</h2>
          <ul className="list-disc pl-5 space-y-2 text-sm text-slate-600 leading-relaxed">
            {copy.features.map((feat) => (
              <li key={feat}>{feat}</li>
            ))}
          </ul>
        </section>

        <section className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 space-y-3">
          <h2 className="text-base font-black text-slate-900">{dict.tipsTitle}</h2>
          <ul className="list-disc pl-5 space-y-2 text-sm text-slate-600 leading-relaxed">
            {copy.tips.map((tip) => (
              <li key={tip}>{tip}</li>
            ))}
          </ul>
        </section>
      </div>

      <section className="space-y-3">
        <h2 className="text-base sm:text-lg font-black text-slate-900">{dict.relatedTitle}</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {related.map((item) => (
            <Link
              key={item.slug}
              href={localizePath(`/game/${item.slug}`, locale)}
              className="bg-white rounded-2xl border border-slate-200 hover:border-violet-300 p-4 shadow-sm transition-colors"
            >
              <p className="text-sm font-bold text-slate-900">{item.copy.name}</p>
              <p className="text-xs text-slate-500 mt-1 line-clamp-2">{item.copy.summary}</p>
            </Link>
          ))}
        </div>
      </section>
    </main>
  );
}
