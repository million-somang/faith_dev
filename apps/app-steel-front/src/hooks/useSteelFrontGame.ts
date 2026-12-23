import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import axios from 'axios';
import { useAuth, usePortalMessenger, type MiniAppUser } from '@faithportal/mini-app-sdk';
import {
  STARTER_SUPPORT_IDS,
  SUPPORT_MAP,
  UNLOCK_QUEUE,
} from '../data/supports';
import { STARTER_UNIT_IDS, UNIT_MAP } from '../data/units';
import {
  continueEndlessMode,
  createInitialGameState,
  placeUnit,
  repairUnit,
  sellUnit,
  setGameStatus,
  startNextWave,
  stepSimulation,
  toggleSpeedMultiplier,
  triggerEmergencyRecovery,
  triggerSupportSkill,
  upgradeUnit,
  type SimulationActionResult,
  type SupportTargetInput,
} from '../engine/simulator';
import type {
  AllyUnitId,
  MapId,
  OutpostUpgrades,
  PersistentMetaState,
  RawSteelFrontLeaderboardRow,
  SimulationAudioEvent,
  SteelFrontGameState,
  SteelFrontLeaderboardEntry,
  SupportSkillId,
  UnlockQueueItem,
} from '../types/steelFront';
import {
  parseSteelFrontMetadata,
  safeStorage,
  sanitizeIntegerScore,
  sanitizeText,
} from '../utils/security';

const META_STORAGE_KEY = 'vera_steel_front_meta_v1';

const DEFAULT_META_STATE: PersistentMetaState = {
  rewardCores: 0,
  unlockedUnits: [...STARTER_UNIT_IDS],
  unlockedSupports: [...STARTER_SUPPORT_IDS],
  selectedDeck: [...STARTER_UNIT_IDS],
  selectedSupports: [...STARTER_SUPPORT_IDS],
  selectedMap: 's-curve',
  outpost: {
    wallDurabilityLv: 0,
    startingFundsLv: 0,
    armyFirepowerLv: 0,
  },
  bestWave: 0,
  bestScore: 0,
  totalClears: 0,
  isMuted: false,
};

function normalizeMetaState(raw: unknown): PersistentMetaState {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return DEFAULT_META_STATE;
  }
  const obj = raw as Partial<PersistentMetaState>;

  const unlockedUnitSet = new Set<AllyUnitId>(STARTER_UNIT_IDS);
  if (Array.isArray(obj.unlockedUnits)) {
    for (const id of obj.unlockedUnits) {
      if (typeof id === 'string' && Object.prototype.hasOwnProperty.call(UNIT_MAP, id)) {
        unlockedUnitSet.add(id as AllyUnitId);
      }
    }
  }
  const unlockedUnits = Array.from(unlockedUnitSet);

  const unlockedSupportSet = new Set<SupportSkillId>(STARTER_SUPPORT_IDS);
  if (Array.isArray(obj.unlockedSupports)) {
    for (const id of obj.unlockedSupports) {
      if (typeof id === 'string' && Object.prototype.hasOwnProperty.call(SUPPORT_MAP, id)) {
        unlockedSupportSet.add(id as SupportSkillId);
      }
    }
  }
  const unlockedSupports = Array.from(unlockedSupportSet);

  const validDeck: AllyUnitId[] = [];
  if (Array.isArray(obj.selectedDeck)) {
    for (const id of obj.selectedDeck) {
      if (
        typeof id === 'string' &&
        unlockedUnitSet.has(id as AllyUnitId) &&
        !validDeck.includes(id as AllyUnitId) &&
        validDeck.length < 4
      ) {
        validDeck.push(id as AllyUnitId);
      }
    }
  }
  for (const fallbackId of unlockedUnits) {
    if (validDeck.length >= 4) break;
    if (!validDeck.includes(fallbackId)) validDeck.push(fallbackId);
  }

  const validSupports: SupportSkillId[] = [];
  if (Array.isArray(obj.selectedSupports)) {
    for (const id of obj.selectedSupports) {
      if (
        typeof id === 'string' &&
        unlockedSupportSet.has(id as SupportSkillId) &&
        !validSupports.includes(id as SupportSkillId) &&
        validSupports.length < 2
      ) {
        validSupports.push(id as SupportSkillId);
      }
    }
  }
  for (const fallbackId of unlockedSupports) {
    if (validSupports.length >= 2) break;
    if (!validSupports.includes(fallbackId)) validSupports.push(fallbackId);
  }

  const rawOutpost = obj.outpost as Partial<OutpostUpgrades> | undefined;
  const clampLv = (val: unknown) =>
    typeof val === 'number' && Number.isFinite(val)
      ? Math.max(0, Math.min(10, Math.round(val)))
      : 0;

  return {
    rewardCores: sanitizeIntegerScore(obj.rewardCores),
    unlockedUnits,
    unlockedSupports,
    selectedDeck: validDeck,
    selectedSupports: validSupports,
    selectedMap: obj.selectedMap === 'y-branch' ? 'y-branch' : 's-curve',
    outpost: {
      wallDurabilityLv: clampLv(rawOutpost?.wallDurabilityLv),
      startingFundsLv: clampLv(rawOutpost?.startingFundsLv),
      armyFirepowerLv: clampLv(rawOutpost?.armyFirepowerLv),
    },
    bestWave: sanitizeIntegerScore(obj.bestWave),
    bestScore: sanitizeIntegerScore(obj.bestScore),
    totalClears: sanitizeIntegerScore(obj.totalClears),
    isMuted: obj.isMuted === true,
  };
}

