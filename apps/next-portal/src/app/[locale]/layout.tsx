import React from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import {
  NON_DEFAULT_LOCALES,
  OG_LOCALE_MAP,
  isNonDefaultLocale,
} from '@/i18n/config';
import { DICTIONARIES } from '@/i18n/dictionaries';

export function generateStaticParams() {
  return NON_DEFAULT_LOCALES.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params,
}: {
  params: { locale: string };
}): Promise<Metadata> {
  if (!isNonDefaultLocale(params.locale)) return {};
  const dict = DICTIONARIES[params.locale];
  return {
    title: {
      default: dict.home.metaTitle,
      template: '%s | VERA',
    },
    description: dict.home.metaDescription,
    openGraph: {
      locale: OG_LOCALE_MAP[params.locale],
      siteName: 'VERA',
      type: 'website',
      images: [
        {
          url: '/og-default.png',
          width: 1200,
          height: 630,
          alt: dict.home.metaTitle,
        },
      ],
    },
  };
}

export default function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: { locale: string };
}) {
  if (!isNonDefaultLocale(params.locale)) {
    notFound();
  }
  return <>{children}</>;
}
