import { useState } from 'react';
import { Bell, ChevronDown } from 'lucide-react';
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
}> = [
  { key: 'alarm', label: '알람' },
  { key: 'timer', label: '타이머' },
  { key: 'focus', label: '뽀모도로' },
  { key: 'clock', label: '탁상시계' },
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
      {showSplash && <SplashScreen onFinish={() => setShowSplash(false)} />}

      <div
        className={`w-full min-h-screen bg-[#FAF8F5] text-[#2D2A26] flex flex-col justify-between ${
          isStandalone ? 'py-2 sm:py-5 px-2.5 sm:px-6' : 'py-1.5 px-2.5 sm:px-4'
        }`}
      >
        <div className="w-full max-w-[450px] md:max-w-3xl lg:max-w-5xl mx-auto flex-1 flex flex-col overflow-clip">
          <AppHeader
            activeSection={mainSection}
            isFullscreen={fullscreen.isActive}
            onChangeSection={handleChangeSection}
            onToggleFullscreen={() => void fullscreen.toggleFullscreen()}
            onShare={() => void handleShare()}
          />

          {mainSection === 'app' && (
            <>
              {/* 4모드 균등 세그먼트 바 (스위스 계측기 분할 보더) */}
              <div
                role="tablist"
                aria-label="베라 알람 기능 모드"
                className="grid grid-cols-4 border border-[#EBE6DD] rounded-lg bg-white overflow-hidden divide-x divide-[#EBE6DD] mb-2 shrink-0"
              >
                {WORKSPACE_MODES.map((mode) => {
                  const active = currentWorkspaceMode === mode.key;
                  return (
                    <button
                      key={mode.key}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => handleSelectWorkspaceMode(mode.key)}
                      className={`py-1.5 text-[12px] transition-colors cursor-pointer touch-manipulation ${
                        active
                          ? 'bg-indigo-50 font-bold text-indigo-600'
                          : 'font-medium text-[#6C655B] hover:bg-[#FAF8F5] hover:text-[#2D2A26]'
                      }`}
                    >
                      {mode.label}
                    </button>
                  );
                })}
              </div>

              {/* 초슬림 유틸 칩 바 (3열 균등, 상태 도트) */}
              <div className="flex flex-wrap items-center gap-1.5 mb-2 shrink-0">
                <div className="grid grid-cols-3 gap-1.5 flex-1 min-w-0">
                  <button
                    type="button"
                    onClick={() => void app.testAudioAndUnlock('chime_bright')}
                    className={`py-1 px-1.5 rounded-md border text-[10.5px] font-semibold flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer touch-manipulation transition-colors ${
                      app.audioUnlocked
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                        : 'bg-white border-[#EBE6DD] text-[#6C655B] hover:border-indigo-600 hover:text-[#2D2A26]'
                    }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                        app.audioUnlocked ? 'bg-emerald-500' : 'bg-indigo-600'
                      }`}
                    />
                    <span className="truncate">
                      {app.audioUnlocked ? '소리 활성됨' : '소리·알림 테스트'}
                    </span>
                  </button>

                  {app.pushCapable ? (
                    <button
                      type="button"
                      disabled={app.pushBusy}
                      onClick={() =>
                        void (app.pushMeta ? app.disableWebPush() : app.enableWebPush())
                      }
                      className={`py-1 px-1.5 rounded-md border text-[10.5px] font-semibold flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer touch-manipulation transition-colors ${
                        app.pushMeta
                          ? 'bg-indigo-600 border-indigo-600 text-white'
                          : 'bg-white border-[#EBE6DD] text-[#6C655B] hover:border-emerald-500 hover:text-[#2D2A26]'
                      }`}
                    >
                      {app.pushMeta ? (
                        <Bell className="w-3 h-3 shrink-0" />
                      ) : (
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
                      )}
                      <span className="truncate">
                        {app.pushMeta ? '푸시 켜짐' : '웹 푸시 켜기'}
                      </span>
                    </button>
                  ) : (
                    <span className="py-1 px-1.5 rounded-md border border-[#EBE6DD] bg-[#FAF8F5] text-[10px] font-medium text-[#6C655B] flex items-center justify-center truncate">
                      푸시 미지원
                    </span>
                  )}

                  <button
                    type="button"
                    onClick={() => setShowBgTip((prev) => !prev)}
                    aria-expanded={showBgTip}
                    className="py-1 px-1.5 rounded-md border border-[#EBE6DD] bg-white text-[10.5px] font-semibold text-[#6C655B] hover:text-[#2D2A26] flex items-center justify-center gap-0.5 whitespace-nowrap cursor-pointer"
                  >
                    <span className="truncate">백그라운드 안내</span>
                    <ChevronDown
                      className={`w-3 h-3 shrink-0 transition-transform ${showBgTip ? 'rotate-180' : ''}`}
                    />
                  </button>
                </div>

                {app.pushMeta && (
                  <button
                    type="button"
                    disabled={app.pushBusy}
                    onClick={() => void app.triggerTestPush()}
                    className="py-1 px-2 rounded-md border border-[#EBE6DD] bg-white text-[10px] font-bold text-[#6C655B] hover:border-indigo-600 hover:text-indigo-600 cursor-pointer shrink-0"
                  >
                    푸시 테스트
                  </button>
                )}
              </div>

              {showBgTip && (
                <div className="mb-2 px-3 py-2 rounded-lg bg-white border border-[#EBE6DD] text-[11px] text-[#6C655B] leading-relaxed animate-fade-in shrink-0 space-y-1">
                  <p>
                    탭이나 팝업 창을 닫으면 포그라운드 알람음은 울리지 않습니다. 창을 닫아도 알림을 받으려면{' '}
                    <strong className="text-[#2D2A26]">웹 푸시 켜기</strong> 또는{' '}
                    <strong className="text-[#2D2A26]">.ics 캘린더 저장</strong>을 이용해 주세요.
                  </p>
                  <p className="text-[10.5px] text-indigo-700 font-semibold">
                    Android Chrome에서 알림 소리가 울리지 않으면 Chrome 사이트 설정 → 알림에서 소리 및 진동을 허용해 주세요.
                  </p>
                </div>
              )}

              {app.showIosPwaBanner && (
                <div className="mb-2 px-3 py-1.5 rounded-lg bg-amber-50 border border-amber-200 text-[11px] font-bold text-amber-800 shrink-0">
                  iPhone/iPad: 하단 공유 버튼 → &lsquo;홈 화면에 추가&rsquo; 후 열면 잠금화면 알람을 받을 수 있어요.
                </div>
              )}
            </>
          )}

          {app.toastMsg && (
            <div
              role="status"
              className="mb-2 px-3 py-2 rounded-lg bg-white border border-indigo-200 text-[#2D2A26] text-xs font-bold shadow-sm shrink-0 animate-fade-in flex items-center gap-2"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-indigo-600 shrink-0" />
              <span>{app.toastMsg}</span>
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
                    pushEnabled={Boolean(app.pushMeta)}
                    onAddAlarm={app.addAlarm}
                    onUpdateAlarm={app.updateAlarm}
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
          <footer className="mt-4 pt-3 border-t border-[#EBE6DD] flex flex-col sm:flex-row items-center justify-between gap-2 text-[10.5px] font-medium text-[#6C655B] shrink-0">
            <p>© 2026 VeraNex. All rights reserved. · Vera Alarm</p>
            <div className="flex items-center gap-3">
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
