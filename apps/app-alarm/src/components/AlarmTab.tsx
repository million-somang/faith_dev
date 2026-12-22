import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Bell,
  CalendarPlus,
  Moon,
  Pencil,
  Trash2,
  Upload,
  Volume2,
} from 'lucide-react';
import {
  formatRemainingMs,
  formatRepeatDaysLabel,
  pad2,
  type AlarmItem,
  type AlarmMissionType,
  type BuiltinSoundId,
  type LocalAudioTrackMeta,
  type SleepCycleSuggestion,
} from '@faithportal/alarm-core';
import type { NewAlarmDraft } from '../hooks/useVeraAlarmApp';
import { SvgAnalogClockDial, SvgProgressBar } from './SvgProgressBar';

const DAY_LABELS = ['일', '월', '화', '수', '목', '금', '토'] as const;
const DEFAULT_REPEAT_DAYS: readonly number[] = [0, 1, 2, 3, 4, 5, 6];

const REPEAT_PRESETS: ReadonlyArray<{
  readonly label: string;
  readonly days: readonly number[];
}> = [
  { label: '매일', days: [0, 1, 2, 3, 4, 5, 6] },
  { label: '평일', days: [1, 2, 3, 4, 5] },
  { label: '주말', days: [0, 6] },
  { label: '1회', days: [] },
];

function isSameDays(a: readonly number[], b: readonly number[]): boolean {
  if (a.length !== b.length) return false;
  const sortedA = [...a].sort((x, y) => x - y);
  const sortedB = [...b].sort((x, y) => x - y);
  return sortedA.every((val, idx) => val === sortedB[idx]);
}

const SOUND_LABELS: Record<BuiltinSoundId, string> = {
  chime_bright: '시안 차임벨',
  digital_high: '고음량 비프',
  soft_bell: '소프트 벨',
  local_audio: '내 PC 음원',
};

const MISSION_LABELS: Record<AlarmMissionType, string> = {
  NONE: '즉시 끄기',
  MATH: '암산 3문제',
  TYPE: '문장 따라쓰기',
  MEMORY: '순서 기억',
};

interface AlarmTabProps {
  readonly clockDigital: {
    time24: string;
    time12: string;
    ampm: 'AM' | 'PM';
    dateLabel: string;
  };
  readonly nowMs: number;
  readonly alarms: readonly AlarmItem[];
  readonly localTracks: readonly LocalAudioTrackMeta[];
  readonly sleepSuggestions: readonly SleepCycleSuggestion[];
  readonly nextScheduledAlarm: { alarm: AlarmItem; triggerAtMs: number } | null;
  readonly pushEnabled: boolean;
  readonly onAddAlarm: (draft: NewAlarmDraft) => Promise<AlarmItem>;
  readonly onUpdateAlarm: (id: string, draft: NewAlarmDraft) => Promise<AlarmItem | null>;
  readonly onToggleAlarm: (id: string) => Promise<void>;
  readonly onDeleteAlarm: (id: string) => Promise<void>;
  readonly onExportIcs: (alarm: AlarmItem) => void;
  readonly onAddSleepAlarm: (suggestion: SleepCycleSuggestion) => Promise<void>;
  readonly onUploadLocalAudio: (file: File) => Promise<LocalAudioTrackMeta>;
  readonly onRemoveLocalAudio: (id: string) => Promise<void>;
  readonly onPreviewSound: (soundId: BuiltinSoundId) => Promise<boolean>;
}

