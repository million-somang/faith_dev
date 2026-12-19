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

const QUICK_MODE_LAUNCHERS: ReadonlyArray<{
  readonly key: string;
  readonly label: string;
  readonly url: string;
  readonly icon: typeof AlarmClock;
  readonly badge: string;
}> = [
  {
    key: 'alarm',
    label: '스마트 알람 설정 팝업',
    url: '/app/alarm/?mode=alarm&v=20261219',
    icon: AlarmClock,
    badge: '미션·TTS',
  },
  {
    key: 'powernap',
    label: '20분 파워냅 타이머',
    url: '/app/alarm/?mode=timer&preset=powernap_20&sec=1200&label=%ED%8C%8C%EC%9B%8C%EB%83%85%2020%EB%B6%84&autoStart=1&v=20261219',
    icon: Timer,
    badge: '20:00',
  },
  {
    key: 'focus',
    label: '25분 뽀모도로 집중 팝업',
    url: '/app/alarm/?mode=focus&v=20261219',
    icon: Flame,
    badge: '백색소음',
  },
  {
    key: 'clock',
    label: '웜 라이트 탁상시계',
    url: '/app/alarm/?mode=clock&v=20261219',
    icon: Monitor,
    badge: '아날로그+디지털',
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
    targetParams.set('v', '20261219');
    const qs = targetParams.toString();

    const fullParams = new URLSearchParams(forwarded);
    fullParams.set('view', 'fullscreen');
    fullParams.set('quick', '1');
    fullParams.set('v', '20261219');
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
      className="bg-[#FAF8F5] text-[#2D2A26] rounded-3xl border border-[#EBE6DD] p-4 sm:p-7 shadow-sm space-y-4"
    >
      {ringId && (
        <div
          role="alert"
          className="rounded-2xl bg-rose-50 border border-rose-200 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
        >
          <div className="flex items-center gap-2.5 text-rose-800">
            <BellRing className="w-5 h-5 shrink-0 animate-bounce" />
            <div className="text-xs sm:text-sm font-black">
              예약된 알람이 울리고 있습니다 — 아래 새 창 버튼을 눌러 확인 및 해제 미션을 완료해 주세요.
            </div>
          </div>
          <button
            type="button"
            onClick={() => launchApp(targetUrl, 'app-alarm', { resizable: true })}
            className="shrink-0 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-black cursor-pointer transition-colors"
          >
            알람 해제 창 열기
          </button>
        </div>
      )}

      {!ringId && (presetLabel || presetSec) && (
        <div className="rounded-2xl bg-indigo-50 border border-indigo-200 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-indigo-800 text-xs sm:text-sm font-bold">
            <Sparkles className="w-4 h-4 shrink-0" />
            <span>
              공유된 타이머 프리셋(
              <strong className="font-black">{presetLabel || `${presetSec}초 타이머`}</strong>
              )이 준비되었습니다. 실행 버튼을 누르면 새 창에서 즉시 시작됩니다.
            </span>
          </div>
        </div>
      )}

      <div className="bg-white rounded-3xl border border-[#EBE6DD] p-6 sm:p-8 text-center space-y-5 shadow-2xs">
        <div className="flex flex-col items-center gap-3">
          <div className="relative">
            <div className="w-20 h-20 rounded-3xl bg-[#FAF8F5] border border-[#EBE6DD] shadow-sm flex items-center justify-center">
              <AlarmClock className="w-10 h-10 text-indigo-600" />
            </div>
            <span
              aria-hidden="true"
              className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-emerald-500 border-2 border-white animate-pulse"
            />
          </div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 text-xs font-extrabold">
            <ExternalLink className="w-3.5 h-3.5" />
            <span>450×850 새 창 팝업 (창 크기 조절·전체화면 전환 지원)</span>
          </span>
        </div>

        <div className="space-y-2 max-w-xl mx-auto">
          <h2 className="text-lg sm:text-2xl font-black text-[#2D2A26] tracking-tight">
            베라 알람 (Vera Alarm) 바로 실행하기
          </h2>
          <p className="text-xs sm:text-sm text-[#4B463F] leading-relaxed">
            아래 버튼을 누르면 450×850 규격의 독립 새 창 팝업으로 베라 알람이 열립니다. 엑셀·문서·화상회의 화면 옆에 띄워두고 알람, 원클릭 타이머, 백색소음 뽀모도로, 웜 라이트 탁상시계를 동시에 활용해 보세요.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-1.5">
          {[
            '스마트 알람 · 3종 해제 미션',
            '1초 원클릭 타이머',
            '백색소음 뽀모도로',
            '웜 라이트 탁상시계',
          ].map((chip) => (
            <span
              key={chip}
              className="px-2.5 py-1 rounded-xl bg-[#FAF8F5] border border-[#EBE6DD] text-[11px] font-bold text-[#2D2A26]"
            >
              {chip}
            </span>
          ))}
        </div>

        <div className="pt-1 flex flex-col items-center gap-2.5">
          <div className="w-full flex flex-col sm:flex-row items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() => launchApp(targetUrl, 'app-alarm', { resizable: true })}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-7 py-4 rounded-2xl bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-700 hover:to-blue-700 text-white font-black text-sm sm:text-base shadow-lg hover:shadow-xl active:scale-95 transition-all cursor-pointer touch-manipulation"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>지금 바로 베라 알람 실행 (팝업)</span>
            </button>

            <button
              type="button"
              onClick={handleOpenFullscreen}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-4 rounded-2xl bg-[#FAF8F5] hover:bg-indigo-50 border-2 border-[#EBE6DD] hover:border-indigo-300 text-[#2D2A26] hover:text-indigo-700 font-black text-sm sm:text-base active:scale-95 transition-all cursor-pointer touch-manipulation"
            >
              <Maximize2 className="w-4 h-4" />
              <span>전체화면으로 바로 보기</span>
            </button>
          </div>

          <p className="text-[11px] text-[#6C655B] flex items-center gap-1.5">
            <ExternalLink className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
            <span>
              실행 버튼을 누르면 새 팝업 창에서 열립니다. 팝업 창을 키우거나 상단 [전체화면] 버튼으로 몰입 화면을 이용할 수 있습니다.
            </span>
          </p>
        </div>

        <div className="pt-4 border-t border-[#EBE6DD] space-y-2">
          <p className="text-[11px] font-extrabold text-[#6C655B]">
            원하는 모드로 새 창 바로 열기
          </p>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
            {QUICK_MODE_LAUNCHERS.map((modeItem) => {
              const Icon = modeItem.icon;
              return (
                <button
                  key={modeItem.key}
                  type="button"
                  onClick={() => launchApp(modeItem.url, 'app-alarm', { resizable: true })}
                  className="p-2.5 rounded-2xl bg-[#FAF8F5] hover:bg-indigo-50 border border-[#EBE6DD] hover:border-indigo-300 text-left transition-all cursor-pointer touch-manipulation flex items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Icon className="w-4 h-4 text-indigo-600 shrink-0" />
                    <span className="text-[11px] font-black text-[#2D2A26] truncate">
                      {modeItem.label}
                    </span>
                  </div>
                  <span className="text-[9px] font-black px-1.5 py-0.5 rounded bg-white border border-[#EBE6DD] text-indigo-700 shrink-0">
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
