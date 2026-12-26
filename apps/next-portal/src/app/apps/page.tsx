import type { Metadata } from 'next';
import Link from 'next/link';
import { AdSlot } from '@/components/adsense/AdSlot';
import { BannerSlot } from '@/components/BannerSlot';
import UsefulAppsHubClient from '@/components/apps/UsefulAppsHubClient';
import { USEFUL_APPS_CATALOG } from '@/data/usefulAppsCatalog';
import { getHreflangAlternates } from '@/i18n/config';

const ADSENSE_SLOT_BOTTOM = process.env.NEXT_PUBLIC_ADSENSE_SLOT_BOTTOM?.trim() || '';

export const metadata: Metadata = {
  title: '유용한 앱 - 베라 바이블 · 베라 알람 & 무설치 웹앱 허브',
  description:
    '로그인이나 설치 없이 브라우저에서 바로 띄워두고 쓰는 베라 바이블(개역한글·KJV 66권 스와이프 묵상·한·영 대조·AI 원어 해설)과 베라 알람(알람·타이머·뽀모도로·탁상시계)을 450×850 팝업과 전체화면으로 제공합니다.',
  keywords: ['유용한 앱', '무설치 웹앱', '베라 바이블', '베라 알람', '한영 성경', '개역한글', 'KJV', '웹 타이머', '뽀모도로 타이머', '탁상시계', 'VERA'],
  alternates: {
    canonical: 'https://veranex.app/apps',
    ...getHreflangAlternates('/apps'),
  },
  openGraph: {
    title: '유용한 앱 — VERA 무설치 웹앱 허브',
    description: '베라 바이블, 베라 알람 등 PC·모바일에서 즉시 실행하는 무설치 팝업·PWA 웹앱 허브.',
    url: 'https://veranex.app/apps',
    type: 'website',
    images: [{ url: '/logo-512.png', width: 512, height: 512, alt: 'VERA 유용한 앱' }],
  },
};

export default function UsefulAppsHubPage() {
  const collectionSchema = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: 'VERA 유용한 앱 허브',
    description: '무설치·무가입으로 즉시 실행하는 베라 바이블·베라 알람 웹앱 허브',
    url: 'https://veranex.app/apps',
    mainEntity: {
      '@type': 'ItemList',
      itemListElement: USEFUL_APPS_CATALOG.map((item, idx) => ({
        '@type': 'ListItem',
        position: idx + 1,
        name: item.name,
        description: item.summary,
        url: `https://veranex.app${item.guideHref}`,
      })),
    },
  };

  const breadcrumbSchema = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: '홈', item: 'https://veranex.app/' },
      { '@type': 'ListItem', position: 2, name: '유용한 앱', item: 'https://veranex.app/apps' },
    ],
  };

  return (
    <main className="max-w-6xl mx-auto px-3 sm:px-4 w-full py-5 sm:py-8 space-y-6">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(collectionSchema) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }} />

      <div className="space-y-1.5">
        <nav aria-label="브레드크럼" className="flex items-center gap-1.5 text-xs text-[#6C655B] font-semibold">
          <Link href="/" className="hover:text-[#4338CA] transition-colors">
            홈
          </Link>
          <span>/</span>
          <span className="text-[#24211D] font-bold">유용한 앱</span>
        </nav>

        <h1 className="text-2xl sm:text-3xl font-black text-[#24211D] tracking-tight">
          유용한 앱
        </h1>
        <p className="text-xs sm:text-sm text-[#6C655B] leading-relaxed">
          설치나 로그인 없이 바로 팝업으로 띄워 쓰는 VERA 무설치 웹 도구 디렉토리입니다.
        </p>
      </div>

      <UsefulAppsHubClient />

      <div className="pt-2 space-y-4">
        <AdSlot slotId={ADSENSE_SLOT_BOTTOM} format="horizontal" />
        <BannerSlot slotKey="apps_hub_bottom" fallbackSlotKey="main_center" label="SPONSORED AD" />
      </div>

      {/* 여백 넓은 단일 Astryx 화이트 시트 SEO 안내 영역 (상시 노출) */}
      <section className="bg-white rounded-2xl border border-[#E5DDD0] shadow-[0_1px_2px_rgba(36,33,29,0.04)] p-6 sm:p-8 space-y-3.5 text-xs sm:text-sm text-[#6C655B] leading-relaxed">
        <h2 className="text-base sm:text-lg font-bold text-[#24211D] tracking-tight">
          VERA 유용한 앱 허브 안내 — 베라 바이블 · 베라 알람, 즉시성, 로컬 보안
        </h2>
        <p>
          VERA 유용한 앱 허브는 별도의 회원가입이나 프로그램 설치 없이 웹 브라우저를 여는 즉시 실행되는 독립 웹앱을 모아둔 공간입니다. 개역한글(KRV 1961)과 킹제임스(KJV) 66권 전체를 1절 세로 스와이프 피드·한·영 병렬 대조·AI 원어 해설·7·30·90일 통독 플랜으로 읽을 수 있는 베라 바이블(Vera Bible)과, 450×850 미니 팝업·전체화면으로 알람·타이머·뽀모도로·탁상시계를 제공하는 베라 알람(Vera Alarm)을 즉시 실행할 수 있습니다.
        </p>
        <p>
          개인정보 보호와 빠른 응답 속도를 위해 비로그인 상태의 하이라이트·묵상 노트·통독 진도와 알람·타이머·집중 기록은 사용자 기기의 브라우저 저장소(LocalStorage · IndexedDB)에서 즉시 처리되며, 베라 바이블의 경우 로그인 시 계정과 안전하게 동기화할 수 있습니다. 또한 우측 가이드 링크를 통해 각 앱의 사용 방법, 단축키, 자주 묻는 질문(FAQ)을 언제든 확인할 수 있습니다.
        </p>
        <p>
          앞으로 새롭게 추가되는 무설치 웹앱도 이 단일 디렉토리에 순차적으로 정리되어 제공되므로, 필요한 순간 언제든 빠르게 찾아 실행해 보세요.
        </p>
      </section>
    </main>
  );
}
