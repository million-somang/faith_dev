'use client';

import { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  Flame,
  Headphones,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import {
  formatRemainingMs,
  type FocusSessionRecord,
  type PomodoroConfig,
  type PomodoroPhase,
  type PomodoroRuntime,
  type PomodoroTodoItem,
  type WhiteNoiseType,
} from '@faithportal/alarm-core';
import { SvgBar } from './SvgBars';

const NOISE_OPTIONS: ReadonlyArray<{ key: WhiteNoiseType; label: string }> = [
  { key: 'none', label: '끔' },
  { key: 'rain', label: '빗소리' },
  { key: 'cafe', label: '카페 소음' },
  { key: 'white', label: '화이트노이즈' },
  { key: 'brown', label: '브라운노이즈' },
];

interface FocusPanelProps {
  readonly config: PomodoroConfig;
  readonly runtime: PomodoroRuntime;
  readonly todos: readonly PomodoroTodoItem[];
  readonly focusHistory: readonly FocusSessionRecord[];
  readonly focusStats: {
    readonly todayMinutes: number;
    readonly todayCount: number;
    readonly weekMinutes: number;
    readonly totalRecords: number;
  };
  readonly onUpdateConfig: (partial: Partial<PomodoroConfig>) => void;
  readonly onToggleRun: () => Promise<void>;
  readonly onResetPhase: (phase?: PomodoroPhase) => void;
  readonly onPreviewWhiteNoise: (type: WhiteNoiseType) => Promise<void>;
  readonly onAddTodo: (text: string) => void;
  readonly onToggleTodo: (id: string) => void;
  readonly onSelectTodo: (id: string | null) => void;
  readonly onDeleteTodo: (id: string) => void;
  readonly onExportCsv: () => void;
}

export default function FocusPanel({
  config,
  runtime,
  todos,
  focusHistory,
  focusStats,
  onUpdateConfig,
  onToggleRun,
  onResetPhase,
  onPreviewWhiteNoise,
  onAddTodo,
  onToggleTodo,
  onSelectTodo,
  onDeleteTodo,
  onExportCsv,
}: FocusPanelProps) {
  const [todoInput, setTodoInput] = useState<string>('');

  const pct =
    runtime.durationMs > 0
      ? Math.max(0, Math.min(100, ((runtime.durationMs - runtime.remainingMs) / runtime.durationMs) * 100))
      : 0;

  const phaseLabel =
    runtime.phase === 'focus' ? '집중 세션' : runtime.phase === 'short_break' ? '짧은 휴식' : '장기 휴식';

  const handleAddTodo = (e: React.FormEvent) => {
    e.preventDefault();
    if (!todoInput.trim()) return;
    onAddTodo(todoInput);
    setTodoInput('');
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      <div className="lg:col-span-6 bg-white rounded-3xl p-4 sm:p-5 border border-[#EBE6DD] shadow-sm space-y-3.5">
        <div className="grid grid-cols-3 gap-2">
          {(['focus', 'short_break', 'long_break'] as const).map((ph) => {
            const active = runtime.phase === ph;
            const title = ph === 'focus' ? '집중' : ph === 'short_break' ? '짧은 휴식' : '긴 휴식';
            return (
              <button
                key={ph}
                type="button"
                onClick={() => onResetPhase(ph)}
                className={`h-9 rounded-xl text-xs font-black border cursor-pointer transition-colors ${
                  active
                    ? 'bg-indigo-600 text-white border-indigo-600'
                    : 'bg-[#FAF8F5] text-[#6C655B] border-[#EBE6DD] hover:bg-white'
                }`}
              >
                {title}
              </button>
            );
          })}
        </div>

        <div className="bg-[#FAF8F5] rounded-2xl p-5 border border-[#EBE6DD] text-center space-y-2.5">
          <div className="flex items-center justify-between text-xs font-bold">
            <span className="text-indigo-700 flex items-center gap-1">
              <Flame className="w-4 h-4" />
              <span>{phaseLabel} · 완료 {runtime.completedFocusCycles}회</span>
            </span>
            {runtime.tabLeaveCount > 0 && (
              <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200 text-[11px] font-black flex items-center gap-1">
                <AlertCircle className="w-3.5 h-3.5" />
                <span>탭 이탈 {runtime.tabLeaveCount}회</span>
              </span>
            )}
          </div>

          <div className="text-5xl font-black text-[#2D2A26] tabular-nums tracking-tight">
            {formatRemainingMs(runtime.remainingMs)}
          </div>

          <SvgBar
            percent={pct}
            fillColor={runtime.phase === 'focus' ? '#4F46E5' : '#10B981'}
            label="뽀모도로 진행률"
          />

          <div className="flex gap-2 pt-1">
            <button
              type="button"
              onClick={() => void onToggleRun()}
              className="flex-1 h-11 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-black flex items-center justify-center gap-1.5 cursor-pointer touch-manipulation"
            >
              {runtime.status === 'running' ? (
                <>
                  <Pause className="w-4 h-4" />
                  <span>일시정지</span>
                </>
              ) : (
                <>
                  <Play className="w-4 h-4" />
                  <span>{runtime.status === 'paused' ? '계속 집중하기' : '집중 시작'}</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => onResetPhase()}
              aria-label="세션 초기화"
              className="w-11 h-11 rounded-2xl bg-white border border-[#EBE6DD] text-[#6C655B] hover:text-[#2D2A26] flex items-center justify-center cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <label className="flex flex-col gap-1">
            <span className="text-[11px] font-bold text-[#6C655B]">집중(분)</span>
            <input
              type="number"
              min={1}
              max={120}
              value={config.focusMinutes}
              onChange={(e) => onUpdateConfig({ focusMinutes: Math.max(1, Math.min(120, Number(e.target.value) || 25)) })}
              className="h-9 px-2 rounded-xl bg-[#FAF8F5] border border-[#EBE6DD] text-xs font-black text-center tabular-nums"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-[11px] font-bold text-[#6C655B]">짧은 휴식</span>
            <input
              type="number"
              min={1}
              max={60}
              value={config.shortBreakMinutes}
              onChange={(e) => onUpdateConfig({ shortBreakMinutes: Math.max(1, Math.min(60, Number(e.target.value) || 5)) })}
              className="h-9 px-2 rounded-xl bg-[#FAF8F5] border border-[#EBE6DD] text-xs font-black text-center tabular-nums"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-[11px] font-bold text-[#6C655B]">장기 휴식</span>
            <input
              type="number"
              min={5}
              max={90}
              value={config.longBreakMinutes}
              onChange={(e) => onUpdateConfig({ longBreakMinutes: Math.max(5, Math.min(90, Number(e.target.value) || 15)) })}
              className="h-9 px-2 rounded-xl bg-[#FAF8F5] border border-[#EBE6DD] text-xs font-black text-center tabular-nums"
            />
          </label>
        </div>

        <label className="flex items-center justify-between p-3 rounded-2xl bg-[#FAF8F5] border border-[#EBE6DD] cursor-pointer">
          <span className="text-xs font-bold text-[#2D2A26]">
            집중 가드 (다른 탭 이탈 시 경고 배지 &amp; 이탈 횟수 기록)
          </span>
          <input
            type="checkbox"
            checked={config.focusGuardEnabled}
            onChange={(e) => onUpdateConfig({ focusGuardEnabled: e.target.checked })}
            className="rounded border-[#DFD9CE] text-indigo-600"
          />
        </label>

        <div className="p-3.5 rounded-2xl bg-[#FAF8F5] border border-[#EBE6DD] space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-black text-[#2D2A26] flex items-center gap-1.5">
              <Headphones className="w-4 h-4 text-indigo-600" />
              <span>내장 백색소음 믹서 (Web Audio)</span>
            </span>
            <span className="text-[11px] font-bold text-[#8E867B]">종료 시 자동 페이드아웃</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {NOISE_OPTIONS.map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => void onPreviewWhiteNoise(opt.key)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer ${
                  config.whiteNoise === opt.key
                    ? 'bg-indigo-600 text-white border-indigo-600'
                    : 'bg-white text-[#2D2A26] border-[#EBE6DD]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-bold text-[#6C655B]">음량</span>
            <input
              type="range"
              min={5}
              max={100}
              value={Math.round(config.whiteNoiseVolume * 100)}
              onChange={(e) => onUpdateConfig({ whiteNoiseVolume: Number(e.target.value) / 100 })}
              className="flex-1 accent-indigo-600"
            />
          </div>
        </div>
      </div>

      <div className="lg:col-span-6 space-y-4">
        <div className="bg-white rounded-3xl p-4 sm:p-5 border border-[#EBE6DD] shadow-sm space-y-3">
          <h2 className="text-sm font-black text-[#2D2A26]">오늘의 집중 할 일 (To-Do 연결)</h2>
          <form onSubmit={handleAddTodo} className="flex gap-2">
            <input
              type="text"
              maxLength={80}
              value={todoInput}
              onChange={(e) => setTodoInput(e.target.value)}
              placeholder="집중 세션에 연결할 작업을 입력하세요..."
              className="flex-1 h-10 px-3 rounded-xl bg-[#FAF8F5] border border-[#EBE6DD] text-xs font-semibold"
            />
            <button
              type="submit"
              className="px-3.5 h-10 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black flex items-center gap-1 cursor-pointer shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>추가</span>
            </button>
          </form>

          {todos.length === 0 ? (
            <div className="py-7 px-4 text-center bg-[#FAF8F5] rounded-2xl border border-dashed border-[#DFD9CE]">
              <p className="text-xs font-bold text-[#6C655B]">등록된 작업 목록이 없습니다.</p>
              <p className="text-[11px] text-[#8E867B] mt-0.5">
                작업을 등록해 두면 집중 세션 완료 시 토마토 횟수가 자동 합산됩니다.
              </p>
            </div>
          ) : (
            <div className="space-y-1.5">
              {todos.map((todo) => {
                const isSelected = runtime.activeTodoId === todo.id;
                return (
                  <div
                    key={todo.id}
                    className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl border ${
                      isSelected ? 'bg-indigo-50/70 border-indigo-300' : 'bg-[#FAF8F5] border-[#EBE6DD]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onToggleTodo(todo.id)}
                      className="shrink-0 cursor-pointer"
                      aria-label="완료 토글"
                    >
                      <CheckCircle2
                        className={`w-4 h-4 ${todo.completed ? 'text-emerald-600' : 'text-[#A39C90]'}`}
                      />
                    </button>
                    <button
                      type="button"
                      onClick={() => onSelectTodo(isSelected ? null : todo.id)}
                      className={`flex-1 text-left text-xs font-bold truncate cursor-pointer ${
                        todo.completed ? 'line-through text-[#8E867B]' : 'text-[#2D2A26]'
                      }`}
                    >
                      {todo.text}
                    </button>
                    <span className="text-[11px] font-black px-2 py-0.5 rounded bg-white border border-[#EBE6DD] text-indigo-700 shrink-0 tabular-nums">
                      🍅 {todo.completedPomodoros}
                    </span>
                    <button
                      type="button"
                      onClick={() => onDeleteTodo(todo.id)}
                      aria-label="삭제"
                      className="text-[#8E867B] hover:text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="bg-white rounded-3xl p-4 sm:p-5 border border-[#EBE6DD] shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-black text-[#2D2A26]">일간 · 주간 집중 통계</h2>
            <button
              type="button"
              onClick={onExportCsv}
              className="px-3 py-1.5 rounded-xl bg-[#FAF8F5] hover:bg-indigo-50 border border-[#EBE6DD] text-xs font-bold text-indigo-700 flex items-center gap-1 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>CSV 다운로드</span>
            </button>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div className="p-3 rounded-2xl bg-[#FAF8F5] border border-[#EBE6DD] text-center">
              <div className="text-[11px] font-bold text-[#6C655B]">오늘 집중</div>
              <div className="text-lg font-black text-indigo-700 tabular-nums">
                {focusStats.todayMinutes}분
              </div>
            </div>
            <div className="p-3 rounded-2xl bg-[#FAF8F5] border border-[#EBE6DD] text-center">
              <div className="text-[11px] font-bold text-[#6C655B]">오늘 완료</div>
              <div className="text-lg font-black text-[#2D2A26] tabular-nums">
                {focusStats.todayCount}회
              </div>
            </div>
            <div className="p-3 rounded-2xl bg-[#FAF8F5] border border-[#EBE6DD] text-center">
              <div className="text-[11px] font-bold text-[#6C655B]">최근 7일</div>
              <div className="text-lg font-black text-emerald-700 tabular-nums">
                {focusStats.weekMinutes}분
              </div>
            </div>
          </div>

          {focusHistory.length === 0 ? (
            <p className="text-xs text-center text-[#8E867B] py-2">
              아직 완료된 집중 기록이 없습니다. 첫 세션을 완료하면 여기에 자동 기록됩니다.
            </p>
          ) : (
            <div className="space-y-1.5">
              {focusHistory.slice(0, 5).map((rec) => (
                <div
                  key={rec.id}
                  className="flex items-center justify-between text-xs px-3 py-2 rounded-xl bg-[#FAF8F5] border border-[#EBE6DD]"
                >
                  <span className="font-bold text-[#2D2A26] truncate">
                    {rec.todoLabel || '자유 집중 세션'}
                  </span>
                  <span className="font-black text-indigo-700 tabular-nums shrink-0">
                    {rec.durationMinutes}분 · {rec.dateIso}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
