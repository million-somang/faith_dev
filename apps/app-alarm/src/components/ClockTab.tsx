import { Bell, Maximize2, Minimize2 } from 'lucide-react';
import { pad2, type AlarmItem } from '@faithportal/alarm-core';
import type { ClockTheme } from '../hooks/useVeraAlarmApp';
import { SvgAnalogClockDial } from './SvgProgressBar';

const BURN_IN_SHIFT_CLASSES = [
  'translate-x-0 translate-y-0',
  'translate-x-2 -translate-y-1',
  '-translate-x-2 translate-y-1',
  'translate-x-1 translate-y-2',
  '-translate-x-1 -translate-y-2',
  'translate-x-3 translate-y-0',
  '-translate-x-3 translate-y-0',
  'translate-x-0 translate-y-2',
  'translate-x-0 -translate-y-2',
] as const;

const THEME_OPTIONS: ReadonlyArray<{ readonly key: ClockTheme; readonly label: string }> = [
  { key: 'beige', label: '웜 베이지' },
  { key: 'white', label: '화이트' },
  { key: 'oled', label: 'OLED 다크' },
];

interface ClockTabProps {
  readonly clockDigital: {
    time24: string;
    time12: string;
    ampm: 'AM' | 'PM';
    dateLabel: string;
  };
  readonly nowMs: number;
  readonly clockTheme: ClockTheme;
  readonly isFullscreen: boolean;
  readonly burnInIndex: number;
  readonly nextScheduledAlarm: { alarm: AlarmItem; triggerAtMs: number } | null;
  readonly onSelectTheme: (theme: ClockTheme) => void;
  readonly onEnterFullscreen: () => void;
}

export default function ClockTab({
  clockDigital,
  nowMs,
  clockTheme,
  isFullscreen,
  burnInIndex,
  nextScheduledAlarm,
  onSelectTheme,
  onEnterFullscreen,
}: ClockTabProps) {
  const shiftClass = BURN_IN_SHIFT_CLASSES[burnInIndex % BURN_IN_SHIFT_CLASSES.length];
  const isOled = clockTheme === 'oled';
  const isBeige = clockTheme === 'beige';

  const containerClass = isOled
    ? 'bg-[#090A0E] text-[#F5F5F7] border-[#22252F]'
    : isBeige
      ? 'bg-gradient-to-br from-[#FAF8F5] via-[#F7F4EE] to-[#FFFFFF] text-[#2D2A26] border-[#EBE6DD]'
      : 'bg-white text-[#2D2A26] border-[#EBE6DD]';

  const pillClass = isOled
    ? 'bg-[#161922] border-[#2A2E3B] text-[#A6ADBB]'
    : 'bg-white border-[#EBE6DD] text-[#6C655B]';

  const trackClass = isOled
    ? 'bg-[#141720] border-[#262A36]'
    : 'bg-[#F5F2EB] border-[#EBE6DD]';

  return (
    <div
      className={`rounded-3xl p-5 sm:p-8 border transition-colors flex flex-col justify-between min-h-[430px] shadow-sm ${containerClass}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className={`text-[11px] font-bold px-2.5 py-1 rounded-full border ${pillClass}`}>
          번인 방지 1분 미세 이동 활성
        </span>
        <div className="flex flex-wrap items-center gap-1.5">
          <div
            role="group"
            aria-label="탁상시계 테마 선택"
            className={`inline-flex items-center gap-0.5 p-0.5 rounded-xl border ${trackClass}`}
          >
            {THEME_OPTIONS.map((opt) => {
              const active = clockTheme === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onSelectTheme(opt.key)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer touch-manipulation ${
                    active
                      ? isOled
                        ? 'bg-indigo-600 text-white'
                        : 'bg-white text-[#2D2A26] shadow-xs'
                      : isOled
                        ? 'text-[#9BA3B4] hover:text-white'
                        : 'text-[#6C655B] hover:text-[#2D2A26]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={onEnterFullscreen}
            className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer touch-manipulation"
          >
            {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            <span>{isFullscreen ? '창 복귀' : '전체화면 시계'}</span>
          </button>
        </div>
      </div>

      <div
        className={`my-auto py-6 flex flex-col items-center text-center space-y-4 transition-transform duration-700 ${shiftClass}`}
      >
        <SvgAnalogClockDial
          nowMs={nowMs}
          sizeClass="w-36 h-36 sm:w-44 sm:h-44"
          accentColor={isOled ? '#818CF8' : '#4F46E5'}
          isDark={isOled}
        />

        <div>
          <p className={`text-xs sm:text-sm font-bold mb-1.5 ${isOled ? 'text-[#9BA3B4]' : 'text-[#6C655B]'}`}>
            {clockDigital.dateLabel}
          </p>
          <div className="flex items-baseline justify-center gap-2 sm:gap-3">
            <span
              className={`text-5xl sm:text-6xl font-black tracking-tight tabular-nums ${
                isOled ? 'text-[#F5F5F7]' : 'text-[#2D2A26]'
              }`}
            >
              {clockDigital.time12}
            </span>
            <span
              className={`text-lg sm:text-2xl font-black ${
                isOled ? 'text-indigo-400' : 'text-indigo-600'
              }`}
            >
              {clockDigital.ampm}
            </span>
          </div>
        </div>
      </div>

      <div
        className={`pt-3 border-t flex items-center justify-between gap-2 text-xs ${
          isOled ? 'border-[#22252F] text-[#9BA3B4]' : 'border-[#EBE6DD] text-[#6C655B]'
        }`}
      >
        <div className="flex items-center gap-1.5 min-w-0">
          <Bell className={`w-3.5 h-3.5 shrink-0 ${isOled ? 'text-indigo-400' : 'text-indigo-600'}`} />
          {nextScheduledAlarm ? (
            <span className={`font-bold truncate ${isOled ? 'text-[#F5F5F7]' : 'text-[#2D2A26]'}`}>
              다음 알람: {pad2(nextScheduledAlarm.alarm.hour)}:{pad2(nextScheduledAlarm.alarm.minute)} ·{' '}
              {nextScheduledAlarm.alarm.label}
            </span>
          ) : (
            <span className="font-medium">예정된 다음 알람 없음</span>
          )}
        </div>
        <span className="text-[10px] font-bold shrink-0">
          {isOled ? 'Vera OLED Clock' : 'Vera Light Clock'}
        </span>
      </div>
    </div>
  );
}
