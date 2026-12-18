import { useState } from 'react';
import {
  AlarmClock,
  Bell,
  BellOff,
  BookOpen,
  Flame,
  HelpCircle,
  Info,
  Monitor,
  Share2,
  Timer,
  Volume2,
} from 'lucide-react';
import type { AlarmTabKey } from '@faithportal/alarm-core';
import { useViewMode } from './hooks/useViewMode';
import { useVeraAlarmApp } from './hooks/useVeraAlarmApp';
import AlarmRingModal from './components/AlarmRingModal';
import AlarmTab from './components/AlarmTab';
import AppHeader from './components/AppHeader';
import ClockTab from './components/ClockTab';
import ErrorBoundary from './components/ErrorBoundary';
import FocusTab from './components/FocusTab';
import GuideFaqTab from './components/GuideFaqTab';
import LegalModal, { type LegalDocType } from './components/LegalModal';
import SplashScreen from './components/SplashScreen';
import TimerTab from './components/TimerTab';

const TABS: ReadonlyArray<{
  key: AlarmTabKey;
  label: string;
  icon: typeof AlarmClock;
}> = [
  { key: 'alarm', label: '알람', icon: AlarmClock },
  { key: 'timer', label: '타이머', icon: Timer },
  { key: 'focus', label: '뽀모도로', icon: Flame },
  { key: 'clock', label: '탁상시계', icon: Monitor },
  { key: 'howto', label: '사용방법', icon: BookOpen },
  { key: 'faq', label: 'FAQ', icon: HelpCircle },
];

export default function App() {
  const { isPopup, isStandalone, shouldBypassSplash } = useViewMode();
  const [showSplash, setShowSplash] = useState<boolean>(() => !shouldBypassSplash);
  const [legalDoc, setLegalDoc] = useState<LegalDocType>(null);

  const surface = isPopup ? 'popup' : isStandalone ? 'standalone' : 'popup';
  const app = useVeraAlarmApp(surface);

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
          isStandalone ? 'py-3 sm:py-6 px-3 sm:px-6' : 'py-2.5 px-2.5 sm:px-4'
        }`}
      >
        <div className="w-full max-w-[450px] md:max-w-3xl lg:max-w-5xl mx-auto flex-1 flex flex-col overflow-clip">
          <AppHeader />

          {/* 상단 유틸 툴바: 소리 테스트 + 웹 푸시 + 공유 */}
          <div className="flex flex-wrap items-center justify-between gap-1.5 mb-2 shrink-0">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => void app.testAudioAndUnlock('chime_bright')}
                className={`h-8 px-2.5 rounded-xl border text-[11px] font-black flex items-center gap-1 cursor-pointer touch-manipulation ${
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
                  className={`h-8 px-2.5 rounded-xl border text-[11px] font-black flex items-center gap-1 cursor-pointer touch-manipulation ${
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
              onClick={() => void handleShare()}
              className="h-8 px-2.5 rounded-xl bg-white border border-[#EBE6DD] text-[11px] font-bold text-[#2D2A26] hover:bg-indigo-50 flex items-center gap-1 cursor-pointer touch-manipulation"
            >
              <Share2 className="w-3.5 h-3.5 text-indigo-600" />
              <span>공유</span>
            </button>
          </div>

          {/* 탭 종료 시 L1 미작동 툴팁 & iOS 조건부 PWA 안내 */}
          <div className="mb-2.5 space-y-1.5 shrink-0">
            <div className="px-3 py-1.5 rounded-xl bg-white border border-[#EBE6DD] text-[11px] text-[#6C655B] flex items-center gap-1.5">
              <Info className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
              <span>
                탭을 닫으면 포그라운드 알람음은 울리지 않습니다. 백그라운드 수신은{' '}
                <strong className="text-[#2D2A26]">웹 푸시</strong> 또는{' '}
                <strong className="text-[#2D2A26]">.ics 캘린더 저장</strong>을 이용해 주세요.
              </span>
            </div>

            {app.showIosPwaBanner && (
              <div className="px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-200 text-[11px] font-bold text-amber-800">
                iPhone/iPad: 하단 공유 버튼 → &lsquo;홈 화면에 추가&rsquo; 후 열면 잠금화면 알람을 받을 수 있어요.
              </div>
            )}
          </div>

          {/* 가로 알약 탭 네비게이션 */}
          <nav
            aria-label="베라 알람 기능 탭"
            className="flex items-center gap-1.5 overflow-x-auto hide-scrollbar pb-1 mb-2.5 shrink-0"
          >
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const active = app.activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => app.setActiveTab(tab.key)}
                  className={`h-8.5 px-3 rounded-full border text-xs font-black whitespace-nowrap flex items-center gap-1.5 transition-colors cursor-pointer touch-manipulation shrink-0 ${
                    active
                      ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                      : 'bg-white text-[#6C655B] border-[#EBE6DD] hover:text-[#2D2A26]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </nav>

          {/* 토스트 메시지 */}
          {app.toastMsg && (
            <div
              role="status"
              className="mb-2.5 px-3 py-2 rounded-xl bg-[#2D2A26] text-white text-xs font-bold shadow-sm shrink-0"
            >
              {app.toastMsg}
            </div>
          )}

          {/* 메인 워크스페이스 (단일 네이티브 페이지 스크롤) */}
          <main className="flex-1">
            {app.activeTab === 'alarm' && (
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

            {app.activeTab === 'timer' && (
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

            {app.activeTab === 'focus' && (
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

            {app.activeTab === 'clock' && (
              <ClockTab
                clockDigital={app.clockDigital}
                isClockDark={app.isClockDark}
                isFullscreen={app.isFullscreen}
                burnInIndex={app.burnInIndex}
                nextScheduledAlarm={app.nextScheduledAlarm}
                onToggleDark={app.toggleClockDarkMode}
                onToggleFullscreen={app.toggleClockFullscreen}
              />
            )}

            {(app.activeTab === 'howto' || app.activeTab === 'faq') && (
              <GuideFaqTab mode={app.activeTab} />
            )}
          </main>

          {/* 하단 도킹 푸터 & E-E-A-T 법적 링크 */}
          <footer className="mt-4 pt-3 border-t border-[#EBE6DD] flex flex-col sm:flex-row items-center justify-between gap-2 text-[10px] text-[#8E867B] shrink-0">
            <p>© 2026 VeraNex. All rights reserved. · Vera Alarm</p>
            <div className="flex items-center gap-3 font-bold">
              <button type="button" onClick={() => setLegalDoc('about')} className="hover:text-[#2D2A26] cursor-pointer">
                소개
              </button>
              <button type="button" onClick={() => setLegalDoc('privacy')} className="hover:text-[#2D2A26] cursor-pointer">
                개인정보처리방침
              </button>
              <button type="button" onClick={() => setLegalDoc('terms')} className="hover:text-[#2D2A26] cursor-pointer">
                이용약관
              </button>
              <button type="button" onClick={() => setLegalDoc('contact')} className="hover:text-[#2D2A26] cursor-pointer">
                문의
              </button>
            </div>
          </footer>
        </div>
      </div>

      <AlarmRingModal
        ring={app.activeRing}
        onDismiss={() => void app.dismissActiveRing()}
        onSnooze={app.snoozeActiveRing}
      />

      <LegalModal docType={legalDoc} onClose={() => setLegalDoc(null)} />
    </ErrorBoundary>
  );
}
