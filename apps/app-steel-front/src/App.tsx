import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Award,
  BookOpen,
  Coins,
  Cpu,
  Crosshair,
  HelpCircle,
  Map as MapIcon,
  Play,
  Shield,
  Swords,
  Volume2,
  VolumeX,
  Wrench,
} from 'lucide-react';
import { ENEMY_MAP } from './data/enemies';
import { MAP_LIST } from './data/maps';
import { SUPPORT_MAP } from './data/supports';
import { UNIT_MAP } from './data/units';
import type { SupportTargetInput } from './engine/simulator';
import { useSteelFrontAudio } from './hooks/useSteelFrontAudio';
import { useSteelFrontGame } from './hooks/useSteelFrontGame';
import type {
  AllyUnitId,
  ScreenMode,
  SupportSkillId,
} from './types/steelFront';
import { resolveSteelFrontAssetUrl } from './utils/steelFrontAssets';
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

type LobbyTabId = 'prep' | 'outpost' | 'encyclopedia' | 'ranking' | 'howto' | 'faq';

const LOBBY_TABS: ReadonlyArray<{
  readonly id: LobbyTabId;
  readonly label: string;
  readonly icon: typeof Shield;
}> = [
  { id: 'prep', label: '작전 출격', icon: Crosshair },
  { id: 'outpost', label: '전초기지', icon: Wrench },
  { id: 'encyclopedia', label: '도감', icon: BookOpen },
  { id: 'ranking', label: '명예의전당', icon: Award },
  { id: 'howto', label: '사용방법', icon: Activity },
  { id: 'faq', label: 'FAQ', icon: HelpCircle },
];

