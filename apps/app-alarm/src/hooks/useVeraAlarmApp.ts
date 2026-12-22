import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ALARM_STORAGE_KEYS,
  AlarmSoundEngine,
  AlarmSyncBus,
  DEFAULT_POMODORO_CONFIG,
  WhiteNoiseEngine,
  buildAlarmIcs,
  buildAlarmPresetUrl,
  buildFocusHistoryCsv,
  calculateWakeTimesFromNow,
  clampNumber,
  computeNextAlarmTriggerMs,
  createPrecisionTicker,
  createUid,
  downloadTextFile,
  findPresetByKey,
  formatClockDigital,
  formatRemainingMs,
  getLocalTimeParts,
  getOrCreateGuestToken,
  isIosSafari,
  isStandalonePwa,
  isWebPushSupported,
  listLocalAudioTracks,
  loadAlarms,
  loadFocusHistory,
  loadPomodoroConfig,
  loadPomodoroTodos,
  loadPushMeta,
  loadTimers,
  parseAlarmQuery,
  sanitizeText,
  saveAlarms,
  saveFocusHistory,
  saveLocalAudioTrack,
  savePomodoroConfig,
  savePomodoroTodos,
  saveTimers,
  scheduleWakeCheckPush,
  sendAlarmTestPush,
  speakAlarmBriefing,
  stopSpeaking,
  subscribeAlarmWebPush,
  syncScheduleToServer,
  ackAlarmSchedulePush,
  cancelServerSchedule,
  unsubscribeAlarmWebPush,
  deleteLocalAudioTrack,
  type AlarmItem,
  type AlarmMissionType,
  type AlarmPresetDefinition,
  type AlarmTabKey,
  type BuiltinSoundId,
  type FocusSessionRecord,
  type LocalAudioTrackMeta,
  type PomodoroConfig,
  type PomodoroPhase,
  type PomodoroRuntime,
  type PomodoroTodoItem,
  type PushSubscriptionMeta,
  type RingPayload,
  type SleepCycleSuggestion,
  type SurfaceRole,
  type TimerItem,
  type WhiteNoiseType,
} from '@faithportal/alarm-core';

const BASE_DOCUMENT_TITLE = '베라 알람 (Vera Alarm) | VeraNex';
const CLOCK_THEME_KEY = 'vera_alarm_clock_theme_v1';

export type ClockTheme = 'beige' | 'white' | 'oled';

function loadClockTheme(): ClockTheme {
  if (typeof window === 'undefined') return 'beige';
  try {
    const raw = window.localStorage.getItem(CLOCK_THEME_KEY);
    if (raw === 'white' || raw === 'oled' || raw === 'beige') return raw;
    return 'beige';
  } catch {
    return 'beige';
  }
}

function saveClockTheme(theme: ClockTheme): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CLOCK_THEME_KEY, theme);
  } catch {
    // ignore storage quota/private mode errors
  }
}

export interface NewAlarmDraft {
  label: string;
  hour: number;
  minute: number;
  repeatDays: number[];
  soundId: BuiltinSoundId;
  localAudioId: string | null;
  fadeInSeconds: 0 | 15 | 30 | 60;
  volume: number;
  ttsEnabled: boolean;
  ttsMessage: string;
  missionType: AlarmMissionType;
  snoozeMinutes: 1 | 3 | 5 | 10;
  maxSnoozeCount: 0 | 1 | 2 | 3 | 5;
  wakeCheckMinutes: 0 | 3 | 5;
}

