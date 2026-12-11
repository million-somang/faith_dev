import { useCallback, useEffect, useRef, useState } from 'react';
import axios from 'axios';
import { useAuth, usePortalMessenger } from '@faithportal/mini-app-sdk';
import {
  createInitialState,
  dispatchVehicle,
  getRemainingHalfSlots,
} from '../engine/simulator.js';
import { generateLevel } from '../engine/generator.js';
import type {
  BlockInfo,
  BoardingEvent,
  DispatchRejectReason,
  GridCoord,
  GridVehicle,
  ShuttleGameState,
  ShuttleLevel,
  ShuttleMode,
  StationVehicle,
} from '../engine/types.js';
import { safeStorage } from '../utils/security';

const LOCAL_STATS_KEY = 'vera_shuttle_local_stats_v1';
const LOCAL_SAVE_KEY = 'vera_shuttle_local_save_v1';

export type SaveStorageKind = 'cloud' | 'local';

export interface ShuttleSavedProgress {
  readonly mode: ShuttleMode;
  readonly stageNumber: number;
  readonly highestStage: number;
  readonly challengeDate: string | null;
  readonly levelSeed: string;
  readonly level: ShuttleLevel;
  readonly gameState: ShuttleGameState;
  readonly elapsedMs: number;
  readonly updatedAt: string;
  readonly storage: SaveStorageKind;
}

export interface SaveActionFeedback {
  readonly id: number;
  readonly ok: boolean;
  readonly storage: SaveStorageKind;
  readonly message: string;
}

interface LocalSaveEnvelope {
  readonly highestStage: number;
  readonly save: ShuttleSavedProgress | null;
}

export interface ShuttleLeaderboardEntry {
  readonly rank: number;
  readonly email: string;
  readonly remainingHalfSlots: number;
  readonly remainingSlots: number;
  readonly clearTimeMs: number;
  readonly movesCount: number;
  readonly efficiencyScore: number;
  readonly mode: ShuttleMode;
  readonly challengeDate: string | null;
  readonly created_at: string;
}

export interface ShuttleRecordItem {
  readonly id?: number;
  readonly mode: ShuttleMode;
  readonly stageNumber: number;
  readonly challengeDate: string | null;
  readonly remainingHalfSlots: number;
  readonly clearTimeMs: number;
  readonly movesCount: number;
  readonly efficiencyScore: number;
  readonly createdAt: string;
}

export interface ShuttleLocalStats {
  readonly totalClears: number;
  readonly bestStage: number;
  readonly bestRemainingHalfSlots: number;
  readonly bestTimeMs: number | null;
  readonly dailyClearedDates: string[];
  readonly recentRecords: ShuttleRecordItem[];
}

export type ShuttleAnimEvent =
  | {
      readonly id: number;
      readonly type: 'dispatch';
      readonly vehicle: GridVehicle;
      readonly exitPath: GridCoord[];
      readonly activatedGates: string[];
      readonly boardingEvents: BoardingEvent[];
      readonly departedVehicles: StationVehicle[];
      readonly prevStationVehicles: readonly StationVehicle[];
      readonly revealedMystery: boolean;
      readonly timestamp: number;
    }
  | {
      readonly id: number;
      readonly type: 'reject';
      readonly vehicleId: string;
      readonly reason: DispatchRejectReason;
      readonly blockInfo?: BlockInfo;
      readonly timestamp: number;
    };

export interface DailyChallengeMeta {
  readonly challengeDate: string;
  readonly nextResetAtKst: string;
  readonly seed: string;
  readonly userBestRecord: ShuttleRecordItem | null;
}

const DEFAULT_LOCAL_STATS: ShuttleLocalStats = {
  totalClears: 0,
  bestStage: 0,
  bestRemainingHalfSlots: 0,
  bestTimeMs: null,
  dailyClearedDates: [],
  recentRecords: [],
};

