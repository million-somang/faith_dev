'use client';

import { useMemo } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  BookOpen,
  CalendarCheck,
  Compass,
  ExternalLink,
  Languages,
  Maximize2,
  Play,
  Sparkles,
} from 'lucide-react';
import { useAppLauncher } from '@/hooks/useAppLauncher';

const FORWARD_QUERY_KEYS = [
  'tab',
  'mode',
  'translation',
  'book',
  'chapter',
  'verse',
  'discoverTheme',
  'plan',
  'paper',
] as const;

const QUICK_MODE_LAUNCHERS: ReadonlyArray<{
  readonly key: string;
  readonly label: string;
  readonly subLabel: string;
  readonly url: string;
  readonly icon: typeof BookOpen;
  readonly badge: string;
}> = [
  {
    key: 'swipe',
    label: '1절 스와이프 피드',
    subLabel: '한 절씩 집중 묵상',
    url: '/app/bible/?tab=feed&mode=swipe&quick=1',
    icon: BookOpen,
    badge: 'SWIPE',
  },
  {
    key: 'parallel',
    label: '한·영 병렬 대조',
    subLabel: '개역한글 · KJV 나란히',
    url: '/app/bible/?tab=feed&translation=parallel&quick=1',
    icon: Languages,
    badge: 'KR·EN',
  },
  {
    key: 'discover',
    label: '감정·상황 탐색',
    subLabel: '8가지 테마 · 랜덤 말씀',
    url: '/app/bible/?tab=discover&quick=1',
    icon: Compass,
    badge: 'DISCOVER',
  },
  {
    key: 'plan',
    label: '7·30·90일 통독 플랜',
    subLabel: '체크리스트 · 연속 스트릭',
    url: '/app/bible/?tab=archive&plan=90-day&quick=1',
    icon: CalendarCheck,
    badge: '90-DAY',
  },
];

