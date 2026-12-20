import { Bell, Maximize2, Minimize2, Palette } from 'lucide-react';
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
  const isBeige = clockTheme === 'beige';

  return (
    <div
      className={`chrono-card rounded-xl p-4 sm:p-8 flex flex-col justify-between min-h-[460px] transition-colors ${
        isBeige ? 'bg-[#FAF8F5] chrono-grid-bg' : 'bg-white'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#EBE6DD]">
        <span className="text-[10.5px] font-bold px-2.5 py-1 rounded-md bg-white border border-[#EBE6DD] text-[#6C655B]">
          번인 방지 1분 미세 이동 활성
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onSelectTheme(isBeige ? 'white' : 'beige')}
            className="px-2.5 py-1.5 rounded-md bg-white hover:bg-[#FAF8F5] border border-[#EBE6DD] text-[11px] font-bold text-[#2D2A26] flex items-center gap-1.5 cursor-pointer touch-manipulation"
          >
            <Palette className="w-3.5 h-3.5 text-indigo-600" />
            <span>{isBeige ? '크리스프 화이트' : '웜 베이지'}</span>
          </button>
          <button
            type="button"
            onClick={onEnterFullscreen}
            className="px-3 py-1.5 rounded-md bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-bold flex items-center gap-1.5 cursor-pointer touch-manipulation"
          >
            {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            <span>{isFullscreen ? '창 복귀' : '전체화면 시계'}</span>
          </button>
        </div>
      </div>

      <div
        className={`my-auto py-6 flex flex-col items-center text-center space-y-5 transition-transform duration-700 ${shiftClass}`}
      >
        <div className="w-44 h-44 sm:w-56 sm:h-56 rounded-full bg-white border border-[#EBE6DD] p-2 shadow-xs flex items-center justify-center">
          <SvgAnalogClockDial nowMs={nowMs} sizeClass="w-full h-full" />
        </div>

        <div className="bg-white/95 border border-[#EBE6DD] rounded-xl px-6 py-3.5 space-y-1">
          <div className="text-[9.5px] font-bold tracking-widest text-[#6C655B] uppercase">
            CHRONOMETER · KST
          </div>
          <div className="flex items-baseline justify-center gap-2">
            <span className="text-4xl sm:text-6xl font-extrabold tracking-tight tabular-nums text-[#2D2A26] leading-none">
              {clockDigital.time12}
            </span>
            <span className="text-lg sm:text-2xl font-bold text-indigo-600">
              {clockDigital.ampm}
            </span>
          </div>
          <p className="text-xs sm:text-sm font-medium text-[#6C655B] pt-0.5">
            {clockDigital.dateLabel}
          </p>
        </div>
      </div>

      <div className="pt-3 border-t border-[#EBE6DD] flex items-center justify-between gap-2 text-xs text-[#6C655B]">
        <div className="flex items-center gap-1.5 min-w-0">
          <Bell className="w-3.5 h-3.5 shrink-0 text-indigo-600" />
          {nextScheduledAlarm ? (
            <span className="font-bold truncate text-[#2D2A26] tabular-nums">
              다음 알람: {pad2(nextScheduledAlarm.alarm.hour)}:{pad2(nextScheduledAlarm.alarm.minute)} ·{' '}
              {nextScheduledAlarm.alarm.label}
            </span>
          ) : (
            <span className="font-medium">예정된 다음 알람 없음</span>
          )}
        </div>
        <span className="text-[10px] font-bold tracking-wider uppercase shrink-0">
          Vera Chronometer
        </span>
      </div>
    </div>
  );
}
