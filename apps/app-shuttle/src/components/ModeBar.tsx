import { BarChart3, Calendar, Compass, Infinity as InfinityIcon, Volume2, VolumeX } from 'lucide-react';
import type { ShuttleMode } from '../engine/types.js';

interface ModeBarProps {
  readonly mode: ShuttleMode;
  readonly stageNumber: number;
  readonly dailyClearedToday: boolean;
  readonly isMuted: boolean;
  readonly onSelectMode: (mode: ShuttleMode) => void;
  readonly onChangeStage: (stage: number) => void;
  readonly onToggleMute: () => void;
  readonly onOpenStatsReport: () => void;
}

export function ModeBar({
  mode,
  stageNumber,
  dailyClearedToday,
  isMuted,
  onSelectMode,
  onChangeStage,
  onToggleMute,
  onOpenStatsReport,
}: ModeBarProps) {
  return (
    <div className="w-full flex items-center justify-between gap-1.5 mb-2 shrink-0">
      {/* 모드 선택 알약 바 */}
      <div
        role="tablist"
        aria-label="베라 셔틀 플레이 모드"
        className="flex-1 flex items-center bg-[#EFEAE1] p-1 rounded-xl gap-1 border border-[#E5DDD0] min-w-0"
      >
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'infinite'}
          data-testid="mode-infinite"
          onClick={() => onSelectMode('infinite')}
          className={`flex-1 h-8 px-2 rounded-lg text-[11px] font-black transition-all cursor-pointer flex items-center justify-center gap-1 whitespace-nowrap ${
            mode === 'infinite'
              ? 'bg-white text-[#2D2A26] shadow-2xs border border-[#EBE6DD]'
              : 'text-[#7A756D] hover:text-[#2D2A26]'
          }`}
        >
          <InfinityIcon className="w-3.5 h-3.5 text-cyan-700 shrink-0" />
          <span>무한</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={mode === 'daily'}
          data-testid="mode-daily"
          onClick={() => onSelectMode('daily')}
          className={`flex-1 h-8 px-2 rounded-lg text-[11px] font-black transition-all cursor-pointer flex items-center justify-center gap-1 whitespace-nowrap ${
            mode === 'daily'
              ? 'bg-white text-[#2D2A26] shadow-2xs border border-[#EBE6DD]'
              : 'text-[#7A756D] hover:text-[#2D2A26]'
          }`}
        >
          <Calendar className="w-3.5 h-3.5 text-violet-700 shrink-0" />
          <span>오늘의 출근길</span>
          {dailyClearedToday && (
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 shrink-0" title="오늘 완주 완료" />
          )}
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={mode === 'practice'}
          data-testid="mode-practice"
          onClick={() => onSelectMode('practice')}
          className={`flex-1 h-8 px-2 rounded-lg text-[11px] font-black transition-all cursor-pointer flex items-center justify-center gap-1 whitespace-nowrap ${
            mode === 'practice'
              ? 'bg-white text-[#2D2A26] shadow-2xs border border-[#EBE6DD]'
              : 'text-[#7A756D] hover:text-[#2D2A26]'
          }`}
        >
          <Compass className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
          <span>연습</span>
        </button>
      </div>

      {/* 스테이지 입력(마케팅 캡처 input 포인트) + 사운드 + 리포트 */}
      <div className="flex items-center gap-1 shrink-0">
        {mode !== 'daily' && (
          <label className="flex items-center bg-white border border-[#EBE6DD] rounded-xl h-10 px-2 gap-1 shadow-2xs">
            <span className="text-[10px] font-extrabold text-[#7A756D]">ST</span>
            <input
              type="number"
              min={1}
              max={999}
              value={stageNumber}
              data-screenshot-input="1"
              data-testid="stage-input"
              aria-label="스테이지 번호"
              onChange={(e) => {
                const parsed = parseInt(e.target.value, 10);
                if (!Number.isNaN(parsed) && parsed >= 1) {
                  onChangeStage(parsed);
                }
              }}
              className="w-9 text-center font-mono text-xs font-black text-[#2D2A26] bg-transparent focus:outline-none"
            />
          </label>
        )}

        <button
          type="button"
          onClick={onToggleMute}
          aria-label={isMuted ? '효과음 켜기' : '효과음 끄기'}
          title={isMuted ? '효과음 켜기' : '효과음 끄기'}
          className="w-10 h-10 rounded-xl bg-white hover:bg-[#F7F4EE] border border-[#EBE6DD] flex items-center justify-center text-[#2D2A26] transition-colors cursor-pointer"
        >
          {isMuted ? (
            <VolumeX className="w-4 h-4 text-rose-600" />
          ) : (
            <Volume2 className="w-4 h-4 text-emerald-700" />
          )}
        </button>

        <button
          type="button"
          data-screenshot-click="result"
          data-testid="stats-report-btn"
          onClick={onOpenStatsReport}
          aria-label="기록 및 통계 리포트"
          title="기록 · 통계 리포트"
          className="h-10 px-2.5 rounded-xl bg-white hover:bg-[#F7F4EE] border border-[#EBE6DD] flex items-center justify-center gap-1 text-[11px] font-black text-[#2D2A26] transition-colors cursor-pointer"
        >
          <BarChart3 className="w-3.5 h-3.5 text-indigo-600" />
          <span className="hidden sm:inline">리포트</span>
        </button>
      </div>
    </div>
  );
}
