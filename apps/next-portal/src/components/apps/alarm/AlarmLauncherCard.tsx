'use client';

import { useMemo } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  AlarmClock,
  BellRing,
  ExternalLink,
  Flame,
  Maximize2,
  Monitor,
  Play,
  Sparkles,
  Timer,
} from 'lucide-react';
import { useAppLauncher } from '@/hooks/useAppLauncher';

const FORWARD_QUERY_KEYS = [
  'mode',
  'sec',
  'label',
  'preset',
  'autoStart',
  'ring',
  'action',
] as const;

const DIAL_TICKS = Array.from({ length: 60 }, (_, idx) => {
  const isHour = idx % 5 === 0;
  const isCardinal = idx % 15 === 0;
  return { idx, deg: idx * 6, isHour, isCardinal };
});

const QUICK_MODE_LAUNCHERS: ReadonlyArray<{
  readonly key: string;
  readonly label: string;
  readonly subLabel: string;
  readonly url: string;
  readonly icon: typeof AlarmClock;
  readonly badge: string;
}> = [
  {
    key: 'alarm',
    label: '스마트 알람 팝업',
    subLabel: '미션 · TTS · 페이드인',
    url: '/app/alarm/?mode=alarm&v=20261220',
    icon: AlarmClock,
    badge: 'ALARM',
  },
  {
    key: 'powernap',
    label: '20분 파워냅 타이머',
    subLabel: '수면 관성 최소화 낮잠',
    url: '/app/alarm/?mode=timer&preset=powernap_20&sec=1200&label=%ED%8C%8C%EC%9B%8C%EB%83%85%2020%EB%B6%84&autoStart=1&v=20261220',
    icon: Timer,
    badge: '20:00',
  },
  {
    key: 'focus',
    label: '25분 뽀모도로 집중',
    subLabel: '내장 백색소음 믹서',
    url: '/app/alarm/?mode=focus&v=20261220',
    icon: Flame,
    badge: 'FOCUS',
  },
  {
    key: 'clock',
    label: '웜 라이트 탁상시계',
    subLabel: '아날로그 · 디지털',
    url: '/app/alarm/?mode=clock&v=20261220',
    icon: Monitor,
    badge: 'CLOCK',
  },
];

