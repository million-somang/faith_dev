'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlarmSoundEngine,
  AlarmSyncBus,
  DEFAULT_POMODORO_CONFIG,
  WhiteNoiseEngine,
  buildAlarmIcs,
  buildAlarmPresetUrl,
  buildFocusHistoryCsv,
  calculateWakeTimesFromNow,
  cancelServerSchedule,
  clampNumber,
  computeNextAlarmTriggerMs,
  createPrecisionTicker,
  createUid,
  deleteLocalAudioTrack,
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
  loadClockDarkMode,
  loadFocusHistory,
  loadPomodoroConfig,
  loadPomodoroTodos,
  loadPushMeta,
  loadTimers,
  parseAlarmQuery,
  sanitizeText,
  saveAlarms,
  saveClockDarkMode,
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
  unsubscribeAlarmWebPush,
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
  type TimerItem,
  type WhiteNoiseType,
} from '@faithportal/alarm-core';

const BASE_PORTAL_TITLE = '베라 알람 (Vera Alarm) - 무설치 1초 웹 알람·타이머·뽀모도로 | VERA';

export interface PortalAlarmDraft {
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

export function usePortalAlarm() {
  const [mounted, setMounted] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<Exclude<AlarmTabKey, 'howto' | 'faq'>>('alarm');
  const [nowMs, setNowMs] = useState<number>(0);
  const [timezone, setTimezone] = useState<string>('Asia/Seoul');

  const [alarms, setAlarms] = useState<AlarmItem[]>([]);
  const [timers, setTimers] = useState<TimerItem[]>([]);
  const [pomoConfig, setPomoConfig] = useState<PomodoroConfig>(DEFAULT_POMODORO_CONFIG);
  const [pomoTodos, setPomoTodos] = useState<PomodoroTodoItem[]>([]);
  const [focusHistory, setFocusHistory] = useState<FocusSessionRecord[]>([]);
  const [localTracks, setLocalTracks] = useState<LocalAudioTrackMeta[]>([]);
  const [isClockDark, setIsClockDark] = useState<boolean>(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [burnInIndex, setBurnInIndex] = useState<number>(0);

  const [pomoRuntime, setPomoRuntime] = useState<PomodoroRuntime>(() => {
    const durationMs = DEFAULT_POMODORO_CONFIG.focusMinutes * 60_000;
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
  const [pushMeta, setPushMeta] = useState<PushSubscriptionMeta | null>(null);
  const [pushBusy, setPushBusy] = useState<boolean>(false);
  const [pushCapable, setPushCapable] = useState<boolean>(false);
  const [showIosPwaBanner, setShowIosPwaBanner] = useState<boolean>(false);
  const [audioUnlocked, setAudioUnlocked] = useState<boolean>(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const guestTokenRef = useRef<string>('');
  const soundEngineRef = useRef<AlarmSoundEngine | null>(null);
  const noiseEngineRef = useRef<WhiteNoiseEngine | null>(null);
  const syncBusRef = useRef<AlarmSyncBus | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const snoozeTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());
  const wakeCheckTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());
  const ttsDelayTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const queryAppliedRef = useRef<boolean>(false);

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

  const triggerRing = useCallback(async (payload: RingPayload) => {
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
  }, []);

  const reloadFromStorage = useCallback(() => {
    const nextAlarms = loadAlarms();
    const nextTimers = loadTimers();
    const nextTodos = loadPomodoroTodos();
    const nextHist = loadFocusHistory();
    const nextPush = loadPushMeta();
    alarmsRef.current = nextAlarms;
    timersRef.current = nextTimers;
    pomoTodosRef.current = nextTodos;
    pushMetaRef.current = nextPush;
    setAlarms(nextAlarms);
    setTimers(nextTimers);
    setPomoTodos(nextTodos);
    setFocusHistory(nextHist);
    setPushMeta(nextPush);
  }, []);

  // Hydrate client storage + initialize worker, audio, BroadcastChannel, SW
  useEffect(() => {
    setMounted(true);
    setNowMs(Date.now());
    try {
      const detectedTz = Intl.DateTimeFormat().resolvedOptions().timeZone;
      if (detectedTz) setTimezone(detectedTz);
    } catch {
      // keep Asia/Seoul
    }
    guestTokenRef.current = getOrCreateGuestToken();
    reloadFromStorage();
    const loadedCfg = loadPomodoroConfig();
    setPomoConfig(loadedCfg);
    pomoConfigRef.current = loadedCfg;
    setPomoRuntime((prev) =>
      prev.status === 'idle'
        ? {
            ...prev,
            durationMs: loadedCfg.focusMinutes * 60_000,
            remainingMs: loadedCfg.focusMinutes * 60_000,
          }
        : prev
    );
    setIsClockDark(loadClockDarkMode());
    setPushCapable(isWebPushSupported());
    setShowIosPwaBanner(isIosSafari() && !isStandalonePwa());
    void listLocalAudioTracks().then(setLocalTracks);

    const soundEngine = new AlarmSoundEngine();
    const noiseEngine = new WhiteNoiseEngine();
    soundEngineRef.current = soundEngine;
    noiseEngineRef.current = noiseEngine;

    const bus = new AlarmSyncBus('main', {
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

    const ticker = createPrecisionTicker((tickNowMs) => {
      setNowMs(tickNowMs);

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
        return { ...t, remainingMs: rem };
      });

      if (timersDirty) {
        saveTimers(updatedTimers);
        setTimers(updatedTimers);
        bus.broadcastStateUpdated();
      } else if (currentTimers.some((t) => t.status === 'running')) {
        setTimers(updatedTimers);
      }

      const rt = pomoRuntimeRef.current;
      if (rt.status === 'running' && rt.endAtMs !== null) {
        const rem = Math.max(0, rt.endAtMs - tickNowMs);
        if (rem <= 0) {
          const cfg = pomoConfigRef.current;
          const activeTodo = pomoTodosRef.current.find((td) => td.id === rt.activeTodoId) || null;
          const completedCycles =
            rt.phase === 'focus' ? rt.completedFocusCycles + 1 : rt.completedFocusCycles;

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
            label: rt.phase === 'focus' ? '뽀모도로 집중 완료! 휴식을 취하세요' : '휴식 종료! 집중 세션을 시작하세요',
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

    const swMessageHandler = (event: MessageEvent<{ type?: string; url?: string }>) => {
      if (event.data?.type === 'VERA_NOTIFICATION_NAVIGATE' && event.data.url) {
        const qIdx = event.data.url.indexOf('?');
        if (qIdx >= 0) {
          const parsed = parseAlarmQuery(event.data.url.slice(qIdx));
          if (parsed?.ringId) {
            const target = alarmsRef.current.find((a) => a.id === parsed.ringId);
            void triggerRing({
              kind: 'wake_check',
              id: target?.id || parsed.ringId,
              label: target?.label || '예약 알람 확인',
              soundId: target?.soundId || 'chime_bright',
              localAudioId: target?.localAudioId || null,
              fadeInSeconds: 0,
              volume: target?.volume ?? 0.85,
              ttsEnabled: false,
              ttsMessage: '',
              missionType: target?.missionType || 'NONE',
              snoozeMinutes: target?.snoozeMinutes || 5,
              maxSnoozeCount: target?.maxSnoozeCount || 3,
              snoozeUsedCount: 0,
              wakeCheckMinutes: 0,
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
  }, [reloadFromStorage, timezone, triggerRing]);

  useEffect(() => {
    const timer = setInterval(() => {
      setBurnInIndex((prev) => (prev + 1) % 9);
    }, 60_000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const handleFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', handleFs);
    return () => document.removeEventListener('fullscreenchange', handleFs);
  }, []);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const handleVisibility = () => {
      const rt = pomoRuntimeRef.current;
      const cfg = pomoConfigRef.current;
      if (document.hidden && rt.status === 'running' && rt.phase === 'focus' && cfg.focusGuardEnabled) {
        setPomoRuntime((prev) => ({ ...prev, tabLeaveCount: prev.tabLeaveCount + 1 }));
        document.title = '⚠️ 집중 세션 이탈! 돌아오세요 - 베라 알람';
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, []);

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
    document.title = BASE_PORTAL_TITLE;
  }, [activeRing, timers, pomoRuntime]);

  // Apply URL query (?preset= / ?mode= / ?ring=)
  useEffect(() => {
    if (queryAppliedRef.current || typeof window === 'undefined') return;
    queryAppliedRef.current = true;
    const query = parseAlarmQuery(window.location.search);
    if (!query) return;

    if (query.ringId) {
      const found = loadAlarms().find((a) => a.id === query.ringId);
      if (query.action === 'snooze' && found) {
        showToast(`${found.label} 알람이 ${found.snoozeMinutes}분 뒤 다시 울립니다.`);
      } else {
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
      }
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
      const next = [created, ...loadTimers()];
      saveTimers(next);
      setTimers(next);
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
        const next = [created, ...loadAlarms()];
        saveAlarms(next);
        setAlarms(next);
        showToast(`알람 등록됨: ${created.label} (${query.time})`);
      }
    }
  }, [showToast, timezone, triggerRing]);

  const testAudioAndUnlock = useCallback(
    async (soundId: BuiltinSoundId = 'chime_bright') => {
      const ok = await soundEngineRef.current?.unlockAndTest(soundId, 0.8);
      if (ok) {
        setAudioUnlocked(true);
        showToast('소리 재생 권한이 해제되었으며 테스트 사운드를 재생했습니다.');
      } else {
        showToast('브라우저 오디오 재생을 시작할 수 없습니다. 음량을 확인하세요.');
      }
      return Boolean(ok);
    },
    [showToast]
  );

  const openMiniPopup = useCallback(() => {
    if (typeof window === 'undefined') return;
    const width = 450;
    const height = 850;
    const left = Math.max(0, window.screenX + window.outerWidth - width - 32);
    const top = Math.max(0, window.screenY + 60);
    const popup = window.open(
      '/apps/alarm/popup?quick=1',
      'vera-alarm-popup',
      `width=${width},height=${height},left=${left},top=${top},resizable=yes,scrollbars=yes`
    );
    if (!popup) {
      showToast('팝업이 차단되었습니다. 브라우저 팝업 허용 후 다시 눌러주세요.');
    }
  }, [showToast]);

  const syncAlarmToServerIfSubscribed = useCallback(async (alarm: AlarmItem): Promise<number | null> => {
    const meta = pushMetaRef.current;
    if (!meta) return alarm.serverScheduleId;

    try {
      if (!alarm.enabled) {
        if (alarm.serverScheduleId) {
          await cancelServerSchedule(guestTokenRef.current, alarm.serverScheduleId);
        }
        return null;
      }
      const triggerAtMs = computeNextAlarmTriggerMs(alarm.hour, alarm.minute, alarm.repeatDays, alarm.timezone);
      const localHhmm = `${String(alarm.hour).padStart(2, '0')}:${String(alarm.minute).padStart(2, '0')}`;
      return await syncScheduleToServer(guestTokenRef.current, {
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
    } catch {
      return alarm.serverScheduleId;
    }
  }, []);

  const addAlarm = useCallback(
    async (draft: PortalAlarmDraft) => {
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
      const savedItem = serverScheduleId ? { ...item, serverScheduleId } : item;
      const next = [savedItem, ...alarmsRef.current];
      saveAlarms(next);
      setAlarms(next);
      syncBusRef.current?.broadcastStateUpdated();
      showToast(`알람이 저장되었습니다 (${String(savedItem.hour).padStart(2, '0')}:${String(savedItem.minute).padStart(2, '0')})`);
      return savedItem;
    },
    [showToast, syncAlarmToServerIfSubscribed, timezone]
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
    saveAlarms(next);
    setAlarms(next);
    syncBusRef.current?.broadcastStateUpdated();
  }, []);

  const exportAlarmIcs = useCallback(
    (alarm: AlarmItem) => {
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
    },
    [showToast]
  );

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

    syncBusRef.current?.broadcastSnoozed(current.id);
    const used = current.snoozeUsedCount + 1;
    const snoozeMs = current.snoozeMinutes * 60_000;
    const existing = snoozeTimersRef.current.get(current.id);
    if (existing) clearTimeout(existing);

    const handle = setTimeout(() => {
      snoozeTimersRef.current.delete(current.id);
      void triggerRing({ ...current, snoozeUsedCount: used });
    }, snoozeMs);
    snoozeTimersRef.current.set(current.id, handle);
    showToast(`${current.snoozeMinutes}분 뒤 다시 울립니다 (${used}/${current.maxSnoozeCount}회).`);
  }, [showToast, triggerRing]);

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
      setActiveTab('timer');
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

  const updatePomoConfig = useCallback((partial: Partial<PomodoroConfig>) => {
    const next: PomodoroConfig = { ...pomoConfigRef.current, ...partial };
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

  const previewWhiteNoise = useCallback(
    async (type: WhiteNoiseType) => {
      updatePomoConfig({ whiteNoise: type });
      if (type === 'none') {
        noiseEngineRef.current?.stopWithFadeOut(1);
      } else {
        await noiseEngineRef.current?.start(type, pomoConfigRef.current.whiteNoiseVolume);
      }
    },
    [updatePomoConfig]
  );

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
    downloadTextFile(
      `vera-focus-history-${getLocalTimeParts(new Date(), timezone).dateIso}.csv`,
      csv,
      'text/csv;charset=utf-8'
    );
    showToast('집중 통계 CSV 파일을 다운로드했습니다.');
  }, [focusHistory, showToast, timezone]);

  const toggleClockDarkMode = useCallback(() => {
    setIsClockDark((prev) => {
      const next = !prev;
      saveClockDarkMode(next);
      return next;
    });
  }, []);

  const toggleClockFullscreen = useCallback(
    async (element: HTMLElement | null) => {
      if (typeof document === 'undefined') return;
      try {
        if (!document.fullscreenElement) {
          await (element || document.documentElement).requestFullscreen();
        } else {
          await document.exitFullscreen();
        }
      } catch {
        showToast('전체화면 전환이 현재 브라우저에서 제한되었습니다.');
      }
    },
    [showToast]
  );

  const enableWebPush = useCallback(async () => {
    setPushBusy(true);
    try {
      const meta = await subscribeAlarmWebPush(guestTokenRef.current, timezone);
      setPushMeta(meta);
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

  const clockDigital = useMemo(() => {
    if (!mounted || nowMs <= 0) {
      return {
        time24: '--:--:--',
        time12: '--:--:--',
        ampm: 'AM' as const,
        seconds: '--',
        dateLabel: '시간 동기화 중...',
        tzShort: 'KST',
      };
    }
    return formatClockDigital(new Date(nowMs), timezone);
  }, [mounted, nowMs, timezone]);

  const minuteBucket = mounted && nowMs > 0 ? Math.floor(nowMs / 60_000) : 0;
  const sleepSuggestions = useMemo(
    () => (minuteBucket > 0 ? calculateWakeTimesFromNow(minuteBucket * 60_000, 14, timezone) : []),
    [minuteBucket, timezone]
  );

  const nextScheduledAlarm = useMemo(() => {
    if (!mounted || nowMs <= 0) return null;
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
  }, [alarms, mounted, nowMs]);

  const focusStats = useMemo(() => {
    if (!mounted || nowMs <= 0) {
      return { todayMinutes: 0, todayCount: 0, weekMinutes: 0, totalRecords: 0 };
    }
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

  return {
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
    isClockDark,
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
    openMiniPopup,
    testAudioAndUnlock,
    addAlarm,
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
    toggleClockDarkMode,
    toggleClockFullscreen,
    enableWebPush,
    disableWebPush,
    triggerTestPush,
    showToast,
  };
}
