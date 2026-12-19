import type { Metadata } from 'next';
import Link from 'next/link';
import { AdSlot } from '@/components/adsense/AdSlot';
import { BannerSlot } from '@/components/BannerSlot';
import UsefulAppsHubClient from '@/components/apps/UsefulAppsHubClient';
import { USEFUL_APPS_CATALOG } from '@/data/usefulAppsCatalog';

const ADSENSE_SLOT_BOTTOM = process.env.NEXT_PUBLIC_ADSENSE_SLOT_BOTTOM?.trim() || '';

export const metadata: Metadata = {
  title: '유용한 앱 - 무설치 1초 웹앱 & 팝업 도구 허브',
  description:
    '로그인이나 설치 없이 브라우저에서 바로 띄워두고 쓰는 베라 알람, 다기능 계산기, 스마트 TODO, 글자수 세기, 이미지 리사이저, QR 생성기 등 VERA 유용한 앱 모음입니다.',
  keywords: ['유용한 앱', '무설치 웹앱', '베라 알람', '스마트 계산기', '웹 타이머', 'VERA'],
  alternates: {
    canonical: 'https://veranex.app/apps',
  },
  openGraph: {
    title: '유용한 앱 — VERA 무설치 웹앱 허브',
    description: 'PC 듀얼모니터·모바일에서 즉시 실행하는 무설치 팝업·PWA 웹 유틸리티 허브.',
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
    description: '무설치·무가입으로 즉시 실행하는 웹 알람, 계산기, 투두, 이미지·텍스트 유틸리티 허브',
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
          VERA 유용한 앱 허브 안내 — 즉시성, 로컬 보안, 반응형 팝업
        </h2>
        <p>
          VERA 유용한 앱 허브의 모든 도구는 회원가입이나 별도 프로그램 설치 없이 웹 브라우저를 여는 즉시 동작하도록 설계되었습니다. 각 앱은 450×850 규격의 리사이즈 가능한 팝업 창으로 열려 엑셀, 문서 편집기, 화상회의 화면 옆에 두고 편리하게 병행 작업할 수 있으며, 베라 알람처럼 몰입 화면이 필요한 앱은 전체화면 확대 아이콘으로 한 번에 전환해 탁상시계나 뽀모도로 타이머로 활용할 수 있습니다.
        </p>
        <p>
          개인정보 보호와 속도를 최우선으로 하여 베라 알람의 개인 MP3·WAV 알람음, 이미지 리사이저의 사진 파일, 글자수 세기의 원고 텍스트, 다기능 계산기의 수식 히스토리는 외부 서버로 전송하지 않고 사용자 기기의 브라우저 메모리와 로컬 저장소(LocalStorage · IndexedDB) 내부에서만 안전하게 처리합니다. 또한 각 앱의 우측 가이드 링크를 통해 핵심 기능, 활용 팁, 자주 묻는 질문(FAQ)을 언제든 확인할 수 있습니다.
        </p>
        <p>
          앞으로 새롭게 추가되는 생산성·문서·변환 웹앱도 이 단일 디렉토리에 카테고리별로 정리되어 제공되므로, 필요한 순간 상단 필터와 검색창으로 1초 만에 찾아 바로 실행해 보세요.
        </p>
      </section>
    </main>
  );
}
