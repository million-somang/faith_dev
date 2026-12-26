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
import { GLOBAL_TOOL_SLUGS, isGlobalToolSlug } from '@/i18n/contentRegistry';
import { DICTIONARIES, GLOBAL_TOOL_COPY } from '@/i18n/dictionaries';
import { TOOLS_DATA } from '@/data/toolsData';
import { getGlobalToolVisual } from '@/i18n/visualAssets';
import { LocalizedLaunchButton } from '@/components/i18n/LocalizedLaunchButton';

export function generateStaticParams() {
  const params: Array<{ locale: string; slug: string }> = [];
  for (const locale of NON_DEFAULT_LOCALES) {
    for (const slug of GLOBAL_TOOL_SLUGS) {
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
  if (!isNonDefaultLocale(params.locale) || !isGlobalToolSlug(params.slug)) return {};
  const copy = GLOBAL_TOOL_COPY[params.locale][params.slug];
  if (!copy) return {};
  const canonicalUrl = `${BASE_URL}${localizePath(`/tools/${params.slug}`, params.locale)}`;

  return {
    title: `${copy.name} - ${DICTIONARIES[params.locale].tools.metaTitle.split(' - ')[0]}`,
    description: copy.description,
    alternates: {
      canonical: canonicalUrl,
      ...getHreflangAlternates(`/tools/${params.slug}`, ['ko', 'en', 'ja']),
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

export default function LocalizedToolDetailPage({
  params,
}: {
  params: { locale: string; slug: string };
}) {
  if (!isNonDefaultLocale(params.locale) || !isGlobalToolSlug(params.slug)) {
    notFound();
  }
  const locale = params.locale;
  const dict = DICTIONARIES[locale].tools;
  const meta = TOOLS_DATA.find((t) => t.slug === params.slug);
  const copy = GLOBAL_TOOL_COPY[locale][params.slug];
  if (!meta || !copy) notFound();

  const related = GLOBAL_TOOL_SLUGS.filter((s) => s !== params.slug)
    .slice(0, 4)
    .map((s) => ({ slug: s, copy: GLOBAL_TOOL_COPY[locale][s] }))
    .filter((item) => item.copy);
  const visual = getGlobalToolVisual(params.slug);

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: copy.name,
    description: copy.description,
    url: `${BASE_URL}${localizePath(`/tools/${params.slug}`, locale)}`,
    applicationCategory: 'UtilitiesApplication',
    operatingSystem: 'All modern web browsers',
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
  };

  return (
    <main className="flex-1 max-w-6xl mx-auto px-3 sm:px-4 py-6 sm:py-8 w-full space-y-6">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <nav className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
        <Link href={localizePath('/', locale)} className="hover:text-emerald-700">
          {dict.breadcrumbHome}
        </Link>
        <span>/</span>
        <Link href={localizePath('/lifestyle', locale)} className="hover:text-emerald-700">
          {dict.hubTitle}
        </Link>
        <span>/</span>
        <span className="text-slate-900 font-bold">{copy.name}</span>
      </nav>

      <section className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 sm:p-10 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-start gap-5">
          <div
            className={`w-20 h-20 sm:w-24 sm:h-24 rounded-2xl bg-gradient-to-br ${visual.visualBg} border border-slate-200/60 shadow-sm p-2.5 flex items-center justify-center shrink-0`}
          >
            <img
              src={visual.image}
              alt={copy.name}
              width={96}
              height={96}
              loading="eager"
              decoding="async"
              className="w-full h-full object-contain drop-shadow-md"
            />
          </div>
          <div className="space-y-1.5">
            <span className="inline-block px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold border border-emerald-200">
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
            url={meta.appUrl}
            appId={`tool-${params.slug}`}
            locale={locale}
            label={dict.launchBtn}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold shadow-sm transition-colors cursor-pointer"
          />
          <Link
            href={localizePath('/lifestyle', locale)}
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

      <div className="bg-emerald-50/70 border border-emerald-200 rounded-2xl p-4 text-xs sm:text-sm text-emerald-900 font-medium">
        {dict.privacyNotice}
      </div>

      <section className="space-y-3">
        <h2 className="text-base sm:text-lg font-black text-slate-900">{dict.relatedTitle}</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {related.map((item) => {
            const relVisual = getGlobalToolVisual(item.slug);
            return (
              <Link
                key={item.slug}
                href={localizePath(`/tools/${item.slug}`, locale)}
                className={`group bg-white rounded-2xl border border-slate-200 ${relVisual.borderHover} p-4 shadow-sm hover:shadow-md transition-all flex items-start gap-3`}
              >
                <div
                  className={`w-12 h-12 rounded-xl bg-gradient-to-br ${relVisual.visualBg} border border-white shadow-xs p-1.5 flex items-center justify-center shrink-0`}
                >
                  <img
                    src={relVisual.image}
                    alt={item.copy.name}
                    width={48}
                    height={48}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-contain drop-shadow-xs transition-transform duration-300 group-hover:scale-110"
                  />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-slate-900 group-hover:text-emerald-700 truncate">
                    {item.copy.name}
                  </p>
                  <p className="text-xs text-slate-500 mt-1 line-clamp-2">{item.copy.summary}</p>
                </div>
              </Link>
            );
          })}
        </div>
      </section>
    </main>
  );
}
