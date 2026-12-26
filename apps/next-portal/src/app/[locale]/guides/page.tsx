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
import { getLocalizedGuides } from '@/data/guidesLocalized';
import { LocalizedGuidesHubClient } from '@/components/i18n/LocalizedGuidesHubClient';

export async function generateMetadata({
  params,
}: {
  params: { locale: string };
}): Promise<Metadata> {
  if (!isNonDefaultLocale(params.locale)) return {};
  const locale = params.locale;
  const dict = DICTIONARIES[locale].guides;
  const canonicalUrl = `${BASE_URL}${localizePath('/guides', locale)}`;

  return {
    title: dict.metaTitle,
    description: dict.metaDescription,
    alternates: {
      canonical: canonicalUrl,
      ...getHreflangAlternates('/guides', ['ko', 'en', 'ja']),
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

export default function LocalizedGuidesHubPage({
  params,
}: {
  params: { locale: string };
}) {
  if (!isNonDefaultLocale(params.locale)) notFound();
  const locale = params.locale;
  const dict = DICTIONARIES[locale].guides;
  const guides = getLocalizedGuides(locale);

  return (
    <main className="flex-1 max-w-6xl mx-auto px-3 sm:px-4 py-6 sm:py-8 w-full space-y-6">
      <div className="space-y-2">
        <nav className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
          <Link href={localizePath('/', locale)} className="hover:text-teal-700">
            {dict.homeLabel}
          </Link>
          <span>/</span>
          <span className="text-slate-900 font-bold">{dict.hubTitle}</span>
        </nav>
        <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
          {dict.hubTitle}
        </h1>
        <p className="text-xs sm:text-sm text-slate-600">{dict.hubSubtitle}</p>
      </div>

      <LocalizedGuidesHubClient guides={guides} locale={locale} />
    </main>
  );
}
