import React from 'react';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { GUIDES_DATA, getGuideBySlug, getRelatedGuides } from '@/data/guidesData';
import { GuideDetailView } from '@/components/guides/GuideDetailView';
import { getHreflangAlternates } from '@/i18n/config';
import { isGlobalGuideSlug } from '@/i18n/contentRegistry';

interface GuideDetailPageProps {
  params: {
    slug: string;
  };
}

export async function generateStaticParams() {
  return GUIDES_DATA.map((guide) => ({
    slug: guide.slug,
  }));
}

export async function generateMetadata({ params }: GuideDetailPageProps): Promise<Metadata> {
  const article = getGuideBySlug(params.slug);
  if (!article) return {};

  const pageUrl = `https://veranex.app/guides/${article.slug}`;

  return {
    title: `${article.title} - VERA 가이드`,
    description: article.description,
    keywords: [...article.tags, article.categoryLabel, 'VERA', '지식가이드', '칼럼'],
    alternates: {
      canonical: pageUrl,
      ...(isGlobalGuideSlug(article.slug)
        ? getHreflangAlternates(`/guides/${article.slug}`)
        : {}),
    },
    openGraph: {
      title: `${article.title} | VERA`,
      description: article.description,
      url: pageUrl,
      type: 'article',
      publishedTime: article.publishedAt,
      modifiedTime: article.updatedAt || article.publishedAt,
      authors: [article.author],
      tags: article.tags,
      images: [
        {
          url: '/og-default.png',
          width: 1200,
          height: 630,
          alt: article.title,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: `${article.title} | VERA`,
      description: article.description,
      images: ['/og-default.png'],
    },
  };
}

export default function GuideDetailPage({ params }: GuideDetailPageProps) {
  const article = getGuideBySlug(params.slug);
  if (!article) notFound();

  const relatedArticles = getRelatedGuides(article.slug, article.category);
  const pageUrl = `https://veranex.app/guides/${article.slug}`;

  const graph: Record<string, unknown>[] = [
    {
      '@type': article.category === 'tech' ? 'TechArticle' : 'Article',
      headline: article.title,
      description: article.description,
      image: ['https://veranex.app/og-default.png'],
      author: {
        '@type': 'Organization',
        name: article.author || 'VERA 편집팀',
        url: 'https://veranex.app',
      },
      publisher: {
        '@type': 'Organization',
        name: 'VERA (베라)',
        url: 'https://veranex.app',
        logo: {
          '@type': 'ImageObject',
          url: 'https://veranex.app/logo-512.png',
        },
      },
      reviewedBy: {
        '@type': 'Organization',
        name: 'VERA 편집·검수위원회',
        url: 'https://veranex.app/editorial-policy',
      },
      publishingPrinciples: 'https://veranex.app/editorial-policy',
      datePublished: article.publishedAt,
      dateModified: article.updatedAt || article.publishedAt,
      mainEntityOfPage: {
        '@type': 'WebPage',
        '@id': pageUrl,
      },
      keywords: article.tags.join(', '),
      articleSection: article.categoryLabel,
      inLanguage: 'ko-KR',
    },
    {
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: '홈', item: 'https://veranex.app' },
        { '@type': 'ListItem', position: 2, name: '지식 가이드', item: 'https://veranex.app/guides' },
        { '@type': 'ListItem', position: 3, name: article.title, item: pageUrl },
      ],
    },
  ];

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': graph,
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <GuideDetailView article={article} relatedArticles={relatedArticles} />
    </>
  );
}
