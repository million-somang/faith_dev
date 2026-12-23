import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Award,
  BookOpen,
  Crosshair,
  HelpCircle,
  Link2,
  Shield,
  Volume2,
  VolumeX,
  Wrench,
} from 'lucide-react';
import { SUPPORT_MAP } from './data/supports';
import { SYNERGY_MAP, computeActiveSynergies } from './data/synergies';
import { UNIT_MAP } from './data/units';
import { getWaveSpec } from './engine/waves';
import type { SupportTargetInput } from './engine/simulator';
import { useSteelFrontAudio } from './hooks/useSteelFrontAudio';
import { useSteelFrontGame } from './hooks/useSteelFrontGame';
import type { AllyUnitId, SupportSkillId } from './types/steelFront';
import {
  BattlefieldCanvas,
  type DragPlacementState,
} from './components/BattlefieldCanvas';
import { BannerSlot } from './components/BannerSlot';
import { CombatStatusStrip } from './components/CombatStatusStrip';
import { EncyclopediaPanel } from './components/EncyclopediaPanel';
import { ErrorBoundary } from './components/ErrorBoundary';
import { GuideAndFaq } from './components/GuideAndFaq';
import { Header } from './components/Header';
import { LeaderboardPanel } from './components/LeaderboardPanel';
import { LegalFooterModal } from './components/LegalFooterModal';
import { MiniAppLayout } from './components/MiniAppLayout';
import { OutpostPanel } from './components/OutpostPanel';
import { ResultModal } from './components/ResultModal';
import { SplashScreen } from './components/SplashScreen';
import { ThumbDeckTray } from './components/ThumbDeckTray';

type MainTabId = 'battle' | 'outpost' | 'encyclopedia' | 'ranking' | 'howto' | 'faq';

const MAIN_TABS: ReadonlyArray<{
  readonly id: MainTabId;
  readonly label: string;
  readonly icon: typeof Shield;
}> = [
  { id: 'battle', label: '전투', icon: Crosshair },
  { id: 'outpost', label: '전초기지', icon: Wrench },
  { id: 'encyclopedia', label: '도감', icon: BookOpen },
  { id: 'ranking', label: '명예의전당', icon: Award },
  { id: 'howto', label: '사용방법', icon: Activity },
  { id: 'faq', label: 'FAQ', icon: HelpCircle },
];

