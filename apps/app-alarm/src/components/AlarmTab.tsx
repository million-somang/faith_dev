import { useRef, useState } from 'react';
import {
  Bell,
  CalendarPlus,
  Moon,
  Plus,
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
import { SvgProgressBar } from './SvgProgressBar';

const DAY_LABELS = ['일', '월', '화', '수', '목', '금', '토'] as const;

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
  readonly onAddAlarm: (draft: NewAlarmDraft) => Promise<AlarmItem>;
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
  onAddAlarm,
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
  const [repeatDays, setRepeatDays] = useState<number[]>([1, 2, 3, 4, 5]);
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
  const [uploadErr, setUploadErr] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onAddAlarm({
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
    });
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
    <div className="flex flex-col md:grid md:grid-cols-2 md:gap-5 md:items-start space-y-3 md:space-y-0">
      {/* 좌측: 시계 전광판 + 알람 생성 폼 */}
      <section className="bg-white rounded-3xl p-4 border border-[#EBE6DD] shadow-2xs space-y-3">
        <div className="bg-[#FAF8F5] rounded-2xl p-3.5 border border-[#EBE6DD] text-center space-y-1.5">
          <div className="text-[11px] font-bold text-[#6C655B]">{clockDigital.dateLabel}</div>
          <div className="flex items-baseline justify-center gap-1.5">
            <span className="text-3xl sm:text-4xl font-black tracking-tight text-[#2D2A26] tabular-nums">
              {clockDigital.time12}
            </span>
            <span className="text-xs font-extrabold text-indigo-600">{clockDigital.ampm}</span>
          </div>
          {nextScheduledAlarm ? (
            <div className="pt-1 space-y-1">
              <div className="flex items-center justify-between text-[11px] font-bold">
                <span className="text-indigo-700 truncate">
                  다음 알람: {nextScheduledAlarm.alarm.label}
                </span>
                <span className="text-[#2D2A26] tabular-nums shrink-0">
                  남은 시간 {formatRemainingMs(nextRemainingMs)}
                </span>
              </div>
              <SvgProgressBar percent={nextProgressPct} label="다음 알람 카운트다운" />
            </div>
          ) : (
            <p className="text-[11px] text-[#8E867B] font-medium">
              활성화된 알람이 없습니다. 아래에서 새 알람을 등록해 보세요.
            </p>
          )}
        </div>

        <form onSubmit={handleSubmit} className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-black text-[#2D2A26]">새 알람 설정</span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                data-screenshot-click="action"
                onClick={() => applyMinutesOffset(20, '20분 파워냅')}
                className="px-2 py-1 rounded-lg bg-[#FAF8F5] hover:bg-indigo-50 border border-[#EBE6DD] text-[10px] font-bold text-indigo-700 cursor-pointer touch-manipulation"
              >
                +20분 뒤
              </button>
              <button
                type="button"
                onClick={() => applyMinutesOffset(60, '1시간 후 체크')}
                className="px-2 py-1 rounded-lg bg-[#FAF8F5] hover:bg-indigo-50 border border-[#EBE6DD] text-[10px] font-bold text-[#2D2A26] cursor-pointer touch-manipulation"
              >
                +1시간
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <label className="flex flex-col gap-1">
              <span className="text-[10px] font-bold text-[#6C655B]">시 (0~23)</span>
              <input
                type="number"
                min={0}
                max={23}
                value={hour}
                onChange={(e) => setHour(Math.max(0, Math.min(23, Number(e.target.value) || 0)))}
                className="h-9 px-3 rounded-xl bg-[#FAF8F5] border border-[#EBE6DD] text-sm font-black text-center tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[10px] font-bold text-[#6C655B]">분 (0~59)</span>
              <input
                type="number"
                min={0}
                max={59}
                value={minute}
                onChange={(e) => setMinute(Math.max(0, Math.min(59, Number(e.target.value) || 0)))}
                className="h-9 px-3 rounded-xl bg-[#FAF8F5] border border-[#EBE6DD] text-sm font-black text-center tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </label>
          </div>

          <input
            type="text"
            maxLength={80}
            value={label}
            data-screenshot-input="오후 3시 회의 알람"
            onChange={(e) => setLabel(e.target.value)}
            placeholder="알람 이름 (예: 오후 3시 회의 준비)"
            aria-label="알람 이름"
            className="w-full h-9 px-3 rounded-xl bg-[#FAF8F5] border border-[#EBE6DD] text-xs font-semibold text-[#2D2A26] focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />

          {/* 요일 반복 */}
          <div className="flex items-center justify-between gap-1">
            {DAY_LABELS.map((dayName, idx) => {
              const selected = repeatDays.includes(idx);
              return (
                <button
                  key={dayName}
                  type="button"
                  onClick={() => toggleDay(idx)}
                  className={`flex-1 h-8 rounded-lg text-[11px] font-black border transition-colors cursor-pointer touch-manipulation ${
                    selected
                      ? 'bg-indigo-600 text-white border-indigo-600'
                      : 'bg-[#FAF8F5] text-[#6C655B] border-[#EBE6DD] hover:bg-white'
                  }`}
                >
                  {dayName}
                </button>
              );
            })}
          </div>

          {/* 알람음 · 페이드인 · 미션 */}
          <div className="grid grid-cols-2 gap-2">
            <label className="flex flex-col gap-1">
              <span className="text-[10px] font-bold text-[#6C655B]">알람음</span>
              <select
                value={soundId}
                onChange={(e) => setSoundId(e.target.value as BuiltinSoundId)}
                className="h-9 px-2.5 rounded-xl bg-[#FAF8F5] border border-[#EBE6DD] text-xs font-bold text-[#2D2A26]"
              >
                <option value="chime_bright">시안 차임벨</option>
                <option value="digital_high">고음량 디지털 비프</option>
                <option value="soft_bell">소프트 벨</option>
                <option value="local_audio">내 PC 음원 (로컬)</option>
              </select>
            </label>

            <label className="flex flex-col gap-1">
              <span className="text-[10px] font-bold text-[#6C655B]">해제 미션</span>
              <select
                value={missionType}
                onChange={(e) => setMissionType(e.target.value as AlarmMissionType)}
                className="h-9 px-2.5 rounded-xl bg-[#FAF8F5] border border-[#EBE6DD] text-xs font-bold text-[#2D2A26]"
              >
                <option value="NONE">즉시 끄기</option>
                <option value="MATH">암산 3문제</option>
                <option value="TYPE">문장 따라쓰기</option>
                <option value="MEMORY">순서 기억 퍼즐</option>
              </select>
            </label>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <label className="flex flex-col gap-1">
              <span className="text-[10px] font-bold text-[#6C655B]">점진 볼륨</span>
              <select
                value={fadeInSeconds}
                onChange={(e) => setFadeInSeconds(Number(e.target.value) as 0 | 15 | 30 | 60)}
                className="h-8 px-2 rounded-xl bg-[#FAF8F5] border border-[#EBE6DD] text-[11px] font-bold"
              >
                <option value={0}>즉시</option>
                <option value={15}>15초</option>
                <option value={30}>30초</option>
                <option value={60}>60초</option>
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[10px] font-bold text-[#6C655B]">스누즈</span>
              <select
                value={snoozeMinutes}
                onChange={(e) => setSnoozeMinutes(Number(e.target.value) as 1 | 3 | 5 | 10)}
                className="h-8 px-2 rounded-xl bg-[#FAF8F5] border border-[#EBE6DD] text-[11px] font-bold"
              >
                <option value={1}>1분</option>
                <option value={3}>3분</option>
                <option value={5}>5분</option>
                <option value={10}>10분</option>
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[10px] font-bold text-[#6C655B]">재확인 체크</span>
              <select
                value={wakeCheckMinutes}
                onChange={(e) => setWakeCheckMinutes(Number(e.target.value) as 0 | 3 | 5)}
                className="h-8 px-2 rounded-xl bg-[#FAF8F5] border border-[#EBE6DD] text-[11px] font-bold"
              >
                <option value={0}>미사용</option>
                <option value={3}>3분 뒤</option>
                <option value={5}>5분 뒤</option>
              </select>
            </label>
          </div>

          {/* 내 PC 음원 로컬 업로드 */}
          {soundId === 'local_audio' && (
            <div className="p-2.5 rounded-2xl bg-[#FAF8F5] border border-[#EBE6DD] space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-[#2D2A26]">
                  로컬 음원 보관함 (서버 전송 0%)
                </span>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-2.5 py-1 rounded-lg bg-white border border-[#DFD9CE] text-[11px] font-bold text-indigo-700 flex items-center gap-1 cursor-pointer"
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
                <p className="text-[10px] text-[#8E867B]">
                  업로드된 개인 음원이 없습니다. 파일을 추가하면 브라우저 IndexedDB에만 저장됩니다.
                </p>
              ) : (
                <div className="space-y-1">
                  {localTracks.map((tr) => (
                    <div
                      key={tr.id}
                      className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-white border border-[#EBE6DD]"
                    >
                      <button
                        type="button"
                        onClick={() => setLocalAudioId(tr.id)}
                        className={`text-[11px] font-bold truncate text-left flex-1 cursor-pointer ${
                          localAudioId === tr.id ? 'text-indigo-700' : 'text-[#2D2A26]'
                        }`}
                      >
                        {localAudioId === tr.id ? '✓ ' : ''}
                        {tr.name}
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemoveLocalAudio(tr.id)}
                        aria-label="음원 삭제"
                        className="text-[#8E867B] hover:text-rose-600 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* 한국어 TTS 음성 브리핑 */}
          <div className="p-2.5 rounded-2xl bg-[#FAF8F5] border border-[#EBE6DD] space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={ttsEnabled}
                  onChange={(e) => setTtsEnabled(e.target.checked)}
                  className="rounded border-[#DFD9CE] text-indigo-600"
                />
                <span className="text-[11px] font-bold text-[#2D2A26]">
                  한국어 음성 안내(TTS) 브리핑
                </span>
              </label>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-bold text-[#6C655B]">
                  최대 스누즈 {maxSnoozeCount}회
                </span>
                <select
                  aria-label="최대 스누즈 횟수"
                  value={maxSnoozeCount}
                  onChange={(e) => setMaxSnoozeCount(Number(e.target.value) as 0 | 1 | 2 | 3 | 5)}
                  className="h-6 px-1.5 rounded-lg bg-white border border-[#EBE6DD] text-[10px] font-bold"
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
                className="w-full h-8 px-2.5 rounded-xl bg-white border border-[#EBE6DD] text-xs"
              />
            )}
            <div className="flex items-center gap-2 pt-0.5">
              <span className="text-[10px] font-bold text-[#6C655B] shrink-0">볼륨</span>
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
                className="text-[10px] font-bold text-indigo-700 hover:underline flex items-center gap-1 cursor-pointer shrink-0"
              >
                <Volume2 className="w-3 h-3" />
                <span>미리듣기</span>
              </button>
            </div>
          </div>

          <button
            type="submit"
            data-screenshot-click="result"
            className="w-full h-10 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black shadow-sm flex items-center justify-center gap-1.5 cursor-pointer touch-manipulation"
          >
            <Plus className="w-4 h-4" />
            <span>알람 추가하기</span>
          </button>
        </form>
      </section>

      {/* 우측: 내 알람 목록 + 수면/낮잠 사이클 역산기 */}
      <section className="space-y-3" data-screenshot-point="result">
        <div className="bg-white rounded-3xl p-4 border border-[#EBE6DD] shadow-2xs space-y-2.5">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-black text-[#2D2A26] flex items-center gap-1.5">
              <Bell className="w-4 h-4 text-indigo-600" />
              <span>내 알람 목록 ({alarms.filter((a) => a.enabled).length}개 활성)</span>
            </h2>
          </div>

          {alarms.length === 0 ? (
            <div className="py-8 px-4 text-center bg-[#FAF8F5] rounded-2xl border border-dashed border-[#DFD9CE] space-y-1.5">
              <Bell className="w-7 h-7 text-[#A39C90] mx-auto" />
              <p className="text-xs font-bold text-[#6C655B]">아직 등록된 알람이 없습니다.</p>
              <p className="text-[11px] text-[#8E867B]">
                왼쪽 설정 폼이나 아래 수면 사이클 추천에서 1클릭으로 추가해 보세요.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {alarms.map((alarm) => (
                <div
                  key={alarm.id}
                  className={`p-3 rounded-2xl border transition-colors ${
                    alarm.enabled
                      ? 'bg-[#FAF8F5] border-indigo-200'
                      : 'bg-white border-[#EBE6DD] opacity-70'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-baseline gap-2">
                        <span className="text-lg font-black text-[#2D2A26] tabular-nums">
                          {pad2(alarm.hour)}:{pad2(alarm.minute)}
                        </span>
                        <span className="text-xs font-bold text-[#2D2A26] truncate">
                          {alarm.label}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-1 mt-1 text-[10px] font-bold text-[#6C655B]">
                        <span className="px-1.5 py-0.5 rounded bg-white border border-[#EBE6DD]">
                          {formatRepeatDaysLabel(alarm.repeatDays)}
                        </span>
                        {alarm.missionType !== 'NONE' && (
                          <span className="px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200">
                            미션:{alarm.missionType}
                          </span>
                        )}
                        {alarm.ttsEnabled && (
                          <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                            TTS
                          </span>
                        )}
                        {alarm.wakeCheckMinutes > 0 && (
                          <span className="px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200">
                            재확인+{alarm.wakeCheckMinutes}분
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onExportIcs(alarm)}
                        title="캘린더(.ics) 일정 다운로드"
                        className="p-1.5 rounded-lg bg-white border border-[#EBE6DD] text-[#6C655B] hover:text-indigo-700 cursor-pointer"
                      >
                        <CalendarPlus className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void onToggleAlarm(alarm.id)}
                        className={`px-2.5 py-1 rounded-full text-[11px] font-black cursor-pointer touch-manipulation ${
                          alarm.enabled
                            ? 'bg-indigo-600 text-white'
                            : 'bg-[#EBE6DD] text-[#6C655B]'
                        }`}
                      >
                        {alarm.enabled ? 'ON' : 'OFF'}
                      </button>
                      <button
                        type="button"
                        onClick={() => void onDeleteAlarm(alarm.id)}
                        aria-label="알람 삭제"
                        className="p-1.5 rounded-lg bg-white border border-[#EBE6DD] text-[#8E867B] hover:text-rose-600 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 수면 · 낮잠 사이클 역산기 */}
        <div className="bg-white rounded-3xl p-4 border border-[#EBE6DD] shadow-2xs space-y-2.5">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-black text-[#2D2A26] flex items-center gap-1.5">
              <Moon className="w-4 h-4 text-indigo-600" />
              <span>수면 · 낮잠 사이클 추천 기상 시각</span>
            </h2>
            <span className="text-[10px] font-bold text-[#8E867B]">입면 14분 기준</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {sleepSuggestions.map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() => void onAddSleepAlarm(item)}
                className="p-2.5 rounded-2xl bg-[#FAF8F5] hover:bg-indigo-50 border border-[#EBE6DD] hover:border-indigo-300 text-left transition-colors cursor-pointer touch-manipulation"
              >
                <div className="text-sm font-black text-indigo-700 tabular-nums">
                  {item.targetTimeLabel}
                </div>
                <div className="text-[10px] font-bold text-[#2D2A26] mt-0.5 truncate">
                  {item.isPowerNap ? '파워냅 20분' : `${item.cycles}사이클 (${item.durationMinutes}분)`}
                </div>
                <div className="text-[9px] font-semibold text-[#6C655B]">눌러서 알람 추가</div>
              </button>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
