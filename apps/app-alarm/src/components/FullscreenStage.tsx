import {
  AlarmClock,
  Bell,
  Flame,
  Headphones,
  Minimize2,
  Monitor,
  Pause,
  Play,
  RotateCcw,
  Timer,
  Volume2,
} from 'lucide-react';
import {
  QUICK_TIMER_PRESETS,
  formatRemainingMs,
  pad2,
  type AlarmItem,
  type AlarmPresetDefinition,
  type AlarmTabKey,
  type PomodoroConfig,
  type PomodoroPhase,
  type PomodoroRuntime,
  type PomodoroTodoItem,
  type TimerItem,
  type WhiteNoiseType,
} from '@faithportal/alarm-core';
import type { ClockTheme } from '../hooks/useVeraAlarmApp';
import { SvgAnalogClockDial, SvgCircleProgress, SvgProgressBar } from './SvgProgressBar';

type FullscreenMode = Extract<AlarmTabKey, 'alarm' | 'timer' | 'focus' | 'clock'>;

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

const MODE_OPTIONS: ReadonlyArray<{
  readonly key: FullscreenMode;
  readonly label: string;
  readonly icon: typeof AlarmClock;
}> = [
  { key: 'alarm', label: '알람', icon: AlarmClock },
  { key: 'timer', label: '타이머', icon: Timer },
  { key: 'focus', label: '뽀모도로', icon: Flame },
  { key: 'clock', label: '탁상시계', icon: Monitor },
];

const THEME_OPTIONS: ReadonlyArray<{ readonly key: ClockTheme; readonly label: string }> = [
  { key: 'beige', label: '베이지' },
  { key: 'white', label: '화이트' },
  { key: 'oled', label: 'OLED' },
];

const NOISE_OPTIONS: ReadonlyArray<{ readonly key: WhiteNoiseType; readonly label: string }> = [
  { key: 'none', label: '끔' },
  { key: 'rain', label: '빗소리' },
  { key: 'cafe', label: '카페' },
  { key: 'white', label: '화이트' },
  { key: 'brown', label: '브라운' },
];

const FULLSCREEN_TIMER_PRESET_KEYS = new Set<string>([
  'ramen_3m',
  'powernap_20m',
  'stretch_50m',
  'sleep_90m',
]);

interface FullscreenStageProps {
  readonly mode: FullscreenMode;
  readonly clockTheme: ClockTheme;
  readonly clockDigital: {
    readonly time24: string;
    readonly time12: string;
    readonly ampm: 'AM' | 'PM';
    readonly dateLabel: string;
  };
  readonly nowMs: number;
  readonly burnInIndex: number;
  readonly isWakeLocked: boolean;
  readonly audioUnlocked: boolean;
  readonly alarms: readonly AlarmItem[];
  readonly nextScheduledAlarm: { alarm: AlarmItem; triggerAtMs: number } | null;
  readonly timers: readonly TimerItem[];
  readonly pomoConfig: PomodoroConfig;
  readonly pomoRuntime: PomodoroRuntime;
  readonly pomoTodos: readonly PomodoroTodoItem[];
  readonly onChangeMode: (mode: FullscreenMode) => void;
  readonly onSelectTheme: (theme: ClockTheme) => void;
  readonly onExit: () => void;
  readonly onTestSound: () => void;
  readonly onStartPreset: (preset: AlarmPresetDefinition) => Promise<void>;
  readonly onToggleTimer: (id: string) => void;
  readonly onResetTimer: (id: string) => void;
  readonly onTogglePomoRun: () => Promise<void>;
  readonly onResetPomoPhase: (phase?: PomodoroPhase) => void;
  readonly onSelectWhiteNoise: (type: WhiteNoiseType) => Promise<void>;
}