export function getOutpostUpgradeCost(currentLevel: number): number | null {
  if (currentLevel >= 10) return null;
  return currentLevel < 5 ? 1 : 2;
}

export type ScoreSubmitStatus = 'idle' | 'submitting' | 'submitted' | 'guest' | 'error';

export interface SteelFrontGameControls {
  readonly meta: PersistentMetaState;
  readonly gameState: SteelFrontGameState;
  readonly callsign: string;
  readonly setCallsign: (value: string) => void;
  readonly feedbackMessage: string | null;
  readonly showFeedback: (msg: string) => void;
  readonly clearFeedback: () => void;
  readonly nextUnlockItem: UnlockQueueItem | null;
  readonly user: MiniAppUser | null;
  readonly isAuthLoading: boolean;
  readonly leaderboard: readonly SteelFrontLeaderboardEntry[];
  readonly isLeaderboardLoading: boolean;
  readonly leaderboardError: string | null;
  readonly scoreSubmitStatus: ScoreSubmitStatus;
  readonly refreshLeaderboard: () => Promise<void>;
  readonly startWave: () => boolean;
  readonly togglePause: () => void;
  readonly toggleSpeed: () => void;
  readonly restartRun: (mapOverride?: MapId) => void;
  readonly continueEndless: () => boolean;
  readonly deployUnit: (unitId: AllyUnitId, col: number, row: number) => boolean;
  readonly upgradePlacedUnit: (instanceId: string) => boolean;
  readonly repairPlacedUnit: (instanceId: string) => boolean;
  readonly sellPlacedUnit: (instanceId: string) => boolean;
  readonly activateSupport: (supportId: SupportSkillId, target: SupportTargetInput) => boolean;
  readonly activateEmergency: () => boolean;
  readonly unlockNextCoreItem: () => boolean;
  readonly upgradeOutpostStat: (stat: keyof OutpostUpgrades) => boolean;
  readonly selectDeckUnit: (unitId: AllyUnitId, slotIndex?: number) => void;
  readonly selectDeckSupport: (supportId: SupportSkillId, slotIndex?: number) => void;
  readonly switchMap: (mapId: MapId) => void;
  readonly setMutedMeta: (muted: boolean) => void;
  readonly submitScoreNow: () => Promise<void>;
}

