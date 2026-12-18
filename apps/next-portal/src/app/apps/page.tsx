import type { Metadata } from 'next';
import Link from 'next/link';
import { AdSlot } from '@/components/adsense/AdSlot';
import { BannerSlot } from '@/components/BannerSlot';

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

interface UsefulAppCardItem {
  readonly slug: string;
  readonly name: string;
  readonly badge: string;
  readonly summary: string;
  readonly href: string;
  readonly iconClass: string;
  readonly iconBgClass: string;
  readonly iconColorClass: string;
  readonly features: readonly string[];
}

const USEFUL_APPS_CATALOG: readonly UsefulAppCardItem[] = [
  {
    slug: 'calculator',
    name: '스마트 다기능 계산기',
    badge: 'POPUP',
    summary: '일반·공학·단위 변환·퍼센트 계산과 수식 히스토리를 팝업으로 바로 띄워 쓰는 웹 계산기.',
    href: '/apps/calculator',
    iconClass: 'fas fa-calculator',
    iconBgClass: 'bg-indigo-50 border-indigo-200',
    iconColorClass: 'text-indigo-600',
    features: ['450px 미니 팝업', '수식 히스토리', '단위 변환'],
  },
  {
    slug: 'todo-list',
    name: '스마트 투두(TO-DO) 플래너',
    badge: 'PWA',
    summary: '매일·매주·매월 반복 루틴과 25분 집중 타이머, 우선순위 정렬을 지원하는 할 일 관리 앱.',
    href: '/tools/todo-list',
    iconClass: 'fas fa-list-check',
    iconBgClass: 'bg-emerald-50 border-emerald-200',
    iconColorClass: 'text-emerald-600',
    features: ['반복 루틴', '우선순위 필터', '마크다운 백업'],
  },
  {
    slug: 'text-checker',
    name: '글자수 · 바이트 세기',
    badge: 'INSTANT',
    summary: '자기소개서·블로그·뉴스 원고의 공백 포함/제외 글자수와 UTF-8 바이트를 실시간 검증합니다.',
    href: '/tools/text-checker',
    iconClass: 'fas fa-font',
    iconBgClass: 'bg-teal-50 border-teal-200',
    iconColorClass: 'text-teal-600',
    features: ['실시간 카운트', '바이트 정밀 측정', '원클릭 복사'],
  },
  {
    slug: 'image-resizer',
    name: '이미지 크기 조정 & 변환',
    badge: 'LOCAL',
    summary: '서버 업로드 없이 브라우저 로컬에서 최대 50장 이미지 크기 조정과 WebP/JPG/PNG 변환을 처리합니다.',
    href: '/tools/image-resizer',
    iconClass: 'fas fa-image',
    iconBgClass: 'bg-amber-50 border-amber-200',
    iconColorClass: 'text-amber-600',
    features: ['100% 로컬 처리', '일괄 리사이즈', '포맷 변환'],
  },
  {
    slug: 'qr-generator',
    name: 'QR 코드 생성기',
    badge: 'FREE',
    summary: '웹사이트 URL, 와이파이(Wi-Fi), 명함 텍스트를 고해상도 PNG/SVG QR 코드로 즉시 생성합니다.',
    href: '/tools/qr-generator',
    iconClass: 'fas fa-qrcode',
    iconBgClass: 'bg-violet-50 border-violet-200',
    iconColorClass: 'text-violet-600',
    features: ['PNG·SVG 다운로드', 'Wi-Fi QR', '설치 불필요'],
  },
];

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

      {/* 대표 서비스 히어로 카드: 베라 알람 (2단계 상세 페이지 선행 이동 원칙 준수) */}
      <section aria-label="대표 유용한 앱 베라 알람">
        <Link
          href="/apps/alarm"
          className="block rounded-3xl bg-[#FAF8F5] border-2 border-[#EBE6DD] hover:border-indigo-400 p-5 sm:p-7 shadow-sm hover:shadow-md transition-all group"
        >
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
            <div className="space-y-2.5 max-w-2xl">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full bg-indigo-600 text-white text-[11px] font-black">
                  대표 NEW 앱
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-white border border-[#EBE6DD] text-[#2D2A26] text-[11px] font-bold">
                  알람 · 타이머 · 뽀모도로 · 탁상시계
                </span>
              </div>
              <h2 className="text-xl sm:text-2xl font-black text-[#2D2A26] group-hover:text-indigo-700 transition-colors">
                베라 알람 (Vera Alarm)
              </h2>
              <p className="text-xs sm:text-sm text-[#4B463F] leading-relaxed">
                업무 중 듀얼모니터나 노트북 옆에 미니 팝업창으로 띄워두는 올인원 웹 알람. 암산·타자·기억 해제 미션, 점진적 볼륨 페이드인, 한국어 TTS 안내, 1초 타이머 프리셋, 백색소음 뽀모도로, OLED 절전 탁상시계와 웹 푸시 알림까지 무료로 제공합니다.
              </p>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {['450px 미니 팝업', '로컬 MP3 보관', '20분 파워냅·수면역산', '웹 푸시 백그라운드'].map((tag) => (
                  <span
                    key={tag}
                    className="text-[11px] font-bold px-2.5 py-1 rounded-xl bg-white border border-[#EBE6DD] text-[#2D2A26]"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </div>

            <div className="shrink-0 flex md:flex-col items-center justify-between md:justify-center gap-3 bg-white rounded-2xl border border-[#EBE6DD] p-4 sm:p-5">
              <div className="text-center">
                <div className="text-xs font-bold text-[#6C655B]">1초 즉시 실행</div>
                <div className="text-2xl font-black text-indigo-700 tabular-nums mt-0.5">00:25:00</div>
              </div>
              <span className="px-4 py-2.5 rounded-xl bg-indigo-600 group-hover:bg-indigo-700 text-white text-xs sm:text-sm font-black whitespace-nowrap">
                베라 알람 열기 →
              </span>
            </div>
          </div>
        </Link>
      </section>

      {/* 교차 편입 유용한 앱 목록 */}
      <section aria-label="전체 유용한 앱 목록" className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base sm:text-lg font-black text-slate-900">
            함께 쓰면 좋은 무설치 팝업 · 생활 웹앱
          </h2>
          <Link href="/lifestyle" className="text-xs font-bold text-indigo-600 hover:underline">
            전체 생활도구 보기 →
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {USEFUL_APPS_CATALOG.map((item) => (
            <Link
              key={item.slug}
              href={item.href}
              className="group bg-white rounded-2xl border border-slate-200 hover:border-indigo-300 hover:shadow-md p-5 transition-all flex flex-col justify-between gap-4"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div
                    className={`w-11 h-11 rounded-2xl border flex items-center justify-center text-lg ${item.iconBgClass} ${item.iconColorClass}`}
                  >
                    <i className={item.iconClass} aria-hidden="true"></i>
                  </div>
                  <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                    {item.badge}
                  </span>
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-black text-slate-900 group-hover:text-indigo-700 transition-colors">
                    {item.name}
                  </h3>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                    {item.summary}
                  </p>
                </div>
              </div>

              <div className="space-y-2 pt-2 border-t border-slate-100">
                <div className="flex flex-wrap gap-1.5">
                  {item.features.map((feat) => (
                    <span
                      key={feat}
                      className="text-[10px] font-bold px-2 py-0.5 rounded-lg bg-slate-50 border border-slate-200 text-slate-600"
                    >
                      {feat}
                    </span>
                  ))}
                </div>
                <div className="text-xs font-extrabold text-indigo-600">
                  안내 및 실행 페이지 이동 →
                </div>
              </div>
            </Link>
          ))}
        </div>
      </section>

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
