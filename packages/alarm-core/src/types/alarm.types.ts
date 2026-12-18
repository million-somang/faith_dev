export type AlarmTabKey = 'alarm' | 'timer' | 'focus' | 'clock' | 'howto' | 'faq';
export type AlarmMissionType = 'NONE' | 'MATH' | 'TYPE' | 'MEMORY';
export type BuiltinSoundId = 'chime_bright' | 'digital_high' | 'soft_bell' | 'local_audio';
export type WhiteNoiseType = 'none' | 'rain' | 'cafe' | 'white' | 'brown';
export type SurfaceRole = 'main' | 'popup' | 'standalone';

export interface AlarmItem {
  readonly id: string;
  label: string;
  hour: number;
  minute: number;
  repeatDays: readonly number[];
  timezone: string;
  enabled: boolean;
  soundId: BuiltinSoundId;
  localAudioId: string | null;
  fadeInSeconds: 0 | 15 | 30 | 60;
  volume: number;
  ttsEnabled: boolean;
  ttsMessage: string;
  missionType: AlarmMissionType;
  snoozeMinutes: 1 | 3 | 5 | 10;
  maxSnoozeCount: 0 | 1 | 2 | 3 | 5;
  snoozeUsedCount: number;
  wakeCheckMinutes: 0 | 3 | 5;
  serverScheduleId: number | null;
  lastTriggeredMinuteKey?: string | null;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface TimerItem {
  readonly id: string;
  label: string;
  presetKey: string | null;
  durationMs: number;
  remainingMs: number;
  status: 'idle' | 'running' | 'paused' | 'ringing' | 'completed';
  startedAtMs: number | null;
  endAtMs: number | null;
  soundId: BuiltinSoundId;
}

export interface PomodoroConfig {
  focusMinutes: number;
  shortBreakMinutes: number;
  longBreakMinutes: number;
  cyclesBeforeLongBreak: number;
  whiteNoise: WhiteNoiseType;
  whiteNoiseVolume: number;
  focusGuardEnabled: boolean;
}

export type PomodoroPhase = 'focus' | 'short_break' | 'long_break';

export interface PomodoroRuntime {
  phase: PomodoroPhase;
  status: 'idle' | 'running' | 'paused';
  completedFocusCycles: number;
  remainingMs: number;
  durationMs: number;
  endAtMs: number | null;
  activeTodoId: string | null;
  tabLeaveCount: number;
}

export interface PomodoroTodoItem {
  readonly id: string;
  text: string;
  completed: boolean;
  completedPomodoros: number;
  createdAtMs: number;
}

export interface FocusSessionRecord {
  readonly id: string;
  dateIso: string;
  phase: PomodoroPhase;
  durationMinutes: number;
  todoLabel: string | null;
  tabLeaveCount: number;
  completedAtMs: number;
}

export interface AlarmPresetDefinition {
  readonly key: string;
  readonly category: 'work' | 'life';
  readonly label: string;
  readonly shortLabel: string;
  readonly mode: 'timer' | 'alarm';
  readonly seconds?: number;
  readonly alarmTime?: string;
  readonly badge: string;
}

export interface AlarmPresetQuery {
  mode: 'alarm' | 'timer' | 'focus' | 'clock';
  preset?: string;
  sec?: number;
  time?: string;
  label?: string;
  autoStart?: boolean;
  ringId?: string;
  quick?: boolean;
  action?: 'snooze' | 'dismiss';
}

export interface AlarmSyncMessage {
  type: 'STATE_UPDATED' | 'RING_CLAIM' | 'RING_DISMISSED' | 'RING_SNOOZED';
  senderId: string;
  surface: SurfaceRole;
  alarmOrTimerId?: string;
  sentAtMs: number;
}

export interface LocalAudioTrackMeta {
  readonly id: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  createdAtMs: number;
}

export interface RingPayload {
  kind: 'alarm' | 'timer' | 'wake_check';
  id: string;
  label: string;
  soundId: BuiltinSoundId;
  localAudioId: string | null;
  fadeInSeconds: 0 | 15 | 30 | 60;
  volume: number;
  ttsEnabled: boolean;
  ttsMessage: string;
  missionType: AlarmMissionType;
  snoozeMinutes: 1 | 3 | 5 | 10;
  maxSnoozeCount: 0 | 1 | 2 | 3 | 5;
  snoozeUsedCount: number;
  wakeCheckMinutes: 0 | 3 | 5;
}

export interface SleepCycleSuggestion {
  readonly cycles: number;
  readonly label: string;
  readonly durationMinutes: number;
  readonly targetTimeLabel: string;
  readonly targetEpochMs: number;
  readonly isPowerNap: boolean;
}

export interface MathQuestion {
  readonly prompt: string;
  readonly answer: number;
}

export interface MathMissionChallenge {
  readonly kind: 'MATH';
  readonly questions: readonly MathQuestion[];
}

export interface TypeMissionChallenge {
  readonly kind: 'TYPE';
  readonly targetPhrase: string;
}

export interface MemoryMissionChallenge {
  readonly kind: 'MEMORY';
  readonly gridSize: 9;
  readonly sequence: readonly number[];
}

export type MissionChallenge =
  | MathMissionChallenge
  | TypeMissionChallenge
  | MemoryMissionChallenge;

export interface PushSubscriptionMeta {
  subscriptionId: number;
  endpoint: string;
  timezone: string;
  updatedAtMs: number;
}

export interface AlarmScheduleSyncPayload {
  subscriptionId: number;
  clientAlarmId: string;
  label: string;
  mode: 'ALARM' | 'TIMER' | 'WAKE_CHECK';
  triggerAtMs: number;
  localHhmm: string | null;
  repeatDays: number[];
  timezone: string;
  missionType: AlarmMissionType;
  ttsEnabled: boolean;
  isActive: boolean;
}
