import React from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import {
  BASE_URL,
  IN_LANGUAGE_MAP,
  NON_DEFAULT_LOCALES,
  OG_LOCALE_MAP,
  getHreflangAlternates,
  isNonDefaultLocale,
  localizePath,
} from '@/i18n/config';
import { GLOBAL_GUIDE_SLUGS, isGlobalGuideSlug } from '@/i18n/contentRegistry';
import {
  getLocalizedGuideBySlug,
  getLocalizedRelatedGuides,
} from '@/data/guidesLocalized';
import { GuideDetailView } from '@/components/guides/GuideDetailView';

export function generateStaticParams() {
  const params: Array<{ locale: string; slug: string }> = [];
  for (const locale of NON_DEFAULT_LOCALES) {
    for (const slug of GLOBAL_GUIDE_SLUGS) {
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
  if (!isNonDefaultLocale(params.locale) || !isGlobalGuideSlug(params.slug)) return {};
  const article = getLocalizedGuideBySlug(params.slug, params.locale);
  if (!article) return {};

  const canonicalUrl = `${BASE_URL}${localizePath(`/guides/${article.slug}`, params.locale)}`;

  return {
    title: article.title,
    description: article.description,
    keywords: [...article.tags, article.categoryLabel, 'VERA'],
    alternates: {
      canonical: canonicalUrl,
      ...getHreflangAlternates(`/guides/${article.slug}`, ['ko', 'en', 'ja']),
    },
    openGraph: {
      title: `${article.title} | VERA`,
      description: article.description,
      url: canonicalUrl,
      type: 'article',
      locale: OG_LOCALE_MAP[params.locale],
      publishedTime: article.publishedAt,
      modifiedTime: article.updatedAt || article.publishedAt,
      authors: [article.author],
      tags: article.tags,
      images: [{ url: '/og-default.png', width: 1200, height: 630, alt: article.title }],
    },
    twitter: {
      card: 'summary_large_image',
      title: `${article.title} | VERA`,
      description: article.description,
      images: ['/og-default.png'],
    },
  };
}

export default function LocalizedGuideDetailPage({
  params,
}: {
  params: { locale: string; slug: string };
}) {
  if (!isNonDefaultLocale(params.locale) || !isGlobalGuideSlug(params.slug)) {
    notFound();
  }
  const locale = params.locale;
  const article = getLocalizedGuideBySlug(params.slug, locale);
  if (!article) notFound();

  const relatedArticles = [
    ...getLocalizedRelatedGuides(article.slug, article.category, locale),
  ];
  const pageUrl = `${BASE_URL}${localizePath(`/guides/${article.slug}`, locale)}`;

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': article.category === 'tech' ? 'TechArticle' : 'Article',
        headline: article.title,
        description: article.description,
        image: [`${BASE_URL}/og-default.png`],
        author: {
          '@type': 'Organization',
          name: article.author,
          url: BASE_URL,
        },
        publisher: {
          '@type': 'Organization',
          name: 'VERA',
          url: BASE_URL,
          logo: {
            '@type': 'ImageObject',
            url: `${BASE_URL}/logo-512.png`,
          },
        },
        publishingPrinciples: `${BASE_URL}${localizePath('/editorial-policy', locale)}`,
        datePublished: article.publishedAt,
        dateModified: article.updatedAt || article.publishedAt,
        mainEntityOfPage: {
          '@type': 'WebPage',
          '@id': pageUrl,
        },
        keywords: article.tags.join(', '),
        articleSection: article.categoryLabel,
        inLanguage: IN_LANGUAGE_MAP[locale],
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'VERA', item: `${BASE_URL}/${locale}` },
          {
            '@type': 'ListItem',
            position: 2,
            name: locale === 'ja' ? 'ガイド' : 'Guides',
            item: `${BASE_URL}/${locale}/guides`,
          },
          { '@type': 'ListItem', position: 3, name: article.title, item: pageUrl },
        ],
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <GuideDetailView
        article={article}
        relatedArticles={relatedArticles}
        locale={locale}
      />
    </>
  );
}