export function getClientKstDateString(nowMs: number = Date.now()): string {
  return new Date(nowMs + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

export function getClientNextKstMidnightIso(nowMs: number = Date.now()): string {
  const kstDate = getClientKstDateString(nowMs);
  const midnightUtcMs = Date.parse(`${kstDate}T00:00:00+09:00`);
  return new Date(midnightUtcMs + 24 * 60 * 60 * 1000).toISOString();
}

function buildLocalLevel(mode: ShuttleMode, stageNumber: number, challengeDate?: string): ShuttleLevel {
  if (mode === 'daily') {
    const dateStr = challengeDate || getClientKstDateString();
    return generateLevel(`veranex-shuttle-daily-${dateStr}`, {
      mode: 'daily',
      stageNumber: 1,
      challengeDate: dateStr,
    });
  }
  return generateLevel(`veranex-shuttle-${mode}-s${stageNumber}`, {
    mode,
    stageNumber,
  });
}

function computeClientEfficiencyScore(remainingHalfSlots: number, clearTimeMs: number): number {
  return remainingHalfSlots * 1000 + Math.max(0, 600 - Math.floor(clearTimeMs / 1000));
}

function loadLocalSavedEnvelope(): LocalSaveEnvelope {
  const raw = safeStorage.get<unknown>(LOCAL_SAVE_KEY, null);
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { highestStage: 1, save: null };
  }
  const obj = raw as Record<string, unknown>;
  const highestStage =
    typeof obj.highestStage === 'number' && Number.isFinite(obj.highestStage)
      ? Math.max(1, Math.floor(obj.highestStage))
      : 1;

  // Support both envelope { highestStage, save } and direct save object
  const candidateSave = ('save' in obj ? obj.save : obj) as Partial<ShuttleSavedProgress> | null;
  if (
    !candidateSave ||
    typeof candidateSave !== 'object' ||
    !candidateSave.level ||
    !Array.isArray(candidateSave.level.vehicles) ||
    !candidateSave.gameState ||
    !Array.isArray(candidateSave.gameState.vehiclesOnGrid)
  ) {
    return { highestStage, save: null };
  }

  const validModes: readonly ShuttleMode[] = ['infinite', 'daily', 'practice'];
  const savedMode: ShuttleMode = validModes.includes(candidateSave.mode as ShuttleMode)
    ? (candidateSave.mode as ShuttleMode)
    : 'infinite';

  if (savedMode === 'daily' && candidateSave.challengeDate !== getClientKstDateString()) {
    return { highestStage, save: null };
  }

  return {
    highestStage,
    save: {
      mode: savedMode,
      stageNumber: Math.max(1, Math.floor(Number(candidateSave.stageNumber) || 1)),
      highestStage,
      challengeDate:
        typeof candidateSave.challengeDate === 'string' ? candidateSave.challengeDate : null,
      levelSeed: String(candidateSave.levelSeed || candidateSave.level.seed || ''),
      level: candidateSave.level,
      gameState: candidateSave.gameState,
      elapsedMs: Math.max(0, Math.floor(Number(candidateSave.elapsedMs) || 0)),
      updatedAt:
        typeof candidateSave.updatedAt === 'string'
          ? candidateSave.updatedAt
          : new Date().toISOString(),
      storage: 'local',
    },
  };
}

export function useShuttleGame() {
  const { user, isLoading: isAuthLoading } = useAuth();
  const { sendToPortal } = usePortalMessenger();

  const [mode, setMode] = useState<ShuttleMode>('infinite');
  const [stageNumber, setStageNumber] = useState<number>(1);
  const [level, setLevel] = useState<ShuttleLevel>(() => buildLocalLevel('infinite', 1));
  const [gameState, setGameState] = useState<ShuttleGameState>(() =>
    createInitialState(buildLocalLevel('infinite', 1))
  );
  const [isImmersive, setIsImmersive] = useState<boolean>(false);
  const [elapsedMs, setElapsedMs] = useState<number>(0);
  const [animEvent, setAnimEvent] = useState<ShuttleAnimEvent | null>(null);

  const [dailyMeta, setDailyMeta] = useState<DailyChallengeMeta>(() => {
    const today = getClientKstDateString();
    return {
      challengeDate: today,
      nextResetAtKst: getClientNextKstMidnightIso(),
      seed: `veranex-shuttle-daily-${today}`,
      userBestRecord: null,
    };
  });
  const [isDailyLoading, setIsDailyLoading] = useState<boolean>(false);
  const [rolloverPending, setRolloverPending] = useState<boolean>(false);
  const [countdownLabel, setCountdownLabel] = useState<string>('');

  const [leaderboardMode, setLeaderboardMode] = useState<'daily' | 'infinite' | 'all'>('daily');
  const [leaderboard, setLeaderboard] = useState<ShuttleLeaderboardEntry[]>([]);
  const [isLeaderboardLoading, setIsLeaderboardLoading] = useState<boolean>(false);
  const [myRecords, setMyRecords] = useState<ShuttleRecordItem[]>([]);
  const [dailyClearedToday, setDailyClearedToday] = useState<boolean>(false);

  const [localStats, setLocalStats] = useState<ShuttleLocalStats>(() =>
    safeStorage.get<ShuttleLocalStats>(LOCAL_STATS_KEY, DEFAULT_LOCAL_STATS)
  );
  const [isSavingRecord, setIsSavingRecord] = useState<boolean>(false);
  const [recordSavedOk, setRecordSavedOk] = useState<boolean>(false);
  const [lastEfficiencyScore, setLastEfficiencyScore] = useState<number>(0);

  const [savedProgress, setSavedProgress] = useState<ShuttleSavedProgress | null>(null);
  const [highestStage, setHighestStage] = useState<number>(1);
  const [isLoadingSave, setIsLoadingSave] = useState<boolean>(false);
  const [isSavingProgress, setIsSavingProgress] = useState<boolean>(false);
  const [saveFeedback, setSaveFeedback] = useState<SaveActionFeedback | null>(null);

  const animSeqRef = useRef<number>(0);
  const saveSeqRef = useRef<number>(0);
  const reportedWinLevelRef = useRef<string | null>(null);
  const timerStartedRef = useRef<boolean>(false);
  const runStartPerfRef = useRef<number>(0);
  const accumulatedMsRef = useRef<number>(0);

  const resetTimer = useCallback(() => {
    timerStartedRef.current = false;
    runStartPerfRef.current = 0;
    accumulatedMsRef.current = 0;
    setElapsedMs(0);
  }, []);

  const fetchLeaderboard = useCallback(
    async (targetMode: 'daily' | 'infinite' | 'all' = leaderboardMode) => {
      setIsLeaderboardLoading(true);
      try {
        const res = await axios.get<{
          success: boolean;
          leaderboard?: ShuttleLeaderboardEntry[];
        }>(`/api/games/shuttle/leaderboard?mode=${targetMode}&limit=20`, {
          withCredentials: true,
        });
        if (res.data?.success && Array.isArray(res.data.leaderboard)) {
          setLeaderboard(res.data.leaderboard);
        } else {
          setLeaderboard([]);
        }
      } catch {
        setLeaderboard([]);
      } finally {
        setIsLeaderboardLoading(false);
      }
    },
    [leaderboardMode]
  );

  const fetchMyRecords = useCallback(async () => {
    try {
      const res = await axios.get<{
        success: boolean;
        dailyClearedToday?: boolean;
        records?: ShuttleRecordItem[];
      }>('/api/games/shuttle/my-records', {
        withCredentials: true,
      });
      if (res.data?.success) {
        setMyRecords(Array.isArray(res.data.records) ? res.data.records : []);
        setDailyClearedToday(Boolean(res.data.dailyClearedToday));
      }
    } catch {
      setMyRecords([]);
    }
  }, []);

  useEffect(() => {
    void fetchLeaderboard(leaderboardMode);
  }, [fetchLeaderboard, leaderboardMode]);

  useEffect(() => {
    void fetchMyRecords();
  }, [fetchMyRecords, user?.id]);

  // 저장된 진행 상태 조회 (로그인: 서버 클라우드 / 비로그인: 브라우저 로컬)
  const fetchSavedProgress = useCallback(async () => {
    if (isAuthLoading) return;
    if (!user) {
      const localEnv = loadLocalSavedEnvelope();
      setHighestStage(localEnv.highestStage);
      setSavedProgress(localEnv.save);
      return;
    }

    setIsLoadingSave(true);
    try {
      const res = await axios.get<{
        success: boolean;
        hasActiveSave?: boolean;
        highestStage?: number;
        save?: Omit<ShuttleSavedProgress, 'storage'> | null;
      }>('/api/games/shuttle/save', { withCredentials: true });

      if (res.data?.success) {
        const nextHighest = Math.max(1, Number(res.data.highestStage) || 1);
        setHighestStage(nextHighest);
        if (res.data.hasActiveSave && res.data.save) {
          setSavedProgress({ ...res.data.save, storage: 'cloud' });
        } else {
          setSavedProgress(null);
        }
      }
    } catch {
      setSavedProgress(null);
    } finally {
      setIsLoadingSave(false);
    }
  }, [isAuthLoading, user]);

  useEffect(() => {
    void fetchSavedProgress();
  }, [fetchSavedProgress]);

  // 타이머 구동: 몰입 모드 + playing 상태일 때 정확하게 경과 시간 갱신
  useEffect(() => {
    if (!isImmersive || gameState.status !== 'playing') {
      if (timerStartedRef.current && runStartPerfRef.current > 0) {
        accumulatedMsRef.current += performance.now() - runStartPerfRef.current;
        runStartPerfRef.current = 0;
        setElapsedMs(Math.round(accumulatedMsRef.current));
      }
      return;
    }

    timerStartedRef.current = true;
    runStartPerfRef.current = performance.now();

    const intervalId = window.setInterval(() => {
      if (runStartPerfRef.current > 0) {
        const total = accumulatedMsRef.current + (performance.now() - runStartPerfRef.current);
        setElapsedMs(Math.round(total));
      }
    }, 100);

    return () => {
      window.clearInterval(intervalId);
      if (runStartPerfRef.current > 0) {
        accumulatedMsRef.current += performance.now() - runStartPerfRef.current;
        runStartPerfRef.current = 0;
      }
    };
  }, [isImmersive, gameState.status]);

  // KST 자정 카운트다운 및 비파괴 롤오버 감지
  useEffect(() => {
    const updateRolloverState = () => {
      const nowMs = Date.now();
      const targetMs = Date.parse(dailyMeta.nextResetAtKst);
      const diffMs = Math.max(0, targetMs - nowMs);
      const totalSec = Math.floor(diffMs / 1000);
      const hh = String(Math.floor(totalSec / 3600)).padStart(2, '0');
      const mm = String(Math.floor((totalSec % 3600) / 60)).padStart(2, '0');
      const ss = String(totalSec % 60).padStart(2, '0');
      setCountdownLabel(`${hh}:${mm}:${ss}`);

      const currentKstDate = getClientKstDateString(nowMs);
      if (mode === 'daily' && (diffMs === 0 || currentKstDate !== dailyMeta.challengeDate)) {
        setRolloverPending(true);
      }
    };

    updateRolloverState();
    const timer = window.setInterval(updateRolloverState, 1000);
    const onVisibility = () => {
      if (!document.hidden) {
        updateRolloverState();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [mode, dailyMeta.challengeDate, dailyMeta.nextResetAtKst]);

  const loadLevelIntoBoard = useCallback(
    (nextLevel: ShuttleLevel) => {
      reportedWinLevelRef.current = null;
      setRecordSavedOk(false);
      setIsSavingRecord(false);
      setLastEfficiencyScore(0);
      setAnimEvent(null);
      resetTimer();
      setLevel(nextLevel);
      setGameState(createInitialState(nextLevel));
    },
    [resetTimer]
  );

  const loadDailyChallenge = useCallback(async () => {
    setIsDailyLoading(true);
    setRolloverPending(false);
    try {
      const res = await axios.get<{
        success: boolean;
        challengeDate: string;
        nextResetAtKst: string;
        seed: string;
        puzzle: ShuttleLevel;
        userBestRecord?: ShuttleRecordItem | null;
      }>('/api/games/shuttle/daily', {
        withCredentials: true,
      });

      if (res.data?.success && res.data.puzzle) {
        const hasValid12x12 =
          res.data.puzzle.rows === 12 &&
          res.data.puzzle.cols === 12 &&
          res.data.puzzle.vehicles.every((v) => v.dir !== undefined);
        const effectivePuzzle = hasValid12x12
          ? res.data.puzzle
          : buildLocalLevel('daily', 1, res.data.challengeDate);
        setDailyMeta({
          challengeDate: res.data.challengeDate,
          nextResetAtKst: res.data.nextResetAtKst,
          seed: res.data.seed,
          userBestRecord: res.data.userBestRecord ?? null,
        });
        loadLevelIntoBoard(effectivePuzzle);
        return;
      }
    } catch {
      // Fallback to deterministic local daily generator if API unavailable
    } finally {
      setIsDailyLoading(false);
    }

    const today = getClientKstDateString();
    setDailyMeta({
      challengeDate: today,
      nextResetAtKst: getClientNextKstMidnightIso(),
      seed: `veranex-shuttle-daily-${today}`,
      userBestRecord: null,
    });
    loadLevelIntoBoard(buildLocalLevel('daily', 1, today));
  }, [loadLevelIntoBoard]);

  const selectMode = useCallback(
    (nextMode: ShuttleMode) => {
      setMode(nextMode);
      setRolloverPending(false);
      if (nextMode === 'daily') {
        setStageNumber(1);
        void loadDailyChallenge();
      } else {
        const nextStage = nextMode === 'infinite' ? stageNumber : 1;
        setStageNumber(nextStage);
        loadLevelIntoBoard(buildLocalLevel(nextMode, nextStage));
      }
    },
    [loadDailyChallenge, loadLevelIntoBoard, stageNumber]
  );

  const jumpToStage = useCallback(
    (rawStage: number) => {
      const clamped = Math.max(1, Math.min(999, Math.floor(rawStage) || 1));
      setStageNumber(clamped);
      if (mode === 'daily') {
        setMode('infinite');
        loadLevelIntoBoard(buildLocalLevel('infinite', clamped));
      } else {
        loadLevelIntoBoard(buildLocalLevel(mode, clamped));
      }
    },
    [loadLevelIntoBoard, mode]
  );

  const resetCurrentLevel = useCallback(() => {
    loadLevelIntoBoard(level);
  }, [level, loadLevelIntoBoard]);

  const nextStage = useCallback(() => {
    if (mode === 'daily') {
      setMode('infinite');
      setStageNumber(1);
      loadLevelIntoBoard(buildLocalLevel('infinite', 1));
      return;
    }
    const next = stageNumber + 1;
    setStageNumber(next);
    loadLevelIntoBoard(buildLocalLevel(mode, next));
  }, [loadLevelIntoBoard, mode, stageNumber]);

  const startImmersive = useCallback(() => {
    setIsImmersive(true);
  }, []);

  const exitImmersive = useCallback(() => {
    setIsImmersive(false);
  }, []);

  // 수동 저장 전용 핸들러 (자동 저장 없음 — 명시적 버튼 클릭 시에만 저장)
  const saveCurrentProgress = useCallback(async (): Promise<SaveActionFeedback> => {
    const currentElapsedMs =
      runStartPerfRef.current > 0
        ? Math.max(0, Math.round(accumulatedMsRef.current + (performance.now() - runStartPerfRef.current)))
        : Math.max(0, Math.round(elapsedMs));

    const effStage = mode === 'daily' ? 1 : stageNumber;
    const modeLabel =
      mode === 'daily'
        ? '오늘의 출근길'
        : mode === 'practice'
          ? `연습 ST.${stageNumber}`
          : `무한 ST.${stageNumber}`;

    if (!user) {
      const nextHighest = Math.max(highestStage, effStage);
      const localSave: ShuttleSavedProgress = {
        mode,
        stageNumber: effStage,
        highestStage: nextHighest,
        challengeDate: mode === 'daily' ? dailyMeta.challengeDate : null,
        levelSeed: level.seed,
        level,
        gameState,
        elapsedMs: currentElapsedMs,
        updatedAt: new Date().toISOString(),
        storage: 'local',
      };
      const ok = safeStorage.set<LocalSaveEnvelope>(LOCAL_SAVE_KEY, {
        highestStage: nextHighest,
        save: localSave,
      });
      if (ok) {
        setSavedProgress(localSave);
        setHighestStage(nextHighest);
      }
      saveSeqRef.current += 1;
      const fb: SaveActionFeedback = {
        id: saveSeqRef.current,
        ok,
        storage: 'local',
        message: ok
          ? `이 브라우저에 저장되었습니다 (${modeLabel} · 로그인 시 클라우드 저장)`
          : '브라우저 로컬 저장소를 사용할 수 없습니다.',
      };
      setSaveFeedback(fb);
      return fb;
    }

    setIsSavingProgress(true);
    try {
      const res = await axios.put<{
        success: boolean;
        highestStage?: number;
        save?: Omit<ShuttleSavedProgress, 'storage'>;
      }>(
        '/api/games/shuttle/save',
        {
          mode,
          stageNumber: effStage,
          challengeDate: mode === 'daily' ? dailyMeta.challengeDate : null,
          levelSeed: level.seed,
          level,
          gameState,
          elapsedMs: currentElapsedMs,
        },
        { withCredentials: true }
      );

      if (res.data?.success && res.data.save) {
        const nextHighest = Math.max(1, Number(res.data.highestStage) || effStage);
        setHighestStage(nextHighest);
        setSavedProgress({ ...res.data.save, storage: 'cloud' });
        saveSeqRef.current += 1;
        const fb: SaveActionFeedback = {
          id: saveSeqRef.current,
          ok: true,
          storage: 'cloud',
          message: `클라우드에 저장되었습니다 (${modeLabel} · 이동 ${gameState.movesCount}회)`,
        };
        setSaveFeedback(fb);
        return fb;
      }
    } catch {
      // handled below
    } finally {
      setIsSavingProgress(false);
    }

    saveSeqRef.current += 1;
    const errFb: SaveActionFeedback = {
      id: saveSeqRef.current,
      ok: false,
      storage: 'cloud',
      message: '서버 저장에 실패했습니다. 잠시 후 다시 시도해 주세요.',
    };
    setSaveFeedback(errFb);
    return errFb;
  }, [dailyMeta.challengeDate, elapsedMs, gameState, highestStage, level, mode, stageNumber, user]);

  const resumeSavedProgress = useCallback((): boolean => {
    if (!savedProgress) return false;
    reportedWinLevelRef.current = null;
    setRecordSavedOk(false);
    setIsSavingRecord(false);
    setLastEfficiencyScore(0);
    setAnimEvent(null);
    setRolloverPending(false);

    timerStartedRef.current = false;
    runStartPerfRef.current = 0;
    accumulatedMsRef.current = savedProgress.elapsedMs;
    setElapsedMs(savedProgress.elapsedMs);

    setMode(savedProgress.mode);
    setStageNumber(savedProgress.mode === 'daily' ? 1 : savedProgress.stageNumber);
    if (savedProgress.mode === 'daily' && savedProgress.challengeDate) {
      setDailyMeta((prev) => ({
        ...prev,
        challengeDate: savedProgress.challengeDate ?? prev.challengeDate,
        seed: savedProgress.levelSeed || prev.seed,
      }));
    }
    setLevel(savedProgress.level);
    setGameState(savedProgress.gameState);
    setIsImmersive(true);

    saveSeqRef.current += 1;
    setSaveFeedback({
      id: saveSeqRef.current,
      ok: true,
      storage: savedProgress.storage,
      message:
        savedProgress.storage === 'cloud'
          ? '클라우드 저장 지점부터 이어서 시작합니다.'
          : '브라우저에 저장된 지점부터 이어서 시작합니다.',
    });
    return true;
  }, [savedProgress]);

  const clearSavedProgress = useCallback(async (): Promise<void> => {
    if (!user) {
      safeStorage.set<LocalSaveEnvelope>(LOCAL_SAVE_KEY, {
        highestStage,
        save: null,
      });
      setSavedProgress(null);
      saveSeqRef.current += 1;
      setSaveFeedback({
        id: saveSeqRef.current,
        ok: true,
        storage: 'local',
        message: '이 브라우저의 저장 데이터를 비웠습니다.',
      });
      return;
    }

    setIsSavingProgress(true);
    try {
      const res = await axios.post<{ success: boolean; highestStage?: number }>(
        '/api/games/shuttle/save/clear',
        {},
        { withCredentials: true }
      );
      if (res.data?.success) {
        if (typeof res.data.highestStage === 'number') {
          setHighestStage(Math.max(1, res.data.highestStage));
        }
        setSavedProgress(null);
        saveSeqRef.current += 1;
        setSaveFeedback({
          id: saveSeqRef.current,
          ok: true,
          storage: 'cloud',
          message: '클라우드 저장 데이터를 비웠습니다.',
        });
      }
    } catch {
      saveSeqRef.current += 1;
      setSaveFeedback({
        id: saveSeqRef.current,
        ok: false,
        storage: 'cloud',
        message: '저장 데이터 초기화에 실패했습니다.',
      });
    } finally {
      setIsSavingProgress(false);
    }
  }, [highestStage, user]);

  const handleVictoryPersistence = useCallback(
    async (wonState: ShuttleGameState, clearTimeMs: number) => {
      const runKey = `${level.id}#${wonState.movesCount}`;
      if (reportedWinLevelRef.current === runKey) return;
      reportedWinLevelRef.current = runKey;

      const remainingHalfSlots = getRemainingHalfSlots(wonState);
      const effScore = computeClientEfficiencyScore(remainingHalfSlots, clearTimeMs);
      setLastEfficiencyScore(effScore);

      const newRecord: ShuttleRecordItem = {
        mode,
        stageNumber: mode === 'daily' ? 1 : stageNumber,
        challengeDate: mode === 'daily' ? dailyMeta.challengeDate : null,
        remainingHalfSlots,
        clearTimeMs,
        movesCount: wonState.movesCount,
        efficiencyScore: effScore,
        createdAt: new Date().toISOString(),
      };

      setLocalStats((prev) => {
        const nextDailyDates =
          mode === 'daily' && !prev.dailyClearedDates.includes(dailyMeta.challengeDate)
            ? [...prev.dailyClearedDates, dailyMeta.challengeDate]
            : prev.dailyClearedDates;

        const next: ShuttleLocalStats = {
          totalClears: prev.totalClears + 1,
          bestStage: mode === 'daily' ? prev.bestStage : Math.max(prev.bestStage, stageNumber),
          bestRemainingHalfSlots: Math.max(prev.bestRemainingHalfSlots, remainingHalfSlots),
          bestTimeMs:
            prev.bestTimeMs === null ? clearTimeMs : Math.min(prev.bestTimeMs, clearTimeMs),
          dailyClearedDates: nextDailyDates,
          recentRecords: [newRecord, ...prev.recentRecords].slice(0, 20),
        };
        safeStorage.set<ShuttleLocalStats>(LOCAL_STATS_KEY, next);
        return next;
      });

      if (mode === 'daily') {
        setDailyClearedToday(true);
      }

      if (!user) {
        return;
      }

      setIsSavingRecord(true);
      try {
        const res = await axios.post<{
          success: boolean;
          efficiencyScore?: number;
        }>(
          '/api/games/shuttle/record',
          {
            mode,
            stageNumber: mode === 'daily' ? 1 : stageNumber,
            challengeDate: mode === 'daily' ? dailyMeta.challengeDate : undefined,
            remainingHalfSlots,
            clearTimeMs: Math.max(100, Math.round(clearTimeMs)),
            movesCount: Math.max(1, wonState.movesCount),
          },
          { withCredentials: true }
        );

        if (res.data?.success) {
          setRecordSavedOk(true);
          if (typeof res.data.efficiencyScore === 'number') {
            setLastEfficiencyScore(res.data.efficiencyScore);
          }
          sendToPortal('MISSION_CLEAR');
          const targetWindow =
            window.opener || (window.parent !== window ? window.parent : null);
          if (targetWindow) {
            targetWindow.postMessage(
              { type: 'GAME_SCORE_UPDATED', gameId: 'shuttle', score: effScore },
              '*'
            );
          }
          void fetchLeaderboard(leaderboardMode);
          void fetchMyRecords();
        }
      } catch {
        // Keep local stats if API save fails
      } finally {
        setIsSavingRecord(false);
      }
    },
    [
      dailyMeta.challengeDate,
      fetchLeaderboard,
      fetchMyRecords,
      leaderboardMode,
      level.id,
      mode,
      sendToPortal,
      stageNumber,
      user,
    ]
  );

  const dispatch = useCallback(
    (vehicleId: string) => {
      if (gameState.status !== 'playing') return null;

      const vehicle = gameState.vehiclesOnGrid.find((v) => v.id === vehicleId);
      const prevFrontMystery =
        gameState.queue.length > 0 &&
        gameState.queue.some((p, idx) => idx > 0 && p.isMystery && !p.revealed);

      const prevStationSnapshot = gameState.stationVehicles;
      const res = dispatchVehicle(gameState, vehicleId);
      animSeqRef.current += 1;
      const eventId = animSeqRef.current;

      if (!res.accepted) {
        setGameState(res.state);
        const rejEvent: ShuttleAnimEvent = {
          id: eventId,
          type: 'reject',
          vehicleId,
          reason: res.rejectReason ?? 'BLOCKED',
          blockInfo: res.blockInfo,
          timestamp: performance.now(),
        };
        setAnimEvent(rejEvent);
        return { accepted: false as const, event: rejEvent, state: res.state };
      }

      const nextFrontRevealed =
        prevFrontMystery &&
        res.state.queue.length > 0 &&
        res.state.queue[0].isMystery &&
        res.state.queue[0].revealed;

      setGameState(res.state);
      const okEvent: ShuttleAnimEvent = {
        id: eventId,
        type: 'dispatch',
        vehicle: vehicle ?? {
          id: vehicleId,
          type: 'standard',
          color: 'cyan',
          row: 0,
          col: 0,
          dir: 'N',
          capacity: 4,
          halfSlots: 2,
        },
        exitPath: res.exitPath,
        activatedGates: res.activatedGates,
        boardingEvents: res.boardingEvents,
        departedVehicles: res.departedVehicles,
        prevStationVehicles: prevStationSnapshot,
        revealedMystery: nextFrontRevealed,
        timestamp: performance.now(),
      };
      setAnimEvent(okEvent);

      if (res.state.status === 'won') {
        const finalTime =
          runStartPerfRef.current > 0
            ? Math.round(accumulatedMsRef.current + (performance.now() - runStartPerfRef.current))
            : Math.max(100, elapsedMs);
        setElapsedMs(finalTime);
        void handleVictoryPersistence(res.state, finalTime);
      }

      return { accepted: true as const, event: okEvent, state: res.state };
    },
    [elapsedMs, gameState, handleVictoryPersistence]
  );

  return {
    user,
    isAuthLoading,
    mode,
    stageNumber,
    level,
    gameState,
    isImmersive,
    elapsedMs,
    animEvent,
    dailyMeta,
    isDailyLoading,
    rolloverPending,
    countdownLabel,
    leaderboardMode,
    setLeaderboardMode,
    leaderboard,
    isLeaderboardLoading,
    fetchLeaderboard,
    myRecords,
    dailyClearedToday,
    localStats,
    isSavingRecord,
    recordSavedOk,
    lastEfficiencyScore,
    savedProgress,
    highestStage,
    isLoadingSave,
    isSavingProgress,
    saveFeedback,
    selectMode,
    jumpToStage,
    resetCurrentLevel,
    nextStage,
    startImmersive,
    exitImmersive,
    loadDailyChallenge,
    dispatch,
    saveCurrentProgress,
    resumeSavedProgress,
    clearSavedProgress,
  };
}
