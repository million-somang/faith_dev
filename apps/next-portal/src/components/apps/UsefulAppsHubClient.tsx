'use client';

import type { KeyboardEvent } from 'react';
import Link from 'next/link';
import { Maximize2, Play } from 'lucide-react';
import { useAppLauncher } from '@/hooks/useAppLauncher';

interface UsefulAppCardItem {
  readonly slug: string;
  readonly name: string;
  readonly badge: string;
  readonly summary: string;
  readonly popupUrl: string;
  readonly guideHref: string;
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
    popupUrl: '/app/calculator/',
    guideHref: '/apps/calculator',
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
    popupUrl: '/app/todo-list/',
    guideHref: '/tools/todo-list',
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
    popupUrl: '/app/text-checker/',
    guideHref: '/tools/text-checker',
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
    popupUrl: '/app/image-resizer/',
    guideHref: '/tools/image-resizer',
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
    popupUrl: '/app/qr-generator/',
    guideHref: '/tools/qr-generator',
    iconClass: 'fas fa-qrcode',
    iconBgClass: 'bg-violet-50 border-violet-200',
    iconColorClass: 'text-violet-600',
    features: ['PNG·SVG 다운로드', 'Wi-Fi QR', '설치 불필요'],
  },
];

function openFullscreenUrl(url: string, targetName: string): void {
  if (typeof window === 'undefined') return;
  const opened = window.open(url, targetName);
  if (!opened) {
    window.location.href = url;
    return;
  }
  opened.focus();
}

export default function UsefulAppsHubClient() {
  const { launchApp } = useAppLauncher();

  const handleLaunchAlarmPopup = () => {
    launchApp('/app/alarm/', 'app-alarm', { resizable: true });
  };

  const handleHeroKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      handleLaunchAlarmPopup();
    }
  };

  const handleCardKeyDown = (e: KeyboardEvent<HTMLDivElement>, item: UsefulAppCardItem) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      launchApp(item.popupUrl, item.slug, { resizable: true });
    }
  };

  return (
    <>
      {/* 대표 서비스 히어로 카드: 베라 알람 (즉시 450×850 팝업 실행 + SEO 가이드 링크 병행) */}
      <section aria-label="대표 유용한 앱 베라 알람">
        <div
          role="button"
          tabIndex={0}
          onClick={handleLaunchAlarmPopup}
          onKeyDown={handleHeroKeyDown}
          aria-label="베라 알람 450x850 팝업으로 바로 실행"
          className="block rounded-3xl bg-[#FAF8F5] border-2 border-[#EBE6DD] hover:border-indigo-400 p-5 sm:p-7 shadow-sm hover:shadow-md transition-all group cursor-pointer"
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
                업무 중 듀얼모니터나 노트북 옆에 450×850 미니 팝업창으로 띄워두는 올인원 웹 알람. 암산·타자·기억 해제 미션, 점진적 볼륨 페이드인, 한국어 TTS 안내, 1초 타이머 프리셋, 백색소음 뽀모도로, 웜 라이트·OLED 탁상시계와 웹 푸시 알림까지 무료로 제공합니다.
              </p>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {['450px 리사이즈 팝업', '깔끔한 전체화면 모드', '로컬 MP3 보관', '웹 푸시 백그라운드'].map((tag) => (
                  <span
                    key={tag}
                    className="text-[11px] font-bold px-2.5 py-1 rounded-xl bg-white border border-[#EBE6DD] text-[#2D2A26]"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </div>

            <div className="shrink-0 flex flex-col items-stretch justify-center gap-2.5 bg-white rounded-2xl border border-[#EBE6DD] p-4 sm:p-5 min-w-[230px]">
              <div className="text-center">
                <div className="text-xs font-bold text-[#6C655B]">1초 즉시 실행</div>
                <div className="text-2xl font-black text-indigo-700 tabular-nums mt-0.5">00:25:00</div>
              </div>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleLaunchAlarmPopup();
                }}
                className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs sm:text-sm font-black whitespace-nowrap cursor-pointer transition-colors"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>지금 바로 실행 (450×850 팝업)</span>
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  openFullscreenUrl('/app/alarm/?view=fullscreen&quick=1', 'app-alarm-full');
                }}
                className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#FAF8F5] hover:bg-indigo-50 border border-[#EBE6DD] hover:border-indigo-300 text-[#2D2A26] hover:text-indigo-700 text-xs font-black whitespace-nowrap cursor-pointer transition-colors"
              >
                <Maximize2 className="w-3.5 h-3.5" />
                <span>전체화면 바로 보기</span>
              </button>
              <Link
                href="/apps/alarm"
                onClick={(e) => e.stopPropagation()}
                className="text-center text-[11px] font-bold text-[#6C655B] hover:text-indigo-700 hover:underline pt-0.5"
              >
                상세 안내 · 가이드 →
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 교차 편입 유용한 앱 목록 (즉시 팝업 실행 + 상세 안내 링크 병행) */}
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
            <div
              key={item.slug}
              role="button"
              tabIndex={0}
              onClick={() => launchApp(item.popupUrl, item.slug, { resizable: true })}
              onKeyDown={(e) => handleCardKeyDown(e, item)}
              aria-label={`${item.name} 팝업으로 실행`}
              className="group bg-white rounded-2xl border border-slate-200 hover:border-indigo-300 hover:shadow-md p-5 transition-all flex flex-col justify-between gap-4 cursor-pointer"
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

              <div className="space-y-2.5 pt-2 border-t border-slate-100">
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
                <div className="flex items-center justify-between gap-2 pt-0.5">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      launchApp(item.popupUrl, item.slug, { resizable: true });
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black transition-colors cursor-pointer"
                  >
                    <i className="fas fa-play text-[9px]" aria-hidden="true"></i>
                    <span>팝업 실행</span>
                  </button>
                  <Link
                    href={item.guideHref}
                    onClick={(e) => e.stopPropagation()}
                    className="text-[11px] font-bold text-slate-500 hover:text-indigo-600 hover:underline transition-colors"
                  >
                    안내 · 가이드 →
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
