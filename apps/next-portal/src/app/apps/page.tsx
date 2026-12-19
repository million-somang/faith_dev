import type { Metadata } from 'next';
import Link from 'next/link';
import { AdSlot } from '@/components/adsense/AdSlot';
import { BannerSlot } from '@/components/BannerSlot';
import UsefulAppsHubClient from '@/components/apps/UsefulAppsHubClient';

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
    <main className="max-w-6xl mx-auto px-3 sm:px-4 w-full py-5 sm:py-7 space-y-6">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(collectionSchema) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }} />

      <div className="space-y-2">
        <nav aria-label="브레드크럼" className="flex items-center gap-1.5 text-xs text-slate-500 font-semibold">
          <Link href="/" className="hover:text-indigo-600 transition-colors">
            홈
          </Link>
          <span>/</span>
          <span className="text-slate-900 font-bold">유용한 앱</span>
        </nav>

        <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
          유용한 앱 — 설치 없이 1초 만에 켜는 웹 도구 허브
        </h1>
        <p className="text-xs sm:text-sm text-slate-600 leading-relaxed max-w-3xl">
          회원가입이나 프로그램 설치 없이 브라우저에서 즉시 실행하고 미니 팝업으로 화면 옆에 고정해 사용할 수 있는 VERA 대표 Micro-App 모음입니다.
        </p>
      </div>

      <UsefulAppsHubClient />

      <div className="mt-6 space-y-4">
        <AdSlot slotId={ADSENSE_SLOT_BOTTOM} format="horizontal" />
        <BannerSlot slotKey="apps_hub_bottom" fallbackSlotKey="main_center" label="SPONSORED AD" />
      </div>

      {/* 허브 SEO 소개 섹션 */}
      <section className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-7 space-y-3 text-xs sm:text-sm text-slate-600 leading-relaxed">
        <h2 className="text-base sm:text-lg font-black text-slate-900">
          VERA 유용한 앱 허브 설계 원칙 — 개인정보 보호와 즉시성
        </h2>
        <p>
          VERA 유용한 앱 카테고리의 모든 웹앱은 별도의 회원가입이나 프로그램 설치 과정 없이 웹 브라우저를 여는 즉시 동작하도록 설계되었습니다. 특히 베라 알람에 업로드한 개인 MP3/WAV 음원이나 이미지 리사이저의 사진 파일, 스마트 계산기의 수식 데이터는 외부 서버로 전송되지 않고 사용자 기기의 브라우저 메모리와 로컬 저장소(LocalStorage · IndexedDB) 내부에서만 안전하게 처리됩니다.
        </p>
        <p>
          모든 유틸리티는 단일 페이지 네이티브 스크롤과 모바일·태블릿·데스크톱 자동 반응형 레이아웃을 준수하며, 고유 URL과 검색 친화적인 활용 가이드를 함께 제공해 업무와 일상 루틴에서 언제든 빠르게 다시 찾아 쓸 수 있습니다.
        </p>
      </section>
    </main>
  );
}
