import type {
  AlarmItem,
  FocusSessionRecord,
  PomodoroConfig,
  PomodoroTodoItem,
  PushSubscriptionMeta,
  TimerItem,
} from '../types/alarm.types';
import { createUid } from '../utils/sanitize';

export const ALARM_STORAGE_KEYS = {
  ALARMS: 'vera_alarm_items_v1',
  TIMERS: 'vera_alarm_timers_v1',
  POMO_CONFIG: 'vera_alarm_pomo_config_v1',
  POMO_TODOS: 'vera_alarm_pomo_todos_v1',
  FOCUS_HISTORY: 'vera_alarm_focus_history_v1',
  GUEST_TOKEN: 'vera_alarm_guest_token_v1',
  PUSH_META: 'vera_alarm_push_meta_v1',
  CLOCK_DARK_MODE: 'vera_alarm_clock_dark_v1',
} as const;

export const DEFAULT_POMODORO_CONFIG: PomodoroConfig = {
  focusMinutes: 25,
  shortBreakMinutes: 5,
  longBreakMinutes: 15,
  cyclesBeforeLongBreak: 4,
  whiteNoise: 'none',
  whiteNoiseVolume: 0.35,
  focusGuardEnabled: true,
};

function safeReadJson<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWriteJson<T>(key: string, value: T): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // quota 초과 등 무시
  }
}

export function loadAlarms(): AlarmItem[] {
  const list = safeReadJson<unknown>(ALARM_STORAGE_KEYS.ALARMS, []);
  return Array.isArray(list) ? (list as AlarmItem[]) : [];
}

export function saveAlarms(items: readonly AlarmItem[]): void {
  safeWriteJson(ALARM_STORAGE_KEYS.ALARMS, items);
}

export function loadTimers(): TimerItem[] {
  const list = safeReadJson<unknown>(ALARM_STORAGE_KEYS.TIMERS, []);
  return Array.isArray(list) ? (list as TimerItem[]) : [];
}

export function saveTimers(items: readonly TimerItem[]): void {
  safeWriteJson(ALARM_STORAGE_KEYS.TIMERS, items);
}

export function loadPomodoroConfig(): PomodoroConfig {
  const saved = safeReadJson<Partial<PomodoroConfig>>(ALARM_STORAGE_KEYS.POMO_CONFIG, {});
  return {
    focusMinutes:
      typeof saved.focusMinutes === 'number' && saved.focusMinutes >= 1 && saved.focusMinutes <= 120
        ? saved.focusMinutes
        : DEFAULT_POMODORO_CONFIG.focusMinutes,
    shortBreakMinutes:
      typeof saved.shortBreakMinutes === 'number' && saved.shortBreakMinutes >= 1 && saved.shortBreakMinutes <= 60
        ? saved.shortBreakMinutes
        : DEFAULT_POMODORO_CONFIG.shortBreakMinutes,
    longBreakMinutes:
      typeof saved.longBreakMinutes === 'number' && saved.longBreakMinutes >= 5 && saved.longBreakMinutes <= 90
        ? saved.longBreakMinutes
        : DEFAULT_POMODORO_CONFIG.longBreakMinutes,
    cyclesBeforeLongBreak:
      typeof saved.cyclesBeforeLongBreak === 'number' && saved.cyclesBeforeLongBreak >= 2 && saved.cyclesBeforeLongBreak <= 8
        ? saved.cyclesBeforeLongBreak
        : DEFAULT_POMODORO_CONFIG.cyclesBeforeLongBreak,
    whiteNoise: saved.whiteNoise || 'none',
    whiteNoiseVolume:
      typeof saved.whiteNoiseVolume === 'number' ? saved.whiteNoiseVolume : DEFAULT_POMODORO_CONFIG.whiteNoiseVolume,
    focusGuardEnabled:
      typeof saved.focusGuardEnabled === 'boolean'
        ? saved.focusGuardEnabled
        : DEFAULT_POMODORO_CONFIG.focusGuardEnabled,
  };
}

export function savePomodoroConfig(config: PomodoroConfig): void {
  safeWriteJson(ALARM_STORAGE_KEYS.POMO_CONFIG, config);
}

export function loadPomodoroTodos(): PomodoroTodoItem[] {
  const list = safeReadJson<unknown>(ALARM_STORAGE_KEYS.POMO_TODOS, []);
  return Array.isArray(list) ? (list as PomodoroTodoItem[]) : [];
}

export function savePomodoroTodos(items: readonly PomodoroTodoItem[]): void {
  safeWriteJson(ALARM_STORAGE_KEYS.POMO_TODOS, items);
}

export function loadFocusHistory(): FocusSessionRecord[] {
  const list = safeReadJson<unknown>(ALARM_STORAGE_KEYS.FOCUS_HISTORY, []);
  return Array.isArray(list) ? (list as FocusSessionRecord[]) : [];
}

export function saveFocusHistory(records: readonly FocusSessionRecord[]): void {
  safeWriteJson(ALARM_STORAGE_KEYS.FOCUS_HISTORY, records.slice(0, 500));
}

export function loadClockDarkMode(): boolean {
  return safeReadJson<boolean>(ALARM_STORAGE_KEYS.CLOCK_DARK_MODE, false);
}

export function saveClockDarkMode(isDark: boolean): void {
  safeWriteJson(ALARM_STORAGE_KEYS.CLOCK_DARK_MODE, Boolean(isDark));
}

export function loadPushMeta(): PushSubscriptionMeta | null {
  return safeReadJson<PushSubscriptionMeta | null>(ALARM_STORAGE_KEYS.PUSH_META, null);
}

export function savePushMeta(meta: PushSubscriptionMeta | null): void {
  safeWriteJson(ALARM_STORAGE_KEYS.PUSH_META, meta);
}

export function getOrCreateGuestToken(): string {
  if (typeof window === 'undefined') return 'ssr-guest';
  try {
    const existing = window.localStorage.getItem(ALARM_STORAGE_KEYS.GUEST_TOKEN);
    if (existing && existing.length >= 16) {
      return existing;
    }
    const created = `va-guest-${createUid()}`;
    window.localStorage.setItem(ALARM_STORAGE_KEYS.GUEST_TOKEN, created);
    return created;
  } catch {
    return `va-mem-${createUid()}`;
  }
}
