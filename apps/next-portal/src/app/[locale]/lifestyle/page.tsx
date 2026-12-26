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
      <div className="space-y-2">
        <nav className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
          <Link href={localizePath('/', locale)} className="hover:text-emerald-700">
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

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {items.map(({ slug, meta, copy }) => (
          <article
            key={slug}
            className="bg-white rounded-3xl border border-slate-200/90 shadow-sm p-5 flex flex-col justify-between gap-4"
          >
            <div className="flex items-start gap-3.5">
              <span
                className={`w-12 h-12 rounded-2xl ${meta!.iconBg} ${meta!.iconColor} flex items-center justify-center shrink-0`}
              >
                <i className={`${meta!.icon} text-lg`} aria-hidden="true"></i>
              </span>
              <div className="min-w-0 space-y-1">
                <span className="text-[10px] font-bold text-emerald-700 uppercase tracking-wide">
                  {copy.categoryLabel}
                </span>
                <h2 className="text-base font-black text-slate-900">{copy.name}</h2>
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
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors cursor-pointer"
              />
              <Link
                href={localizePath(`/tools/${slug}`, locale)}
                className="px-4 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold"
              >
                {dict.detailsBtn}
              </Link>
            </div>
          </article>
        ))}
      </div>

      <div className="bg-emerald-50/70 border border-emerald-200 rounded-2xl p-4 text-xs sm:text-sm text-emerald-900 font-medium">
        {dict.privacyNotice}
      </div>
    </main>
  );
}
