'use client';

import {
  AlarmClock,
  Bell,
  BellOff,
  ExternalLink,
  Flame,
  Info,
  Monitor,
  Share2,
  Timer,
  Volume2,
} from 'lucide-react';
import AlarmPanel from './AlarmPanel';
import AlarmRingOverlay from './AlarmRingOverlay';
import ClockPanel from './ClockPanel';
import FocusPanel from './FocusPanel';
import TimerPanel from './TimerPanel';
import { usePortalAlarm } from './usePortalAlarm';

const TABS = [
  { key: 'alarm', label: '알람', icon: AlarmClock },
  { key: 'timer', label: '타이머', icon: Timer },
  { key: 'focus', label: '뽀모도로', icon: Flame },
  { key: 'clock', label: '탁상시계', icon: Monitor },
] as const;

export default function VeraAlarmWorkspace() {
  const app = usePortalAlarm();

  const handleShare = async () => {
    const shareUrl = 'https://veranex.app/apps/alarm';
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: '베라 알람 (Vera Alarm)',
          text: '로그인·설치 없이 1초 만에 켜는 업무·집중·기상 올인원 웹 알람',
          url: shareUrl,
        });
        return;
      } catch {
        // ignore cancelled share
      }
    }
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      await navigator.clipboard.writeText(shareUrl).catch(() => {});
      app.showToast('베라 알람 URL을 클립보드에 복사했습니다.');
    }
  };

  return (
    <section
      aria-label="베라 알람 워크스페이스"
      className="bg-[#FAF8F5] text-[#2D2A26] rounded-3xl border border-[#EBE6DD] p-3.5 sm:p-6 shadow-sm space-y-4"
    >
      {/* 상단 액션 바: 미니 팝업 · 웹 푸시 · 소리 테스트 · 공유 */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#EBE6DD]">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={app.openMiniPopup}
            className="h-9 px-3.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black flex items-center gap-1.5 shadow-sm cursor-pointer touch-manipulation"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>미니 팝업 열기</span>
          </button>

          <button
            type="button"
            onClick={() => void app.testAudioAndUnlock('chime_bright')}
            className={`h-9 px-3 rounded-xl border text-xs font-black flex items-center gap-1.5 cursor-pointer touch-manipulation ${
              app.audioUnlocked
                ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                : 'bg-white border-[#EBE6DD] text-indigo-700 hover:bg-indigo-50'
            }`}
          >
            <Volume2 className="w-3.5 h-3.5" />
            <span>{app.audioUnlocked ? '소리 권한 활성' : '소리·알림 테스트'}</span>
          </button>

          {app.pushCapable && (
            <button
              type="button"
              disabled={app.pushBusy}
              onClick={() => void (app.pushMeta ? app.disableWebPush() : app.enableWebPush())}
              className={`h-9 px-3 rounded-xl border text-xs font-black flex items-center gap-1.5 cursor-pointer touch-manipulation ${
                app.pushMeta
                  ? 'bg-emerald-600 border-emerald-600 text-white'
                  : 'bg-white border-[#EBE6DD] text-[#2D2A26] hover:bg-indigo-50'
              }`}
            >
              {app.pushMeta ? (
                <Bell className="w-3.5 h-3.5" />
              ) : (
                <BellOff className="w-3.5 h-3.5 text-[#6C655B]" />
              )}
              <span>{app.pushMeta ? '푸시 알림 켜짐' : '웹 푸시 켜기'}</span>
            </button>
          )}

          {app.pushMeta && (
            <button
              type="button"
              disabled={app.pushBusy}
              onClick={() => void app.triggerTestPush()}
              className="h-9 px-3 rounded-xl bg-white border border-[#EBE6DD] text-xs font-bold text-[#6C655B] hover:text-indigo-700 cursor-pointer"
            >
              푸시 테스트
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => void handleShare()}
          className="h-9 px-3 rounded-xl bg-white border border-[#EBE6DD] text-xs font-bold text-[#2D2A26] hover:bg-indigo-50 flex items-center gap-1.5 cursor-pointer"
        >
          <Share2 className="w-3.5 h-3.5 text-indigo-600" />
          <span>공유</span>
        </button>
      </div>

      {/* 탭 종료 오해 방지 툴팁 & iOS 조건부 PWA 안내 */}
      <div className="space-y-2">
        <div className="px-3.5 py-2 rounded-2xl bg-white border border-[#EBE6DD] text-xs text-[#6C655B] flex items-center gap-2">
          <Info className="w-4 h-4 text-indigo-600 shrink-0" />
          <span>
            브라우저 탭을 완전히 닫으면 포그라운드 알람음은 울리지 않습니다. 탭을 닫아도 알림을 받으려면{' '}
            <strong className="text-[#2D2A26]">웹 푸시 허용</strong>(iOS는 홈 화면 추가) 또는{' '}
            <strong className="text-[#2D2A26]">.ics 캘린더 저장</strong>을 이용해 주세요.
          </span>
        </div>

        {app.showIosPwaBanner && (
          <div className="px-3.5 py-2 rounded-2xl bg-amber-50 border border-amber-200 text-xs font-bold text-amber-800">
            iPhone/iPad Safari 안내: 하단 공유 버튼 → &lsquo;홈 화면에 추가&rsquo; 후 열면 잠금화면 알람을 받을 수 있어요.
          </div>
        )}
      </div>

      {/* 4대 핵심 기능 탭 */}
      <div
        role="tablist"
        aria-label="베라 알람 기능 선택"
        className="flex items-center gap-2 overflow-x-auto hide-scrollbar pb-1"
      >
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const active = app.activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => app.setActiveTab(tab.key)}
              className={`h-10 px-4 rounded-2xl border text-xs sm:text-sm font-black whitespace-nowrap flex items-center gap-1.5 transition-colors cursor-pointer touch-manipulation shrink-0 ${
                active
                  ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                  : 'bg-white text-[#6C655B] border-[#EBE6DD] hover:text-[#2D2A26]'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {app.toastMsg && (
        <div role="status" className="px-4 py-2.5 rounded-2xl bg-[#2D2A26] text-white text-xs font-bold shadow-sm">
          {app.toastMsg}
        </div>
      )}

      {app.activeTab === 'alarm' && (
        <AlarmPanel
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
        <TimerPanel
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
        <FocusPanel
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
        <ClockPanel
          clockDigital={app.clockDigital}
          isClockDark={app.isClockDark}
          isFullscreen={app.isFullscreen}
          burnInIndex={app.burnInIndex}
          nextScheduledAlarm={app.nextScheduledAlarm}
          onToggleDark={app.toggleClockDarkMode}
          onToggleFullscreen={app.toggleClockFullscreen}
        />
      )}

      <AlarmRingOverlay
        ring={app.activeRing}
        onDismiss={() => void app.dismissActiveRing()}
        onSnooze={app.snoozeActiveRing}
      />
    </section>
  );
}
