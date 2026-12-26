import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { HomePortalTopBar } from '@/components/homepage/HomePortalTopBar';
import { LifestyleToolsShowcase } from '@/components/homepage/LifestyleToolsShowcase';
import { GameArcadeShowcase } from '@/components/homepage/GameArcadeShowcase';
import { GuidesShowcase } from '@/components/homepage/GuidesShowcase';
import { SecondaryServicesStrip } from '@/components/homepage/SecondaryServicesStrip';
import { WeatherWidget } from '@/components/homepage/WeatherWidget';
import { GUIDES_DATA } from '@/data/guidesData';
import { getHreflangAlternates } from '@/i18n/config';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export const metadata: Metadata = {
  title: 'VERA (베라) - 스마트 생활·금융 도구 · 무료 미니게임 · 지식 가이드 포털',
  description:
    'VERA(베라)에서 퇴직금·DSR·배당세·관부가세·스마트 투두 등 16종 무료 생활·금융 도구, 베라 플라이트·장기·당구·스도쿠 무료 미니게임, 정통 사주와 심층 지식 가이드를 한곳에서 만나보세요.',
  keywords: [
    'VERA',
    '베라',
    '베라포털',
    '스마트생활도구',
    '퇴직금계산기',
    'DSR계산기',
    '배당소득세계산기',
    '스마트투두',
    'QR코드생성기',
    '만나이계산기',
    '평수계산기',
    '이미지리사이즈',
    '무료사주',
    '만세력',
    '베라장기',
    '베라플라이트',
    '베라당구',
    '스도쿠',
    '2048',
  ],
  alternates: {
    canonical: 'https://veranex.app',
    languages: getHreflangAlternates('/'),
  },
  openGraph: {
    title: 'VERA (베라) - 스마트 생활·금융 도구 · 무료 미니게임 · 지식 가이드',
    description:
      '16종 스마트 계산기·생활도구, 무설치 무료 미니게임, 정통 사주 만세력과 전문 지식 가이드를 한곳에서.',
    url: 'https://veranex.app',
    type: 'website',
    locale: 'ko_KR',
    siteName: 'VERA (베라)',
    images: [
      {
        url: '/og-default.png',
        width: 1200,
        height: 630,
        alt: 'VERA (베라) 스마트 도구 및 지식 가이드 포털',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'VERA (베라) - 스마트 생활·금융 도구 · 무료 미니게임 · 지식 가이드',
    description:
      '16종 스마트 계산기·생활도구, 무설치 무료 미니게임과 전문 지식 가이드를 한곳에서.',
    images: ['/og-default.png'],
  },
};

export default function HomePage() {
  const topGuides = GUIDES_DATA.slice(0, 5);

  const homeJsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        '@id': 'https://veranex.app/#website',
        url: 'https://veranex.app',
        name: 'VERA (베라)',
        alternateName: ['VERA 포털', '베라 포털', 'veranex.app'],
        description:
          `16종 스마트 생활·금융 계산기, 무료 HTML5 미니게임, ${GUIDES_DATA.length}편 심층 지식 가이드 및 정통 사주 만세력을 제공하는 통합 웹 포털`,
        inLanguage: 'ko-KR',
        potentialAction: {
          '@type': 'SearchAction',
          target: {
            '@type': 'EntryPoint',
            urlTemplate: 'https://veranex.app/guides?q={search_term_string}',
          },
          'query-input': 'required name=search_term_string',
        },
      },
      {
        '@type': 'Organization',
        '@id': 'https://veranex.app/#organization',
        name: 'VERA (베라)',
        url: 'https://veranex.app',
        logo: {
          '@type': 'ImageObject',
          url: 'https://veranex.app/logo-512.png',
          width: 512,
          height: 512,
        },
      },
    ],
  };

  return (
    <main className="flex-1 max-w-6xl mx-auto px-3 sm:px-4 py-4 sm:py-6 w-full font-sans">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(homeJsonLd) }}
      />

      {/* 1. 최상단 허브: 단일 H1 + 오리지널 통합 검색바 + 퀵 바로가기 */}
      <HomePortalTopBar />

      {/* 2. 메인 2컬럼 Bento 그리드 (좌측 8열: 생활도구 · 게임 · 지식가이드 / 우측 4열: 날씨 · 사주/금융도구 · 추천 가이드) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 mb-8">
        {/* Left Column (8열) */}
        <div className="lg:col-span-8 flex flex-col gap-5 sm:gap-6 min-w-0">
          {/* [모바일 전용] 초소형 날씨 마이크로 칩 */}
          <div className="lg:hidden flex flex-row items-center gap-1.5 overflow-x-auto hide-scrollbar py-0.5">
            <WeatherWidget displayMode="mobile" />
          </div>

          {/* 핵심 1: 심층 지식 가이드 & 전문 칼럼 */}
          <GuidesShowcase />

          {/* 핵심 2: 스마트 생활도구 쇼케이스 */}
          <LifestyleToolsShowcase />

          {/* 핵심 3: VERA 게임 아케이드 존 & 미니 랭킹 */}
          <GameArcadeShowcase />
        </div>

        {/* Right Column (4열): 데스크탑 사이드바 */}
        <aside className="lg:col-span-4 flex flex-col gap-5 min-w-0" aria-label="포털 주요 도구 및 추천 가이드">
          {/* 데스크탑 날씨 카드 */}
          <div className="hidden lg:flex flex-col gap-4">
            <WeatherWidget displayMode="desktop" />
          </div>

          {/* 스마트 금융 계산기 & 정통 사주 바로가기 */}
          <section className="bg-white rounded-3xl p-5 border border-slate-200/90 shadow-sm space-y-3">
            <h2 className="text-sm font-black text-slate-900 flex items-center gap-2">
              <i className="fas fa-bolt text-amber-500"></i>
              <span>핵심 시뮬레이터 바로가기</span>
            </h2>
            <Link
              href="/finance/util"
              className="flex items-center gap-3 p-3.5 rounded-2xl bg-emerald-50/70 hover:bg-emerald-50 border border-emerald-200/80 transition-colors"
            >
              <span className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                <i className="fas fa-calculator"></i>
              </span>
              <div className="min-w-0">
                <p className="text-xs sm:text-sm font-extrabold text-slate-900 truncate">
                  배당세 · 스트레스 DSR · 퇴직금
                </p>
                <p className="text-[11px] text-slate-600 truncate">
                  2026 세법 및 대출 한도 즉시 시뮬레이션
                </p>
              </div>
            </Link>
            <Link
              href="/entertainment/saju"
              className="flex items-center gap-3 p-3.5 rounded-2xl bg-violet-50/70 hover:bg-violet-50 border border-violet-200/80 transition-colors"
            >
              <span className="w-10 h-10 rounded-xl bg-violet-600 text-white flex items-center justify-center shrink-0">
                <i className="fas fa-yin-yang"></i>
              </span>
              <div className="min-w-0">
                <p className="text-xs sm:text-sm font-extrabold text-slate-900 truncate">
                  정통 만세력 · 무료 사주풀이
                </p>
                <p className="text-[11px] text-slate-600 truncate">
                  사주 8자 오행 균형 및 대운 흐름 분석
                </p>
              </div>
            </Link>
          </section>

          {/* 인기 심층 지식 가이드 TOP 5 */}
          <section className="bg-white rounded-3xl p-5 border border-slate-200/90 shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-black text-slate-900 flex items-center gap-2">
                <i className="fas fa-book-open-reader text-teal-600"></i>
                <span>필독 지식 가이드 TOP 5</span>
              </h2>
              <Link href="/guides" className="text-xs font-bold text-teal-700 hover:underline">
                전체보기
              </Link>
            </div>
            <ul className="divide-y divide-slate-100">
              {topGuides.map((guide, idx) => (
                <li key={guide.slug} className="py-2.5 first:pt-0 last:pb-0">
                  <Link
                    href={`/guides/${guide.slug}`}
                    className="group flex items-start gap-2.5"
                  >
                    <span className="w-5 h-5 rounded-md bg-slate-100 text-slate-700 font-black text-[11px] flex items-center justify-center shrink-0 mt-0.5 group-hover:bg-teal-600 group-hover:text-white transition-colors">
                      {idx + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-800 group-hover:text-teal-700 line-clamp-2 leading-snug">
                        {guide.title}
                      </p>
                      <span className="text-[10px] text-slate-400 font-medium">
                        {guide.categoryLabel} · {guide.readTime}
                      </span>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </aside>
      </div>

      {/* 3. 하단 서비스 바로가기 스트립 */}
      <div className="space-y-6">
        <SecondaryServicesStrip />
      </div>
    </main>
  );
}
