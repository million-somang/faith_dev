import { useCallback, useState } from 'react';
import {
  AlarmClock,
  Bell,
  BellOff,
  ChevronDown,
  Flame,
  Info,
  Monitor,
  Timer,
  Volume2,
} from 'lucide-react';
import type { AlarmTabKey } from '@faithportal/alarm-core';
import { useViewMode } from './hooks/useViewMode';
import { useFullscreen } from './hooks/useFullscreen';
import { useVeraAlarmApp } from './hooks/useVeraAlarmApp';
import AlarmRingModal from './components/AlarmRingModal';
import AlarmTab from './components/AlarmTab';
import AppHeader, { type HeaderSectionTab } from './components/AppHeader';
import ClockTab from './components/ClockTab';
import ErrorBoundary from './components/ErrorBoundary';
import FocusTab from './components/FocusTab';
import FullscreenStage from './components/FullscreenStage';
import GuideFaqTab from './components/GuideFaqTab';
import LegalModal, { type LegalDocType } from './components/LegalModal';
import SplashScreen from './components/SplashScreen';
import TimerTab from './components/TimerTab';

const WORKSPACE_MODES: ReadonlyArray<{
  readonly key: Extract<AlarmTabKey, 'alarm' | 'timer' | 'focus' | 'clock'>;
  readonly label: string;
  readonly icon: typeof AlarmClock;
}> = [
  { key: 'alarm', label: '알람', icon: AlarmClock },
  { key: 'timer', label: '타이머', icon: Timer },
  { key: 'focus', label: '뽀모도로', icon: Flame },
  { key: 'clock', label: '탁상시계', icon: Monitor },
];