export default function AlarmTab({
  clockDigital,
  nowMs,
  alarms,
  localTracks,
  sleepSuggestions,
  nextScheduledAlarm,
  pushEnabled,
  onAddAlarm,
  onUpdateAlarm,
  onToggleAlarm,
  onDeleteAlarm,
  onExportIcs,
  onAddSleepAlarm,
  onUploadLocalAudio,
  onRemoveLocalAudio,
  onPreviewSound,
}: AlarmTabProps) {
  const [hour, setHour] = useState<number>(9);
  const [minute, setMinute] = useState<number>(0);
  const [label, setLabel] = useState<string>('');
  const [repeatDays, setRepeatDays] = useState<number[]>([...DEFAULT_REPEAT_DAYS]);
  const [soundId, setSoundId] = useState<BuiltinSoundId>('chime_bright');
  const [localAudioId, setLocalAudioId] = useState<string | null>(null);
  const [fadeInSeconds, setFadeInSeconds] = useState<0 | 15 | 30 | 60>(15);
  const [volume, setVolume] = useState<number>(0.85);
  const [ttsEnabled, setTtsEnabled] = useState<boolean>(false);
  const [ttsMessage, setTtsMessage] = useState<string>('');
  const [missionType, setMissionType] = useState<AlarmMissionType>('NONE');
  const [snoozeMinutes, setSnoozeMinutes] = useState<1 | 3 | 5 | 10>(5);
  const [maxSnoozeCount, setMaxSnoozeCount] = useState<0 | 1 | 2 | 3 | 5>(3);
  const [wakeCheckMinutes, setWakeCheckMinutes] = useState<0 | 3 | 5>(0);
  const [editingAlarmId, setEditingAlarmId] = useState<string | null>(null);
  const [showAdvanced, setShowAdvanced] = useState<boolean>(false);
  const [uploadErr, setUploadErr] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const resetForm = useCallback(() => {
    setHour(9);
    setMinute(0);
    setLabel('');
    setRepeatDays([...DEFAULT_REPEAT_DAYS]);
    setSoundId('chime_bright');
    setLocalAudioId(null);
    setFadeInSeconds(15);
    setVolume(0.85);
    setTtsEnabled(false);
    setTtsMessage('');
    setMissionType('NONE');
    setSnoozeMinutes(5);
    setMaxSnoozeCount(3);
    setWakeCheckMinutes(0);
    setEditingAlarmId(null);
  }, []);

  // 수정 중인 알람이 삭제되면 편집 상태를 즉시 해제하고 입력 폼을 기본값으로 초기화한다.
  useEffect(() => {
    if (editingAlarmId && !alarms.some((alarm) => alarm.id === editingAlarmId)) {
      resetForm();
    }
  }, [alarms, editingAlarmId, resetForm]);

  const startEditAlarm = (alarm: AlarmItem) => {
    setEditingAlarmId(alarm.id);
    setHour(alarm.hour);
    setMinute(alarm.minute);
    setLabel(alarm.label);
    setRepeatDays([...alarm.repeatDays]);
    setSoundId(alarm.soundId);
    setLocalAudioId(alarm.localAudioId);
    setFadeInSeconds(alarm.fadeInSeconds);
    setVolume(alarm.volume);
    setTtsEnabled(alarm.ttsEnabled);
    setTtsMessage(alarm.ttsMessage);
    setMissionType(alarm.missionType);
    setSnoozeMinutes(alarm.snoozeMinutes);
    setMaxSnoozeCount(alarm.maxSnoozeCount);
    setWakeCheckMinutes(alarm.wakeCheckMinutes);
  };

  const toggleDay = (dayIdx: number) => {
    setRepeatDays((prev) =>
      prev.includes(dayIdx) ? prev.filter((d) => d !== dayIdx) : [...prev, dayIdx].sort((a, b) => a - b)
    );
  };

  const applyMinutesOffset = (offsetMin: number, presetLabel: string) => {
    const target = new Date(Date.now() + offsetMin * 60_000);
    setHour(target.getHours());
    setMinute(target.getMinutes());
    setRepeatDays([]);
    if (!label.trim()) {
      setLabel(presetLabel);
    }
  };

  const applyFixedTime = (targetHour: number, targetMinute: number, presetLabel: string) => {
    setHour(targetHour);
    setMinute(targetMinute);
    if (!label.trim()) {
      setLabel(presetLabel);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const draft: NewAlarmDraft = {
      label: label.trim() || `${pad2(hour)}:${pad2(minute)} 알람`,
      hour,
      minute,
      repeatDays,
      soundId,
      localAudioId,
      fadeInSeconds,
      volume,
      ttsEnabled,
      ttsMessage: ttsMessage.trim(),
      missionType,
      snoozeMinutes,
      maxSnoozeCount,
      wakeCheckMinutes,
    };

    if (editingAlarmId) {
      await onUpdateAlarm(editingAlarmId, draft);
      resetForm();
      return;
    }

    await onAddAlarm(draft);
    setLabel('');
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setUploadErr(null);
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const saved = await onUploadLocalAudio(file);
      setSoundId('local_audio');
      setLocalAudioId(saved.id);
    } catch (err) {
      setUploadErr(err instanceof Error ? err.message : '음원 파일 업로드 실패');
    } finally {
      e.target.value = '';
    }
  };

  const nextRemainingMs = nextScheduledAlarm ? Math.max(0, nextScheduledAlarm.triggerAtMs - nowMs) : 0;
  const nextProgressPct = nextScheduledAlarm
    ? Math.max(4, Math.min(100, 100 - (nextRemainingMs / 3_600_000) * 100))
    : 0;

  return (
    <div className="flex flex-col md:grid md:grid-cols-2 md:gap-4 md:items-start space-y-2 md:space-y-0">
      {/* 좌측: Option B 정밀 크로노그래프 히어로 + 680px 내 완결 알람 생성 그리드 */}
      <div className="space-y-2">
        <section
          aria-label="현재 시각 및 다음 알람"
          className="chrono-card rounded-xl p-3 chrono-grid-bg flex flex-col gap-2"
        >
          <div className="flex items-center gap-3.5">
            <div className="w-[88px] h-[88px] shrink-0 bg-white rounded-full border border-[#EBE6DD] p-1 shadow-2xs flex items-center justify-center">
              <SvgAnalogClockDial nowMs={nowMs} sizeClass="w-full h-full" />
            </div>

            <div className="flex-1 min-w-0 bg-white/95 border border-[#EBE6DD] rounded-lg px-3 py-2">
              <div className="flex items-center justify-between text-[9px] font-bold tracking-widest text-[#6C655B] uppercase mb-0.5">
                <span>CHRONOMETER · KST</span>
                <span className="text-emerald-700">ACTIVE</span>
              </div>
              <div className="flex items-baseline gap-1.5">
                <span className="text-[26px] leading-none font-extrabold tracking-tight text-[#2D2A26] tabular-nums">
                  {clockDigital.time12}
                </span>
                <span className="text-[11px] font-bold text-indigo-600">{clockDigital.ampm}</span>
              </div>
              <p className="text-[11px] font-medium text-[#6C655B] mt-1 truncate">
                {clockDigital.dateLabel}
              </p>
            </div>
          </div>

          <div className="bg-white border border-[#EBE6DD] rounded-lg px-2.5 py-1.5 flex flex-col gap-1">
            {nextScheduledAlarm ? (
              <>
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="font-semibold text-[#2D2A26] truncate">
                    다음 알람: {nextScheduledAlarm.alarm.label}
                  </span>
                  <span className="font-bold text-indigo-600 tabular-nums shrink-0">
                    {formatRemainingMs(nextRemainingMs)} 남음
                  </span>
                </div>
                <SvgProgressBar
                  percent={nextProgressPct}
                  heightClass="h-1.5"
                  label="다음 알람 카운트다운"
                />
              </>
            ) : (
              <div className="flex items-center justify-between text-[11px] text-[#6C655B]">
                <span className="font-medium">다음 알람: 등록된 활성 알람 없음</span>
                <span className="font-bold text-indigo-600 tabular-nums">대기 중</span>
              </div>
            )}
          </div>
        </section>

        <section aria-label="새 알람 추가" className="chrono-card rounded-xl p-3">
          <form onSubmit={handleSubmit} className="flex flex-col gap-2">
            {/* 4열 퀵 프리셋 칩 */}
            <div className="grid grid-cols-4 gap-1.5">
              <button
                type="button"
                onClick={() => applyMinutesOffset(10, '10분 후 알림')}
                className="py-1 rounded-md border border-[#EBE6DD] bg-[#FAF8F5] text-[10.5px] font-semibold text-[#6C655B] hover:border-indigo-600 hover:text-indigo-600 cursor-pointer touch-manipulation"
              >
                +10분
              </button>
              <button
                type="button"
                data-screenshot-click="action"
                onClick={() => applyMinutesOffset(20, '20분 파워냅')}
                className="py-1 rounded-md border border-[#EBE6DD] bg-[#FAF8F5] text-[10.5px] font-semibold text-[#6C655B] hover:border-indigo-600 hover:text-indigo-600 cursor-pointer touch-manipulation truncate px-1"
              >
                +20분 파워냅
              </button>
              <button
                type="button"
                onClick={() => applyMinutesOffset(60, '1시간 후 체크')}
                className="py-1 rounded-md border border-[#EBE6DD] bg-[#FAF8F5] text-[10.5px] font-semibold text-[#6C655B] hover:border-indigo-600 hover:text-indigo-600 cursor-pointer touch-manipulation"
              >
                +1시간
              </button>
              <button
                type="button"
                onClick={() => applyFixedTime(7, 0, '아침 기상')}
                className="py-1 rounded-md border border-indigo-200 bg-indigo-50 text-[10.5px] font-bold text-indigo-600 hover:bg-indigo-100 cursor-pointer touch-manipulation truncate px-1"
              >
                07:00 기상
              </button>
            </div>

            {/* 12컬럼 스위스 계측기 분할 입력 그리드 */}
            <div className="grid grid-cols-12 border border-[#EBE6DD] rounded-lg overflow-hidden divide-x divide-[#EBE6DD] bg-white">
              <label className="col-span-3 px-2 py-1.5 flex flex-col items-center">
                <span className="text-[9.5px] font-semibold text-[#6C655B]">시 (0~23)</span>
                <input
                  type="number"
                  min={0}
                  max={23}
                  value={hour}
                  onChange={(e) => setHour(Math.max(0, Math.min(23, Number(e.target.value) || 0)))}
                  className="w-full border-0 p-0 text-center text-[21px] leading-tight font-extrabold text-[#2D2A26] tabular-nums focus:outline-none focus:ring-0"
                />
              </label>
              <label className="col-span-3 px-2 py-1.5 flex flex-col items-center">
                <span className="text-[9.5px] font-semibold text-[#6C655B]">분 (0~59)</span>
                <input
                  type="number"
                  min={0}
                  max={59}
                  value={minute}
                  onChange={(e) => setMinute(Math.max(0, Math.min(59, Number(e.target.value) || 0)))}
                  className="w-full border-0 p-0 text-center text-[21px] leading-tight font-extrabold text-[#2D2A26] tabular-nums focus:outline-none focus:ring-0"
                />
              </label>
              <label className="col-span-6 px-2.5 py-1.5 flex flex-col justify-center bg-[#FAF8F5]/50">
                <span className="text-[9.5px] font-semibold text-[#6C655B]">알람 이름</span>
                <input
                  type="text"
                  maxLength={80}
                  value={label}
                  data-screenshot-input="오후 3시 회의 알람"
                  onChange={(e) => setLabel(e.target.value)}
                  placeholder="오후 3시 회의 준비"
                  aria-label="알람 이름"
                  className="w-full bg-transparent border-0 p-0 text-[12.5px] font-bold text-[#2D2A26] placeholder:text-[#A39C90] focus:outline-none focus:ring-0"
                />
              </label>
            </div>

            {/* 반복 요일 원클릭 프리셋 + 7일 요일 반복 버튼 */}
            <div className="space-y-1">
              <div className="grid grid-cols-4 gap-1">
                {REPEAT_PRESETS.map((preset) => {
                  const active = isSameDays(repeatDays, preset.days);
                  return (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => setRepeatDays([...preset.days])}
                      className={`h-6 rounded-md text-[10.5px] font-bold border transition-colors cursor-pointer touch-manipulation ${
                        active
                          ? 'border-indigo-600 bg-indigo-600 text-white'
                          : 'border-[#EBE6DD] bg-[#FAF8F5] text-[#6C655B] hover:border-indigo-300 hover:text-[#2D2A26]'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-7 gap-1">
                {DAY_LABELS.map((dayName, idx) => {
                  const selected = repeatDays.includes(idx);
                  return (
                    <button
                      key={dayName}
                      type="button"
                      onClick={() => toggleDay(idx)}
                      className={`h-7 rounded-md text-[11px] font-bold border transition-colors cursor-pointer touch-manipulation ${
                        selected
                          ? 'border-indigo-600 bg-indigo-50 text-indigo-600'
                          : 'border-[#EBE6DD] bg-[#FAF8F5] text-[#6C655B] hover:text-[#2D2A26]'
                      }`}
                    >
                      {dayName}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 1줄 접이식 세부 옵션 요약 바 */}
            <button
              type="button"
              onClick={() => setShowAdvanced((prev) => !prev)}
              aria-expanded={showAdvanced}
              className="w-full px-2.5 py-1.5 rounded-md border border-[#EBE6DD] bg-[#FAF8F5] flex items-center justify-between text-[11px] text-[#6C655B] hover:border-indigo-300 cursor-pointer transition-colors"
            >
              <span className="truncate font-medium">
                {SOUND_LABELS[soundId]} · {MISSION_LABELS[missionType]} ·{' '}
                {fadeInSeconds === 0 ? '즉시볼륨' : `페이드 ${fadeInSeconds}초`}
                {ttsEnabled ? ' · TTS' : ''}
              </span>
              <span className="font-bold text-indigo-600 shrink-0 ml-2">
                {showAdvanced ? '접기 ▴' : '세부설정 ▾'}
              </span>
            </button>

            {showAdvanced && (
              <div className="border border-[#EBE6DD] rounded-md bg-[#FAF8F5] p-2.5 space-y-2 animate-fade-in">
                <div className="grid grid-cols-2 gap-2">
                  <label className="flex flex-col gap-1">
                    <span className="text-[10px] font-semibold text-[#6C655B]">알람음</span>
                    <select
                      value={soundId}
                      onChange={(e) => setSoundId(e.target.value as BuiltinSoundId)}
                      className="h-8 px-2 rounded-md bg-white border border-[#EBE6DD] text-[11px] font-bold text-[#2D2A26]"
                    >
                      <option value="chime_bright">시안 차임벨</option>
                      <option value="digital_high">고음량 디지털 비프</option>
                      <option value="soft_bell">소프트 벨</option>
                      <option value="local_audio">내 PC 음원 (로컬)</option>
                    </select>
                  </label>

                  <label className="flex flex-col gap-1">
                    <span className="text-[10px] font-semibold text-[#6C655B]">해제 미션</span>
                    <select
                      value={missionType}
                      onChange={(e) => setMissionType(e.target.value as AlarmMissionType)}
                      className="h-8 px-2 rounded-md bg-white border border-[#EBE6DD] text-[11px] font-bold text-[#2D2A26]"
                    >
                      <option value="NONE">즉시 끄기</option>
                      <option value="MATH">암산 3문제</option>
                      <option value="TYPE">문장 따라쓰기</option>
                      <option value="MEMORY">순서 기억 퍼즐</option>
                    </select>
                  </label>
                </div>

                <div className="grid grid-cols-3 gap-1.5">
                  <label className="flex flex-col gap-0.5">
                    <span className="text-[10px] font-semibold text-[#6C655B]">점진 볼륨</span>
                    <select
                      value={fadeInSeconds}
                      onChange={(e) => setFadeInSeconds(Number(e.target.value) as 0 | 15 | 30 | 60)}
                      className="h-8 px-1.5 rounded-md bg-white border border-[#EBE6DD] text-[10.5px] font-bold"
                    >
                      <option value={0}>즉시</option>
                      <option value={15}>15초</option>
                      <option value={30}>30초</option>
                      <option value={60}>60초</option>
                    </select>
                  </label>
                  <label className="flex flex-col gap-0.5">
                    <span className="text-[10px] font-semibold text-[#6C655B]">스누즈</span>
                    <select
                      value={snoozeMinutes}
                      onChange={(e) => setSnoozeMinutes(Number(e.target.value) as 1 | 3 | 5 | 10)}
                      className="h-8 px-1.5 rounded-md bg-white border border-[#EBE6DD] text-[10.5px] font-bold"
                    >
                      <option value={1}>1분</option>
                      <option value={3}>3분</option>
                      <option value={5}>5분</option>
                      <option value={10}>10분</option>
                    </select>
                  </label>
                  <label className="flex flex-col gap-0.5">
                    <span className="text-[10px] font-semibold text-[#6C655B]">재확인 체크</span>
                    <select
                      value={wakeCheckMinutes}
                      onChange={(e) => setWakeCheckMinutes(Number(e.target.value) as 0 | 3 | 5)}
                      className="h-8 px-1.5 rounded-md bg-white border border-[#EBE6DD] text-[10.5px] font-bold"
                    >
                      <option value={0}>미사용</option>
                      <option value={3}>3분 뒤</option>
                      <option value={5}>5분 뒤</option>
                    </select>
                  </label>
                </div>

                {soundId === 'local_audio' && (
                  <div className="p-2 rounded-md bg-white border border-[#EBE6DD] space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-bold text-[#2D2A26]">
                        로컬 음원 보관함 (서버 전송 0%)
                      </span>
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="px-2 py-1 rounded-md bg-[#FAF8F5] border border-[#EBE6DD] text-[10px] font-bold text-indigo-600 flex items-center gap-1 cursor-pointer"
                      >
                        <Upload className="w-3 h-3" />
                        <span>MP3/WAV 추가</span>
                      </button>
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="audio/*"
                        onChange={handleFileChange}
                        className="hidden"
                      />
                    </div>
                    {uploadErr && <p className="text-[10px] font-bold text-rose-600">{uploadErr}</p>}
                    {localTracks.length === 0 ? (
                      <p className="text-[10px] text-[#6C655B]">
                        업로드된 개인 음원이 없습니다. 브라우저 IndexedDB에만 저장됩니다.
                      </p>
                    ) : (
                      <div className="space-y-1">
                        {localTracks.map((tr) => (
                          <div
                            key={tr.id}
                            className="flex items-center justify-between gap-2 px-2 py-1 rounded-md bg-[#FAF8F5] border border-[#EBE6DD]"
                          >
                            <button
                              type="button"
                              onClick={() => setLocalAudioId(tr.id)}
                              className={`text-[10px] font-bold truncate text-left flex-1 cursor-pointer ${
                                localAudioId === tr.id ? 'text-indigo-600' : 'text-[#2D2A26]'
                              }`}
                            >
                              {localAudioId === tr.id ? '✓ ' : ''}
                              {tr.name}
                            </button>
                            <button
                              type="button"
                              onClick={() => onRemoveLocalAudio(tr.id)}
                              aria-label="음원 삭제"
                              className="text-[#6C655B] hover:text-rose-600 cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                <div className="space-y-1.5 pt-1 border-t border-[#EBE6DD]">
                  <div className="flex items-center justify-between">
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={ttsEnabled}
                        onChange={(e) => setTtsEnabled(e.target.checked)}
                        className="rounded border-[#EBE6DD] text-indigo-600"
                      />
                      <span className="text-[10.5px] font-bold text-[#2D2A26]">
                        한국어 음성 안내(TTS)
                      </span>
                    </label>
                    <div className="flex items-center gap-1.5">
                      <span className="text-[10px] font-semibold text-[#6C655B]">최대 스누즈</span>
                      <select
                        aria-label="최대 스누즈 횟수"
                        value={maxSnoozeCount}
                        onChange={(e) => setMaxSnoozeCount(Number(e.target.value) as 0 | 1 | 2 | 3 | 5)}
                        className="h-6 px-1.5 rounded-md bg-white border border-[#EBE6DD] text-[10px] font-bold"
                      >
                        <option value={0}>0회</option>
                        <option value={1}>1회</option>
                        <option value={2}>2회</option>
                        <option value={3}>3회</option>
                        <option value={5}>5회</option>
                      </select>
                    </div>
                  </div>

                  {ttsEnabled && (
                    <input
                      type="text"
                      maxLength={140}
                      value={ttsMessage}
                      onChange={(e) => setTtsMessage(e.target.value)}
                      placeholder="예: 오후 3시 팀 회의 준비할 시간입니다."
                      className="w-full h-8 px-2.5 rounded-md bg-white border border-[#EBE6DD] text-xs"
                    />
                  )}

                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-semibold text-[#6C655B] shrink-0">볼륨</span>
                    <input
                      type="range"
                      min={10}
                      max={100}
                      value={Math.round(volume * 100)}
                      onChange={(e) => setVolume(Number(e.target.value) / 100)}
                      className="flex-1 accent-indigo-600"
                    />
                    <button
                      type="button"
                      onClick={() => void onPreviewSound(soundId)}
                      className="text-[10px] font-bold text-indigo-600 hover:underline flex items-center gap-1 cursor-pointer shrink-0"
                    >
                      <Volume2 className="w-3 h-3" />
                      <span>미리듣기</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* 대형 메인 CTA 버튼 (680px 이내 완결) */}
            <div className={editingAlarmId ? 'grid grid-cols-3 gap-1.5' : ''}>
              <button
                type="submit"
                data-screenshot-click="result"
                className={`${
                  editingAlarmId ? 'col-span-2' : 'w-full'
                } h-11 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[13.5px] font-bold tracking-tight flex items-center justify-center transition-colors cursor-pointer touch-manipulation active:scale-[0.99]`}
              >
                {editingAlarmId ? '수정 내용 저장하기' : '+ 알람 추가하기'}
              </button>
              {editingAlarmId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="col-span-1 h-11 rounded-lg border border-[#EBE6DD] bg-[#FAF8F5] hover:bg-[#EBE6DD]/50 text-[#6C655B] text-[12.5px] font-bold flex items-center justify-center transition-colors cursor-pointer touch-manipulation"
                >
                  수정 취소
                </button>
              )}
            </div>
          </form>
        </section>
      </div>

      {/* 우측: 내 알람 목록(분할 셀) + 수면·낮잠 사이클 추천 그리드 */}
      <div className="space-y-2" data-screenshot-point="result">
        <section aria-label="내 알람 목록" className="chrono-card rounded-xl overflow-hidden">
          <div className="px-3.5 py-2.5 border-b border-[#EBE6DD] bg-[#FAF8F5]/60 flex items-center justify-between">
            <h2 className="text-[12.5px] font-bold text-[#2D2A26] flex items-center gap-1.5">
              <Bell className="w-3.5 h-3.5 text-indigo-600" />
              <span>내 알람 목록</span>
            </h2>
            <span className="text-[11px] font-bold text-indigo-600 tabular-nums">
              {alarms.filter((a) => a.enabled).length}건 활성
            </span>
          </div>

          {alarms.length === 0 ? (
            <div className="py-8 px-4 text-center space-y-1">
              <Bell className="w-6 h-6 text-[#A39C90] mx-auto" />
              <p className="text-xs font-bold text-[#6C655B]">아직 등록된 알람이 없습니다.</p>
              <p className="text-[11px] text-[#6C655B]/80">
                왼쪽 설정 폼이나 아래 수면 사이클 추천에서 1클릭으로 추가해 보세요.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#EBE6DD]">
              {alarms.map((alarm) => (
                <div
                  key={alarm.id}
                  className={`px-3.5 py-2.5 flex items-center justify-between gap-2 ${
                    alarm.enabled ? 'bg-white' : 'bg-[#FAF8F5]/50 opacity-70'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="text-[19px] font-extrabold text-[#2D2A26] tabular-nums shrink-0">
                      {pad2(alarm.hour)}:{pad2(alarm.minute)}
                    </span>
                    <div className="flex flex-col min-w-0">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="text-[12.5px] font-bold text-[#2D2A26] truncate">
                          {alarm.label}
                        </span>
                        {alarm.enabled && (
                          <span
                            className={`px-1.5 py-0.5 rounded text-[9.5px] font-bold shrink-0 ${
                              pushEnabled && alarm.serverScheduleId !== null
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : 'bg-amber-50 text-amber-700 border border-amber-200'
                            }`}
                          >
                            {pushEnabled && alarm.serverScheduleId !== null
                              ? '푸시 예약됨'
                              : '푸시 미연동'}
                          </span>
                        )}
                      </div>
                      <span className="text-[10.5px] text-[#6C655B] flex flex-wrap items-center gap-1">
                        <span>{formatRepeatDaysLabel(alarm.repeatDays)}</span>
                        {alarm.missionType !== 'NONE' && (
                          <span className="text-indigo-600 font-semibold">
                            · 미션:{alarm.missionType}
                          </span>
                        )}
                        {alarm.ttsEnabled && (
                          <span className="text-emerald-700 font-semibold">· TTS</span>
                        )}
                        {alarm.wakeCheckMinutes > 0 && (
                          <span className="text-amber-700 font-semibold">
                            · 재확인+{alarm.wakeCheckMinutes}분
                          </span>
                        )}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => startEditAlarm(alarm)}
                      aria-label="알람 수정"
                      title="알람 수정"
                      className={`p-1.5 rounded-md border cursor-pointer ${
                        editingAlarmId === alarm.id
                          ? 'border-indigo-600 bg-indigo-50 text-indigo-600'
                          : 'border-[#EBE6DD] bg-[#FAF8F5] text-[#6C655B] hover:border-indigo-600 hover:text-indigo-600'
                      }`}
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onExportIcs(alarm)}
                      title="캘린더(.ics) 일정 다운로드"
                      className="p-1.5 rounded-md border border-[#EBE6DD] bg-[#FAF8F5] text-[#6C655B] hover:border-indigo-600 hover:text-indigo-600 cursor-pointer"
                    >
                      <CalendarPlus className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={alarm.enabled}
                      onClick={() => void onToggleAlarm(alarm.id)}
                      className={`w-10 h-5 rounded-md p-0.5 flex items-center transition-colors cursor-pointer touch-manipulation ${
                        alarm.enabled
                          ? 'bg-indigo-600 justify-end'
                          : 'bg-[#EBE6DD] justify-start'
                      }`}
                    >
                      <span className="w-4 h-4 rounded-sm bg-white block shadow-2xs" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void onDeleteAlarm(alarm.id)}
                      aria-label="알람 삭제"
                      className="p-1.5 rounded-md border border-[#EBE6DD] bg-[#FAF8F5] text-[#6C655B] hover:border-rose-400 hover:text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section aria-label="수면 사이클 추천" className="chrono-card rounded-xl p-3.5 flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <h2 className="text-[12.5px] font-bold text-[#2D2A26] flex items-center gap-1.5">
              <Moon className="w-3.5 h-3.5 text-indigo-600" />
              <span>수면·낮잠 사이클 추천 기상 시각</span>
            </h2>
            <span className="text-[10.5px] font-medium text-[#6C655B]">입면 14분 기준</span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 border border-[#EBE6DD] rounded-lg overflow-hidden bg-[#EBE6DD] gap-px">
            {sleepSuggestions.map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() => void onAddSleepAlarm(item)}
                className="p-2.5 bg-white hover:bg-indigo-50/50 flex flex-col items-start gap-0.5 text-left transition-colors cursor-pointer touch-manipulation"
              >
                <span className="text-[10px] font-semibold text-[#6C655B] truncate w-full">
                  {item.isPowerNap ? '파워냅 20분' : `${item.cycles}사이클 (${item.durationMinutes}분)`}
                </span>
                <span
                  className={`text-[16px] font-extrabold tabular-nums ${
                    item.isPowerNap ? 'text-indigo-600' : 'text-[#2D2A26]'
                  }`}
                >
                  {item.targetTimeLabel}
                </span>
              </button>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