export default function FullscreenStage({
  mode,
  clockTheme,
  clockDigital,
  nowMs,
  burnInIndex,
  isWakeLocked,
  audioUnlocked,
  alarms,
  nextScheduledAlarm,
  timers,
  pomoConfig,
  pomoRuntime,
  pomoTodos,
  onChangeMode,
  onSelectTheme,
  onExit,
  onTestSound,
  onStartPreset,
  onToggleTimer,
  onResetTimer,
  onTogglePomoRun,
  onResetPomoPhase,
  onSelectWhiteNoise,
}: FullscreenStageProps) {
  const isOled = clockTheme === 'oled';
  const isBeige = clockTheme === 'beige';
  const shiftClass =
    mode === 'clock'
      ? BURN_IN_SHIFT_CLASSES[burnInIndex % BURN_IN_SHIFT_CLASSES.length]
      : 'translate-x-0 translate-y-0';

  const rootClass = isOled
    ? 'bg-[#050608] text-[#F5F5F7]'
    : isBeige
      ? 'bg-[#FAF8F5] text-[#2D2A26]'
      : 'bg-white text-[#1C1917]';

  const barClass = isOled
    ? 'border-[#1E222B] bg-[#0B0D12]/90'
    : isBeige
      ? 'border-[#EBE6DD] bg-[#FAF8F5]/90'
      : 'border-stone-200 bg-white/90';

  const surfaceCardClass = isOled
    ? 'bg-[#10131A] border-[#232733] text-[#F5F5F7]'
    : 'bg-white border-[#EBE6DD] text-[#2D2A26] shadow-sm';

  const trackClass = isOled
    ? 'bg-[#11141C] border-[#232733]'
    : isBeige
      ? 'bg-[#EFECE4] border-[#E4DDD0]'
      : 'bg-stone-100 border-stone-200';

  const mutedTextClass = isOled ? 'text-[#98A2B3]' : 'text-[#6C655B]';
  const accentTextClass = isOled ? 'text-indigo-400' : 'text-indigo-600';
  const strokeTrackColor = isOled ? '#1F2430' : '#EBE6DD';
  const analogAccent = isOled ? '#818CF8' : '#4F46E5';

  const activeAlarms = alarms.filter((a) => a.enabled).slice(0, 4);
  const nextRemainingMs = nextScheduledAlarm ? Math.max(0, nextScheduledAlarm.triggerAtMs - nowMs) : 0;
  const nextProgressPct = nextScheduledAlarm
    ? Math.max(4, Math.min(100, 100 - (nextRemainingMs / 3_600_000) * 100))
    : 0;

  const primaryTimer =
    timers.find((t) => t.status === 'running') ??
    timers.find((t) => t.status === 'paused') ??
    timers[0] ??
    null;

  const primaryTimerRemainingMs = primaryTimer
    ? primaryTimer.status === 'running' && primaryTimer.endAtMs
      ? Math.max(0, primaryTimer.endAtMs - nowMs)
      : primaryTimer.remainingMs
    : 0;

  const primaryTimerPct =
    primaryTimer && primaryTimer.durationMs > 0
      ? Math.max(
          0,
          Math.min(100, ((primaryTimer.durationMs - primaryTimerRemainingMs) / primaryTimer.durationMs) * 100)
        )
      : 0;

  const quickPresets = QUICK_TIMER_PRESETS.filter((p) => FULLSCREEN_TIMER_PRESET_KEYS.has(p.key));

  const pomoPct =
    pomoRuntime.durationMs > 0
      ? Math.max(
          0,
          Math.min(100, ((pomoRuntime.durationMs - pomoRuntime.remainingMs) / pomoRuntime.durationMs) * 100)
        )
      : 0;
  const pomoPhaseLabel =
    pomoRuntime.phase === 'focus'
      ? '집중 세션'
      : pomoRuntime.phase === 'short_break'
        ? '짧은 휴식'
        : '장기 휴식';
  const activeTodo = pomoRuntime.activeTodoId
    ? pomoTodos.find((t) => t.id === pomoRuntime.activeTodoId) ?? null
    : null;

  return (
    <div
      role="region"
      aria-label="베라 알람 전체화면 몰입 모드"
      data-fullscreen-mode={mode}
      data-fullscreen-theme={clockTheme}
      className={`fixed inset-0 z-40 h-dvh w-screen flex flex-col justify-between select-none overflow-x-hidden overflow-y-auto transition-colors duration-300 ${rootClass}`}
    >
      {/* 상단 초슬림 컨트롤 바 */}
      <header
        className={`sticky top-0 z-10 w-full px-3 sm:px-8 py-2.5 sm:py-3 border-b backdrop-blur-md flex flex-wrap items-center justify-between gap-2 shrink-0 ${barClass}`}
      >
        <div
          role="tablist"
          aria-label="전체화면 모드 전환"
          className={`inline-flex items-center gap-0.5 p-1 rounded-2xl border ${trackClass}`}
        >
          {MODE_OPTIONS.map((opt) => {
            const Icon = opt.icon;
            const active = mode === opt.key;
            return (
              <button
                key={opt.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onChangeMode(opt.key)}
                className={`h-8 px-2.5 sm:px-3.5 rounded-xl text-[11px] sm:text-xs font-black inline-flex items-center gap-1.5 transition-all cursor-pointer touch-manipulation ${
                  active
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : isOled
                      ? 'text-[#9BA3B4] hover:text-white'
                      : 'text-[#6C655B] hover:text-[#2D2A26]'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{opt.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <div
            role="group"
            aria-label="전체화면 배경 테마"
            className={`inline-flex items-center gap-0.5 p-1 rounded-xl border ${trackClass}`}
          >
            {THEME_OPTIONS.map((t) => {
              const active = clockTheme === t.key;
              return (
                <button
                  key={t.key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onSelectTheme(t.key)}
                  className={`h-7 px-2.5 rounded-lg text-[11px] font-bold transition-colors cursor-pointer touch-manipulation ${
                    active
                      ? isOled
                        ? 'bg-indigo-600 text-white'
                        : 'bg-white text-[#2D2A26] shadow-xs'
                      : isOled
                        ? 'text-[#9BA3B4] hover:text-white'
                        : 'text-[#6C655B] hover:text-[#2D2A26]'
                  }`}
                >
                  {t.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={onTestSound}
            aria-label="알람 소리 테스트"
            title="알람 소리 테스트"
            className={`h-9 px-2.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1 cursor-pointer touch-manipulation transition-colors ${surfaceCardClass} ${
              audioUnlocked ? 'text-emerald-600' : ''
            }`}
          >
            <Volume2 className="w-4 h-4" />
            <span className="hidden sm:inline">{audioUnlocked ? '소리 켜짐' : '소리 테스트'}</span>
          </button>

          <button
            type="button"
            onClick={onExit}
            className="h-9 px-3 sm:px-3.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black inline-flex items-center gap-1.5 cursor-pointer touch-manipulation shadow-xs"
          >
            <Minimize2 className="w-3.5 h-3.5" />
            <span>창 복귀</span>
            <span className="hidden sm:inline text-[10px] font-bold opacity-80">(ESC)</span>
          </button>
        </div>
      </header>

      {/* 중앙 초대형 몰입 스테이지 */}
      <main
        className={`my-auto flex flex-col items-center justify-center text-center px-4 py-6 sm:py-10 max-w-4xl mx-auto w-full gap-6 transition-transform duration-700 ${shiftClass}`}
      >
        {mode === 'alarm' && (
          <>
            <SvgAnalogClockDial
              nowMs={nowMs}
              sizeClass="w-36 h-36 sm:w-48 sm:h-48"
              accentColor={analogAccent}
              isDark={isOled}
            />
            <div className="space-y-2">
              <p className={`text-sm sm:text-base font-bold ${mutedTextClass}`}>
                {clockDigital.dateLabel}
              </p>
              <div className="flex items-baseline justify-center gap-2 sm:gap-4">
                <span className="text-6xl sm:text-8xl font-black tracking-tight tabular-nums leading-none">
                  {clockDigital.time12}
                </span>
                <span className={`text-2xl sm:text-3xl font-black ${accentTextClass}`}>
                  {clockDigital.ampm}
                </span>
              </div>
            </div>

            {nextScheduledAlarm ? (
              <div className={`w-full max-w-md rounded-3xl border p-4 sm:p-5 space-y-2.5 ${surfaceCardClass}`}>
                <div className="flex items-center justify-between gap-2 text-xs sm:text-sm font-black">
                  <span className="flex items-center gap-1.5 truncate">
                    <Bell className={`w-4 h-4 shrink-0 ${accentTextClass}`} />
                    <span className="truncate">
                      {pad2(nextScheduledAlarm.alarm.hour)}:{pad2(nextScheduledAlarm.alarm.minute)} ·{' '}
                      {nextScheduledAlarm.alarm.label}
                    </span>
                  </span>
                  <span className={`tabular-nums shrink-0 ${accentTextClass}`}>
                    {formatRemainingMs(nextRemainingMs)}
                  </span>
                </div>
                <SvgProgressBar
                  percent={nextProgressPct}
                  trackColor={strokeTrackColor}
                  fillColor={analogAccent}
                  heightClass="h-2"
                  label="다음 알람 카운트다운"
                />
              </div>
            ) : (
              <p className={`text-xs sm:text-sm font-bold ${mutedTextClass}`}>
                예정된 활성 알람이 없습니다. 창 복귀 후 새 알람을 추가해 보세요.
              </p>
            )}

            {activeAlarms.length > 0 && (
              <div className="flex flex-wrap items-center justify-center gap-2 max-w-2xl">
                {activeAlarms.map((item) => (
                  <span
                    key={item.id}
                    className={`px-3 py-1.5 rounded-full border text-xs font-bold tabular-nums ${surfaceCardClass}`}
                  >
                    {pad2(item.hour)}:{pad2(item.minute)} · {item.label}
                  </span>
                ))}
              </div>
            )}
          </>
        )}

        {mode === 'timer' && (
          <>
            {primaryTimer ? (
              <>
                <div className="space-y-1">
                  <span className={`text-xs font-black px-3 py-1 rounded-full border inline-flex items-center gap-1.5 ${surfaceCardClass}`}>
                    <Timer className={`w-3.5 h-3.5 ${accentTextClass}`} />
                    <span>{primaryTimer.label}</span>
                  </span>
                </div>

                <div className="relative w-56 h-56 sm:w-72 sm:h-72 flex items-center justify-center">
                  <SvgCircleProgress
                    percent={primaryTimerPct}
                    sizeClass="w-56 h-56 sm:w-72 sm:h-72"
                    strokeColor={primaryTimer.status === 'completed' ? '#10B981' : analogAccent}
                    trackColor={strokeTrackColor}
                  />
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-1">
                    <span className="text-4xl sm:text-6xl font-black tabular-nums tracking-tight leading-none">
                      {formatRemainingMs(primaryTimerRemainingMs)}
                    </span>
                    <span className={`text-xs font-bold ${mutedTextClass}`}>
                      {Math.round(primaryTimerPct)}% 완료
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => onToggleTimer(primaryTimer.id)}
                    className="h-12 px-7 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-black inline-flex items-center gap-2 cursor-pointer touch-manipulation shadow-md"
                  >
                    {primaryTimer.status === 'running' ? (
                      <>
                        <Pause className="w-4 h-4" />
                        <span>일시정지</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-4 h-4" />
                        <span>시작</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => onResetTimer(primaryTimer.id)}
                    aria-label="타이머 초기화"
                    className={`h-12 px-4 rounded-2xl border text-sm font-black inline-flex items-center gap-1.5 cursor-pointer touch-manipulation ${surfaceCardClass}`}
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>초기화</span>
                  </button>
                </div>
              </>
            ) : (
              <div className="space-y-3">
                <div className={`text-5xl sm:text-7xl font-black tabular-nums tracking-tight ${mutedTextClass}`}>
                  00:00
                </div>
                <p className={`text-sm font-bold ${mutedTextClass}`}>
                  진행 중인 타이머가 없습니다. 아래 1초 프리셋을 눌러 즉시 시작하세요.
                </p>
              </div>
            )}

            <div className="w-full max-w-xl grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2">
              {quickPresets.map((preset) => (
                <button
                  key={preset.key}
                  type="button"
                  onClick={() => void onStartPreset(preset)}
                  className={`p-3 rounded-2xl border hover:border-indigo-400 transition-colors cursor-pointer touch-manipulation flex flex-col items-center gap-1 ${surfaceCardClass}`}
                >
                  <span className="text-xs font-black truncate max-w-full">{preset.shortLabel}</span>
                  <span className={`text-[11px] font-bold ${accentTextClass}`}>{preset.badge}</span>
                </button>
              ))}
            </div>
          </>
        )}

        {mode === 'focus' && (
          <>
            <div className={`inline-flex items-center gap-1 p-1 rounded-2xl border ${trackClass}`}>
              {(['focus', 'short_break', 'long_break'] as const).map((ph) => {
                const active = pomoRuntime.phase === ph;
                const label = ph === 'focus' ? '집중' : ph === 'short_break' ? '짧은 휴식' : '장기 휴식';
                return (
                  <button
                    key={ph}
                    type="button"
                    onClick={() => onResetPomoPhase(ph)}
                    className={`h-8 px-3.5 rounded-xl text-xs font-black transition-colors cursor-pointer touch-manipulation ${
                      active
                        ? 'bg-indigo-600 text-white'
                        : isOled
                          ? 'text-[#9BA3B4] hover:text-white'
                          : 'text-[#6C655B] hover:text-[#2D2A26]'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>

            <div className="relative w-56 h-56 sm:w-72 sm:h-72 flex items-center justify-center">
              <SvgCircleProgress
                percent={pomoPct}
                sizeClass="w-56 h-56 sm:w-72 sm:h-72"
                strokeColor={pomoRuntime.phase === 'focus' ? analogAccent : '#10B981'}
                trackColor={strokeTrackColor}
              />
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-1">
                <span className={`text-xs font-extrabold ${accentTextClass}`}>{pomoPhaseLabel}</span>
                <span className="text-4xl sm:text-6xl font-black tabular-nums tracking-tight leading-none">
                  {formatRemainingMs(pomoRuntime.remainingMs)}
                </span>
                <span className={`text-xs font-bold ${mutedTextClass}`}>
                  완료 {pomoRuntime.completedFocusCycles}회 · {Math.round(pomoPct)}%
                </span>
              </div>
            </div>

            {activeTodo && (
              <p className={`text-sm sm:text-base font-bold px-4 py-1.5 rounded-full border max-w-md truncate ${surfaceCardClass}`}>
                집중 중: {activeTodo.text}
              </p>
            )}

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => void onTogglePomoRun()}
                className="h-12 px-7 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-black inline-flex items-center gap-2 cursor-pointer touch-manipulation shadow-md"
              >
                {pomoRuntime.status === 'running' ? (
                  <>
                    <Pause className="w-4 h-4" />
                    <span>일시정지</span>
                  </>
                ) : (
                  <>
                    <Play className="w-4 h-4" />
                    <span>{pomoRuntime.status === 'paused' ? '계속 집중하기' : '집중 시작'}</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => onResetPomoPhase()}
                aria-label="뽀모도로 세션 초기화"
                className={`h-12 px-4 rounded-2xl border text-sm font-black inline-flex items-center gap-1.5 cursor-pointer touch-manipulation ${surfaceCardClass}`}
              >
                <RotateCcw className="w-4 h-4" />
                <span>초기화</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-1.5 pt-1">
              <span className={`inline-flex items-center gap-1 text-xs font-bold mr-1 ${mutedTextClass}`}>
                <Headphones className="w-3.5 h-3.5" />
                <span>백색소음</span>
              </span>
              {NOISE_OPTIONS.map((opt) => {
                const selected = pomoConfig.whiteNoise === opt.key;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => void onSelectWhiteNoise(opt.key)}
                    className={`h-8 px-3 rounded-xl border text-xs font-bold cursor-pointer touch-manipulation transition-colors ${
                      selected
                        ? 'bg-indigo-600 text-white border-indigo-600'
                        : surfaceCardClass
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </>
        )}

        {mode === 'clock' && (
          <>
            <SvgAnalogClockDial
              nowMs={nowMs}
              sizeClass="w-40 h-40 sm:w-52 sm:h-52"
              accentColor={analogAccent}
              isDark={isOled}
            />
            <div className="space-y-2">
              <p className={`text-sm sm:text-lg font-bold ${mutedTextClass}`}>
                {clockDigital.dateLabel}
              </p>
              <div className="flex items-baseline justify-center gap-2 sm:gap-4">
                <span className="text-6xl sm:text-8xl lg:text-9xl font-black tracking-tight tabular-nums leading-none">
                  {clockDigital.time12}
                </span>
                <span className={`text-2xl sm:text-4xl font-black ${accentTextClass}`}>
                  {clockDigital.ampm}
                </span>
              </div>
            </div>
            <span className={`text-xs font-bold px-3.5 py-1.5 rounded-full border ${surfaceCardClass}`}>
              {nextScheduledAlarm
                ? `다음 알람: ${pad2(nextScheduledAlarm.alarm.hour)}:${pad2(nextScheduledAlarm.alarm.minute)} · ${nextScheduledAlarm.alarm.label}`
                : '번인 방지 1분 미세 이동 활성'}
            </span>
          </>
        )}
      </main>

      {/* 하단 최소 상태 바 */}
      <footer
        className={`w-full px-4 sm:px-8 py-2.5 border-t flex items-center justify-between gap-2 text-[11px] font-bold shrink-0 ${barClass} ${mutedTextClass}`}
      >
        <div className="flex items-center gap-1.5 min-w-0">
          <Bell className={`w-3.5 h-3.5 shrink-0 ${accentTextClass}`} />
          {nextScheduledAlarm ? (
            <span className="truncate">
              다음 알람 {pad2(nextScheduledAlarm.alarm.hour)}:{pad2(nextScheduledAlarm.alarm.minute)} ·{' '}
              {nextScheduledAlarm.alarm.label}
            </span>
          ) : (
            <span>예정된 다음 알람 없음</span>
          )}
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          {isWakeLocked && (
            <span className="inline-flex items-center gap-1 text-emerald-500">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" aria-hidden="true" />
              <span className="hidden sm:inline">화면 켜짐 유지</span>
            </span>
          )}
          <span>Vera Alarm Fullscreen</span>
        </div>
      </footer>
    </div>
  );
}
