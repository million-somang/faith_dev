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
import { GLOBAL_TOOL_SLUGS } from '@/i18n/contentRegistry';
import { DICTIONARIES, GLOBAL_TOOL_COPY } from '@/i18n/dictionaries';
import { TOOLS_DATA } from '@/data/toolsData';
import { UTILITY_HERO_BANNER, getGlobalToolVisual } from '@/i18n/visualAssets';
import { LocalizedLaunchButton } from '@/components/i18n/LocalizedLaunchButton';

export async function generateMetadata({
  params,
}: {
  params: { locale: string };
}): Promise<Metadata> {
  if (!isNonDefaultLocale(params.locale)) return {};
  const locale = params.locale;
  const dict = DICTIONARIES[locale].tools;
  const canonicalUrl = `${BASE_URL}${localizePath('/lifestyle', locale)}`;

  return {
    title: dict.metaTitle,
    description: dict.metaDescription,
    alternates: {
      canonical: canonicalUrl,
      ...getHreflangAlternates('/lifestyle', ['ko', 'en', 'ja']),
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

export default function LocalizedToolsHubPage({ params }: { params: { locale: string } }) {
  if (!isNonDefaultLocale(params.locale)) notFound();
  const locale = params.locale;
  const dict = DICTIONARIES[locale].tools;
  const copyMap = GLOBAL_TOOL_COPY[locale];

  const items = GLOBAL_TOOL_SLUGS.map((slug) => ({
    slug,
    meta: TOOLS_DATA.find((t) => t.slug === slug),
    copy: copyMap[slug],
  })).filter((item) => item.meta && item.copy);

  return (
    <main className="flex-1 max-w-6xl mx-auto px-3 sm:px-4 py-6 sm:py-8 w-full space-y-6">
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 via-emerald-950 to-teal-950 text-white p-5 sm:p-8 shadow-xl border border-white/10">
        <div className="absolute -top-24 -right-20 w-72 h-72 rounded-full bg-emerald-500/20 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -left-20 w-72 h-72 rounded-full bg-teal-400/20 blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div className="min-w-0 flex-1 space-y-2.5">
            <nav className="flex items-center gap-1.5 text-xs font-semibold text-emerald-200/80">
              <Link href={localizePath('/', locale)} className="hover:text-white transition-colors">
                {dict.breadcrumbHome}
              </Link>
              <span>/</span>
              <span className="text-white font-bold">{dict.hubTitle}</span>
            </nav>
            <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
              {dict.hubTitle}
            </h1>
            <p className="text-xs sm:text-sm text-emerald-100/90 max-w-2xl leading-relaxed">
              {dict.hubSubtitle}
            </p>
          </div>
          <div className="w-36 h-36 sm:w-44 sm:h-44 shrink-0 self-center sm:self-auto rounded-2xl overflow-hidden border border-white/15 shadow-2xl bg-slate-900/50">
            <img
              src={UTILITY_HERO_BANNER}
              alt={dict.hubTitle}
              width={320}
              height={320}
              loading="eager"
              decoding="async"
              className="w-full h-full object-cover object-center"
            />
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {items.map(({ slug, meta, copy }, idx) => {
          const visual = getGlobalToolVisual(slug);
          return (
            <article
              key={slug}
              className={`group bg-white rounded-3xl border border-slate-200/90 ${visual.borderHover} shadow-sm hover:shadow-md transition-all p-5 flex flex-col justify-between gap-4`}
            >
              <div className="flex items-start gap-4">
                <div
                  className={`w-20 h-20 sm:w-24 sm:h-24 rounded-2xl bg-gradient-to-br ${visual.visualBg} border border-white shadow-xs flex items-center justify-center p-2.5 shrink-0`}
                >
                  <img
                    src={visual.image}
                    alt={copy.name}
                    width={96}
                    height={96}
                    loading={idx < 4 ? 'eager' : 'lazy'}
                    decoding="async"
                    className="w-full h-full object-contain drop-shadow-md transition-transform duration-300 group-hover:scale-110"
                  />
                </div>
                <div className="min-w-0 space-y-1.5">
                  <span className="inline-block text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200/70 px-2 py-0.5 rounded-full uppercase tracking-wide">
                    {copy.categoryLabel}
                  </span>
                  <h2 className="text-base font-black text-slate-900 group-hover:text-emerald-700 transition-colors">
                    {copy.name}
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                    {copy.summary}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <LocalizedLaunchButton
                  url={meta!.appUrl}
                  appId={`tool-${slug}`}
                  locale={locale}
                  label={dict.launchBtn}
                  className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl ${visual.buttonStyle} text-xs font-bold transition-colors cursor-pointer`}
                />
                <Link
                  href={localizePath(`/tools/${slug}`, locale)}
                  className="px-4 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold"
                >
                  {dict.detailsBtn}
                </Link>
              </div>
            </article>
          );
        })}
      </div>

      <div className="bg-emerald-50/70 border border-emerald-200 rounded-2xl p-4 text-xs sm:text-sm text-emerald-900 font-medium">
        {dict.privacyNotice}
      </div>
    </main>
  );
}
