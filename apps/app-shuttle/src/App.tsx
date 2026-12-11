import { useCallback, useEffect, useRef, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { getRemainingHalfSlots } from './engine/simulator.js';
import { useShuttleAudio } from './hooks/useShuttleAudio';
import { useShuttleGame } from './hooks/useShuttleGame';
import { useViewMode } from './hooks/useViewMode';
import { BannerSlot } from './components/BannerSlot';
import { ErrorBoundary } from './components/ErrorBoundary';
import { GuideAndFaq } from './components/GuideAndFaq';
import { Header } from './components/Header';
import { LegalFooterModal } from './components/LegalFooterModal';
import { MiniAppLayout } from './components/MiniAppLayout';
import { ModeBar } from './components/ModeBar';
import { ResultModal } from './components/ResultModal';
import { ShuttleCanvas } from './components/ShuttleCanvas';
import { ShuttleSidebar } from './components/ShuttleSidebar';
import { SplashScreen } from './components/SplashScreen';

export default function App() {
  const [isSplashVisible, setIsSplashVisible] = useState<boolean>(true);
  const [isReportOpen, setIsReportOpen] = useState<boolean>(false);
  const [isResultModalVisible, setIsResultModalVisible] = useState<boolean>(false);

  const { isStandalone } = useViewMode();
  const audio = useShuttleAudio();
  const game = useShuttleGame();

  const initialQueryHandledRef = useRef<boolean>(false);

  const { selectMode } = game;

  // 승리 시 마지막 탑승 및 출발 연출 감상을 위한 950ms 유예 (실패·초기화는 즉시 반영)
  useEffect(() => {
    if (game.gameState.status === 'playing') {
      setIsResultModalVisible(false);
      return;
    }
    if (game.gameState.status === 'failed') {
      setIsResultModalVisible(true);
      return;
    }
    const timerId = window.setTimeout(() => {
      setIsResultModalVisible(true);
    }, 950);
    return () => {
      window.clearTimeout(timerId);
    };
  }, [game.gameState.status]);

  // URL ?mode=daily 초기 진입 지원
  useEffect(() => {
    if (initialQueryHandledRef.current || typeof window === 'undefined') return;
    initialQueryHandledRef.current = true;
    const params = new URLSearchParams(window.location.search);
    if (params.get('mode') === 'daily') {
      selectMode('daily');
    }
  }, [selectMode]);

  const handleSplashFinish = useCallback(() => {
    setIsSplashVisible(false);
  }, []);

  const handleDispatchVehicle = useCallback(
    (vehicleId: string) => {
      const result = game.dispatch(vehicleId);
      if (!result) return;

      if (!result.accepted) {
        audio.playBump();
        return;
      }

      const evt = result.event;
      if (evt.type === 'dispatch') {
        audio.playDispatch(evt.vehicle.type === 'limousine');
        if (evt.activatedGates.length > 0) {
          audio.playGateOpen();
        }
        const driveMs = Math.min(480, Math.max(300, 220 + Math.max(1, evt.exitPath.length) * 32));
        const baseBoardDelayMs = Math.max(200, driveMs - 40);
        let maxBoardLandMs = baseBoardDelayMs + 300;

        if (evt.boardingEvents.length > 0) {
          const count = Math.min(10, evt.boardingEvents.length);
          for (let i = 0; i < count; i += 1) {
            const bEvt = evt.boardingEvents[i];
            const isToNewBus = bEvt.vehicleId === evt.vehicle.id;
            const landMs = (isToNewBus ? baseBoardDelayMs : 60) + i * 95 + 300;
            maxBoardLandMs = Math.max(maxBoardLandMs, landMs);
            audio.playBoarding(i, landMs / 1000);
          }
        }
        if (evt.departedVehicles.length > 0) {
          audio.playDepart((maxBoardLandMs + 150) / 1000);
        }
        if (evt.revealedMystery) {
          audio.playMysteryReveal();
        }
      }

      if (result.state.status === 'won') {
        audio.playWin();
      } else if (result.state.status === 'failed') {
        audio.playFail();
      }
    },
    [audio, game]
  );

  const handleReturnLobby = useCallback(() => {
    game.exitImmersive();
    if (game.gameState.status !== 'playing') {
      game.resetCurrentLevel();
    }
  }, [game]);

  const handleRetryFromModal = useCallback(() => {
    game.resetCurrentLevel();
    game.startImmersive();
  }, [game]);

  const handleNextStageFromModal = useCallback(() => {
    game.nextStage();
    game.startImmersive();
  }, [game]);

  const remainingHalfSlots = getRemainingHalfSlots(game.gameState);
  const modeBadgeLabel =
    game.mode === 'daily'
      ? '오늘의 출근길'
      : game.mode === 'practice'
        ? '연습 모드'
        : `ST.${game.stageNumber}`;

  return (
    <ErrorBoundary>
      {isSplashVisible && <SplashScreen onFinish={handleSplashFinish} />}

      <MiniAppLayout className="py-2 sm:py-4 px-2.5 sm:px-5">
        <h1 className="sr-only">
          베라 셔틀 (Vera Shuttle) — 2D 탑뷰 자율주행 배차 퍼즐 게임
        </h1>

        <Header modeLabel={modeBadgeLabel} />

        <main
          data-view-mode={isStandalone ? 'standalone' : 'embed'}
          className="w-full max-w-[450px] md:max-w-3xl lg:max-w-5xl mx-auto flex-1 flex flex-col"
        >
          {/* KST 자정 롤오버 비파괴 알림 배너 */}
          {game.rolloverPending && game.mode === 'daily' && (
            <div className="mb-2 px-3 py-2 rounded-2xl bg-amber-50 border border-amber-300 text-amber-950 text-xs font-bold flex items-center justify-between gap-2 shadow-2xs">
              <span>자정이 지나 새 오늘의 출근길 퍼즐이 열렸습니다.</span>
              <button
                type="button"
                onClick={() => void game.loadDailyChallenge()}
                className="px-2.5 py-1 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-black text-[11px] flex items-center gap-1 shrink-0 cursor-pointer"
              >
                <RefreshCw className="w-3 h-3" />
                <span>새 퍼즐 불러오기</span>
              </button>
            </div>
          )}

          {/* 반응형 워크스페이스: 모바일 1열 -> 태블릿/PC 2열 (12컬럼) */}
          <div className="flex flex-col md:grid md:grid-cols-12 md:gap-5 md:items-start">
            <div className="md:col-span-7 flex flex-col">
              <ModeBar
                mode={game.mode}
                stageNumber={game.stageNumber}
                dailyClearedToday={game.dailyClearedToday}
                isMuted={audio.isMuted}
                onSelectMode={game.selectMode}
                onChangeStage={game.jumpToStage}
                onToggleMute={audio.toggleMute}
                onOpenStatsReport={() => setIsReportOpen(true)}
              />

              <ShuttleCanvas
                mode={game.mode}
                stageNumber={game.stageNumber}
                gameState={game.gameState}
                isImmersive={game.isImmersive}
                elapsedMs={game.elapsedMs}
                isMuted={audio.isMuted}
                animEvent={game.animEvent}
                isDailyLoading={game.isDailyLoading}
                isLoggedIn={Boolean(game.user)}
                isSavingProgress={game.isSavingProgress}
                saveFeedback={game.saveFeedback}
                onStartImmersive={game.startImmersive}
                onExitImmersive={game.exitImmersive}
                onReset={game.resetCurrentLevel}
                onToggleMute={audio.toggleMute}
                onDispatchVehicle={handleDispatchVehicle}
                onSaveProgress={() => {
                  void game.saveCurrentProgress();
                }}
              />

              <div className="mt-2.5">
                <BannerSlot fallbackVariant="inline" />
              </div>
            </div>

            <div className="md:col-span-5 mt-3 md:mt-0">
              <ShuttleSidebar
                mode={game.mode}
                stageNumber={game.stageNumber}
                remainingHalfSlots={remainingHalfSlots}
                queueCount={game.gameState.queue.length}
                movesCount={game.gameState.movesCount}
                dailyMeta={game.dailyMeta}
                countdownLabel={game.countdownLabel}
                isLoggedIn={Boolean(game.user)}
                savedProgress={game.savedProgress}
                highestStage={game.highestStage}
                isLoadingSave={game.isLoadingSave}
                isSavingProgress={game.isSavingProgress}
                saveFeedback={game.saveFeedback}
                leaderboardMode={game.leaderboardMode}
                onChangeLeaderboardMode={game.setLeaderboardMode}
                leaderboard={game.leaderboard}
                isLeaderboardLoading={game.isLeaderboardLoading}
                localStats={game.localStats}
                onSelectDaily={() => game.selectMode('daily')}
                onSaveProgress={() => {
                  void game.saveCurrentProgress();
                }}
                onResumeSavedProgress={() => {
                  game.resumeSavedProgress();
                }}
                onClearSavedProgress={() => {
                  void game.clearSavedProgress();
                }}
              />
            </div>
          </div>

          <GuideAndFaq
            isReportOpen={isReportOpen}
            onCloseReport={() => setIsReportOpen(false)}
            leaderboard={game.leaderboard}
            localStats={game.localStats}
            isLoggedIn={Boolean(game.user)}
          />
        </main>

        <LegalFooterModal />

        <ResultModal
          status={isResultModalVisible ? game.gameState.status : 'playing'}
          failReason={game.gameState.failReason}
          mode={game.mode}
          stageNumber={game.stageNumber}
          remainingHalfSlots={remainingHalfSlots}
          clearTimeMs={game.elapsedMs}
          movesCount={game.gameState.movesCount}
          efficiencyScore={game.lastEfficiencyScore}
          isLoggedIn={Boolean(game.user)}
          isSavingRecord={game.isSavingRecord}
          recordSavedOk={game.recordSavedOk}
          onNextStage={handleNextStageFromModal}
          onRetry={handleRetryFromModal}
          onReturnLobby={handleReturnLobby}
        />
      </MiniAppLayout>
    </ErrorBoundary>
  );
}