export default function App() {
  const { isPopup, isStandalone, shouldBypassSplash, initialFullscreen } = useViewMode();
  const [showSplash, setShowSplash] = useState<boolean>(() => !shouldBypassSplash);
  const [mainSection, setMainSection] = useState<HeaderSectionTab>('app');
  const [showBgTip, setShowBgTip] = useState<boolean>(false);
  const [legalDoc, setLegalDoc] = useState<LegalDocType>(null);

  const surface = isPopup ? 'popup' : isStandalone ? 'standalone' : 'popup';
  const app = useVeraAlarmApp(surface);
  const fullscreen = useFullscreen({
    initialExpanded: initialFullscreen,
    blockEscape: Boolean(app.activeRing),
  });

  const handleSplashFinish = useCallback(() => {
    setShowSplash(false);
  }, []);

  const handleChangeSection = (section: HeaderSectionTab) => {
    setMainSection(section);
    if (section === 'howto' || section === 'faq') {
      app.setActiveTab(section);
    } else if (app.activeTab === 'howto' || app.activeTab === 'faq') {
      app.setActiveTab('alarm');
    }
  };

  const handleSelectWorkspaceMode = (
    mode: Extract<AlarmTabKey, 'alarm' | 'timer' | 'focus' | 'clock'>
  ) => {
    setMainSection('app');
    app.setActiveTab(mode);
  };

  const currentWorkspaceMode: Extract<AlarmTabKey, 'alarm' | 'timer' | 'focus' | 'clock'> =
    app.activeTab === 'timer' || app.activeTab === 'focus' || app.activeTab === 'clock'
      ? app.activeTab
      : 'alarm';

  const handleShare = async () => {
    const shareUrl = 'https://veranex.app/apps/alarm';
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: '베라 알람 (Vera Alarm)',
          text: '설치·로그인 없이 1초 만에 켜는 웹 알람·타이머·뽀모도로·탁상시계',
          url: shareUrl,
        });
        return;
      } catch {
        // user cancelled or unsupported
      }
    }
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      await navigator.clipboard.writeText(shareUrl).catch(() => {});
      app.showToast('베라 알람 페이지 링크를 복사했습니다.');
    }
  };

  return (
    <ErrorBoundary>
      {showSplash && <SplashScreen onFinish={handleSplashFinish} />}

      <div
        className={`w-full min-h-screen bg-[#FAF8F5] text-[#2D2A26] flex flex-col justify-between ${
          isStandalone ? 'py-3 sm:py-6 px-3 sm:px-6' : 'py-2 px-2.5 sm:px-4'
        }`}
      >
        <div className="w-full max-w-[450px] md:max-w-4xl lg:max-w-6xl mx-auto flex-1 flex flex-col overflow-clip">
          <AppHeader
            activeSection={mainSection}
            isFullscreen={fullscreen.isActive}
            onChangeSection={handleChangeSection}
            onToggleFullscreen={() => void fullscreen.toggleFullscreen()}
            onShare={() => void handleShare()}
          />

          {mainSection === 'app' && (
            <>
              {/* 4모드 균등 세그먼트 바 (가로 스크롤 없이 한눈에 4개 모두 노출) */}
              <div
                role="tablist"
                aria-label="베라 알람 기능 모드"
                className="grid grid-cols-4 gap-1.5 mb-2 shrink-0"
              >
                {WORKSPACE_MODES.map((mode) => {
                  const Icon = mode.icon;
                  const active = currentWorkspaceMode === mode.key;
                  return (
                    <button
                      key={mode.key}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => handleSelectWorkspaceMode(mode.key)}
                      className={`h-9 px-1.5 rounded-xl border text-[11px] font-black flex items-center justify-center gap-1 transition-all cursor-pointer touch-manipulation active:scale-95 ${
                        active
                          ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                          : 'bg-white text-[#6C655B] border-[#EBE6DD] hover:text-[#2D2A26] hover:bg-[#F5F2EB]'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{mode.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* 초슬림 1행 유틸 툴바: 소리 테스트 + 웹 푸시 + 백그라운드 안내 토글 */}
              <div className="flex flex-wrap items-center justify-between gap-1.5 mb-2 shrink-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => void app.testAudioAndUnlock('chime_bright')}
                    className={`h-8 px-2.5 rounded-xl border text-[11px] font-black flex items-center gap-1 cursor-pointer touch-manipulation active:scale-95 transition-all ${
                      app.audioUnlocked
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                        : 'bg-white border-[#EBE6DD] text-indigo-700 hover:bg-indigo-50'
                    }`}
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    <span>{app.audioUnlocked ? '소리 활성됨' : '소리·알림 테스트'}</span>
                  </button>

                  {app.pushCapable && (
                    <button
                      type="button"
                      disabled={app.pushBusy}
                      onClick={() =>
                        void (app.pushMeta ? app.disableWebPush() : app.enableWebPush())
                      }
                      className={`h-8 px-2.5 rounded-xl border text-[11px] font-black flex items-center gap-1 cursor-pointer touch-manipulation active:scale-95 transition-all ${
                        app.pushMeta
                          ? 'bg-indigo-600 border-indigo-600 text-white'
                          : 'bg-white border-[#EBE6DD] text-[#2D2A26] hover:bg-indigo-50'
                      }`}
                    >
                      {app.pushMeta ? (
                        <Bell className="w-3.5 h-3.5" />
                      ) : (
                        <BellOff className="w-3.5 h-3.5 text-[#6C655B]" />
                      )}
                      <span>{app.pushMeta ? '푸시 켜짐' : '웹 푸시 켜기'}</span>
                    </button>
                  )}

                  {app.pushMeta && (
                    <button
                      type="button"
                      disabled={app.pushBusy}
                      onClick={() => void app.triggerTestPush()}
                      className="h-8 px-2 rounded-xl bg-white border border-[#EBE6DD] text-[10px] font-bold text-[#6C655B] hover:text-indigo-700 cursor-pointer"
                    >
                      푸시 테스트
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setShowBgTip((prev) => !prev)}
                  aria-expanded={showBgTip}
                  className="h-8 px-2 rounded-xl bg-white border border-[#EBE6DD] text-[10px] font-bold text-[#6C655B] hover:text-[#2D2A26] flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <Info className="w-3 h-3 text-indigo-600" />
                  <span>백그라운드 안내</span>
                  <ChevronDown
                    className={`w-3 h-3 transition-transform ${showBgTip ? 'rotate-180' : ''}`}
                  />
                </button>
              </div>

              {showBgTip && (
                <div className="mb-2 px-3 py-2 rounded-xl bg-white border border-[#EBE6DD] text-[11px] text-[#6C655B] leading-relaxed animate-fade-in shrink-0">
                  탭이나 팝업 창을 닫으면 포그라운드 알람음은 울리지 않습니다. 창을 닫아도 알림을 받으려면{' '}
                  <strong className="text-[#2D2A26]">웹 푸시 켜기</strong> 또는{' '}
                  <strong className="text-[#2D2A26]">.ics 캘린더 저장</strong>을 이용해 주세요.
                </div>
              )}

              {app.showIosPwaBanner && (
                <div className="mb-2 px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-200 text-[11px] font-bold text-amber-800 shrink-0">
                  iPhone/iPad: 하단 공유 버튼 → &lsquo;홈 화면에 추가&rsquo; 후 열면 잠금화면 알람을 받을 수 있어요.
                </div>
              )}
            </>
          )}

          {app.toastMsg && (
            <div
              role="status"
              className="mb-2 px-3 py-2 rounded-xl bg-[#2D2A26] text-white text-xs font-bold shadow-sm shrink-0 animate-fade-in"
            >
              {app.toastMsg}
            </div>
          )}

          {/* 메인 워크스페이스 (단일 네이티브 페이지 스크롤) */}
          <main className="flex-1 animate-fade-in">
            {mainSection === 'app' ? (
              <>
                {currentWorkspaceMode === 'alarm' && (
                  <AlarmTab
                    clockDigital={app.clockDigital}
                    nowMs={app.nowMs}
                    alarms={app.alarms}
                    localTracks={app.localTracks}
                    sleepSuggestions={app.sleepSuggestions}
                    nextScheduledAlarm={app.nextScheduledAlarm}
                    onAddAlarm={app.addAlarm}
                    onToggleAlarm={app.toggleAlarm}
                    onDeleteAlarm={app.deleteAlarm}
                    onExportIcs={app.exportAlarmIcs}
                    onAddSleepAlarm={app.addSleepCycleAlarm}
                    onUploadLocalAudio={app.uploadLocalAudio}
                    onRemoveLocalAudio={app.removeLocalAudio}
                    onPreviewSound={app.testAudioAndUnlock}
                  />
                )}

                {currentWorkspaceMode === 'timer' && (
                  <TimerTab
                    timers={app.timers}
                    onStartPreset={app.startQuickPreset}
                    onAddCustomTimer={app.addCustomTimer}
                    onToggleTimer={app.toggleTimerPlayPause}
                    onResetTimer={app.resetTimer}
                    onDeleteTimer={app.deleteTimer}
                    onCopyPresetLink={app.copyPresetLink}
                  />
                )}

                {currentWorkspaceMode === 'focus' && (
                  <FocusTab
                    config={app.pomoConfig}
                    runtime={app.pomoRuntime}
                    todos={app.pomoTodos}
                    focusHistory={app.focusHistory}
                    focusStats={app.focusStats}
                    onUpdateConfig={app.updatePomoConfig}
                    onToggleRun={app.togglePomoRun}
                    onResetPhase={app.resetPomoPhase}
                    onPreviewWhiteNoise={app.previewWhiteNoise}
                    onAddTodo={app.addPomoTodo}
                    onToggleTodo={app.togglePomoTodo}
                    onSelectTodo={app.selectActivePomoTodo}
                    onDeleteTodo={app.deletePomoTodo}
                    onExportCsv={app.exportFocusCsv}
                  />
                )}

                {currentWorkspaceMode === 'clock' && (
                  <ClockTab
                    clockDigital={app.clockDigital}
                    nowMs={app.nowMs}
                    clockTheme={app.clockTheme}
                    isFullscreen={fullscreen.isActive}
                    burnInIndex={app.burnInIndex}
                    nextScheduledAlarm={app.nextScheduledAlarm}
                    onSelectTheme={app.setClockThemeDirect}
                    onEnterFullscreen={() => {
                      handleSelectWorkspaceMode('clock');
                      void fullscreen.enterFullscreen();
                    }}
                  />
                )}
              </>
            ) : (
              <GuideFaqTab mode={mainSection} />
            )}
          </main>

          {/* 하단 도킹 푸터 & E-E-A-T 법적 링크 */}
          <footer className="mt-4 pt-3 border-t border-[#EBE6DD] flex flex-col sm:flex-row items-center justify-between gap-2 text-[10px] text-[#8E867B] shrink-0">
            <p>© 2026 VeraNex. All rights reserved. · Vera Alarm</p>
            <div className="flex items-center gap-3 font-bold">
              <button
                type="button"
                onClick={() => setLegalDoc('about')}
                className="hover:text-[#2D2A26] cursor-pointer"
              >
                소개
              </button>
              <button
                type="button"
                onClick={() => setLegalDoc('privacy')}
                className="hover:text-[#2D2A26] cursor-pointer"
              >
                개인정보처리방침
              </button>
              <button
                type="button"
                onClick={() => setLegalDoc('terms')}
                className="hover:text-[#2D2A26] cursor-pointer"
              >
                이용약관
              </button>
              <button
                type="button"
                onClick={() => setLegalDoc('contact')}
                className="hover:text-[#2D2A26] cursor-pointer"
              >
                문의
              </button>
            </div>
          </footer>
        </div>
      </div>

      {fullscreen.isActive && (
        <FullscreenStage
          mode={currentWorkspaceMode}
          clockTheme={app.clockTheme}
          clockDigital={app.clockDigital}
          nowMs={app.nowMs}
          burnInIndex={app.burnInIndex}
          isWakeLocked={fullscreen.isWakeLocked}
          audioUnlocked={app.audioUnlocked}
          alarms={app.alarms}
          nextScheduledAlarm={app.nextScheduledAlarm}
          timers={app.timers}
          pomoConfig={app.pomoConfig}
          pomoRuntime={app.pomoRuntime}
          pomoTodos={app.pomoTodos}
          onChangeMode={handleSelectWorkspaceMode}
          onSelectTheme={app.setClockThemeDirect}
          onExit={() => void fullscreen.exitFullscreen()}
          onTestSound={() => void app.testAudioAndUnlock('chime_bright')}
          onStartPreset={app.startQuickPreset}
          onToggleTimer={app.toggleTimerPlayPause}
          onResetTimer={app.resetTimer}
          onTogglePomoRun={app.togglePomoRun}
          onResetPomoPhase={app.resetPomoPhase}
          onSelectWhiteNoise={async (type) => {
            app.updatePomoConfig({ whiteNoise: type });
            await app.previewWhiteNoise(type);
          }}
        />
      )}

      <AlarmRingModal
        ring={app.activeRing}
        onDismiss={() => void app.dismissActiveRing()}
        onSnooze={app.snoozeActiveRing}
      />

      <LegalModal docType={legalDoc} onClose={() => setLegalDoc(null)} />
    </ErrorBoundary>
  );
}
