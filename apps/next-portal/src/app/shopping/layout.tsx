import React from 'react';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: '쇼핑 · 쿠팡 골드박스 & 로켓배송 특가 큐레이션 | VERA',
  description:
    'VERA 쇼핑몰에서 쿠팡 골드박스 한정 특가, 로켓배송 인기 상품, 생활·디지털·가전 추천 상품을 한눈에 검색하고 쿠팡에서 바로 확인하세요.',
  robots: {
    index: false,
    follow: false,
  },
  keywords: [
    '쿠팡특가',
    '골드박스',
    '로켓배송',
    '쿠팡파트너스',
    '오늘의핫딜',
    '추천상품',
    'VERA쇼핑',
  ],
  alternates: {
    canonical: 'https://veranex.app/shopping',
  },
  openGraph: {
    title: '쇼핑 · 쿠팡 골드박스 & 로켓배송 특가 큐레이션 | VERA',
    description:
      '실시간 쿠팡 골드박스와 카테고리별 추천 상품을 빠르게 비교하고 이동하는 VERA 쇼핑 허브.',
    url: 'https://veranex.app/shopping',
    type: 'website',
  },
};

export default function ShoppingLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const collectionJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: 'VERA 쇼핑 · 쿠팡 오늘의 특가 & 로켓배송 추천',
    description:
      '쿠팡 파트너스 연동 기반 실시간 골드박스 특가, 카테고리별 베스트 상품 및 키워드 검색 허브입니다.',
    url: 'https://veranex.app/shopping',
    inLanguage: 'ko-KR',
    isPartOf: {
      '@type': 'WebSite',
      '@id': 'https://veranex.app/#website',
      url: 'https://veranex.app',
      name: 'VERA (베라)',
    },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(collectionJsonLd) }}
      />
      {children}
    </>
  );
}