export function useVeraAlarmApp(surface: SurfaceRole) {
  const [activeTab, setActiveTab] = useState<AlarmTabKey>('alarm');
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [timezone] = useState<string>(() => {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Seoul';
    } catch {
      return 'Asia/Seoul';
    }
  });

  const [alarms, setAlarms] = useState<AlarmItem[]>(() => loadAlarms());
  const [timers, setTimers] = useState<TimerItem[]>(() => loadTimers());
  const [pomoConfig, setPomoConfig] = useState<PomodoroConfig>(() => loadPomodoroConfig());
  const [pomoTodos, setPomoTodos] = useState<PomodoroTodoItem[]>(() => loadPomodoroTodos());
  const [focusHistory, setFocusHistory] = useState<FocusSessionRecord[]>(() => loadFocusHistory());
  const [localTracks, setLocalTracks] = useState<LocalAudioTrackMeta[]>([]);
  const [clockTheme, setClockTheme] = useState<ClockTheme>(() => loadClockTheme());
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [burnInIndex, setBurnInIndex] = useState<number>(0);

  const [pomoRuntime, setPomoRuntime] = useState<PomodoroRuntime>(() => {
    const cfg = loadPomodoroConfig();
    const durationMs = cfg.focusMinutes * 60_000;
    return {
      phase: 'focus',
      status: 'idle',
      completedFocusCycles: 0,
      remainingMs: durationMs,
      durationMs,
      endAtMs: null,
      activeTodoId: null,
      tabLeaveCount: 0,
    };
  });

  const [activeRing, setActiveRing] = useState<RingPayload | null>(null);
  const [pushMeta, setPushMeta] = useState<PushSubscriptionMeta | null>(() => loadPushMeta());
  const [pushBusy, setPushBusy] = useState<boolean>(false);
  const [audioUnlocked, setAudioUnlocked] = useState<boolean>(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const guestTokenRef = useRef<string>(getOrCreateGuestToken());
  const soundEngineRef = useRef<AlarmSoundEngine | null>(null);
  const noiseEngineRef = useRef<WhiteNoiseEngine | null>(null);
  const syncBusRef = useRef<AlarmSyncBus | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const snoozeTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());
  const wakeCheckTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());
  const ttsDelayTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const queryAppliedRef = useRef<boolean>(false);

  // Refs holding latest state for ticker/callbacks without re-creating workers
  const alarmsRef = useRef<AlarmItem[]>(alarms);
  const timersRef = useRef<TimerItem[]>(timers);
  const pomoConfigRef = useRef<PomodoroConfig>(pomoConfig);
  const pomoRuntimeRef = useRef<PomodoroRuntime>(pomoRuntime);
  const pomoTodosRef = useRef<PomodoroTodoItem[]>(pomoTodos);
  const activeRingRef = useRef<RingPayload | null>(activeRing);
  const pushMetaRef = useRef<PushSubscriptionMeta | null>(pushMeta);

  alarmsRef.current = alarms;
  timersRef.current = timers;
  pomoConfigRef.current = pomoConfig;
  pomoRuntimeRef.current = pomoRuntime;
  pomoTodosRef.current = pomoTodos;
  activeRingRef.current = activeRing;
  pushMetaRef.current = pushMeta;

  const showToast = useCallback((message: string) => {
    setToastMsg(message);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setToastMsg(null);
      toastTimerRef.current = null;
    }, 3200);
  }, []);

  const triggerRing = useCallback(
    async (payload: RingPayload) => {
      if (activeRingRef.current?.id === payload.id) return;
      const bus = syncBusRef.current;
      if (bus) {
        const won = await bus.claimRing(payload.id);
        if (!won) return;
      }

      setActiveRing(payload);
      activeRingRef.current = payload;

      const engine = soundEngineRef.current;
      if (engine) {
        await engine.startRinging({
          soundId: payload.soundId,
          localAudioId: payload.localAudioId,
          volume: payload.volume,
          fadeInSeconds: payload.fadeInSeconds,
        });
      }

      if (payload.ttsEnabled && payload.ttsMessage) {
        if (ttsDelayTimerRef.current) clearTimeout(ttsDelayTimerRef.current);
        ttsDelayTimerRef.current = setTimeout(() => {
          speakAlarmBriefing(payload.ttsMessage);
          ttsDelayTimerRef.current = null;
        }, 1800);
      }
    },
    []
  );

  // Sync alarms/timers/todos reload when BroadcastChannel notifies
  const reloadFromStorage = useCallback(() => {
    setAlarms(loadAlarms());
    setTimers(loadTimers());
    setPomoTodos(loadPomodoroTodos());
    setFocusHistory(loadFocusHistory());
    setPushMeta(loadPushMeta());
  }, []);

  // Initialize engines, ticker, BroadcastChannel, SW navigation listener, cleanup
  useEffect(() => {
    const soundEngine = new AlarmSoundEngine();
    const noiseEngine = new WhiteNoiseEngine();
    soundEngineRef.current = soundEngine;
    noiseEngineRef.current = noiseEngine;

    const bus = new AlarmSyncBus(surface, {
      onStateUpdated: () => reloadFromStorage(),
      onRingDismissed: (id) => {
        if (!id || activeRingRef.current?.id === id) {
          soundEngine.stopRinging();
          stopSpeaking();
          setActiveRing(null);
          activeRingRef.current = null;
        }
      },
      onRingSnoozed: (id) => {
        if (!id || activeRingRef.current?.id === id) {
          soundEngine.stopRinging();
          stopSpeaking();
          setActiveRing(null);
          activeRingRef.current = null;
        }
      },
    });
    syncBusRef.current = bus;

    void listLocalAudioTracks().then(setLocalTracks);

    const ticker = createPrecisionTicker((tickNowMs) => {
      setNowMs(tickNowMs);

      // 1. Check active alarms on minute boundary
      const parts = getLocalTimeParts(new Date(tickNowMs), timezone);
      const currentAlarms = alarmsRef.current;
      let alarmsDirty = false;
      const updatedAlarms = currentAlarms.map((alarm) => {
        if (!alarm.enabled) return alarm;
        const matchesTime = alarm.hour === parts.hour && alarm.minute === parts.minute;
        const matchesDay =
          alarm.repeatDays.length === 0 || alarm.repeatDays.includes(parts.weekday);
        if (!matchesTime || !matchesDay) return alarm;
        if (alarm.lastTriggeredMinuteKey === parts.minuteKey) return alarm;

        alarmsDirty = true;
        const nextAlarm: AlarmItem = {
          ...alarm,
          lastTriggeredMinuteKey: parts.minuteKey,
          enabled: alarm.repeatDays.length === 0 ? false : alarm.enabled,
          snoozeUsedCount: 0,
          updatedAtMs: tickNowMs,
        };

        void triggerRing({
          kind: 'alarm',
          id: alarm.id,
          label: alarm.label,
          soundId: alarm.soundId,
          localAudioId: alarm.localAudioId,
          fadeInSeconds: alarm.fadeInSeconds,
          volume: alarm.volume,
          ttsEnabled: alarm.ttsEnabled,
          ttsMessage: alarm.ttsMessage || `${alarm.label} 알람 시각입니다.`,
          missionType: alarm.missionType,
          snoozeMinutes: alarm.snoozeMinutes,
          maxSnoozeCount: alarm.maxSnoozeCount,
          snoozeUsedCount: 0,
          wakeCheckMinutes: alarm.wakeCheckMinutes,
        });

        return nextAlarm;
      });

      if (alarmsDirty) {
        saveAlarms(updatedAlarms);
        setAlarms(updatedAlarms);
        bus.broadcastStateUpdated();
      }

      // 2. Check running timers
      const currentTimers = timersRef.current;
      let timersDirty = false;
      const updatedTimers = currentTimers.map((t) => {
        if (t.status !== 'running' || t.endAtMs === null) return t;
        const rem = Math.max(0, t.endAtMs - tickNowMs);
        if (rem <= 0) {
          timersDirty = true;
          void triggerRing({
            kind: 'timer',
            id: t.id,
            label: t.label,
            soundId: t.soundId,
            localAudioId: null,
            fadeInSeconds: 0,
            volume: 0.85,
            ttsEnabled: false,
            ttsMessage: '',
            missionType: 'NONE',
            snoozeMinutes: 1,
            maxSnoozeCount: 0,
            snoozeUsedCount: 0,
            wakeCheckMinutes: 0,
          });
          return {
            ...t,
            remainingMs: 0,
            status: 'completed' as const,
            endAtMs: null,
          };
        }
        return {
          ...t,
          remainingMs: rem,
        };
      });

      if (timersDirty) {
        saveTimers(updatedTimers);
        setTimers(updatedTimers);
        bus.broadcastStateUpdated();
      } else if (currentTimers.some((t) => t.status === 'running')) {
        setTimers(updatedTimers);
      }

      // 3. Check running Pomodoro
      const rt = pomoRuntimeRef.current;
      if (rt.status === 'running' && rt.endAtMs !== null) {
        const rem = Math.max(0, rt.endAtMs - tickNowMs);
        if (rem <= 0) {
          const cfg = pomoConfigRef.current;
          const activeTodo = pomoTodosRef.current.find((td) => td.id === rt.activeTodoId) || null;
          const completedCycles =
            rt.phase === 'focus' ? rt.completedFocusCycles + 1 : rt.completedFocusCycles;

          // Record history cleanly (zero mock)
          const record: FocusSessionRecord = {
            id: createUid(),
            dateIso: parts.dateIso,
            phase: rt.phase,
            durationMinutes: Math.round(rt.durationMs / 60_000),
            todoLabel: activeTodo ? activeTodo.text : null,
            tabLeaveCount: rt.tabLeaveCount,
            completedAtMs: tickNowMs,
          };
          const nextHist = [record, ...loadFocusHistory()];
          saveFocusHistory(nextHist);
          setFocusHistory(nextHist);

          if (rt.phase === 'focus' && activeTodo) {
            const nextTodos = pomoTodosRef.current.map((td) =>
              td.id === activeTodo.id
                ? { ...td, completedPomodoros: td.completedPomodoros + 1 }
                : td
            );
            savePomodoroTodos(nextTodos);
            setPomoTodos(nextTodos);
          }

          if (rt.phase === 'focus') {
            noiseEngine.stopWithFadeOut(2);
          }

          // Determine next phase
          let nextPhase: PomodoroPhase = 'focus';
          let nextMinutes = cfg.focusMinutes;
          if (rt.phase === 'focus') {
            const isLong = completedCycles % cfg.cyclesBeforeLongBreak === 0;
            nextPhase = isLong ? 'long_break' : 'short_break';
            nextMinutes = isLong ? cfg.longBreakMinutes : cfg.shortBreakMinutes;
          }

          const nextDuration = nextMinutes * 60_000;
          setPomoRuntime({
            phase: nextPhase,
            status: 'idle',
            completedFocusCycles: completedCycles,
            remainingMs: nextDuration,
            durationMs: nextDuration,
            endAtMs: null,
            activeTodoId: rt.activeTodoId,
            tabLeaveCount: 0,
          });

          void triggerRing({
            kind: 'timer',
            id: `pomo-${tickNowMs}`,
            label: rt.phase === 'focus' ? '뽀모도로 집중 완료! 잠시 휴식하세요' : '휴식 종료! 다음 집중을 시작하세요',
            soundId: 'chime_bright',
            localAudioId: null,
            fadeInSeconds: 0,
            volume: 0.75,
            ttsEnabled: false,
            ttsMessage: '',
            missionType: 'NONE',
            snoozeMinutes: 1,
            maxSnoozeCount: 0,
            snoozeUsedCount: 0,
            wakeCheckMinutes: 0,
          });
        } else {
          setPomoRuntime((prev) => ({ ...prev, remainingMs: rem }));
        }
      }
    }, 250);

    ticker.start();

    const swMessageHandler = (
      event: MessageEvent<{
        type?: string;
        url?: string;
        clientAlarmId?: string | null;
        scheduleId?: number | null;
        mode?: string | null;
      }>
    ) => {
      if (event.data?.type === 'VERA_ALARM_PUSH_RING') {
        let ringId =
          typeof event.data.clientAlarmId === 'string' && event.data.clientAlarmId.trim()
            ? event.data.clientAlarmId.trim()
            : null;
        if (!ringId && event.data.url) {
          const qIndex = event.data.url.indexOf('?');
          if (qIndex >= 0) {
            const parsed = parseAlarmQuery(event.data.url.slice(qIndex));
            if (parsed?.ringId) ringId = parsed.ringId;
          }
        }
        if (!ringId && event.data.mode === 'WAKE_CHECK') {
          ringId = `wake-check-${event.data.scheduleId ?? Date.now()}`;
        }
        if (!ringId) return;

        const targetAlarm = alarmsRef.current.find((a) => a.id === ringId);
        if (targetAlarm) {
          const now = Date.now();
          const parts = getLocalTimeParts(new Date(now), targetAlarm.timezone || timezone);
          if (targetAlarm.lastTriggeredMinuteKey === parts.minuteKey) return;

          const nextAlarms = alarmsRef.current.map((a) =>
            a.id === targetAlarm.id
              ? {
                  ...a,
                  lastTriggeredMinuteKey: parts.minuteKey,
                  enabled: a.repeatDays.length === 0 ? false : a.enabled,
                  snoozeUsedCount: 0,
                  updatedAtMs: now,
                }
              : a
          );
          alarmsRef.current = nextAlarms;
          saveAlarms(nextAlarms);
          setAlarms(nextAlarms);
          bus.broadcastStateUpdated();

          void triggerRing({
            kind: 'alarm',
            id: targetAlarm.id,
            label: targetAlarm.label,
            soundId: targetAlarm.soundId,
            localAudioId: targetAlarm.localAudioId,
            fadeInSeconds: targetAlarm.fadeInSeconds,
            volume: targetAlarm.volume,
            ttsEnabled: targetAlarm.ttsEnabled,
            ttsMessage: targetAlarm.ttsMessage || `${targetAlarm.label} 알람 시각입니다.`,
            missionType: targetAlarm.missionType,
            snoozeMinutes: targetAlarm.snoozeMinutes,
            maxSnoozeCount: targetAlarm.maxSnoozeCount,
            snoozeUsedCount: 0,
            wakeCheckMinutes: targetAlarm.wakeCheckMinutes,
          });
          return;
        }

        void triggerRing({
          kind: event.data.mode === 'WAKE_CHECK' ? 'wake_check' : 'alarm',
          id: ringId,
          label: event.data.mode === 'WAKE_CHECK' ? '기상 재확인 알림' : '예약 알람',
          soundId: 'chime_bright',
          localAudioId: null,
          fadeInSeconds: 0,
          volume: 0.85,
          ttsEnabled: false,
          ttsMessage: '',
          missionType: 'NONE',
          snoozeMinutes: 5,
          maxSnoozeCount: 3,
          snoozeUsedCount: 0,
          wakeCheckMinutes: 0,
        });
        return;
      }

      if (event.data?.type === 'VERA_NOTIFICATION_NAVIGATE' && event.data.url) {
        const qIndex = event.data.url.indexOf('?');
        if (qIndex >= 0) {
          const parsed = parseAlarmQuery(event.data.url.slice(qIndex));
          if (parsed?.ringId) {
            const targetAlarm = alarmsRef.current.find((a) => a.id === parsed.ringId);
            if (parsed.action === 'snooze') {
              void ackAlarmSchedulePush(guestTokenRef.current, parsed.ringId).catch(() => {});
              if (activeRingRef.current?.id === parsed.ringId) {
                soundEngine.stopRinging();
                stopSpeaking();
                setActiveRing(null);
                activeRingRef.current = null;
              }
              if (targetAlarm) {
                const snoozeMs = targetAlarm.snoozeMinutes * 60_000;
                const existing = snoozeTimersRef.current.get(targetAlarm.id);
                if (existing) clearTimeout(existing);
                const handle = setTimeout(() => {
                  snoozeTimersRef.current.delete(targetAlarm.id);
                  void triggerRing({
                    kind: 'alarm',
                    id: targetAlarm.id,
                    label: targetAlarm.label,
                    soundId: targetAlarm.soundId,
                    localAudioId: targetAlarm.localAudioId,
                    fadeInSeconds: targetAlarm.fadeInSeconds,
                    volume: targetAlarm.volume,
                    ttsEnabled: targetAlarm.ttsEnabled,
                    ttsMessage: targetAlarm.ttsMessage || `${targetAlarm.label} 알람 시각입니다.`,
                    missionType: targetAlarm.missionType,
                    snoozeMinutes: targetAlarm.snoozeMinutes,
                    maxSnoozeCount: targetAlarm.maxSnoozeCount,
                    snoozeUsedCount: 1,
                    wakeCheckMinutes: targetAlarm.wakeCheckMinutes,
                  });
                }, snoozeMs);
                snoozeTimersRef.current.set(targetAlarm.id, handle);
                showToast(`${targetAlarm.label} 알람이 ${targetAlarm.snoozeMinutes}분 뒤 다시 울립니다.`);
              }
              return;
            }

            void triggerRing({
              kind: targetAlarm ? 'alarm' : 'wake_check',
              id: targetAlarm?.id || parsed.ringId,
              label: targetAlarm?.label || parsed.label || '예약 알림 확인',
              soundId: targetAlarm?.soundId || 'chime_bright',
              localAudioId: targetAlarm?.localAudioId || null,
              fadeInSeconds: targetAlarm?.fadeInSeconds || 0,
              volume: targetAlarm?.volume ?? 0.85,
              ttsEnabled: Boolean(targetAlarm?.ttsEnabled),
              ttsMessage: targetAlarm?.ttsMessage || '',
              missionType: targetAlarm?.missionType || 'NONE',
              snoozeMinutes: targetAlarm?.snoozeMinutes || 5,
              maxSnoozeCount: targetAlarm?.maxSnoozeCount || 3,
              snoozeUsedCount: 0,
              wakeCheckMinutes: targetAlarm?.wakeCheckMinutes || 0,
            });
          }
        }
      }
    };

    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('message', swMessageHandler);
    }

    const snoozeMap = snoozeTimersRef.current;
    const wakeMap = wakeCheckTimersRef.current;

    return () => {
      ticker.dispose();
      soundEngine.dispose();
      noiseEngine.dispose();
      bus.dispose();
      stopSpeaking();
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      if (ttsDelayTimerRef.current) clearTimeout(ttsDelayTimerRef.current);
      snoozeMap.forEach((t) => clearTimeout(t));
      snoozeMap.clear();
      wakeMap.forEach((t) => clearTimeout(t));
      wakeMap.clear();
      if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
        navigator.serviceWorker.removeEventListener('message', swMessageHandler);
      }
    };
  }, [reloadFromStorage, showToast, surface, timezone, triggerRing]);

  // Burn-in 1-minute shift interval for Desk Clock tab
  useEffect(() => {
    const timer = setInterval(() => {
      setBurnInIndex((prev) => (prev + 1) % 9);
    }, 60_000);
    return () => clearInterval(timer);
  }, []);

  // Fullscreen change listener
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const handleFs = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', handleFs);
    return () => document.removeEventListener('fullscreenchange', handleFs);
  }, []);

  // Focus Guard (visibilitychange) + 탭 복귀 시 최근 3분 이내 누락 알람 캐치업
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const handleVisibility = () => {
      const rt = pomoRuntimeRef.current;
      const cfg = pomoConfigRef.current;
      if (document.hidden && rt.status === 'running' && rt.phase === 'focus' && cfg.focusGuardEnabled) {
        setPomoRuntime((prev) => ({ ...prev, tabLeaveCount: prev.tabLeaveCount + 1 }));
        document.title = '⚠️ 집중 세션 이탈! 돌아오세요 - 베라 알람';
        return;
      }

      if (!document.hidden) {
        const now = Date.now();
        const windowStartMs = now - 180_000;
        let dirty = false;
        const nextAlarms = alarmsRef.current.map((alarm) => {
          if (!alarm.enabled) return alarm;
          const tz = alarm.timezone || timezone;
          const candidateTriggerMs = computeNextAlarmTriggerMs(
            alarm.hour,
            alarm.minute,
            alarm.repeatDays,
            tz,
            windowStartMs
          );
          if (candidateTriggerMs < windowStartMs || candidateTriggerMs > now) return alarm;
          if (alarm.updatedAtMs > candidateTriggerMs) return alarm;

          const candidateParts = getLocalTimeParts(new Date(candidateTriggerMs), tz);
          if (alarm.lastTriggeredMinuteKey === candidateParts.minuteKey) return alarm;

          dirty = true;
          void triggerRing({
            kind: 'alarm',
            id: alarm.id,
            label: alarm.label,
            soundId: alarm.soundId,
            localAudioId: alarm.localAudioId,
            fadeInSeconds: alarm.fadeInSeconds,
            volume: alarm.volume,
            ttsEnabled: alarm.ttsEnabled,
            ttsMessage: alarm.ttsMessage || `${alarm.label} 알람 시각입니다.`,
            missionType: alarm.missionType,
            snoozeMinutes: alarm.snoozeMinutes,
            maxSnoozeCount: alarm.maxSnoozeCount,
            snoozeUsedCount: 0,
            wakeCheckMinutes: alarm.wakeCheckMinutes,
          });

          return {
            ...alarm,
            lastTriggeredMinuteKey: candidateParts.minuteKey,
            enabled: alarm.repeatDays.length === 0 ? false : alarm.enabled,
            snoozeUsedCount: 0,
            updatedAtMs: now,
          };
        });

        if (dirty) {
          alarmsRef.current = nextAlarms;
          saveAlarms(nextAlarms);
          setAlarms(nextAlarms);
          syncBusRef.current?.broadcastStateUpdated();
        }
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [timezone, triggerRing]);

  // Browser tab title live synchronization
  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (activeRing) {
      document.title = `🔔 [울림] ${activeRing.label} - 베라 알람`;
      return;
    }
    const runningTimer = timers.find((t) => t.status === 'running');
    if (runningTimer) {
      document.title = `[${formatRemainingMs(runningTimer.remainingMs)}] ${runningTimer.label} - 베라 알람`;
      return;
    }
    if (pomoRuntime.status === 'running') {
      const tag = pomoRuntime.phase === 'focus' ? '집중' : '휴식';
      document.title = `[${formatRemainingMs(pomoRuntime.remainingMs)}] ${tag} - 베라 알람`;
      return;
    }
    document.title = BASE_DOCUMENT_TITLE;
  }, [activeRing, timers, pomoRuntime]);

  // Apply initial URL query preset (?preset= / ?mode=timer&sec= / ?ring=) once
  useEffect(() => {
    if (queryAppliedRef.current || typeof window === 'undefined') return;
    queryAppliedRef.current = true;

    const query = parseAlarmQuery(window.location.search);
    if (!query) return;

    if (query.ringId) {
      const found = alarmsRef.current.find((a) => a.id === query.ringId);
      if (query.action === 'snooze') {
        void ackAlarmSchedulePush(guestTokenRef.current, query.ringId).catch(() => {});
        if (found) {
          const snoozeMs = found.snoozeMinutes * 60_000;
          const existing = snoozeTimersRef.current.get(found.id);
          if (existing) clearTimeout(existing);
          const handle = setTimeout(() => {
            snoozeTimersRef.current.delete(found.id);
            void triggerRing({
              kind: 'alarm',
              id: found.id,
              label: found.label,
              soundId: found.soundId,
              localAudioId: found.localAudioId,
              fadeInSeconds: found.fadeInSeconds,
              volume: found.volume,
              ttsEnabled: found.ttsEnabled,
              ttsMessage: found.ttsMessage || `${found.label} 알람 시각입니다.`,
              missionType: found.missionType,
              snoozeMinutes: found.snoozeMinutes,
              maxSnoozeCount: found.maxSnoozeCount,
              snoozeUsedCount: 1,
              wakeCheckMinutes: found.wakeCheckMinutes,
            });
          }, snoozeMs);
          snoozeTimersRef.current.set(found.id, handle);
          showToast(`${found.label} 알람이 ${found.snoozeMinutes}분 뒤 다시 울립니다.`);
        }
        return;
      }

      void triggerRing({
        kind: 'alarm',
        id: found?.id || query.ringId,
        label: found?.label || query.label || '예약 알람',
        soundId: found?.soundId || 'chime_bright',
        localAudioId: found?.localAudioId || null,
        fadeInSeconds: found?.fadeInSeconds || 0,
        volume: found?.volume ?? 0.85,
        ttsEnabled: Boolean(found?.ttsEnabled),
        ttsMessage: found?.ttsMessage || '',
        missionType: found?.missionType || 'NONE',
        snoozeMinutes: found?.snoozeMinutes || 5,
        maxSnoozeCount: found?.maxSnoozeCount || 3,
        snoozeUsedCount: 0,
        wakeCheckMinutes: found?.wakeCheckMinutes || 0,
      });
      return;
    }

    setActiveTab(query.mode);

    if (query.mode === 'timer' && typeof query.sec === 'number') {
      const durationMs = query.sec * 1000;
      const now = Date.now();
      const created: TimerItem = {
        id: createUid(),
        label: query.label || `${Math.round(query.sec / 60)}분 타이머`,
        presetKey: query.preset || null,
        durationMs,
        remainingMs: durationMs,
        status: query.autoStart ? 'running' : 'idle',
        startedAtMs: query.autoStart ? now : null,
        endAtMs: query.autoStart ? now + durationMs : null,
        soundId: 'chime_bright',
      };
      const nextTimers = [created, ...loadTimers()];
      saveTimers(nextTimers);
      setTimers(nextTimers);
      showToast(`프리셋 적용: ${created.label}`);
    } else if (query.mode === 'alarm' && query.time) {
      const [hStr, mStr] = query.time.split(':');
      const hour = Number(hStr);
      const minute = Number(mStr);
      if (Number.isInteger(hour) && Number.isInteger(minute)) {
        const now = Date.now();
        const created: AlarmItem = {
          id: createUid(),
          label: query.label || `${query.time} 알람`,
          hour,
          minute,
          repeatDays: [],
          timezone,
          enabled: true,
          soundId: 'chime_bright',
          localAudioId: null,
          fadeInSeconds: 15,
          volume: 0.85,
          ttsEnabled: false,
          ttsMessage: '',
          missionType: 'NONE',
          snoozeMinutes: 5,
          maxSnoozeCount: 3,
          snoozeUsedCount: 0,
          wakeCheckMinutes: 0,
          serverScheduleId: null,
          createdAtMs: now,
          updatedAtMs: now,
        };
        const nextAlarms = [created, ...loadAlarms()];
        saveAlarms(nextAlarms);
        setAlarms(nextAlarms);
        showToast(`알람 등록됨: ${created.label} (${query.time})`);
      }
    }
  }, [showToast, timezone, triggerRing]);

  // Actions
  const testAudioAndUnlock = useCallback(
    async (soundId: BuiltinSoundId = 'chime_bright') => {
      const ok = await soundEngineRef.current?.unlockAndTest(soundId, 0.8);
      if (ok) {
        setAudioUnlocked(true);
        showToast('브라우저 오디오 재생 권한이 해제되었으며 테스트음을 재생했습니다.');
      } else {
        showToast('브라우저 오디오 재생을 시작할 수 없습니다. 음량 설정을 확인하세요.');
      }
      return Boolean(ok);
    },
    [showToast]
  );

  const syncAlarmToServerIfSubscribed = useCallback(
    async (alarm: AlarmItem): Promise<number | null> => {
      const meta = pushMetaRef.current;
      if (!meta) return null;

      try {
        if (!alarm.enabled) {
          if (alarm.serverScheduleId) {
            await cancelServerSchedule(guestTokenRef.current, alarm.serverScheduleId);
          }
          return null;
        }
        const triggerAtMs = computeNextAlarmTriggerMs(alarm.hour, alarm.minute, alarm.repeatDays, alarm.timezone);
        const localHhmm = `${String(alarm.hour).padStart(2, '0')}:${String(alarm.minute).padStart(2, '0')}`;
        const scheduleId = await syncScheduleToServer(guestTokenRef.current, {
          subscriptionId: meta.subscriptionId,
          clientAlarmId: alarm.id,
          label: alarm.label,
          mode: 'ALARM',
          triggerAtMs,
          localHhmm,
          repeatDays: [...alarm.repeatDays],
          timezone: alarm.timezone,
          missionType: alarm.missionType,
          ttsEnabled: alarm.ttsEnabled,
          isActive: alarm.enabled,
        });
        return scheduleId;
      } catch (err) {
        showToast(
          err instanceof Error
            ? `서버 푸시 동기화 실패: ${err.message}`
            : '서버 알람 스케줄 동기화에 실패했습니다.'
        );
        return null;
      }
    },
    [showToast]
  );

  // 마운트 시 푸시 구독 상태라면 serverScheduleId가 없는 활성 알람을 순차 자동 재동기화한다.
  useEffect(() => {
    if (!pushMetaRef.current) return;
    const unsynced = alarmsRef.current.filter((a) => a.enabled && a.serverScheduleId === null);
    if (unsynced.length === 0) return;

    let cancelled = false;
    void (async () => {
      const syncedMap = new Map<string, number>();
      for (const alarm of unsynced) {
        if (cancelled) return;
        const scheduleId = await syncAlarmToServerIfSubscribed(alarm);
        if (cancelled) return;
        if (scheduleId !== null) {
          syncedMap.set(alarm.id, scheduleId);
        }
      }
      if (syncedMap.size === 0 || cancelled) return;
      const nextAlarms = alarmsRef.current.map((a) => {
        const mappedId = syncedMap.get(a.id);
        return mappedId !== undefined ? { ...a, serverScheduleId: mappedId } : a;
      });
      alarmsRef.current = nextAlarms;
      saveAlarms(nextAlarms);
      setAlarms(nextAlarms);
      syncBusRef.current?.broadcastStateUpdated();
    })();

    return () => {
      cancelled = true;
    };
  }, [syncAlarmToServerIfSubscribed]);

  const addAlarm = useCallback(
    async (draft: NewAlarmDraft) => {
      await soundEngineRef.current?.unlockAndTest('soft_bell', 0.1).catch(() => {});
      setAudioUnlocked(true);
      const now = Date.now();
      const item: AlarmItem = {
        id: createUid(),
        label: sanitizeText(draft.label || '새 알람', 80) || '새 알람',
        hour: clampNumber(Math.floor(draft.hour), 0, 23),
        minute: clampNumber(Math.floor(draft.minute), 0, 59),
        repeatDays: [...new Set(draft.repeatDays)].filter((d) => d >= 0 && d <= 6).sort((a, b) => a - b),
        timezone,
        enabled: true,
        soundId: draft.soundId,
        localAudioId: draft.localAudioId,
        fadeInSeconds: draft.fadeInSeconds,
        volume: clampNumber(draft.volume, 0.1, 1),
        ttsEnabled: draft.ttsEnabled,
        ttsMessage: sanitizeText(draft.ttsMessage || '', 140),
        missionType: draft.missionType,
        snoozeMinutes: draft.snoozeMinutes,
        maxSnoozeCount: draft.maxSnoozeCount,
        snoozeUsedCount: 0,
        wakeCheckMinutes: draft.wakeCheckMinutes,
        serverScheduleId: null,
        createdAtMs: now,
        updatedAtMs: now,
      };

      const serverScheduleId = await syncAlarmToServerIfSubscribed(item);
      const savedItem = serverScheduleId !== null ? { ...item, serverScheduleId } : item;
      const next = [savedItem, ...alarmsRef.current];
      alarmsRef.current = next;
      saveAlarms(next);
      setAlarms(next);
      syncBusRef.current?.broadcastStateUpdated();
      if (!pushMetaRef.current || savedItem.serverScheduleId !== null) {
        showToast(`알람이 저장되었습니다 (${String(savedItem.hour).padStart(2, '0')}:${String(savedItem.minute).padStart(2, '0')})`);
      }
      return savedItem;
    },
    [showToast, syncAlarmToServerIfSubscribed, timezone]
  );

  const updateAlarm = useCallback(
    async (id: string, draft: NewAlarmDraft): Promise<AlarmItem | null> => {
      const target = alarmsRef.current.find((a) => a.id === id);
      if (!target) return null;

      const now = Date.now();
      const updatedCandidate: AlarmItem = {
        ...target,
        label: sanitizeText(draft.label || '새 알람', 80) || '새 알람',
        hour: clampNumber(Math.floor(draft.hour), 0, 23),
        minute: clampNumber(Math.floor(draft.minute), 0, 59),
        repeatDays: [...new Set(draft.repeatDays)].filter((d) => d >= 0 && d <= 6).sort((a, b) => a - b),
        soundId: draft.soundId,
        localAudioId: draft.localAudioId,
        fadeInSeconds: draft.fadeInSeconds,
        volume: clampNumber(draft.volume, 0.1, 1),
        ttsEnabled: draft.ttsEnabled,
        ttsMessage: sanitizeText(draft.ttsMessage || '', 140),
        missionType: draft.missionType,
        snoozeMinutes: draft.snoozeMinutes,
        maxSnoozeCount: draft.maxSnoozeCount,
        snoozeUsedCount: 0,
        wakeCheckMinutes: draft.wakeCheckMinutes,
        lastTriggeredMinuteKey: null,
        updatedAtMs: now,
      };

      const nextScheduleId = await syncAlarmToServerIfSubscribed(updatedCandidate);
      const finalAlarm: AlarmItem = {
        ...updatedCandidate,
        serverScheduleId: nextScheduleId,
      };

      const next = alarmsRef.current.map((a) => (a.id === id ? finalAlarm : a));
      alarmsRef.current = next;
      saveAlarms(next);
      setAlarms(next);
      syncBusRef.current?.broadcastStateUpdated();

      if (!pushMetaRef.current || !finalAlarm.enabled || finalAlarm.serverScheduleId !== null) {
        showToast(
          `알람이 수정되었습니다 (${String(finalAlarm.hour).padStart(2, '0')}:${String(finalAlarm.minute).padStart(2, '0')})`
        );
      }
      return finalAlarm;
    },
    [showToast, syncAlarmToServerIfSubscribed]
  );

  const toggleAlarm = useCallback(
    async (id: string) => {
      const target = alarmsRef.current.find((a) => a.id === id);
      if (!target) return;
      const toggled: AlarmItem = {
        ...target,
        enabled: !target.enabled,
        lastTriggeredMinuteKey: null,
        updatedAtMs: Date.now(),
      };
      const nextScheduleId = await syncAlarmToServerIfSubscribed(toggled);
      const finalAlarm: AlarmItem = { ...toggled, serverScheduleId: nextScheduleId };
      const next = alarmsRef.current.map((a) => (a.id === id ? finalAlarm : a));
      alarmsRef.current = next;
      saveAlarms(next);
      setAlarms(next);
      syncBusRef.current?.broadcastStateUpdated();
    },
    [syncAlarmToServerIfSubscribed]
  );

  const deleteAlarm = useCallback(async (id: string) => {
    const target = alarmsRef.current.find((a) => a.id === id);
    if (target?.serverScheduleId) {
      await cancelServerSchedule(guestTokenRef.current, target.serverScheduleId).catch(() => {});
    }
    const next = alarmsRef.current.filter((a) => a.id !== id);
    alarmsRef.current = next;
    saveAlarms(next);
    setAlarms(next);
    syncBusRef.current?.broadcastStateUpdated();
  }, []);

  const exportAlarmIcs = useCallback((alarm: AlarmItem) => {
    const triggerAtMs = computeNextAlarmTriggerMs(alarm.hour, alarm.minute, alarm.repeatDays, alarm.timezone);
    const ics = buildAlarmIcs({
      id: alarm.id,
      label: alarm.label,
      triggerAtMs,
      repeatDays: alarm.repeatDays,
      timezone: alarm.timezone,
    });
    downloadTextFile(`vera-alarm-${alarm.hour}${alarm.minute}.ics`, ics, 'text/calendar;charset=utf-8');
    showToast('캘린더(.ics) 일정 파일을 저장했습니다.');
  }, [showToast]);

  const addSleepCycleAlarm = useCallback(
    async (suggestion: SleepCycleSuggestion) => {
      const parts = getLocalTimeParts(new Date(suggestion.targetEpochMs), timezone);
      await addAlarm({
        label: suggestion.label,
        hour: parts.hour,
        minute: parts.minute,
        repeatDays: [],
        soundId: 'chime_bright',
        localAudioId: null,
        fadeInSeconds: 15,
        volume: 0.85,
        ttsEnabled: false,
        ttsMessage: '',
        missionType: 'NONE',
        snoozeMinutes: 5,
        maxSnoozeCount: 3,
        wakeCheckMinutes: suggestion.isPowerNap ? 0 : 3,
      });
    },
    [addAlarm, timezone]
  );

  const uploadLocalAudio = useCallback(
    async (file: File) => {
      const meta = await saveLocalAudioTrack(file);
      const tracks = await listLocalAudioTracks();
      setLocalTracks(tracks);
      showToast(`내 음원 로컬 저장 완료: ${meta.name}`);
      return meta;
    },
    [showToast]
  );

  const removeLocalAudio = useCallback(async (id: string) => {
    await deleteLocalAudioTrack(id);
    const tracks = await listLocalAudioTracks();
    setLocalTracks(tracks);
  }, []);

  const dismissActiveRing = useCallback(async () => {
    const current = activeRingRef.current;
    soundEngineRef.current?.stopRinging();
    stopSpeaking();
    setActiveRing(null);
    activeRingRef.current = null;
    if (current) {
      void ackAlarmSchedulePush(guestTokenRef.current, current.id).catch(() => {});
      syncBusRef.current?.broadcastDismissed(current.id);
      if (current.wakeCheckMinutes === 3 || current.wakeCheckMinutes === 5) {
        const delayMin: 3 | 5 = current.wakeCheckMinutes;
        const meta = pushMetaRef.current;
        if (meta) {
          void scheduleWakeCheckPush(
            guestTokenRef.current,
            meta.subscriptionId,
            `${current.label} (기상 재확인)`,
            delayMin,
            timezone,
            current.missionType
          ).catch(() => {});
        }
        const localHandle = setTimeout(() => {
          wakeCheckTimersRef.current.delete(current.id);
          void triggerRing({
            ...current,
            kind: 'wake_check',
            id: `${current.id}-wakecheck-${Date.now()}`,
            label: `${current.label} — 기상 재확인 체크`,
            wakeCheckMinutes: 0,
            maxSnoozeCount: 0,
          });
        }, delayMin * 60_000);
        wakeCheckTimersRef.current.set(current.id, localHandle);
        showToast(`${delayMin}분 뒤 기상 재확인(Wake Up Check)이 예약되었습니다.`);
      }
    }
  }, [showToast, timezone, triggerRing]);

  const snoozeActiveRing = useCallback(() => {
    const current = activeRingRef.current;
    soundEngineRef.current?.stopRinging();
    stopSpeaking();
    setActiveRing(null);
    activeRingRef.current = null;
    if (!current) return;

    void ackAlarmSchedulePush(guestTokenRef.current, current.id).catch(() => {});
    syncBusRef.current?.broadcastSnoozed(current.id);
    const used = current.snoozeUsedCount + 1;
    const snoozeMs = current.snoozeMinutes * 60_000;
    const existing = snoozeTimersRef.current.get(current.id);
    if (existing) clearTimeout(existing);

    const handle = setTimeout(() => {
      snoozeTimersRef.current.delete(current.id);
      void triggerRing({
        ...current,
        snoozeUsedCount: used,
      });
    }, snoozeMs);
    snoozeTimersRef.current.set(current.id, handle);
    showToast(`${current.snoozeMinutes}분 뒤 다시 울립니다 (${used}/${current.maxSnoozeCount}회).`);
  }, [showToast, triggerRing]);

  // Timer Actions
  const startQuickPreset = useCallback(
    async (preset: AlarmPresetDefinition) => {
      await soundEngineRef.current?.unlockAndTest('soft_bell', 0.08).catch(() => {});
      setAudioUnlocked(true);
      if (preset.mode === 'alarm' && preset.alarmTime) {
        const [h, m] = preset.alarmTime.split(':').map(Number);
        await addAlarm({
          label: preset.label,
          hour: h,
          minute: m,
          repeatDays: [1, 2, 3, 4, 5],
          soundId: 'chime_bright',
          localAudioId: null,
          fadeInSeconds: 15,
          volume: 0.85,
          ttsEnabled: true,
          ttsMessage: `${preset.label} 시각입니다.`,
          missionType: 'NONE',
          snoozeMinutes: 5,
          maxSnoozeCount: 3,
          wakeCheckMinutes: 0,
        });
        setActiveTab('alarm');
        return;
      }

      const sec = preset.seconds || 180;
      const durationMs = sec * 1000;
      const now = Date.now();
      const timer: TimerItem = {
        id: createUid(),
        label: preset.label,
        presetKey: preset.key,
        durationMs,
        remainingMs: durationMs,
        status: 'running',
        startedAtMs: now,
        endAtMs: now + durationMs,
        soundId: 'chime_bright',
      };
      const next = [timer, ...timersRef.current];
      saveTimers(next);
      setTimers(next);
      syncBusRef.current?.broadcastStateUpdated();
      showToast(`${preset.shortLabel} 타이머가 시작되었습니다.`);
    },
    [addAlarm, showToast]
  );

  const addCustomTimer = useCallback(
    async (label: string, minutes: number, seconds: number, autoStart = true) => {
      await soundEngineRef.current?.unlockAndTest('soft_bell', 0.08).catch(() => {});
      setAudioUnlocked(true);
      const totalSec = Math.max(10, Math.min(86400, Math.round(minutes * 60 + seconds)));
      const durationMs = totalSec * 1000;
      const now = Date.now();
      const timer: TimerItem = {
        id: createUid(),
        label: sanitizeText(label || '맞춤 타이머', 60) || '맞춤 타이머',
        presetKey: null,
        durationMs,
        remainingMs: durationMs,
        status: autoStart ? 'running' : 'idle',
        startedAtMs: autoStart ? now : null,
        endAtMs: autoStart ? now + durationMs : null,
        soundId: 'chime_bright',
      };
      const next = [timer, ...timersRef.current];
      saveTimers(next);
      setTimers(next);
      syncBusRef.current?.broadcastStateUpdated();
    },
    []
  );

  const toggleTimerPlayPause = useCallback((id: string) => {
    const now = Date.now();
    const next = timersRef.current.map((t) => {
      if (t.id !== id) return t;
      if (t.status === 'running') {
        const rem = t.endAtMs !== null ? Math.max(0, t.endAtMs - now) : t.remainingMs;
        return { ...t, status: 'paused' as const, remainingMs: rem, endAtMs: null };
      }
      const baseRem = t.status === 'completed' || t.remainingMs <= 0 ? t.durationMs : t.remainingMs;
      return {
        ...t,
        status: 'running' as const,
        remainingMs: baseRem,
        startedAtMs: now,
        endAtMs: now + baseRem,
      };
    });
    saveTimers(next);
    setTimers(next);
    syncBusRef.current?.broadcastStateUpdated();
  }, []);

  const resetTimer = useCallback((id: string) => {
    const next = timersRef.current.map((t) =>
      t.id === id
        ? { ...t, status: 'idle' as const, remainingMs: t.durationMs, startedAtMs: null, endAtMs: null }
        : t
    );
    saveTimers(next);
    setTimers(next);
    syncBusRef.current?.broadcastStateUpdated();
  }, []);

  const deleteTimer = useCallback((id: string) => {
    const next = timersRef.current.filter((t) => t.id !== id);
    saveTimers(next);
    setTimers(next);
    syncBusRef.current?.broadcastStateUpdated();
  }, []);

  const copyPresetLink = useCallback(
    async (presetOrTimer?: { label?: string; durationMs?: number; presetKey?: string | null }) => {
      const origin = typeof window !== 'undefined' ? window.location.origin : 'https://veranex.app';
      const firstRunning = timersRef.current.find((t) => t.status === 'running') || timersRef.current[0];
      const targetSec = presetOrTimer?.durationMs
        ? Math.round(presetOrTimer.durationMs / 1000)
        : firstRunning
          ? Math.round(firstRunning.durationMs / 1000)
          : 1200;
      const targetLabel = presetOrTimer?.label || firstRunning?.label || '파워냅 20분';
      const presetKey = presetOrTimer?.presetKey || firstRunning?.presetKey || undefined;

      const url = buildAlarmPresetUrl(origin, {
        mode: 'timer',
        preset: findPresetByKey(presetKey)?.key,
        sec: targetSec,
        label: targetLabel,
        autoStart: true,
      });

      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(url).catch(() => {});
      }
      showToast('URL 프리셋 공유 링크가 클립보드에 복사되었습니다.');
      return url;
    },
    [showToast]
  );

  // Pomodoro & White Noise Actions
  const updatePomoConfig = useCallback((partial: Partial<PomodoroConfig>) => {
    const next: PomodoroConfig = {
      ...pomoConfigRef.current,
      ...partial,
    };
    savePomodoroConfig(next);
    setPomoConfig(next);

    if (partial.whiteNoise !== undefined) {
      if (pomoRuntimeRef.current.status === 'running' && pomoRuntimeRef.current.phase === 'focus') {
        void noiseEngineRef.current?.start(next.whiteNoise, next.whiteNoiseVolume);
      } else if (next.whiteNoise === 'none') {
        noiseEngineRef.current?.stopImmediate();
      }
    }
    if (partial.whiteNoiseVolume !== undefined) {
      noiseEngineRef.current?.setVolume(next.whiteNoiseVolume);
    }

    if (pomoRuntimeRef.current.status === 'idle') {
      const minutes =
        pomoRuntimeRef.current.phase === 'focus'
          ? next.focusMinutes
          : pomoRuntimeRef.current.phase === 'short_break'
            ? next.shortBreakMinutes
            : next.longBreakMinutes;
      const ms = minutes * 60_000;
      setPomoRuntime((prev) => ({ ...prev, durationMs: ms, remainingMs: ms }));
    }
  }, []);

  const togglePomoRun = useCallback(async () => {
    await soundEngineRef.current?.unlockAndTest('soft_bell', 0.05).catch(() => {});
    setAudioUnlocked(true);
    const rt = pomoRuntimeRef.current;
    const cfg = pomoConfigRef.current;
    if (rt.status === 'running') {
      const rem = rt.endAtMs !== null ? Math.max(0, rt.endAtMs - Date.now()) : rt.remainingMs;
      noiseEngineRef.current?.stopWithFadeOut(1.5);
      setPomoRuntime((prev) => ({ ...prev, status: 'paused', remainingMs: rem, endAtMs: null }));
      return;
    }
    const now = Date.now();
    const baseRem = rt.remainingMs > 0 ? rt.remainingMs : rt.durationMs;
    if (rt.phase === 'focus' && cfg.whiteNoise !== 'none') {
      void noiseEngineRef.current?.start(cfg.whiteNoise, cfg.whiteNoiseVolume);
    }
    setPomoRuntime((prev) => ({
      ...prev,
      status: 'running',
      remainingMs: baseRem,
      endAtMs: now + baseRem,
    }));
  }, []);

  const resetPomoPhase = useCallback((phase?: PomodoroPhase) => {
    const cfg = pomoConfigRef.current;
    const targetPhase = phase || pomoRuntimeRef.current.phase;
    const minutes =
      targetPhase === 'focus'
        ? cfg.focusMinutes
        : targetPhase === 'short_break'
          ? cfg.shortBreakMinutes
          : cfg.longBreakMinutes;
    const ms = minutes * 60_000;
    noiseEngineRef.current?.stopWithFadeOut(1);
    setPomoRuntime((prev) => ({
      ...prev,
      phase: targetPhase,
      status: 'idle',
      durationMs: ms,
      remainingMs: ms,
      endAtMs: null,
      tabLeaveCount: 0,
    }));
  }, []);

  const previewWhiteNoise = useCallback(async (type: WhiteNoiseType) => {
    updatePomoConfig({ whiteNoise: type });
    if (type === 'none') {
      noiseEngineRef.current?.stopWithFadeOut(1);
    } else {
      await noiseEngineRef.current?.start(type, pomoConfigRef.current.whiteNoiseVolume);
    }
  }, [updatePomoConfig]);

  const addPomoTodo = useCallback((text: string) => {
    const clean = sanitizeText(text, 80);
    if (!clean) return;
    const item: PomodoroTodoItem = {
      id: createUid(),
      text: clean,
      completed: false,
      completedPomodoros: 0,
      createdAtMs: Date.now(),
    };
    const next = [item, ...pomoTodosRef.current];
    savePomodoroTodos(next);
    setPomoTodos(next);
    setPomoRuntime((prev) => ({ ...prev, activeTodoId: prev.activeTodoId || item.id }));
    syncBusRef.current?.broadcastStateUpdated();
  }, []);

  const togglePomoTodo = useCallback((id: string) => {
    const next = pomoTodosRef.current.map((t) =>
      t.id === id ? { ...t, completed: !t.completed } : t
    );
    savePomodoroTodos(next);
    setPomoTodos(next);
    syncBusRef.current?.broadcastStateUpdated();
  }, []);

  const selectActivePomoTodo = useCallback((id: string | null) => {
    setPomoRuntime((prev) => ({ ...prev, activeTodoId: id }));
  }, []);

  const deletePomoTodo = useCallback((id: string) => {
    const next = pomoTodosRef.current.filter((t) => t.id !== id);
    savePomodoroTodos(next);
    setPomoTodos(next);
    setPomoRuntime((prev) => ({
      ...prev,
      activeTodoId: prev.activeTodoId === id ? null : prev.activeTodoId,
    }));
    syncBusRef.current?.broadcastStateUpdated();
  }, []);

  const exportFocusCsv = useCallback(() => {
    const csv = buildFocusHistoryCsv(focusHistory);
    downloadTextFile(`vera-focus-history-${getLocalTimeParts(new Date(), timezone).dateIso}.csv`, csv, 'text/csv;charset=utf-8');
    showToast('집중 통계 CSV 파일을 다운로드했습니다.');
  }, [focusHistory, showToast, timezone]);

  // Desk Clock actions (warm beige / crisp white / OLED dark)
  const setClockThemeDirect = useCallback((theme: ClockTheme) => {
    setClockTheme(theme);
    saveClockTheme(theme);
  }, []);

  const toggleClockTheme = useCallback(() => {
    setClockTheme((prev) => {
      const next: ClockTheme = prev === 'beige' ? 'white' : prev === 'white' ? 'oled' : 'beige';
      saveClockTheme(next);
      return next;
    });
  }, []);

  const toggleClockFullscreen = useCallback(async (element: HTMLElement | null) => {
    if (typeof document === 'undefined') return;
    try {
      if (!document.fullscreenElement) {
        const target = element || document.documentElement;
        await target.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      showToast('전체화면 전환이 현재 브라우저 환경에서 제한되었습니다.');
    }
  }, [showToast]);

  // Web Push Actions
  const enableWebPush = useCallback(async () => {
    setPushBusy(true);
    try {
      const meta = await subscribeAlarmWebPush(guestTokenRef.current, timezone);
      setPushMeta(meta);
      // 기존 활성 알람을 서버에 일괄 동기화
      for (const alarm of alarmsRef.current) {
        if (!alarm.enabled) continue;
        const triggerAtMs = computeNextAlarmTriggerMs(alarm.hour, alarm.minute, alarm.repeatDays, alarm.timezone);
        const hhmm = `${String(alarm.hour).padStart(2, '0')}:${String(alarm.minute).padStart(2, '0')}`;
        const schedId = await syncScheduleToServer(guestTokenRef.current, {
          subscriptionId: meta.subscriptionId,
          clientAlarmId: alarm.id,
          label: alarm.label,
          mode: 'ALARM',
          triggerAtMs,
          localHhmm: hhmm,
          repeatDays: [...alarm.repeatDays],
          timezone: alarm.timezone,
          missionType: alarm.missionType,
          ttsEnabled: alarm.ttsEnabled,
          isActive: true,
        }).catch(() => null);
        if (schedId) {
          const nextAlarms = alarmsRef.current.map((a) =>
            a.id === alarm.id ? { ...a, serverScheduleId: schedId } : a
          );
          alarmsRef.current = nextAlarms;
          saveAlarms(nextAlarms);
          setAlarms(nextAlarms);
        }
      }
      showToast('백그라운드 웹 푸시 알림이 활성화되었습니다.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : '푸시 알림 설정 중 오류가 발생했습니다.');
    } finally {
      setPushBusy(false);
    }
  }, [showToast, timezone]);

  const disableWebPush = useCallback(async () => {
    setPushBusy(true);
    try {
      await unsubscribeAlarmWebPush(guestTokenRef.current);
      setPushMeta(null);
      const cleared = alarmsRef.current.map((a) =>
        a.serverScheduleId !== null ? { ...a, serverScheduleId: null } : a
      );
      alarmsRef.current = cleared;
      saveAlarms(cleared);
      setAlarms(cleared);
      syncBusRef.current?.broadcastStateUpdated();
      showToast('백그라운드 웹 푸시 알림이 해제되었습니다.');
    } finally {
      setPushBusy(false);
    }
  }, [showToast]);

  const triggerTestPush = useCallback(async () => {
    const meta = pushMetaRef.current;
    if (!meta) {
      showToast('먼저 [웹 푸시 켜기]를 눌러 알림 권한을 허용해 주세요.');
      return;
    }
    setPushBusy(true);
    try {
      await sendAlarmTestPush(guestTokenRef.current, meta.subscriptionId);
      showToast('테스트 푸시를 발송했습니다. 곧 알림이 도착합니다.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : '테스트 푸시 발송에 실패했습니다.');
    } finally {
      setPushBusy(false);
    }
  }, [showToast]);

  // Derived data
  const clockDigital = useMemo(() => formatClockDigital(new Date(nowMs), timezone), [nowMs, timezone]);
  const sleepSuggestions = useMemo(
    () => calculateWakeTimesFromNow(nowMs, 14, timezone),
    // 분이 바뀔 때만 재계산
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [Math.floor(nowMs / 60_000), timezone]
  );

  const nextScheduledAlarm = useMemo(() => {
    const active = alarms.filter((a) => a.enabled);
    if (active.length === 0) return null;
    let best: { alarm: AlarmItem; triggerAtMs: number } | null = null;
    for (const alarm of active) {
      const triggerAtMs = computeNextAlarmTriggerMs(alarm.hour, alarm.minute, alarm.repeatDays, alarm.timezone, nowMs);
      if (!best || triggerAtMs < best.triggerAtMs) {
        best = { alarm, triggerAtMs };
      }
    }
    return best;
  }, [alarms, nowMs]);

  const focusStats = useMemo(() => {
    const parts = getLocalTimeParts(new Date(nowMs), timezone);
    const weekAgoMs = nowMs - 7 * 86_400_000;
    let todayMinutes = 0;
    let todayCount = 0;
    let weekMinutes = 0;
    for (const rec of focusHistory) {
      if (rec.phase !== 'focus') continue;
      if (rec.dateIso === parts.dateIso) {
        todayMinutes += rec.durationMinutes;
        todayCount += 1;
      }
      if (rec.completedAtMs >= weekAgoMs) {
        weekMinutes += rec.durationMinutes;
      }
    }
    return { todayMinutes, todayCount, weekMinutes, totalRecords: focusHistory.length };
  }, [focusHistory, nowMs, timezone]);

  const pushCapable = useMemo(() => isWebPushSupported(), []);
  const showIosPwaBanner = useMemo(() => isIosSafari() && !isStandalonePwa(), []);

  return {
    ALARM_STORAGE_KEYS,
    DEFAULT_POMODORO_CONFIG,
    activeTab,
    setActiveTab,
    nowMs,
    timezone,
    clockDigital,
    alarms,
    timers,
    pomoConfig,
    pomoRuntime,
    pomoTodos,
    focusHistory,
    focusStats,
    localTracks,
    clockTheme,
    isFullscreen,
    burnInIndex,
    activeRing,
    pushMeta,
    pushBusy,
    pushCapable,
    showIosPwaBanner,
    audioUnlocked,
    toastMsg,
    sleepSuggestions,
    nextScheduledAlarm,
    testAudioAndUnlock,
    addAlarm,
    updateAlarm,
    toggleAlarm,
    deleteAlarm,
    exportAlarmIcs,
    addSleepCycleAlarm,
    uploadLocalAudio,
    removeLocalAudio,
    dismissActiveRing,
    snoozeActiveRing,
    startQuickPreset,
    addCustomTimer,
    toggleTimerPlayPause,
    resetTimer,
    deleteTimer,
    copyPresetLink,
    updatePomoConfig,
    togglePomoRun,
    resetPomoPhase,
    previewWhiteNoise,
    addPomoTodo,
    togglePomoTodo,
    selectActivePomoTodo,
    deletePomoTodo,
    exportFocusCsv,
    toggleClockTheme,
    setClockThemeDirect,
    toggleClockFullscreen,
    enableWebPush,
    disableWebPush,
    triggerTestPush,
    showToast,
  };
}