export default function AlarmLauncherCard() {
  const searchParams = useSearchParams();
  const { launchApp } = useAppLauncher();

  const { targetUrl, fullscreenUrl, ringId, presetLabel, presetSec } = useMemo(() => {
    const forwarded = new URLSearchParams();
    for (const key of FORWARD_QUERY_KEYS) {
      const value = searchParams.get(key);
      if (value) {
        forwarded.set(key, value);
      }
    }
    const targetParams = new URLSearchParams(forwarded);
    targetParams.set('v', '20261220');
    const qs = targetParams.toString();

    const fullParams = new URLSearchParams(forwarded);
    fullParams.set('view', 'fullscreen');
    fullParams.set('quick', '1');
    fullParams.set('v', '20261220');
    const fullQs = fullParams.toString();

    return {
      targetUrl: `/app/alarm/?${qs}`,
      fullscreenUrl: `/app/alarm/?${fullQs}`,
      ringId: searchParams.get('ring'),
      presetLabel: searchParams.get('label'),
      presetSec: searchParams.get('sec'),
    };
  }, [searchParams]);

  const handleOpenFullscreen = () => {
    if (typeof window === 'undefined') return;
    const opened = window.open(fullscreenUrl, 'app-alarm-full');
    if (!opened) {
      window.location.href = fullscreenUrl;
      return;
    }
    opened.focus();
  };

  return (
    <section
      aria-label="베라 알람 새 창 팝업 실행"
      className="bg-[#FAF8F5] bg-[radial-gradient(#EBE6DD_1px,transparent_1px)] [background-size:14px_14px] text-[#2D2A26] rounded-2xl border border-[#EBE6DD] p-4 sm:p-6 shadow-xs space-y-4"
    >
      {ringId && (
        <div
          role="alert"
          className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
        >
          <div className="flex items-center gap-2.5 text-rose-800">
            <BellRing className="w-5 h-5 shrink-0 animate-bounce" />
            <div className="text-xs sm:text-sm font-bold">
              예약된 알람이 울리고 있습니다 — 아래 새 창 버튼을 눌러 확인 및 해제 미션을 완료해 주세요.
            </div>
          </div>
          <button
            type="button"
            onClick={() => launchApp(targetUrl, 'app-alarm', { resizable: true })}
            className="shrink-0 px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer transition-colors"
          >
            알람 해제 창 열기
          </button>
        </div>
      )}

      {!ringId && (presetLabel || presetSec) && (
        <div className="rounded-xl bg-indigo-50 border border-indigo-200 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-indigo-800 text-xs sm:text-sm font-semibold">
            <Sparkles className="w-4 h-4 shrink-0" />
            <span>
              공유된 타이머 프리셋(
              <strong className="font-bold">{presetLabel || `${presetSec}초 타이머`}</strong>
              )이 준비되었습니다. 실행 버튼을 누르면 새 창에서 즉시 시작됩니다.
            </span>
          </div>
        </div>
      )}

      {/* Option B 정밀 아날로그 크로노그래프 런처 카드 */}
      <div className="bg-white rounded-2xl border border-[#EBE6DD] overflow-hidden shadow-xs">
        <div className="px-5 py-2.5 bg-[#FAF8F5]/80 border-b border-[#EBE6DD] flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-[10.5px] font-bold tracking-widest text-[#6C655B] uppercase">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
            <span>CHRONOMETER · KST</span>
          </div>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-indigo-50 text-indigo-700 border border-indigo-200 text-[11px] font-bold">
            <ExternalLink className="w-3 h-3" />
            <span>450×850 새 창 팝업 전용 미니앱</span>
          </span>
        </div>

        <div className="p-5 sm:p-8 flex flex-col lg:flex-row items-center gap-6 lg:gap-8">
          {/* 좌측: 60눈금 정밀 크로노그래프 SVG 엠블럼 */}
          <div className="relative w-32 h-32 sm:w-36 sm:h-36 shrink-0 bg-[#FAF8F5] rounded-full border border-[#EBE6DD] p-1.5 shadow-2xs flex items-center justify-center">
            <svg viewBox="0 0 120 120" className="w-full h-full" aria-hidden="true">
              <circle cx="60" cy="60" r="57" fill="#FAF8F5" stroke="#EBE6DD" strokeWidth="1.2" />
              <circle cx="60" cy="60" r="52" fill="#FFFFFF" stroke="#EBE6DD" strokeWidth="0.8" />
              {DIAL_TICKS.map((tick) => (
                <line
                  key={tick.idx}
                  x1="60"
                  y1="9"
                  x2="60"
                  y2={tick.isHour ? '16' : '12.5'}
                  stroke={tick.isHour ? '#2D2A26' : '#6C655B'}
                  strokeWidth={tick.isCardinal ? '2' : tick.isHour ? '1.4' : '0.7'}
                  opacity={tick.isHour ? 1 : 0.5}
                  transform={`rotate(${tick.deg} 60 60)`}
                />
              ))}
              {/* 6시 방향 서브 다이얼 */}
              <circle cx="60" cy="80" r="10" fill="#FAF8F5" stroke="#EBE6DD" strokeWidth="0.8" />
              <line x1="60" y1="80" x2="64" y2="74" stroke="#4F46E5" strokeWidth="1.1" strokeLinecap="round" />
              {/* 도피네 시침 · 분침 */}
              <polygon
                points="58.2,64 58.6,34 60,30 61.4,34 61.8,64"
                fill="#2D2A26"
                transform="rotate(300 60 60)"
              />
              <polygon
                points="58.8,66 59.2,20 60,16 60.8,20 61.2,66"
                fill="#2D2A26"
                transform="rotate(60 60 60)"
              />
              {/* 인디고 초침 */}
              <g transform="rotate(150 60 60)">
                <line x1="60" y1="74" x2="60" y2="14" stroke="#4F46E5" strokeWidth="1.3" strokeLinecap="round" />
                <circle cx="60" cy="68" r="2.2" fill="#4F46E5" />
              </g>
              <circle cx="60" cy="60" r="3" fill="#2D2A26" />
              <circle cx="60" cy="60" r="1.3" fill="#FFFFFF" />
            </svg>
          </div>

          {/* 우측: 타이틀 + 특징 칩 + 메인 팝업 CTA */}
          <div className="flex-1 text-center lg:text-left space-y-4 min-w-0">
            <div className="space-y-1.5">
              <h2 className="text-xl sm:text-2xl font-extrabold text-[#2D2A26] tracking-tight">
                베라 알람 (Vera Alarm) 바로 실행하기
              </h2>
              <p className="text-xs sm:text-sm text-[#6C655B] leading-relaxed">
                업무 화면 옆에 띄워두는 450×850 정밀 아날로그 크로노그래프 팝업입니다. 강제 해제 미션 알람, 1초 프리셋 타이머, 백색소음 뽀모도로, 웜 라이트 탁상시계를 무설치·무가입으로 즉시 사용하세요.
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center lg:justify-start gap-1.5">
              {[
                '스마트 알람 · 3종 해제 미션',
                '1초 원클릭 타이머',
                '백색소음 뽀모도로',
                '웜 라이트 탁상시계',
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
                onClick={() => launchApp(targetUrl, 'app-alarm', { resizable: true })}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-7 py-3.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm sm:text-[15px] shadow-xs active:scale-[0.99] transition-all cursor-pointer touch-manipulation"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>지금 바로 베라 알람 실행 (팝업)</span>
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
                  onClick={() => launchApp(modeItem.url, 'app-alarm', { resizable: true })}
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
