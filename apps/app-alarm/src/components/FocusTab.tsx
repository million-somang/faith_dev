import { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  Flame,
  Headphones,
  Pause,
  Play,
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
import { SvgCircleProgress, SvgEqualizerWaves, SvgProgressBar } from './SvgProgressBar';

interface FocusTabProps {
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

const NOISE_OPTIONS: ReadonlyArray<{ key: WhiteNoiseType; label: string }> = [
  { key: 'none', label: '끔' },
  { key: 'rain', label: '빗소리' },
  { key: 'cafe', label: '카페 소음' },
  { key: 'white', label: '화이트' },
  { key: 'brown', label: '브라운' },
];

export default function FocusTab({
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
}: FocusTabProps) {
  const [todoInput, setTodoInput] = useState<string>('');

  const pct =
    runtime.durationMs > 0
      ? Math.max(0, Math.min(100, ((runtime.durationMs - runtime.remainingMs) / runtime.durationMs) * 100))
      : 0;

  const phaseLabel =
    runtime.phase === 'focus'
      ? '집중 세션'
      : runtime.phase === 'short_break'
        ? '짧은 휴식'
        : '장기 휴식';

  const isNoiseActive =
    config.whiteNoise !== 'none' && runtime.status === 'running' && runtime.phase === 'focus';

  const handleAddTodo = (e: React.FormEvent) => {
    e.preventDefault();
    if (!todoInput.trim()) return;
    onAddTodo(todoInput);
    setTodoInput('');
  };

  return (
    <div className="flex flex-col md:grid md:grid-cols-2 md:gap-4 md:items-start space-y-2 md:space-y-0">
      {/* 좌측: Option B 크로노그래프 뽀모도로 링 + 백색소음 믹서 */}
      <section className="chrono-card rounded-xl p-3.5 space-y-3">
        {/* 분할 3페이즈 바 */}
        <div className="grid grid-cols-3 border border-[#EBE6DD] rounded-lg overflow-hidden divide-x divide-[#EBE6DD] bg-white">
          {(['focus', 'short_break', 'long_break'] as const).map((ph) => {
            const active = runtime.phase === ph;
            const title = ph === 'focus' ? '집중' : ph === 'short_break' ? '짧은 휴식' : '장기 휴식';
            return (
              <button
                key={ph}
                type="button"
                onClick={() => onResetPhase(ph)}
                className={`h-8 text-[11px] cursor-pointer transition-colors touch-manipulation ${
                  active
                    ? 'bg-indigo-50 text-indigo-600 font-bold'
                    : 'bg-white text-[#6C655B] font-medium hover:bg-[#FAF8F5]'
                }`}
              >
                {title}
              </button>
            );
          })}
        </div>

        {/* 대형 크로노그래프 뽀모도로 계기판 */}
        <div className="chrono-grid-bg border border-[#EBE6DD] rounded-xl p-3.5 text-center space-y-2.5 bg-[#FAF8F5]/60">
          <div className="flex items-center justify-between text-[10.5px] font-bold">
            <span className="text-indigo-600 flex items-center gap-1 tracking-tight">
              <Flame className="w-3.5 h-3.5" />
              <span>
                {phaseLabel} · 완료 {runtime.completedFocusCycles}회
              </span>
            </span>
            {runtime.tabLeaveCount > 0 ? (
              <span className="px-2 py-0.5 rounded-md bg-amber-50 text-amber-700 border border-amber-200 text-[10px] font-bold flex items-center gap-1">
                <AlertCircle className="w-3 h-3" />
                <span>탭 이탈 {runtime.tabLeaveCount}회</span>
              </span>
            ) : (
              <span className="text-[9.5px] font-bold tracking-widest text-[#6C655B] uppercase">
                CHRONO FOCUS
              </span>
            )}
          </div>

          <div className="relative mx-auto w-40 h-40 flex items-center justify-center">
            <SvgCircleProgress
              percent={pct}
              sizeClass="w-40 h-40"
              strokeColor={runtime.phase === 'focus' ? '#4F46E5' : '#10B981'}
              showTicks={true}
            />
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-[26px] font-extrabold text-[#2D2A26] tabular-nums tracking-tight leading-none">
                {formatRemainingMs(runtime.remainingMs)}
              </span>
              <span className="text-[10px] font-bold text-[#6C655B] mt-1 tabular-nums">
                {Math.round(pct)}% 진행
              </span>
            </div>
          </div>

          <SvgProgressBar
            percent={pct}
            heightClass="h-1.5"
            fillColor={runtime.phase === 'focus' ? '#4F46E5' : '#10B981'}
            label="뽀모도로 진행률"
          />

          <div className="flex gap-1.5 pt-0.5">
            <button
              type="button"
              onClick={() => void onToggleRun()}
              className="flex-1 h-10 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[12.5px] font-bold flex items-center justify-center gap-1.5 cursor-pointer touch-manipulation transition-colors"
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
              className="w-10 h-10 rounded-lg bg-white border border-[#EBE6DD] text-[#6C655B] hover:text-[#2D2A26] flex items-center justify-center cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* 분할 3열 시간 설정 그리드 */}
        <div className="grid grid-cols-3 border border-[#EBE6DD] rounded-lg overflow-hidden divide-x divide-[#EBE6DD] bg-white">
          <label className="px-2 py-1.5 flex flex-col items-center">
            <span className="text-[9.5px] font-semibold text-[#6C655B]">집중(분)</span>
            <input
              type="number"
              min={1}
              max={120}
              value={config.focusMinutes}
              onChange={(e) =>
                onUpdateConfig({ focusMinutes: Math.max(1, Math.min(120, Number(e.target.value) || 25)) })
              }
              className="w-full border-0 p-0 text-center text-[16px] font-extrabold text-[#2D2A26] tabular-nums focus:outline-none focus:ring-0"
            />
          </label>
          <label className="px-2 py-1.5 flex flex-col items-center">
            <span className="text-[9.5px] font-semibold text-[#6C655B]">짧은 휴식</span>
            <input
              type="number"
              min={1}
              max={60}
              value={config.shortBreakMinutes}
              onChange={(e) =>
                onUpdateConfig({ shortBreakMinutes: Math.max(1, Math.min(60, Number(e.target.value) || 5)) })
              }
              className="w-full border-0 p-0 text-center text-[16px] font-extrabold text-[#2D2A26] tabular-nums focus:outline-none focus:ring-0"
            />
          </label>
          <label className="px-2 py-1.5 flex flex-col items-center">
            <span className="text-[9.5px] font-semibold text-[#6C655B]">장기 휴식</span>
            <input
              type="number"
              min={5}
              max={90}
              value={config.longBreakMinutes}
              onChange={(e) =>
                onUpdateConfig({ longBreakMinutes: Math.max(5, Math.min(90, Number(e.target.value) || 15)) })
              }
              className="w-full border-0 p-0 text-center text-[16px] font-extrabold text-[#2D2A26] tabular-nums focus:outline-none focus:ring-0"
            />
          </label>
        </div>

        <label className="flex items-center justify-between px-3 py-2 rounded-lg bg-[#FAF8F5] border border-[#EBE6DD] cursor-pointer">
          <span className="text-[11px] font-semibold text-[#2D2A26]">
            집중 가드 (다른 탭 이동 시 경고 &amp; 이탈 카운트)
          </span>
          <input
            type="checkbox"
            checked={config.focusGuardEnabled}
            onChange={(e) => onUpdateConfig({ focusGuardEnabled: e.target.checked })}
            className="rounded border-[#EBE6DD] text-indigo-600"
          />
        </label>

        {/* 내장 백색소음 믹서 + SVG 이퀄라이저 */}
        <div className="p-3 rounded-lg bg-[#FAF8F5] border border-[#EBE6DD] space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-bold text-[#2D2A26] flex items-center gap-1.5">
              <Headphones className="w-3.5 h-3.5 text-indigo-600" />
              <span>내장 백색소음 믹서</span>
            </span>
            <div className="flex items-center gap-1.5">
              <SvgEqualizerWaves active={isNoiseActive} />
              <span className="text-[10px] font-medium text-[#6C655B]">종료 시 페이드아웃</span>
            </div>
          </div>
          <div className="grid grid-cols-5 border border-[#EBE6DD] rounded-md overflow-hidden divide-x divide-[#EBE6DD] bg-white">
            {NOISE_OPTIONS.map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => void onPreviewWhiteNoise(opt.key)}
                className={`py-1.5 text-[10.5px] cursor-pointer touch-manipulation transition-colors ${
                  config.whiteNoise === opt.key
                    ? 'bg-indigo-600 text-white font-bold'
                    : 'bg-white text-[#6C655B] font-semibold hover:bg-[#FAF8F5]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-semibold text-[#6C655B]">음량</span>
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
      </section>

      {/* 우측: 분할 할 일 목록 + 3열 집중 통계 그리드 & CSV */}
      <div className="space-y-2">
        <section className="chrono-card rounded-xl overflow-hidden">
          <div className="px-3.5 py-2.5 border-b border-[#EBE6DD] bg-[#FAF8F5]/60">
            <h2 className="text-[12.5px] font-bold text-[#2D2A26]">집중 세션 연결 할 일 (To-Do)</h2>
          </div>

          <div className="p-3 border-b border-[#EBE6DD]">
            <form onSubmit={handleAddTodo} className="flex gap-1.5">
              <input
                type="text"
                maxLength={80}
                value={todoInput}
                onChange={(e) => setTodoInput(e.target.value)}
                placeholder="지금 집중할 작업 입력..."
                className="flex-1 h-9 px-3 rounded-md bg-[#FAF8F5] border border-[#EBE6DD] text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-indigo-500"
              />
              <button
                type="submit"
                className="px-3 h-9 rounded-md bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer shrink-0"
              >
                + 추가
              </button>
            </form>
          </div>

          {todos.length === 0 ? (
            <div className="py-7 px-4 text-center">
              <p className="text-xs font-bold text-[#6C655B]">등록된 오늘의 집중 작업이 없습니다.</p>
              <p className="text-[11px] text-[#6C655B]/80 mt-0.5">
                작업을 추가해 두면 완료한 뽀모도로 횟수가 작업별로 누적됩니다.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#EBE6DD]">
              {todos.map((todo) => {
                const isSelected = runtime.activeTodoId === todo.id;
                return (
                  <div
                    key={todo.id}
                    className={`flex items-center justify-between gap-2 px-3.5 py-2 ${
                      isSelected ? 'bg-indigo-50/60' : 'bg-white'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onToggleTodo(todo.id)}
                      className="text-indigo-600 shrink-0 cursor-pointer"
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
                        todo.completed ? 'line-through text-[#6C655B]/60' : 'text-[#2D2A26]'
                      }`}
                    >
                      {todo.text}
                    </button>
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-[#FAF8F5] border border-[#EBE6DD] text-indigo-600 shrink-0 tabular-nums">
                      🍅 {todo.completedPomodoros}
                    </span>
                    <button
                      type="button"
                      onClick={() => onDeleteTodo(todo.id)}
                      aria-label="할 일 삭제"
                      className="text-[#6C655B] hover:text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="chrono-card rounded-xl overflow-hidden">
          <div className="px-3.5 py-2.5 border-b border-[#EBE6DD] bg-[#FAF8F5]/60 flex items-center justify-between">
            <h2 className="text-[12.5px] font-bold text-[#2D2A26]">집중 통계 리포트</h2>
            <button
              type="button"
              onClick={onExportCsv}
              className="px-2.5 py-1 rounded-md bg-white hover:bg-indigo-50 border border-[#EBE6DD] text-[10.5px] font-bold text-indigo-600 flex items-center gap-1 cursor-pointer"
            >
              <Download className="w-3 h-3" />
              <span>CSV 저장</span>
            </button>
          </div>

          <div className="grid grid-cols-3 border-b border-[#EBE6DD] divide-x divide-[#EBE6DD] bg-white">
            <div className="p-2.5 text-center">
              <div className="text-[10px] font-semibold text-[#6C655B]">오늘 집중</div>
              <div className="text-[17px] font-extrabold text-indigo-600 tabular-nums">
                {focusStats.todayMinutes}분
              </div>
            </div>
            <div className="p-2.5 text-center">
              <div className="text-[10px] font-semibold text-[#6C655B]">오늘 세션</div>
              <div className="text-[17px] font-extrabold text-[#2D2A26] tabular-nums">
                {focusStats.todayCount}회
              </div>
            </div>
            <div className="p-2.5 text-center">
              <div className="text-[10px] font-semibold text-[#6C655B]">최근 7일</div>
              <div className="text-[17px] font-extrabold text-emerald-700 tabular-nums">
                {focusStats.weekMinutes}분
              </div>
            </div>
          </div>

          {focusHistory.length === 0 ? (
            <p className="text-[11px] text-center text-[#6C655B] py-4 px-3">
              아직 완료된 집중 기록이 없습니다. 첫 뽀모도로 세션을 완료해 보세요.
            </p>
          ) : (
            <div className="divide-y divide-[#EBE6DD]">
              {focusHistory.slice(0, 5).map((rec) => (
                <div
                  key={rec.id}
                  className="flex items-center justify-between text-[11px] px-3.5 py-2 bg-white"
                >
                  <span className="font-semibold text-[#2D2A26] truncate">
                    {rec.todoLabel || '자유 집중 세션'}
                  </span>
                  <span className="font-bold text-indigo-600 tabular-nums shrink-0">
                    {rec.durationMinutes}분 · {rec.dateIso}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