function SteelFrontAppInner() {
  const [isSplashVisible, setIsSplashVisible] = useState<boolean>(true);
  const [screenMode, setScreenMode] = useState<ScreenMode>('lobby');
  const [activeTab, setActiveTab] = useState<LobbyTabId>('prep');
  const [selectedDeployUnitId, setSelectedDeployUnitId] = useState<AllyUnitId | null>(null);
  const [selectedSupportId, setSelectedSupportId] = useState<SupportSkillId | null>(null);
  const [selectedUnitInstanceId, setSelectedUnitInstanceId] = useState<string | null>(null);
  const [dragPlacement, setDragPlacement] = useState<DragPlacementState | null>(null);
  const [isResultModalDismissed, setIsResultModalDismissed] = useState<boolean>(false);

  const isBattleActive = screenMode === 'battle' && !isSplashVisible;
  const audio = useSteelFrontAudio();
  const game = useSteelFrontGame(audio.playSimulationEvent, isBattleActive);

  useEffect(() => {
    audio.setBgmActive(
      screenMode === 'battle' && !isSplashVisible && game.gameState.status === 'playing'
    );
  }, [audio, game.gameState.status, isSplashVisible, screenMode]);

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

  const clearTransientSelections = useCallback(() => {
    setSelectedDeployUnitId(null);
    setSelectedSupportId(null);
    setSelectedUnitInstanceId(null);
    setDragPlacement(null);
    setIsResultModalDismissed(false);
  }, []);

  // Re-open result modal automatically when run ends
  useEffect(() => {
    if (game.gameState.status === 'victory' || game.gameState.status === 'defeat') {
      setIsResultModalDismissed(false);
    }
  }, [game.gameState.status]);

  // Clear selected placed unit if it expired (e.g. Drop-Pod unit), was sold, or was destroyed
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

  const handleLaunchBattle = useCallback(() => {
    audio.playClick();
    clearTransientSelections();
    game.clearFeedback();
    game.restartRun();
    audio.setBgmActive(true);
    setScreenMode('battle');
  }, [audio, clearTransientSelections, game]);

  const handleReturnLobby = useCallback(() => {
    audio.playClick();
    audio.setBgmActive(false);
    if (game.gameState.status === 'playing') {
      game.togglePause();
    }
    clearTransientSelections();
    game.clearFeedback();
    setScreenMode('lobby');
  }, [audio, clearTransientSelections, game]);

  const handleTogglePause = useCallback(() => {
    if (game.gameState.status === 'paused') {
      audio.setBgmActive(true);
    } else if (game.gameState.status === 'playing') {
      audio.setBgmActive(false);
    }
    game.togglePause();
  }, [audio, game]);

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

  const handleRepairUnit = useCallback(
    (instanceId: string) => {
      if (game.repairPlacedUnit(instanceId)) {
        audio.playClick();
        audio.triggerHaptic(10);
      }
    },
    [audio, game]
  );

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
    clearTransientSelections();
    game.clearFeedback();
    game.restartRun();
    audio.setBgmActive(true);
  }, [audio, clearTransientSelections, game]);

  // Physical Keyboard Relay (combat shortcuts strictly guarded by screenMode === 'battle')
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
      if (key === 'escape') {
        setSelectedDeployUnitId(null);
        setSelectedSupportId(null);
        setSelectedUnitInstanceId(null);
        setDragPlacement(null);
        setIsResultModalDismissed(true);
        return;
      }
      if (key === 'm') {
        handleToggleMute();
        return;
      }

      if (screenMode !== 'battle') return;

      if (key === '1' || key === '2' || key === '3' || key === '4') {
        const slotIdx = Number(key) - 1;
        const unitId = game.meta.selectedDeck[slotIdx];
        if (unitId) {
          const def = UNIT_MAP[unitId];
          if (game.gameState.funds < def.deployCost) {
            setSelectedDeployUnitId(null);
            const deficit = def.deployCost - game.gameState.funds;
            game.showFeedback(
              `코인이 부족합니다. (${def.name} ${def.deployCost}G 필요 · ${deficit}G 부족)`
            );
            return;
          }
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
        e.preventDefault();
        handleTogglePause();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [
    game,
    handleSelectDeployUnit,
    handleSelectSupport,
    handleToggleMute,
    handleTogglePause,
    screenMode,
    selectedDeployUnitId,
  ]);

  const selectedPlacedUnit = useMemo(
    () =>
      game.gameState.units.find((u) => u.instanceId === selectedUnitInstanceId) ?? null,
    [game.gameState.units, selectedUnitInstanceId]
  );

  const activeBoss = useMemo(
    () =>
      game.gameState.enemies.find(
        (enemy) =>
          enemy.hp > 0 &&
          (enemy.enemyId === 'avalanche-titan' || enemy.enemyId === 'omega-spire')
      ) ?? null,
    [game.gameState.enemies]
  );

  const startingFunds = 150 + game.meta.outpost.startingFundsLv * 20;
  const maxWallHpPreview = Math.round(100 * (1 + game.meta.outpost.wallDurabilityLv * 0.1));
  const firepowerBonusPct = game.meta.outpost.armyFirepowerLv * 5;

  if (screenMode === 'battle') {
    const bossDef = activeBoss ? ENEMY_MAP[activeBoss.enemyId] : null;
    const bossHpPct = activeBoss
      ? Math.max(0, Math.min(100, Math.round((activeBoss.hp / Math.max(1, activeBoss.maxHp)) * 100)))
      : 0;
    const bossShieldPct =
      activeBoss && activeBoss.maxShield > 0
        ? Math.max(
            0,
            Math.min(100, Math.round((activeBoss.shield / activeBoss.maxShield) * 100))
          )
        : 0;

    return (
      <>
        {isSplashVisible && <SplashScreen onFinish={handleSplashFinish} />}

        <div
          data-screenshot-point="result"
          className="h-[100dvh] w-full overflow-hidden flex flex-col justify-between bg-[#FAF8F5] touch-none select-none pb-[env(safe-area-inset-bottom)]"
        >
          {/* 비차단형 플로팅 토스트 (레이아웃 시프트 및 스크롤 유발 원천 차단) */}
          {game.feedbackMessage && (
            <div className="fixed top-12 left-1/2 -translate-x-1/2 z-40 pointer-events-none w-[92%] max-w-sm">
              <div
                role="status"
                className="pointer-events-auto px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-xs font-bold shadow-md flex items-center justify-between gap-2 animate-fadeIn"
              >
                <span className="truncate">{game.feedbackMessage}</span>
                <button
                  type="button"
                  onClick={game.clearFeedback}
                  className="text-[10px] font-black underline cursor-pointer shrink-0"
                >
                  닫기
                </button>
              </div>
            </div>
          )}

          {/* Band 1: 초슬림 1줄 상단 HUD */}
          <CombatStatusStrip
            gameState={game.gameState}
            isMuted={audio.isMuted}
            onReturnLobby={handleReturnLobby}
            onTogglePause={handleTogglePause}
            onToggleSpeed={game.toggleSpeed}
            onEmergencyRecovery={game.activateEmergency}
            onToggleMute={handleToggleMute}
          />

          {/* Band 2: 보스 전용 상단 HP/실드/페이즈 바 (보스 활성 시 표시) */}
          {activeBoss && bossDef && (
            <section
              data-testid="boss-top-bar"
              aria-label="보스 상태 바"
              className="shrink-0 px-2.5 py-1 bg-rose-50 border-b border-rose-200"
            >
              <div className="max-w-xl mx-auto flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="px-1.5 py-0.2 rounded bg-rose-600 text-white font-mono-num text-[10px] font-black">
                    P{activeBoss.bossPhase}
                  </span>
                  <span className="text-[11px] font-black text-rose-900 truncate max-w-[110px] sm:max-w-none">
                    {bossDef.name}
                  </span>
                </div>

                <div className="flex-1 min-w-0 flex items-center gap-1.5">
                  {activeBoss.maxShield > 0 && (
                    <progress
                      className="steel-progress steel-progress-cyan w-12 sm:w-20 h-2 rounded-full block shrink-0"
                      value={bossShieldPct}
                      max={100}
                      aria-label="보스 실드"
                    />
                  )}
                  <progress
                    className="steel-progress steel-progress-rose w-full h-2.5 rounded-full block"
                    value={bossHpPct}
                    max={100}
                    aria-label="보스 체력"
                  />
                </div>

                <span className="font-mono-num text-[10px] font-black text-rose-900 shrink-0">
                  {Math.ceil(activeBoss.hp)}/{activeBoss.maxHp}
                </span>
              </div>
            </section>
          )}

          {/* Band 3: 중앙 최대화 3:4 캔버스 */}
          <main className="flex-1 min-h-0 w-full flex items-center justify-center p-1.5 sm:p-2 overflow-hidden battle-stage-area">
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
          </main>

          {/* Band 4: 하단 엄지 트레이 */}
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
            onRepairUnit={handleRepairUnit}
            onUpgradeUnit={handleUpgradeUnit}
            onSellUnit={handleSellUnit}
            onDeselectPlacedUnit={() => setSelectedUnitInstanceId(null)}
            onShowFeedback={game.showFeedback}
          />
        </div>

        <ResultModal
          gameState={game.gameState}
          isOpen={!isResultModalDismissed}
          scoreSubmitStatus={game.scoreSubmitStatus}
          onContinueEndless={() => {
            setIsResultModalDismissed(true);
            audio.setBgmActive(true);
            game.continueEndless();
          }}
          onRestart={handleRestart}
          onReturnLobby={handleReturnLobby}
          onRetrySubmit={() => {
            void game.submitScoreNow();
          }}
          onClose={() => setIsResultModalDismissed(true)}
        />
      </>
    );
  }

  return (
    <MiniAppLayout>
      {isSplashVisible && <SplashScreen onFinish={handleSplashFinish} />}

      <div className="w-full max-w-[450px] md:max-w-3xl lg:max-w-5xl mx-auto px-2 sm:px-3 pt-1.5 pb-4 flex-1 flex flex-col">
        <Header modeLabel="스틸 프론트" />

        {/* 6대 상단 알약 탭 */}
        <nav
          aria-label="주요 메뉴"
          className="flex items-center gap-1.5 overflow-x-auto hide-scrollbar pb-1.5 mb-2 shrink-0"
        >
          {LOBBY_TABS.map((tab) => {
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

        {/* 로비 피드백 토스트 */}
        {game.feedbackMessage && (
          <div
            role="status"
            className="mb-2 px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-xs font-bold flex items-center justify-between gap-2 animate-fadeIn"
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

        <main className="flex-1 space-y-4">
          {activeTab === 'prep' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
              {/* 좌측: 전선 선택 + 소대 호출부호 + 출격 CTA */}
              <div className="space-y-3">
                <section className="bg-white rounded-3xl border border-[#EBE6DD] shadow-2xs p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="text-[10px] font-black text-indigo-600 uppercase tracking-wider">
                        Mission Briefing
                      </p>
                      <h2 className="text-base font-black text-[#2D2A26]">
                        방어 전선 및 작전 출격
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

                  {/* 전선 맵 선택 */}
                  <div className="space-y-2">
                    <p className="text-xs font-black text-[#2D2A26] flex items-center gap-1.5">
                      <MapIcon className="w-3.5 h-3.5 text-indigo-600" />
                      <span>전선 맵 선택</span>
                    </p>
                    <div className="grid grid-cols-1 gap-2">
                      {MAP_LIST.map((map) => {
                        const isSelected = game.meta.selectedMap === map.id;
                        return (
                          <button
                            key={map.id}
                            type="button"
                            onClick={() => game.switchMap(map.id)}
                            className={`p-3 rounded-2xl border text-left transition-all cursor-pointer space-y-1 ${
                              isSelected
                                ? 'bg-indigo-50 border-indigo-500 ring-2 ring-indigo-200'
                                : 'bg-[#F7F4EE] hover:bg-[#EFEAE1] border-[#E5DDD0]'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-black text-[#2D2A26]">
                                {map.name}
                              </span>
                              <span className="text-[10px] font-bold text-indigo-700 bg-white px-2 py-0.5 rounded-lg border border-indigo-200">
                                {isSelected ? '선택됨' : map.subtitle}
                              </span>
                            </div>
                            <p className="text-[11px] text-[#7A756D] leading-relaxed">
                              {map.description}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* 작전 소대 콜사인 입력 */}
                  <div className="space-y-1.5">
                    <label
                      htmlFor="lobby-callsign-input"
                      className="block text-xs font-black text-[#2D2A26]"
                    >
                      작전 소대 호출부호 (Callsign)
                    </label>
                    <input
                      id="lobby-callsign-input"
                      type="text"
                      value={game.callsign}
                      onChange={(e) => game.setCallsign(e.target.value)}
                      maxLength={24}
                      data-screenshot-input="강철 전선 1소대"
                      placeholder="강철 전선 1소대"
                      className="w-full px-3 py-2 rounded-xl bg-[#F7F4EE] border border-[#E5DDD0] text-xs font-bold text-[#2D2A26] focus:outline-none focus:border-indigo-500"
                    />
                  </div>

                  {/* 출격 CTA */}
                  <button
                    type="button"
                    data-screenshot-click="action"
                    onClick={handleLaunchBattle}
                    className="w-full py-3.5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-black shadow-sm transition-all cursor-pointer active:scale-[0.99] flex items-center justify-center gap-2"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    <span>작전 출격</span>
                  </button>
                </section>
              </div>

              {/* 우측: 편성 덱 미리보기 + 전초기지 전력 요약 + 배너 */}
              <div className="space-y-3">
                {/* 활성 덱 미리보기 (유닛 4 + 지원 2) */}
                <section className="bg-white rounded-3xl border border-[#EBE6DD] shadow-2xs p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h2 className="text-sm font-black text-[#2D2A26]">
                        활성 출격 편성 (유닛 4 + 지원 2)
                      </h2>
                      <p className="text-[11px] text-[#7A756D]">
                        인구수 제한 없음 · 빈 거점 타일에 코인으로 자유 배치
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab('outpost')}
                      className="px-2.5 py-1.5 rounded-xl bg-[#F7F4EE] hover:bg-[#EFEAE1] border border-[#E5DDD0] text-[11px] font-black text-indigo-700 cursor-pointer shrink-0"
                    >
                      전초기지 편성
                    </button>
                  </div>

                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                    {game.meta.selectedDeck.slice(0, 4).map((unitId, idx) => {
                      const def = UNIT_MAP[unitId];
                      return (
                        <div
                          key={unitId}
                          className="rounded-xl bg-[#F7F4EE] border border-[#E5DDD0] p-1.5 flex flex-col items-center text-center gap-0.5"
                        >
                          <span className="text-[9px] font-mono-num font-black text-[#7A756D]">
                            {idx + 1}번
                          </span>
                          <img
                            src={resolveSteelFrontAssetUrl(`unit-${unitId}`)}
                            alt={def.name}
                            className="w-9 h-9 object-contain"
                          />
                          <span className="text-[10px] font-black text-[#2D2A26] truncate w-full">
                            {def.name.split(' ')[0]}
                          </span>
                          <span className="text-[9px] font-mono-num font-black text-amber-800">
                            {def.deployCost}G
                          </span>
                        </div>
                      );
                    })}
                    {game.meta.selectedSupports.slice(0, 2).map((supportId, idx) => {
                      const def = SUPPORT_MAP[supportId];
                      return (
                        <div
                          key={supportId}
                          className="rounded-xl bg-indigo-50/70 border border-indigo-200 p-1.5 flex flex-col items-center text-center gap-0.5"
                        >
                          <span className="text-[9px] font-mono-num font-black text-indigo-700">
                            지원 {idx === 0 ? 'Q' : 'W'}
                          </span>
                          <img
                            src={resolveSteelFrontAssetUrl(`support-${supportId}`)}
                            alt={def.name}
                            className="w-9 h-9 object-contain"
                          />
                          <span className="text-[10px] font-black text-[#2D2A26] truncate w-full">
                            {def.name.split(' ')[0]}
                          </span>
                          <span className="text-[9px] font-mono-num font-black text-indigo-700">
                            E {def.energyCost}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </section>

                {/* 전초기지 전력 요약 */}
                <section className="bg-white rounded-3xl border border-[#EBE6DD] shadow-2xs p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-sm font-black text-[#2D2A26]">
                      전초기지 영구 강화 현황
                    </h2>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-indigo-50 border border-indigo-200 text-indigo-800 font-mono-num text-[11px] font-black">
                      <Cpu className="w-3 h-3 text-indigo-600" />
                      <span>{game.meta.rewardCores} 코어</span>
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <div className="rounded-2xl bg-[#F7F4EE] border border-[#E5DDD0] p-2.5">
                      <p className="text-[10px] font-bold text-[#7A756D] flex items-center gap-1">
                        <Shield className="w-3 h-3 text-emerald-600" />
                        <span>방벽 내구도</span>
                      </p>
                      <p className="text-sm font-black font-mono-num text-[#2D2A26] mt-0.5">
                        {maxWallHpPreview} HP
                      </p>
                      <p className="text-[10px] font-bold text-indigo-700">
                        Lv.{game.meta.outpost.wallDurabilityLv}/10
                      </p>
                    </div>

                    <div className="rounded-2xl bg-[#F7F4EE] border border-[#E5DDD0] p-2.5">
                      <p className="text-[10px] font-bold text-[#7A756D] flex items-center gap-1">
                        <Coins className="w-3 h-3 text-amber-700" />
                        <span>초기 군자금</span>
                      </p>
                      <p className="text-sm font-black font-mono-num text-amber-800 mt-0.5">
                        {startingFunds}G
                      </p>
                      <p className="text-[10px] font-bold text-indigo-700">
                        Lv.{game.meta.outpost.startingFundsLv}/10
                      </p>
                    </div>

                    <div className="rounded-2xl bg-[#F7F4EE] border border-[#E5DDD0] p-2.5">
                      <p className="text-[10px] font-bold text-[#7A756D] flex items-center gap-1">
                        <Swords className="w-3 h-3 text-indigo-600" />
                        <span>전군 화력</span>
                      </p>
                      <p className="text-sm font-black font-mono-num text-indigo-700 mt-0.5">
                        +{firepowerBonusPct}%
                      </p>
                      <p className="text-[10px] font-bold text-indigo-700">
                        Lv.{game.meta.outpost.armyFirepowerLv}/10
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-[#7A756D] bg-[#FAF8F5] border border-[#EBE6DD] rounded-xl px-3 py-2">
                    <span>최고 도달 기록</span>
                    <span className="font-mono-num font-black text-[#2D2A26]">
                      W{game.meta.bestWave} · {game.meta.bestScore.toLocaleString()}점
                    </span>
                  </div>
                </section>

                <BannerSlot fallbackVariant="inline" />
              </div>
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
