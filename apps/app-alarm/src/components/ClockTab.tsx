import { useRef } from 'react';
import { Bell, Maximize2, Minimize2, Moon, Sun } from 'lucide-react';
import { pad2, type AlarmItem } from '@faithportal/alarm-core';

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
  readonly isClockDark: boolean;
  readonly isFullscreen: boolean;
  readonly burnInIndex: number;
  readonly nextScheduledAlarm: { alarm: AlarmItem; triggerAtMs: number } | null;
  readonly onToggleDark: () => void;
  readonly onToggleFullscreen: (el: HTMLElement | null) => Promise<void>;
}

export default function ClockTab({
  clockDigital,
  isClockDark,
  isFullscreen,
  burnInIndex,
  nextScheduledAlarm,
  onToggleDark,
  onToggleFullscreen,
}: ClockTabProps) {
  const clockContainerRef = useRef<HTMLDivElement | null>(null);
  const shiftClass = BURN_IN_SHIFT_CLASSES[burnInIndex % BURN_IN_SHIFT_CLASSES.length];

  return (
    <div
      ref={clockContainerRef}
      className={`rounded-3xl p-5 sm:p-8 border transition-colors flex flex-col justify-between min-h-[380px] ${
        isClockDark
          ? 'bg-black text-slate-100 border-slate-800'
          : 'bg-white text-[#2D2A26] border-[#EBE6DD]'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <span
          className={`text-[11px] font-bold px-2.5 py-1 rounded-full border ${
            isClockDark
              ? 'bg-slate-900 border-slate-800 text-slate-300'
              : 'bg-[#FAF8F5] border-[#EBE6DD] text-[#6C655B]'
          }`}
        >
          번인 방지 1분 미세 이동 활성
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onToggleDark}
            className={`px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer touch-manipulation ${
              isClockDark
                ? 'bg-slate-900 border-slate-700 text-amber-300 hover:bg-slate-800'
                : 'bg-[#FAF8F5] border-[#EBE6DD] text-[#2D2A26] hover:bg-[#F2EDE4]'
            }`}
          >
            {isClockDark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            <span>{isClockDark ? '라이트 시계' : 'OLED 절전 다크'}</span>
          </button>
          <button
            type="button"
            onClick={() => void onToggleFullscreen(clockContainerRef.current)}
            className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer touch-manipulation"
          >
            {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            <span>{isFullscreen ? '창 복귀' : '전체화면 시계'}</span>
          </button>
        </div>
      </div>

      <div className={`my-auto py-8 text-center transition-transform duration-700 ${shiftClass}`}>
        <p className={`text-xs sm:text-sm font-bold mb-2 ${isClockDark ? 'text-slate-400' : 'text-[#6C655B]'}`}>
          {clockDigital.dateLabel}
        </p>
        <div className="flex items-baseline justify-center gap-2 sm:gap-3">
          <span className="text-5xl sm:text-7xl font-black tracking-tight tabular-nums">
            {clockDigital.time12}
          </span>
          <span className={`text-lg sm:text-2xl font-black ${isClockDark ? 'text-cyan-400' : 'text-indigo-600'}`}>
            {clockDigital.ampm}
          </span>
        </div>
      </div>

      <div
        className={`pt-3 border-t flex items-center justify-between gap-2 text-xs ${
          isClockDark ? 'border-slate-800 text-slate-300' : 'border-[#EBE6DD] text-[#6C655B]'
        }`}
      >
        <div className="flex items-center gap-1.5 min-w-0">
          <Bell className={`w-3.5 h-3.5 shrink-0 ${isClockDark ? 'text-cyan-400' : 'text-indigo-600'}`} />
          {nextScheduledAlarm ? (
            <span className="font-bold truncate">
              다음 알람: {pad2(nextScheduledAlarm.alarm.hour)}:{pad2(nextScheduledAlarm.alarm.minute)} ·{' '}
              {nextScheduledAlarm.alarm.label}
            </span>
          ) : (
            <span className="font-medium">예정된 다음 알람 없음</span>
          )}
        </div>
        <span className="text-[10px] font-bold shrink-0">Vera Clock</span>
      </div>
    </div>
  );
}