export default function BibleLauncherCard() {
  const searchParams = useSearchParams();
  const { launchApp } = useAppLauncher();

  const { targetUrl, fullscreenUrl, deepLinkSummary } = useMemo(() => {
    const forwarded = new URLSearchParams();
    for (const key of FORWARD_QUERY_KEYS) {
      const value = searchParams.get(key);
      if (value) {
        forwarded.set(key, value);
      }
    }

    const qs = forwarded.toString();
    const fullParams = new URLSearchParams(forwarded);
    fullParams.set('view', 'fullscreen');
    fullParams.set('quick', '1');

    const book = searchParams.get('book');
    const chapter = searchParams.get('chapter');
    const verse = searchParams.get('verse');
    const discoverTheme = searchParams.get('discoverTheme');
    const plan = searchParams.get('plan');
    const translation = searchParams.get('translation');

    let summary: string | null = null;
    if (book) {
      summary = `${book}권 ${chapter ? `${chapter}장 ` : ''}${verse ? `${verse}절 ` : ''}바로 읽기 링크`;
    } else if (discoverTheme) {
      summary = `테마 탐색(${discoverTheme}) 딥링크`;
    } else if (plan) {
      summary = `${plan} 통독 플랜 딥링크`;
    } else if (translation === 'parallel') {
      summary = '개역한글 · KJV 한·영 병렬 대조 모드';
    }

    return {
      targetUrl: qs ? `/app/bible/?${qs}` : '/app/bible/',
      fullscreenUrl: `/app/bible/?${fullParams.toString()}`,
      deepLinkSummary: summary,
    };
  }, [searchParams]);

  const handleOpenFullscreen = () => {
    if (typeof window === 'undefined') return;
    const opened = window.open(fullscreenUrl, 'app-bible-full');
    if (!opened) {
      window.location.href = fullscreenUrl;
      return;
    }
    opened.focus();
  };

  return (
    <section
      aria-label="베라 바이블 새 창 팝업 실행"
      className="bg-[#FAF8F5] bg-[radial-gradient(#EBE6DD_1px,transparent_1px)] [background-size:14px_14px] text-[#2D2A26] rounded-2xl border border-[#EBE6DD] p-4 sm:p-6 shadow-xs space-y-4"
    >
      {deepLinkSummary && (
        <div className="rounded-xl bg-indigo-50 border border-indigo-200 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-indigo-800 text-xs sm:text-sm font-semibold">
            <Sparkles className="w-4 h-4 shrink-0" />
            <span>
              선택한 말씀 경로(
              <strong className="font-bold">{deepLinkSummary}</strong>
              )가 준비되었습니다. 실행 버튼을 누르면 해당 화면으로 바로 이동합니다.
            </span>
          </div>
        </div>
      )}

      {/* 라이트 페이퍼 1절 말씀 카드 런처 */}
      <div className="bg-white rounded-2xl border border-[#EBE6DD] overflow-hidden shadow-xs">
        <div className="px-5 py-2.5 bg-[#FAF8F5]/80 border-b border-[#EBE6DD] flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-[10.5px] font-bold tracking-widest text-[#6C655B] uppercase">
            <span className="w-1.5 h-1.5 rounded-full bg-indigo-600" />
            <span>KRV 1961 · KJV · 66 BOOKS</span>
          </div>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-indigo-50 text-indigo-700 border border-indigo-200 text-[11px] font-bold">
            <ExternalLink className="w-3 h-3" />
            <span>450×850 새 창 팝업 전용 미니앱</span>
          </span>
        </div>

        <div className="p-5 sm:p-8 flex flex-col lg:flex-row items-center gap-6 lg:gap-8">
          {/* 좌측: 웜 페이퍼 성경 & 리본 SVG 엠블럼 */}
          <div className="relative w-32 h-32 sm:w-36 sm:h-36 shrink-0 bg-[#FAF8F5] rounded-2xl border border-[#EBE6DD] p-2 shadow-2xs flex items-center justify-center">
            <svg viewBox="0 0 120 120" className="w-full h-full" aria-hidden="true">
              <rect x="14" y="18" width="92" height="84" rx="12" fill="#FFFFFF" stroke="#EBE6DD" strokeWidth="1.5" />
              <line x1="60" y1="22" x2="60" y2="98" stroke="#EBE6DD" strokeWidth="1.4" />
              {/* 좌측 페이지 텍스트 라인 */}
              <rect x="24" y="34" width="26" height="3" rx="1.5" fill="#4F46E5" opacity="0.85" />
              <rect x="24" y="44" width="28" height="2.5" rx="1.25" fill="#2D2A26" opacity="0.7" />
              <rect x="24" y="52" width="24" height="2.5" rx="1.25" fill="#6C655B" opacity="0.55" />
              <rect x="24" y="60" width="27" height="2.5" rx="1.25" fill="#6C655B" opacity="0.55" />
              <rect x="24" y="68" width="20" height="2.5" rx="1.25" fill="#6C655B" opacity="0.4" />
              {/* 우측 페이지 텍스트 라인 */}
              <rect x="68" y="34" width="22" height="3" rx="1.5" fill="#2D2A26" opacity="0.85" />
              <rect x="68" y="44" width="28" height="2.5" rx="1.25" fill="#6C655B" opacity="0.6" />
              <rect x="68" y="52" width="26" height="2.5" rx="1.25" fill="#6C655B" opacity="0.6" />
              <rect x="68" y="60" width="28" height="2.5" rx="1.25" fill="#6C655B" opacity="0.5" />
              <rect x="68" y="68" width="18" height="2.5" rx="1.25" fill="#6C655B" opacity="0.4" />
              {/* 인디고 북마크 리본 */}
              <path d="M84 18 H94 V42 L89 37 L84 42 Z" fill="#4F46E5" />
              {/* 하단 스와이프 배지 */}
              <rect x="44" y="82" width="32" height="8" rx="4" fill="#EEF2FF" stroke="#C7D2FE" strokeWidth="1" />
              <circle cx="60" cy="86" r="1.8" fill="#4F46E5" />
            </svg>
          </div>

          {/* 우측: 타이틀 + 특징 칩 + 메인 팝업 CTA */}
          <div className="flex-1 text-center lg:text-left space-y-4 min-w-0">
            <div className="space-y-1.5">
              <h2 className="text-xl sm:text-2xl font-extrabold text-[#2D2A26] tracking-tight">
                베라 바이블 (Vera Bible) 바로 읽기
              </h2>
              <p className="text-xs sm:text-sm text-[#6C655B] leading-relaxed">
                따뜻한 종이 질감의 450×850 팝업 카드에서 하루 한 절씩 스와이프하며 묵상하세요. 개역한글·KJV 한·영 병렬 대조, 8가지 감정·상황 탐색, AI 원어 해설, 한국어·영어 TTS 낭독, 7·30·90일 통독 플랜을 설치 없이 바로 이용할 수 있습니다.
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center lg:justify-start gap-1.5">
              {[
                '1절 세로 스와이프 피드',
                '개역한글 · KJV 한·영 대조',
                'AI 원어 해설 · TTS 낭독',
                '7·30·90일 통독 플랜',
              ].map((chip) => (
                <span
                  key={chip}
                  className="px-2.5 py-1 rounded-md bg-[#FAF8F5] border border-[#EBE6DD] text-[11px] font-semibold text-[#2D2A26]"
                >
                  {chip}
                </span>
              ))}
            </div>

            <div className="pt-1 flex flex-col sm:flex-row sm:items-center gap-2.5 justify-center lg:justify-start">
              <button
                type="button"
                onClick={() => launchApp(targetUrl, 'app-bible', { resizable: true })}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-7 py-3.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm sm:text-[15px] shadow-xs active:scale-[0.99] transition-all cursor-pointer touch-manipulation"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>지금 바로 베라 바이블 실행 (팝업)</span>
              </button>

              <button
                type="button"
                onClick={handleOpenFullscreen}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-lg bg-[#FAF8F5] hover:bg-indigo-50 border border-[#EBE6DD] hover:border-indigo-300 text-[#2D2A26] hover:text-indigo-700 font-bold text-sm sm:text-[15px] active:scale-[0.99] transition-all cursor-pointer touch-manipulation"
              >
                <Maximize2 className="w-4 h-4" />
                <span>전체화면으로 바로 보기</span>
              </button>
            </div>
            <p className="text-[11px] text-[#6C655B] flex items-center justify-center lg:justify-start gap-1">
              <ExternalLink className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
              <span>창 크기 조절·전체화면 전환을 지원합니다. 팝업 차단 해제 후 이용해 주세요.</span>
            </p>
          </div>
        </div>

        {/* 하단 4열 분할 원클릭 모드 실행 바 */}
        <div className="border-t border-[#EBE6DD] bg-[#FAF8F5]/60">
          <div className="grid grid-cols-2 lg:grid-cols-4 bg-[#EBE6DD] gap-px">
            {QUICK_MODE_LAUNCHERS.map((modeItem) => {
              const Icon = modeItem.icon;
              return (
                <button
                  key={modeItem.key}
                  type="button"
                  onClick={() => launchApp(modeItem.url, 'app-bible', { resizable: true })}
                  className="p-3.5 bg-white hover:bg-indigo-50/50 text-left transition-colors cursor-pointer touch-manipulation flex items-center justify-between gap-2.5"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-md bg-[#FAF8F5] border border-[#EBE6DD] flex items-center justify-center shrink-0">
                      <Icon className="w-4 h-4 text-indigo-600" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-[12px] font-bold text-[#2D2A26] truncate">
                        {modeItem.label}
                      </div>
                      <div className="text-[10.5px] font-medium text-[#6C655B] truncate">
                        {modeItem.subLabel}
                      </div>
                    </div>
                  </div>
                  <span className="text-[9.5px] font-bold tracking-wider px-1.5 py-0.5 rounded-md bg-indigo-50 border border-indigo-200 text-indigo-600 tabular-nums shrink-0">
                    {modeItem.badge}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