function SteelFrontAppInner() {
  const [isSplashVisible, setIsSplashVisible] = useState<boolean>(true);
  const [activeTab, setActiveTab] = useState<MainTabId>('battle');
  const [selectedDeployUnitId, setSelectedDeployUnitId] = useState<AllyUnitId | null>(null);
  const [selectedSupportId, setSelectedSupportId] = useState<SupportSkillId | null>(null);
  const [selectedUnitInstanceId, setSelectedUnitInstanceId] = useState<string | null>(null);
  const [dragPlacement, setDragPlacement] = useState<DragPlacementState | null>(null);
  const [isResultModalDismissed, setIsResultModalDismissed] = useState<boolean>(false);

  const audio = useSteelFrontAudio();
  const game = useSteelFrontGame(audio.playSimulationEvent);

  // Sync audio mute state from persisted meta on mount
  const { setMuted } = audio;
  const initialMetaMuted = game.meta.isMuted;
  useEffect(() => {
    setMuted(initialMetaMuted);
  }, [initialMetaMuted, setMuted]);

  const handleToggleMute = useCallback(() => {
    const next = audio.toggleMute();
    game.setMutedMeta(next);
  }, [audio, game]);

  const handleSplashFinish = useCallback(() => {
    setIsSplashVisible(false);
  }, []);

  // Re-open result modal automatically when run ends
  useEffect(() => {
    if (game.gameState.status === 'victory' || game.gameState.status === 'defeat') {
      setIsResultModalDismissed(false);
    }
  }, [game.gameState.status]);

  // Clear selected placed unit if it expired (e.g. Drop-Pod unit) or was sold
  useEffect(() => {
    if (
      selectedUnitInstanceId &&
      !game.gameState.units.some((u) => u.instanceId === selectedUnitInstanceId)
    ) {
      setSelectedUnitInstanceId(null);
    }
  }, [game.gameState.units, selectedUnitInstanceId]);

  // Global pointermove listener while dragging unit card (+44px offset preview)
  useEffect(() => {
    if (!dragPlacement) return;
    const handleMove = (e: PointerEvent) => {
      setDragPlacement((prev) =>
        prev ? { ...prev, clientX: e.clientX, clientY: e.clientY } : null
      );
    };
    window.addEventListener('pointermove', handleMove);
    return () => {
      window.removeEventListener('pointermove', handleMove);
    };
  }, [dragPlacement !== null]);

  const handleSelectDeployUnit = useCallback((unitId: AllyUnitId | null) => {
    setSelectedDeployUnitId(unitId);
    if (unitId) {
      setSelectedSupportId(null);
      setSelectedUnitInstanceId(null);
    }
  }, []);

  const handleStartDragUnit = useCallback(
    (unitId: AllyUnitId, clientX: number, clientY: number) => {
      setSelectedDeployUnitId(null);
      setSelectedSupportId(null);
      setSelectedUnitInstanceId(null);
      setDragPlacement({ unitId, clientX, clientY });
    },
    []
  );

  const handleClearDragPlacement = useCallback(() => {
    setDragPlacement(null);
  }, []);

  const handlePlaceUnit = useCallback(
    (unitId: AllyUnitId, col: number, row: number): boolean => {
      const ok = game.deployUnit(unitId, col, row);
      if (ok) {
        audio.playClick();
        audio.triggerHaptic(12);
        setSelectedDeployUnitId(null);
      }
      return ok;
    },
    [audio, game]
  );

  const handleSelectSupport = useCallback(
    (supportId: SupportSkillId) => {
      const def = SUPPORT_MAP[supportId];
      if (def.targetMode === 'global') {
        setSelectedDeployUnitId(null);
        setSelectedSupportId(null);
        setSelectedUnitInstanceId(null);
        game.activateSupport(supportId, { x: 3, y: 4 });
        return;
      }
      setSelectedDeployUnitId(null);
      setSelectedUnitInstanceId(null);
      setSelectedSupportId((prev) => (prev === supportId ? null : supportId));
    },
    [game]
  );

  const handleTriggerSupport = useCallback(
    (supportId: SupportSkillId, target: SupportTargetInput): boolean => {
      const ok = game.activateSupport(supportId, target);
      if (ok) {
        setSelectedSupportId(null);
      }
      return ok;
    },
    [game]
  );

  const handleStartWave = useCallback(() => {
    const ok = game.startWave();
    if (ok) {
      audio.playWaveStart();
    }
  }, [audio, game]);

  const handleUpgradeUnit = useCallback(
    (instanceId: string) => {
      if (game.upgradePlacedUnit(instanceId)) {
        audio.playUpgrade();
      }
    },
    [audio, game]
  );

  const handleSellUnit = useCallback(
    (instanceId: string) => {
      if (game.sellPlacedUnit(instanceId)) {
        audio.playClick();
        setSelectedUnitInstanceId(null);
      }
    },
    [audio, game]
  );

  const handleRestart = useCallback(() => {
    setSelectedDeployUnitId(null);
    setSelectedSupportId(null);
    setSelectedUnitInstanceId(null);
    setIsResultModalDismissed(false);
    game.restartRun();
  }, [game]);

  // Physical Keyboard Relay (1-4, Q/W, E, Space, Escape, M)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      const key = e.key.toLowerCase();
      if (key === '1' || key === '2' || key === '3' || key === '4') {
        const slotIdx = Number(key) - 1;
        const unitId = game.meta.selectedDeck[slotIdx];
        if (unitId) {
          handleSelectDeployUnit(selectedDeployUnitId === unitId ? null : unitId);
        }
      } else if (key === 'q') {
        const supId = game.meta.selectedSupports[0];
        if (supId) handleSelectSupport(supId);
      } else if (key === 'w') {
        const supId = game.meta.selectedSupports[1];
        if (supId) handleSelectSupport(supId);
      } else if (key === 'e') {
        game.activateEmergency();
      } else if (e.code === 'Space') {
        if (activeTab === 'battle') {
          e.preventDefault();
          if (
            !game.gameState.waveActive &&
            game.gameState.status !== 'victory' &&
            game.gameState.status !== 'defeat'
          ) {
            handleStartWave();
          } else {
            game.togglePause();
          }
        }
      } else if (key === 'escape') {
        setSelectedDeployUnitId(null);
        setSelectedSupportId(null);
        setSelectedUnitInstanceId(null);
        setDragPlacement(null);
        setIsResultModalDismissed(true);
      } else if (key === 'm') {
        handleToggleMute();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [
    activeTab,
    game,
    handleSelectDeployUnit,
    handleSelectSupport,
    handleStartWave,
    handleToggleMute,
    selectedDeployUnitId,
  ]);

  const selectedPlacedUnit = useMemo(
    () =>
      game.gameState.units.find((u) => u.instanceId === selectedUnitInstanceId) ?? null,
    [game.gameState.units, selectedUnitInstanceId]
  );

  const synergySummary = useMemo(() => {
    const { links } = computeActiveSynergies(game.gameState.units);
    const counts = new Map<string, number>();
    for (const link of links) {
      counts.set(link.synergyId, (counts.get(link.synergyId) ?? 0) + 1);
    }
    return { totalLinks: links.length, counts };
  }, [game.gameState.units]);

  const currentWaveSpec = useMemo(
    () => getWaveSpec(game.gameState.wave, game.gameState.mapId),
    [game.gameState.mapId, game.gameState.wave]
  );

  return (
    <MiniAppLayout>
      {isSplashVisible && <SplashScreen onFinish={handleSplashFinish} />}

      <div className="w-full max-w-[450px] md:max-w-3xl lg:max-w-5xl mx-auto px-2 sm:px-3 pt-1.5 pb-4 flex-1 flex flex-col">
        <Header modeLabel="스틸 프론트" />

        {/* 6대 상단 알약 탭 */}
        <nav
          aria-label="주요 메뉴"
          className="flex items-center gap-1.5 overflow-x-auto hide-scrollbar pb-1.5 mb-1 shrink-0"
        >
          {MAIN_TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-black whitespace-nowrap shrink-0 border transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-indigo-600 text-white border-indigo-600 shadow-2xs'
                    : 'bg-white text-[#2D2A26] border-[#EBE6DD] hover:bg-[#F7F4EE]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>

        {/* 실시간 피드백 토스트 (비차단형) */}
        {game.feedbackMessage && (
          <div
            role="status"
            className="mb-1.5 px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-xs font-bold flex items-center justify-between gap-2 animate-fadeIn"
          >
            <span>{game.feedbackMessage}</span>
            <button
              type="button"
              onClick={game.clearFeedback}
              className="text-[10px] font-black underline cursor-pointer shrink-0"
            >
              닫기
            </button>
          </div>
        )}

        <main className="flex-1">
          {activeTab === 'battle' && (
            <div
              data-screenshot-point="result"
              className="space-y-2.5 md:space-y-0 md:grid md:grid-cols-2 md:gap-5 md:items-start"
            >
              {/* 좌측 열 (모바일 680px 이내 완결: HUD + 6×8 전장 + 4+2 덱 트레이) */}
              <div className="space-y-1.5">
                <CombatStatusStrip
                  gameState={game.gameState}
                  rewardCores={game.meta.rewardCores}
                  callsign={game.callsign}
                  onCallsignChange={game.setCallsign}
                  onStartWave={handleStartWave}
                  onTogglePause={game.togglePause}
                  onToggleSpeed={game.toggleSpeed}
                  onEmergencyRecovery={game.activateEmergency}
                  onRestart={handleRestart}
                  onSwitchMap={game.switchMap}
                />

                <BattlefieldCanvas
                  gameState={game.gameState}
                  outpost={game.meta.outpost}
                  selectedDeployUnitId={selectedDeployUnitId}
                  selectedSupportId={selectedSupportId}
                  selectedUnitInstanceId={selectedUnitInstanceId}
                  dragPlacement={dragPlacement}
                  onPlaceUnit={handlePlaceUnit}
                  onSelectPlacedUnit={setSelectedUnitInstanceId}
                  onTriggerSupport={handleTriggerSupport}
                  onClearDragPlacement={handleClearDragPlacement}
                />

                <ThumbDeckTray
                  gameState={game.gameState}
                  selectedDeck={game.meta.selectedDeck}
                  selectedSupports={game.meta.selectedSupports}
                  selectedDeployUnitId={selectedDeployUnitId}
                  selectedSupportId={selectedSupportId}
                  selectedUnit={selectedPlacedUnit}
                  onSelectDeployUnit={handleSelectDeployUnit}
                  onStartDragUnit={handleStartDragUnit}
                  onSelectSupport={handleSelectSupport}
                  onUpgradeUnit={handleUpgradeUnit}
                  onSellUnit={handleSellUnit}
                  onDeselectPlacedUnit={() => setSelectedUnitInstanceId(null)}
                />
              </div>

              {/* 우측 열 (PC 2열 대시보드 / 모바일 전장 하단 실시간 전술 리포트) */}
              <aside
                aria-label="실시간 전술 리포트"
                className="space-y-3"
              >
                <section className="bg-white rounded-3xl border border-[#EBE6DD] shadow-2xs p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2 border-b border-[#EBE6DD] pb-2.5">
                    <div>
                      <p className="text-[10px] font-bold text-indigo-600 uppercase tracking-wider">
                        Tactical Report · {game.callsign || '강철 전선 1소대'}
                      </p>
                      <h2 className="text-sm font-black text-[#2D2A26]">
                        {currentWaveSpec.title}
                      </h2>
                    </div>
                    <button
                      type="button"
                      onClick={handleToggleMute}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#F7F4EE] hover:bg-[#EFEAE1] border border-[#E5DDD0] text-[11px] font-black text-[#2D2A26] cursor-pointer"
                    >
                      {audio.isMuted ? (
                        <>
                          <VolumeX className="w-3.5 h-3.5 text-rose-600" />
                          <span>음소거</span>
                        </>
                      ) : (
                        <>
                          <Volume2 className="w-3.5 h-3.5 text-emerald-600" />
                          <span>SFX 켜짐</span>
                        </>
                      )}
                    </button>
                  </div>

                  {/* 전투 지표 4종 */}
                  <div className="grid grid-cols-2 gap-2">
                    <div className="rounded-2xl bg-[#F7F4EE] border border-[#E5DDD0] p-2.5">
                      <p className="text-[10px] font-bold text-[#7A756D]">현재 작전 점수</p>
                      <p className="text-base font-black font-mono-num text-indigo-700">
                        {game.gameState.score.toLocaleString()}점
                      </p>
                    </div>
                    <div className="rounded-2xl bg-[#F7F4EE] border border-[#E5DDD0] p-2.5">
                      <p className="text-[10px] font-bold text-[#7A756D]">격파 / 잔여 적</p>
                      <p className="text-base font-black font-mono-num text-[#2D2A26]">
                        {game.gameState.kills}기{' '}
                        <span className="text-xs font-bold text-[#7A756D]">
                          (대기 {game.gameState.spawnQueueRemaining + game.gameState.enemies.length})
                        </span>
                      </p>
                    </div>
                  </div>

                  {/* 화선 링크 시너지 현황 */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-black text-[#2D2A26] flex items-center gap-1">
                        <Link2 className="w-3.5 h-3.5 text-indigo-600" />
                        <span>활성 화선 링크 시너지</span>
                      </span>
                      <span className="text-[11px] font-mono-num font-black text-indigo-700">
                        {synergySummary.totalLinks}개 연결
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(
                        ['concentrated-fire', 'thermal-shock', 'tactical-armor-pierce'] as const
                      ).map((synId) => {
                        const def = SYNERGY_MAP[synId];
                        const count = synergySummary.counts.get(synId) ?? 0;
                        return (
                          <div
                            key={synId}
                            className={`rounded-xl border px-2 py-1.5 text-center ${
                              count > 0
                                ? 'bg-indigo-50 border-indigo-300'
                                : 'bg-[#F7F4EE] border-[#EBE6DD] opacity-70'
                            }`}
                          >
                            <p className="text-[10px] font-black text-[#2D2A26] truncate">
                              {def.shortLabel}
                            </p>
                            <p className="text-[10px] font-mono-num font-bold text-indigo-700">
                              {count > 0 ? `${count}링크 활성` : '미연결'}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* 배치된 부대 누적 딜링 Top 3 */}
                  <div className="space-y-1.5">
                    <p className="text-xs font-black text-[#2D2A26]">
                      배치 부대 현황 ({game.gameState.units.length}기)
                    </p>
                    {game.gameState.units.length === 0 ? (
                      <p className="text-[11px] text-[#7A756D] bg-[#F7F4EE] border border-[#E5DDD0] rounded-xl px-3 py-2">
                        하단 덱에서 유닛을 드래그(+44px)하거나 2-탭으로 거점에 배치한 뒤 [웨이브 시작]을 누르세요.
                      </p>
                    ) : (
                      <div className="space-y-1">
                        {[...game.gameState.units]
                          .sort((a, b) => b.totalDamageDealt - a.totalDamageDealt)
                          .slice(0, 4)
                          .map((u) => (
                            <div
                              key={u.instanceId}
                              className="flex items-center justify-between text-[11px] bg-[#F7F4EE] border border-[#E5DDD0] rounded-xl px-2.5 py-1.5"
                            >
                              <span className="font-black text-[#2D2A26]">
                                {UNIT_MAP[u.unitId].name} (Lv.{u.level})
                              </span>
                              <span className="font-mono-num font-bold text-indigo-700">
                                누적 {u.totalDamageDealt.toLocaleString()} DMG
                              </span>
                            </div>
                          ))}
                      </div>
                    )}
                  </div>

                  {/* 빠른 탭 이동 */}
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setActiveTab('outpost')}
                      className="flex-1 py-2 rounded-xl bg-[#F7F4EE] hover:bg-[#EFEAE1] border border-[#E5DDD0] text-xs font-black text-[#2D2A26] cursor-pointer"
                    >
                      전초기지 해금 · 강화 ({game.meta.rewardCores} 코어)
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('encyclopedia')}
                      className="px-3 py-2 rounded-xl bg-[#F7F4EE] hover:bg-[#EFEAE1] border border-[#E5DDD0] text-xs font-black text-indigo-700 cursor-pointer"
                    >
                      상성 도감
                    </button>
                  </div>
                </section>

                <BannerSlot fallbackVariant="inline" />
              </aside>
            </div>
          )}

          {activeTab === 'outpost' && (
            <OutpostPanel
              meta={game.meta}
              nextUnlockItem={game.nextUnlockItem}
              isMuted={audio.isMuted}
              onToggleMute={handleToggleMute}
              onUnlockNext={game.unlockNextCoreItem}
              onUpgradeOutpost={game.upgradeOutpostStat}
              onSelectDeckUnit={game.selectDeckUnit}
              onSelectDeckSupport={game.selectDeckSupport}
              onSwitchMap={game.switchMap}
            />
          )}

          {activeTab === 'encyclopedia' && <EncyclopediaPanel meta={game.meta} />}

          {activeTab === 'ranking' && (
            <LeaderboardPanel
              entries={game.leaderboard}
              isLoading={game.isLeaderboardLoading}
              error={game.leaderboardError}
              user={game.user}
              bestWave={game.meta.bestWave}
              bestScore={game.meta.bestScore}
              onRefresh={() => {
                void game.refreshLeaderboard();
              }}
            />
          )}

          {activeTab === 'howto' && <GuideAndFaq mode="howto" />}
          {activeTab === 'faq' && <GuideAndFaq mode="faq" />}
        </main>

        <LegalFooterModal />
      </div>

      <ResultModal
        gameState={game.gameState}
        isOpen={!isResultModalDismissed}
        scoreSubmitStatus={game.scoreSubmitStatus}
        onContinueEndless={() => {
          setIsResultModalDismissed(true);
          game.continueEndless();
        }}
        onRestart={handleRestart}
        onRetrySubmit={() => {
          void game.submitScoreNow();
        }}
        onClose={() => setIsResultModalDismissed(true)}
      />
    </MiniAppLayout>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <SteelFrontAppInner />
    </ErrorBoundary>
  );
}