export function useSteelFrontGame(
  onAudioEvent?: (event: SimulationAudioEvent) => void,
  isBattleActive = false
): SteelFrontGameControls {
  const { user, isLoading: isAuthLoading } = useAuth();
  const { sendToPortal } = usePortalMessenger();

  const isBattleActiveRef = useRef<boolean>(isBattleActive);
  isBattleActiveRef.current = isBattleActive;

  const [meta, setMeta] = useState<PersistentMetaState>(() =>
    normalizeMetaState(safeStorage.get<unknown>(META_STORAGE_KEY, DEFAULT_META_STATE))
  );
  const metaRef = useRef<PersistentMetaState>(meta);
  metaRef.current = meta;

  const [gameState, setGameState] = useState<SteelFrontGameState>(() =>
    createInitialGameState(meta.selectedMap, meta.outpost)
  );
  const gameStateRef = useRef<SteelFrontGameState>(gameState);
  gameStateRef.current = gameState;

  const [callsign, setCallsignState] = useState<string>('강철 전선 1소대');
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);
  const [leaderboard, setLeaderboard] = useState<readonly SteelFrontLeaderboardEntry[]>([]);
  const [isLeaderboardLoading, setIsLeaderboardLoading] = useState<boolean>(false);
  const [leaderboardError, setLeaderboardError] = useState<string | null>(null);
  const [scoreSubmitStatus, setScoreSubmitStatus] = useState<ScoreSubmitStatus>('idle');

  const onAudioEventRef = useRef(onAudioEvent);
  onAudioEventRef.current = onAudioEvent;

  const lastCreditedCoresRef = useRef<number>(0);
  const runIdRef = useRef<number>(1);
  const submittedRunIdRef = useRef<number | null>(null);
  const victoryRecordedRunIdRef = useRef<number | null>(null);
  const feedbackTimerRef = useRef<number | null>(null);

  const showFeedback = useCallback((msg: string) => {
    setFeedbackMessage(msg);
    if (feedbackTimerRef.current !== null) {
      window.clearTimeout(feedbackTimerRef.current);
    }
    feedbackTimerRef.current = window.setTimeout(() => {
      setFeedbackMessage(null);
    }, 2600);
  }, []);

  const clearFeedback = useCallback(() => {
    setFeedbackMessage(null);
  }, []);

  useEffect(() => {
    return () => {
      if (feedbackTimerRef.current !== null) {
        window.clearTimeout(feedbackTimerRef.current);
      }
    };
  }, []);

  const updateMeta = useCallback(
    (updater: (prev: PersistentMetaState) => PersistentMetaState) => {
      setMeta((prev) => {
        const next = updater(prev);
        metaRef.current = next;
        safeStorage.set(META_STORAGE_KEY, next);
        return next;
      });
    },
    []
  );

  const setCallsign = useCallback((value: string) => {
    setCallsignState(sanitizeText(value, 32));
  }, []);

  const refreshLeaderboard = useCallback(async () => {
    setIsLeaderboardLoading(true);
    setLeaderboardError(null);
    try {
      const { data } = await axios.get<{
        success?: boolean;
        leaderboard?: RawSteelFrontLeaderboardRow[];
      }>('/api/games/steel-front/leaderboard', {
        withCredentials: true,
        timeout: 8000,
      });

      const rows = Array.isArray(data?.leaderboard) ? data.leaderboard : [];
      const mapped: SteelFrontLeaderboardEntry[] = rows.map((row, idx) => {
        const parsedMeta = parseSteelFrontMetadata(row.metadata);
        return {
          rank: idx + 1,
          email: typeof row.email === 'string' ? row.email : null,
          score: sanitizeIntegerScore(row.score),
          wave: parsedMeta.wave,
          kills: parsedMeta.kills,
          mapId: parsedMeta.mapId,
          created_at: typeof row.created_at === 'string' ? row.created_at : '',
        };
      });
      setLeaderboard(mapped);
    } catch {
      setLeaderboardError('명예의 전당 데이터를 불러오는 중 일시적인 오류가 발생했습니다.');
    } finally {
      setIsLeaderboardLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshLeaderboard();
  }, [refreshLeaderboard]);

  const submitScoreForState = useCallback(
    async (targetState: SteelFrontGameState, force = false) => {
      if (!force && submittedRunIdRef.current === runIdRef.current) return;

      if (!user) {
        setScoreSubmitStatus('guest');
        return;
      }

      const finalScore = sanitizeIntegerScore(targetState.score);
      submittedRunIdRef.current = runIdRef.current;
      setScoreSubmitStatus('submitting');

      try {
        await axios.post(
          '/api/games/steel-front/score',
          {
            score: finalScore,
            metadata: {
              wave: targetState.wave,
              kills: targetState.kills,
              mapId: targetState.mapId,
              isEndless: targetState.isEndless,
              victory: targetState.status === 'victory' || targetState.wave > 10,
            },
          },
          { withCredentials: true, timeout: 8000 }
        );

        setScoreSubmitStatus('submitted');
        sendToPortal('MISSION_CLEAR', { gameId: 'steel-front', score: finalScore });

        const messagePayload = {
          type: 'GAME_SCORE_UPDATED',
          gameId: 'steel-front',
          score: finalScore,
        };
        if (window.opener && window.opener !== window) {
          window.opener.postMessage(messagePayload, '*');
        }
        if (window.parent && window.parent !== window) {
          window.parent.postMessage(messagePayload, '*');
        }

        void refreshLeaderboard();
      } catch {
        setScoreSubmitStatus('error');
        submittedRunIdRef.current = null;
      }
    },
    [refreshLeaderboard, sendToPortal, user]
  );

  const submitScoreNow = useCallback(async () => {
    await submitScoreForState(gameStateRef.current, true);
  }, [submitScoreForState]);

  // Sync earned cores, best records, and automatic score submission on game transitions
  useEffect(() => {
    const earnedDelta = gameState.coresEarnedThisRun - lastCreditedCoresRef.current;
    const isVictoryNow =
      gameState.status === 'victory' && victoryRecordedRunIdRef.current !== runIdRef.current;

    if (
      earnedDelta > 0 ||
      gameState.wave > metaRef.current.bestWave ||
      gameState.score > metaRef.current.bestScore ||
      isVictoryNow
    ) {
      if (earnedDelta > 0) {
        lastCreditedCoresRef.current = gameState.coresEarnedThisRun;
      }
      if (isVictoryNow) {
        victoryRecordedRunIdRef.current = runIdRef.current;
      }
      updateMeta((prev) => ({
        ...prev,
        rewardCores: prev.rewardCores + Math.max(0, earnedDelta),
        bestWave: Math.max(prev.bestWave, gameState.wave),
        bestScore: Math.max(prev.bestScore, gameState.score),
        totalClears: prev.totalClears + (isVictoryNow ? 1 : 0),
      }));
    }

    if (gameState.status === 'victory' || gameState.status === 'defeat') {
      void submitScoreForState(gameState);
    }
  }, [
    gameState,
    gameState.coresEarnedThisRun,
    gameState.score,
    gameState.status,
    gameState.wave,
    submitScoreForState,
    updateMeta,
  ]);

  // Start 5.0s prep countdown immediately when battle becomes active from ready state
  useEffect(() => {
    if (!isBattleActive) return;
    setGameState((prev) =>
      prev.status === 'ready' ? setGameStatus(prev, 'playing') : prev
    );
  }, [isBattleActive]);

  // requestAnimationFrame simulation loop (paused outside active battle)
  useEffect(() => {
    if (!isBattleActive || gameState.status !== 'playing') return;

    let rafId = 0;
    let lastTime = performance.now();

    const loop = (now: number) => {
      const dtSec = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      setGameState((prev) => {
        if (!isBattleActiveRef.current || prev.status !== 'playing') return prev;
        return stepSimulation(prev, dtSec, metaRef.current.outpost, (ev) => {
          onAudioEventRef.current?.(ev);
        });
      });

      rafId = window.requestAnimationFrame(loop);
    };

    rafId = window.requestAnimationFrame(loop);
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [gameState.status, isBattleActive]);

  const applyAction = useCallback(
    (res: SimulationActionResult): boolean => {
      if (!res.ok) {
        if (res.reason) showFeedback(res.reason);
        return false;
      }
      setGameState(res.state);
      return true;
    },
    [showFeedback]
  );

  const startWave = useCallback((): boolean => {
    const res = startNextWave(gameStateRef.current, (ev) => {
      onAudioEventRef.current?.(ev);
    });
    if (res.ok) {
      setGameState(res.state);
      return true;
    }
    if (res.reason) showFeedback(res.reason);
    return false;
  }, [showFeedback]);

  const togglePause = useCallback(() => {
    setGameState((prev) => {
      if (prev.status === 'playing') return setGameStatus(prev, 'paused');
      if (prev.status === 'paused') return setGameStatus(prev, 'playing');
      return prev;
    });
  }, []);

  const toggleSpeed = useCallback(() => {
    setGameState((prev) => toggleSpeedMultiplier(prev));
  }, []);

  const restartRun = useCallback((mapOverride?: MapId) => {
    const targetMap = mapOverride ?? metaRef.current.selectedMap;
    runIdRef.current += 1;
    lastCreditedCoresRef.current = 0;
    submittedRunIdRef.current = null;
    victoryRecordedRunIdRef.current = null;
    setScoreSubmitStatus('idle');
    const initial = createInitialGameState(targetMap, metaRef.current.outpost);
    setGameState(isBattleActiveRef.current ? setGameStatus(initial, 'playing') : initial);
  }, []);

  const continueEndless = useCallback((): boolean => {
    submittedRunIdRef.current = null;
    setScoreSubmitStatus('idle');
    return applyAction(
      continueEndlessMode(gameStateRef.current, (ev) => {
        onAudioEventRef.current?.(ev);
      })
    );
  }, [applyAction]);

  const deployUnit = useCallback(
    (unitId: AllyUnitId, col: number, row: number): boolean => {
      return applyAction(placeUnit(gameStateRef.current, unitId, col, row));
    },
    [applyAction]
  );

  const upgradePlacedUnit = useCallback(
    (instanceId: string): boolean => {
      return applyAction(upgradeUnit(gameStateRef.current, instanceId));
    },
    [applyAction]
  );

  const repairPlacedUnit = useCallback(
    (instanceId: string): boolean => {
      return applyAction(
        repairUnit(gameStateRef.current, instanceId, (ev) => {
          onAudioEventRef.current?.(ev);
        })
      );
    },
    [applyAction]
  );

  const sellPlacedUnit = useCallback(
    (instanceId: string): boolean => {
      return applyAction(sellUnit(gameStateRef.current, instanceId));
    },
    [applyAction]
  );

  const activateSupport = useCallback(
    (supportId: SupportSkillId, target: SupportTargetInput): boolean => {
      return applyAction(
        triggerSupportSkill(gameStateRef.current, supportId, target, (ev) => {
          onAudioEventRef.current?.(ev);
        })
      );
    },
    [applyAction]
  );

  const activateEmergency = useCallback((): boolean => {
    return applyAction(
      triggerEmergencyRecovery(gameStateRef.current, (ev) => {
        onAudioEventRef.current?.(ev);
      })
    );
  }, [applyAction]);

  const nextUnlockItem = useMemo<UnlockQueueItem | null>(() => {
    for (const item of UNLOCK_QUEUE) {
      if (item.kind === 'unit' && !meta.unlockedUnits.includes(item.id)) {
        return item;
      }
      if (item.kind === 'support' && !meta.unlockedSupports.includes(item.id)) {
        return item;
      }
    }
    return null;
  }, [meta.unlockedSupports, meta.unlockedUnits]);

  const unlockNextCoreItem = useCallback((): boolean => {
    if (!nextUnlockItem) {
      showFeedback('모든 유닛과 전술 지원이 이미 해금되었습니다.');
      return false;
    }
    if (metaRef.current.rewardCores < nextUnlockItem.coreCost) {
      showFeedback(`보상 코어가 부족합니다. (필요: ${nextUnlockItem.coreCost} 코어)`);
      return false;
    }
    updateMeta((prev) => {
      if (nextUnlockItem.kind === 'unit') {
        const nextUnlocked = prev.unlockedUnits.includes(nextUnlockItem.id)
          ? prev.unlockedUnits
          : [...prev.unlockedUnits, nextUnlockItem.id];
        return {
          ...prev,
          rewardCores: prev.rewardCores - nextUnlockItem.coreCost,
          unlockedUnits: nextUnlocked,
        };
      }
      const nextUnlockedSupports = prev.unlockedSupports.includes(nextUnlockItem.id)
        ? prev.unlockedSupports
        : [...prev.unlockedSupports, nextUnlockItem.id];
      return {
        ...prev,
        rewardCores: prev.rewardCores - nextUnlockItem.coreCost,
        unlockedSupports: nextUnlockedSupports,
      };
    });
    showFeedback(`${nextUnlockItem.name} 해금 완료!`);
    return true;
  }, [nextUnlockItem, showFeedback, updateMeta]);

  const upgradeOutpostStat = useCallback(
    (stat: keyof OutpostUpgrades): boolean => {
      const currentLv = metaRef.current.outpost[stat];
      const cost = getOutpostUpgradeCost(currentLv);
      if (cost === null) {
        showFeedback('이미 최고 레벨(Lv.10)입니다.');
        return false;
      }
      if (metaRef.current.rewardCores < cost) {
        showFeedback(`보상 코어가 부족합니다. (필요: ${cost} 코어)`);
        return false;
      }

      updateMeta((prev) => ({
        ...prev,
        rewardCores: prev.rewardCores - cost,
        outpost: {
          ...prev.outpost,
          [stat]: prev.outpost[stat] + 1,
        },
      }));
      showFeedback('전초기지 영구 강화 완료! 다음 작전부터 최대 효과가 적용됩니다.');
      return true;
    },
    [showFeedback, updateMeta]
  );

  const selectDeckUnit = useCallback(
    (unitId: AllyUnitId, slotIndex?: number) => {
      if (!metaRef.current.unlockedUnits.includes(unitId)) {
        showFeedback('아직 해금되지 않은 유닛입니다.');
        return;
      }
      updateMeta((prev) => {
        const existingIdx = prev.selectedDeck.indexOf(unitId);
        if (existingIdx >= 0) {
          if (typeof slotIndex === 'number' && slotIndex >= 0 && slotIndex < 4 && slotIndex !== existingIdx) {
            const swapped = [...prev.selectedDeck];
            const prevAtSlot = swapped[slotIndex];
            swapped[slotIndex] = unitId;
            swapped[existingIdx] = prevAtSlot;
            return { ...prev, selectedDeck: swapped };
          }
          return prev;
        }
        if (typeof slotIndex === 'number' && slotIndex >= 0 && slotIndex < 4) {
          const updated = [...prev.selectedDeck];
          updated[slotIndex] = unitId;
          return { ...prev, selectedDeck: updated };
        }
        const nextDeck: AllyUnitId[] = [...prev.selectedDeck.slice(1), unitId];
        return {
          ...prev,
          selectedDeck: nextDeck,
        };
      });
    },
    [showFeedback, updateMeta]
  );

  const selectDeckSupport = useCallback(
    (supportId: SupportSkillId, slotIndex?: number) => {
      if (!metaRef.current.unlockedSupports.includes(supportId)) {
        showFeedback('아직 해금되지 않은 전술 지원입니다.');
        return;
      }
      updateMeta((prev) => {
        const existingIdx = prev.selectedSupports.indexOf(supportId);
        if (existingIdx >= 0) {
          if (typeof slotIndex === 'number' && (slotIndex === 0 || slotIndex === 1) && slotIndex !== existingIdx) {
            return { ...prev, selectedSupports: [prev.selectedSupports[1], prev.selectedSupports[0]] };
          }
          return prev;
        }
        if (typeof slotIndex === 'number' && (slotIndex === 0 || slotIndex === 1)) {
          const updated: [SupportSkillId, SupportSkillId] = [
            prev.selectedSupports[0],
            prev.selectedSupports[1],
          ];
          updated[slotIndex] = supportId;
          return { ...prev, selectedSupports: updated };
        }
        const nextSupports: SupportSkillId[] = [prev.selectedSupports[1], supportId];
        return {
          ...prev,
          selectedSupports: nextSupports,
        };
      });
    },
    [showFeedback, updateMeta]
  );

  const switchMap = useCallback(
    (mapId: MapId) => {
      updateMeta((prev) => ({
        ...prev,
        selectedMap: mapId,
      }));
      restartRun(mapId);
    },
    [restartRun, updateMeta]
  );

  const setMutedMeta = useCallback(
    (muted: boolean) => {
      updateMeta((prev) => ({
        ...prev,
        isMuted: muted,
      }));
    },
    [updateMeta]
  );

  return {
    meta,
    gameState,
    callsign,
    setCallsign,
    feedbackMessage,
    showFeedback,
    clearFeedback,
    nextUnlockItem,
    user,
    isAuthLoading,
    leaderboard,
    isLeaderboardLoading,
    leaderboardError,
    scoreSubmitStatus,
    refreshLeaderboard,
    startWave,
    togglePause,
    toggleSpeed,
    restartRun,
    continueEndless,
    deployUnit,
    upgradePlacedUnit,
    repairPlacedUnit,
    sellPlacedUnit,
    activateSupport,
    activateEmergency,
    unlockNextCoreItem,
    upgradeOutpostStat,
    selectDeckUnit,
    selectDeckSupport,
    switchMap,
    setMutedMeta,
    submitScoreNow,
  };
}
