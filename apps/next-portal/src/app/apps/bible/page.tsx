import { Suspense } from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { AdSlot } from '@/components/adsense/AdSlot';
import { BannerSlot } from '@/components/BannerSlot';
import BibleGuideSection from '@/components/apps/bible/BibleGuideSection';
import BibleJsonLd from '@/components/apps/bible/BibleJsonLd';
import BibleLauncherCard from '@/components/apps/bible/BibleLauncherCard';
import { getHreflangAlternates } from '@/i18n/config';

const ADSENSE_SLOT_BOTTOM = process.env.NEXT_PUBLIC_ADSENSE_SLOT_BOTTOM?.trim() || '';

export const metadata: Metadata = {
  title: '베라 바이블 (Vera Bible) - 무설치 1절 스와이프 성경 묵상·한·영 대조·AI 원어 해설',
  description:
    '로그인·설치 없이 바로 읽는 성경 66권(개역한글 KRV·KJV 31,102절) 1절 스와이프 묵상 웹앱. 한·영 병렬 대조, 감정·상황별 말씀 탐색, AI 원어 해설, TTS 낭독, 7·30·90일 통독 플랜을 450×850 팝업과 전체화면으로 무료 이용하세요.',
  keywords: [
    '베라 바이블',
    'Vera Bible',
    '웹 성경',
    '성경 66권',
    '개역한글 KJV 대조',
    '1절 묵상',
    '성경 통독 플랜',
    'AI 성경 해설',
    'VERA',
  ],
  alternates: {
    canonical: 'https://veranex.app/apps/bible',
    ...getHreflangAlternates('/apps/bible'),
  },
  openGraph: {
    title: '베라 바이블 (Vera Bible) - 1절 스와이프 성경 묵상 · 한·영 병렬 대조 | VERA',
    description:
      '따뜻한 라이트 페이퍼 450×850 팝업에서 개역한글·KJV 66권 스와이프 묵상, 감정·상황 탐색, AI 원어 해설, 한국어·영어 TTS, 7·30·90일 통독 플랜을 바로 이용하세요.',
    url: 'https://veranex.app/apps/bible',
    type: 'website',
    images: [{ url: '/logo-512.png', width: 512, height: 512, alt: '베라 바이블' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: '베라 바이블 (Vera Bible) | VERA',
    description: '설치 없이 바로 읽는 개역한글·KJV 66권 1절 스와이프 성경 묵상 및 통독 플래너.',
  },
};

export default function VeraBiblePage() {
  return (
    <main className="max-w-6xl mx-auto px-3 sm:px-4 w-full py-4 sm:py-6 space-y-6">
      <BibleJsonLd />

      <div className="space-y-2">
        <nav aria-label="브레드크럼" className="flex items-center gap-1.5 text-xs text-[#6C655B] font-semibold">
          <Link href="/" className="hover:text-indigo-600 transition-colors">
            홈
          </Link>
          <span>/</span>
          <Link href="/apps" className="hover:text-indigo-600 transition-colors">
            유용한 앱
          </Link>
          <span>/</span>
          <span className="text-[#2D2A26] font-bold">베라 바이블</span>
        </nav>

        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2">
          <div>
            <h1 className="text-2xl sm:text-3xl font-black text-[#2D2A26] tracking-tight">
              베라 바이블 (Vera Bible)
            </h1>
            <p className="text-xs sm:text-sm text-[#6C655B] mt-1">
              로그인·설치 없이 바로 묵상하는 66권 1절 스와이프 성경 · 개역한글·KJV 한·영 대조 · AI 원어 해설 · 7·30·90일 통독
            </p>
          </div>
          <Link
            href="/apps"
            className="text-xs font-bold text-indigo-600 hover:underline self-start sm:self-auto shrink-0"
          >
            ← 유용한 앱 전체보기
          </Link>
        </div>
      </div>

      <Suspense
        fallback={
          <div className="bg-[#FAF8F5] rounded-3xl border border-[#EBE6DD] p-8 text-center text-sm font-bold text-[#6C655B]">
            베라 바이블 실행 화면을 불러오는 중입니다...
          </div>
        }
      >
        <BibleLauncherCard />
      </Suspense>

      <div className="mt-6 space-y-4">
        <AdSlot slotId={ADSENSE_SLOT_BOTTOM} format="horizontal" />
        <BannerSlot slotKey="apps_bible_bottom" fallbackSlotKey="main_center" label="SPONSORED AD" />
      </div>

      <BibleGuideSection />
    </main>
  );
}
