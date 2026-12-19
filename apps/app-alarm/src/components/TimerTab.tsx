import { useState } from 'react';
import { Link2, Pause, Play, Plus, RotateCcw, Timer, Trash2, Zap } from 'lucide-react';
import {
  QUICK_TIMER_PRESETS,
  formatRemainingMs,
  type AlarmPresetDefinition,
  type TimerItem,
} from '@faithportal/alarm-core';
import { SvgCircleProgress, SvgProgressBar } from './SvgProgressBar';

interface TimerTabProps {
  readonly timers: readonly TimerItem[];
  readonly onStartPreset: (preset: AlarmPresetDefinition) => Promise<void>;
  readonly onAddCustomTimer: (
    label: string,
    minutes: number,
    seconds: number,
    autoStart?: boolean
  ) => Promise<void>;
  readonly onToggleTimer: (id: string) => void;
  readonly onResetTimer: (id: string) => void;
  readonly onDeleteTimer: (id: string) => void;
  readonly onCopyPresetLink: (target?: {
    label?: string;
    durationMs?: number;
    presetKey?: string | null;
  }) => Promise<string>;
}

export default function TimerTab({
  timers,
  onStartPreset,
  onAddCustomTimer,
  onToggleTimer,
  onResetTimer,
  onDeleteTimer,
  onCopyPresetLink,
}: TimerTabProps) {
  const [customLabel, setCustomLabel] = useState<string>('');
  const [minutes, setMinutes] = useState<number>(10);
  const [seconds, setSeconds] = useState<number>(0);

  const workPresets = QUICK_TIMER_PRESETS.filter((p) => p.category === 'work');
  const lifePresets = QUICK_TIMER_PRESETS.filter((p) => p.category === 'life');

  const handleCreateCustom = async (e: React.FormEvent) => {
    e.preventDefault();
    await onAddCustomTimer(customLabel.trim() || `${minutes}분 타이머`, minutes, seconds, true);
    setCustomLabel('');
  };

  return (
    <div className="flex flex-col md:grid md:grid-cols-2 md:gap-5 md:items-start space-y-3 md:space-y-0">
      {/* 좌측: 원클릭 프리셋 & 맞춤 타이머 생성 */}
      <section className="vera-card rounded-3xl p-4 space-y-3">
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-black text-[#2D2A26] flex items-center gap-1.5">
              <Zap className="w-4 h-4 text-indigo-600" />
              <span>1초 원클릭 빠른 프리셋</span>
            </h2>
            <span className="text-[10px] font-bold text-[#8E867B]">누르면 즉시 시작</span>
          </div>

          <div className="space-y-1.5">
            <p className="text-[10px] font-extrabold text-[#6C655B]">업무 · 집중</p>
            <div className="grid grid-cols-2 gap-1.5">
              {workPresets.map((preset) => (
                <button
                  key={preset.key}
                  type="button"
                  onClick={() => void onStartPreset(preset)}
                  className="px-2.5 py-2 rounded-xl bg-[#FAF8F5] hover:bg-indigo-50 border border-[#EBE6DD] hover:border-indigo-300 flex items-center justify-between gap-1.5 transition-all cursor-pointer touch-manipulation active:scale-95"
                >
                  <span className="text-[11px] font-bold text-[#2D2A26] truncate">
                    {preset.shortLabel}
                  </span>
                  <span className="text-[10px] font-black text-indigo-700 bg-white px-1.5 py-0.5 rounded border border-[#EBE6DD] shrink-0">
                    {preset.badge}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <p className="text-[10px] font-extrabold text-[#6C655B]">생활 · 수면</p>
            <div className="grid grid-cols-2 gap-1.5">
              {lifePresets.map((preset) => (
                <button
                  key={preset.key}
                  type="button"
                  onClick={() => void onStartPreset(preset)}
                  className="px-2.5 py-2 rounded-xl bg-[#FAF8F5] hover:bg-indigo-50 border border-[#EBE6DD] hover:border-indigo-300 flex items-center justify-between gap-1.5 transition-all cursor-pointer touch-manipulation active:scale-95"
                >
                  <span className="text-[11px] font-bold text-[#2D2A26] truncate">
                    {preset.shortLabel}
                  </span>
                  <span className="text-[10px] font-black text-emerald-700 bg-white px-1.5 py-0.5 rounded border border-[#EBE6DD] shrink-0">
                    {preset.badge}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>

        <form onSubmit={handleCreateCustom} className="pt-2.5 border-t border-[#EBE6DD] space-y-2">
          <p className="text-xs font-black text-[#2D2A26]">맞춤 멀티 타이머 추가</p>
          <input
            type="text"
            maxLength={60}
            value={customLabel}
            onChange={(e) => setCustomLabel(e.target.value)}
            placeholder="타이머 이름 (예: 코드 리뷰 집중)"
            className="w-full h-9 px-3 rounded-xl bg-[#FAF8F5] border border-[#EBE6DD] text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
          <div className="grid grid-cols-2 gap-2">
            <label className="flex flex-col gap-1">
              <span className="text-[10px] font-bold text-[#6C655B]">분</span>
              <input
                type="number"
                min={0}
                max={1440}
                value={minutes}
                onChange={(e) => setMinutes(Math.max(0, Math.min(1440, Number(e.target.value) || 0)))}
                className="h-9 px-3 rounded-xl bg-[#FAF8F5] border border-[#EBE6DD] text-sm font-black text-center tabular-nums"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[10px] font-bold text-[#6C655B]">초</span>
              <input
                type="number"
                min={0}
                max={59}
                value={seconds}
                onChange={(e) => setSeconds(Math.max(0, Math.min(59, Number(e.target.value) || 0)))}
                className="h-9 px-3 rounded-xl bg-[#FAF8F5] border border-[#EBE6DD] text-sm font-black text-center tabular-nums"
              />
            </label>
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              className="flex-1 h-9.5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black flex items-center justify-center gap-1 cursor-pointer touch-manipulation active:scale-95 transition-all"
            >
              <Plus className="w-4 h-4" />
              <span>타이머 시작</span>
            </button>
            <button
              type="button"
              onClick={() =>
                void onCopyPresetLink({
                  label: customLabel.trim() || `${minutes}분 타이머`,
                  durationMs: Math.max(10, minutes * 60 + seconds) * 1000,
                })
              }
              className="px-3 h-9.5 rounded-2xl bg-[#FAF8F5] hover:bg-[#F2EDE4] border border-[#EBE6DD] text-xs font-black text-[#2D2A26] flex items-center gap-1 cursor-pointer touch-manipulation"
            >
              <Link2 className="w-3.5 h-3.5 text-indigo-600" />
              <span>링크 복사</span>
            </button>
          </div>
        </form>
      </section>

      {/* 우측: 동시 멀티 타이머 & 원형 진행 링 */}
      <section className="vera-card rounded-3xl p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-black text-[#2D2A26] flex items-center gap-1.5">
            <Timer className="w-4 h-4 text-indigo-600" />
            <span>진행 중인 멀티 타이머 ({timers.length}개)</span>
          </h2>
          <button
            type="button"
            onClick={() => void onCopyPresetLink()}
            className="text-[11px] font-bold text-indigo-700 hover:underline flex items-center gap-1 cursor-pointer"
          >
            <Link2 className="w-3 h-3" />
            <span>현재 프리셋 링크</span>
          </button>
        </div>

        {timers.length === 0 ? (
          <div className="py-10 px-4 text-center bg-[#FAF8F5] rounded-2xl border border-dashed border-[#DFD9CE] space-y-1.5">
            <Timer className="w-7 h-7 text-[#A39C90] mx-auto" />
            <p className="text-xs font-bold text-[#6C655B]">실행 중인 타이머가 없습니다.</p>
            <p className="text-[11px] text-[#8E867B]">
              왼쪽 프리셋 버튼을 한 번만 누르면 즉시 카운트다운이 시작됩니다.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {timers.map((t) => {
              const pct =
                t.durationMs > 0
                  ? Math.max(0, Math.min(100, ((t.durationMs - t.remainingMs) / t.durationMs) * 100))
                  : 100;
              const isRunning = t.status === 'running';

              return (
                <div
                  key={t.id}
                  className={`p-3 rounded-2xl border space-y-2 transition-colors ${
                    isRunning ? 'bg-[#FAF8F5] border-indigo-300' : 'bg-white border-[#EBE6DD]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2.5">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="relative flex items-center justify-center shrink-0">
                        <SvgCircleProgress
                          percent={pct}
                          sizeClass="w-13 h-13"
                          strokeColor={t.status === 'completed' ? '#10B981' : '#4F46E5'}
                        />
                        <span className="absolute text-[10px] font-black text-[#2D2A26] tabular-nums">
                          {Math.round(pct)}%
                        </span>
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          {isRunning && (
                            <span
                              aria-hidden="true"
                              className="w-2 h-2 rounded-full bg-indigo-600 animate-pulse shrink-0"
                            />
                          )}
                          <p className="text-xs font-black text-[#2D2A26] truncate">{t.label}</p>
                        </div>
                        <p className="text-xl font-black text-indigo-700 tabular-nums leading-tight">
                          {formatRemainingMs(t.remainingMs)}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => onToggleTimer(t.id)}
                        aria-label={isRunning ? '일시정지' : '시작'}
                        className="w-8 h-8 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white flex items-center justify-center cursor-pointer touch-manipulation active:scale-95"
                      >
                        {isRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => onResetTimer(t.id)}
                        aria-label="초기화"
                        className="w-8 h-8 rounded-xl bg-white border border-[#EBE6DD] text-[#6C655B] hover:text-[#2D2A26] flex items-center justify-center cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteTimer(t.id)}
                        aria-label="삭제"
                        className="w-8 h-8 rounded-xl bg-white border border-[#EBE6DD] text-[#8E867B] hover:text-rose-600 flex items-center justify-center cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <SvgProgressBar
                    percent={pct}
                    heightClass="h-2"
                    fillColor={t.status === 'completed' ? '#10B981' : '#4F46E5'}
                    label={`${t.label} 진행률`}
                  />
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
