import {
  Calendar,
  Clock,
  Cloud,
  HardDrive,
  LogIn,
  Medal,
  Play,
  Save,
  ShieldCheck,
  Sparkles,
  Trash2,
  Trophy,
  UserCheck,
} from 'lucide-react';
import type { ShuttleMode } from '../engine/types.js';
import type {
  DailyChallengeMeta,
  SaveActionFeedback,
  ShuttleLeaderboardEntry,
  ShuttleLocalStats,
  ShuttleSavedProgress,
} from '../hooks/useShuttleGame';
import { maskEmail } from '../utils/security';

interface ShuttleSidebarProps {
  readonly mode: ShuttleMode;
  readonly stageNumber: number;
  readonly remainingHalfSlots: number;
  readonly queueCount: number;
  readonly movesCount: number;
  readonly dailyMeta: DailyChallengeMeta;
  readonly countdownLabel: string;
  readonly isLoggedIn: boolean;
  readonly savedProgress: ShuttleSavedProgress | null;
  readonly highestStage: number;
  readonly isLoadingSave: boolean;
  readonly isSavingProgress: boolean;
  readonly saveFeedback: SaveActionFeedback | null;
  readonly leaderboardMode: 'daily' | 'infinite' | 'all';
  readonly onChangeLeaderboardMode: (mode: 'daily' | 'infinite' | 'all') => void;
  readonly leaderboard: readonly ShuttleLeaderboardEntry[];
  readonly isLeaderboardLoading: boolean;
  readonly localStats: ShuttleLocalStats;
  readonly onSelectDaily: () => void;
  readonly onSaveProgress: () => void;
  readonly onResumeSavedProgress: () => void;
  readonly onClearSavedProgress: () => void;
}

export function ShuttleSidebar({
  mode,
  stageNumber,
  remainingHalfSlots,
  queueCount,
  movesCount,
  dailyMeta,
  countdownLabel,
  isLoggedIn,
  savedProgress,
  highestStage,
  isLoadingSave,
  isSavingProgress,
  saveFeedback,
  leaderboardMode,
  onChangeLeaderboardMode,
  leaderboard,
  isLeaderboardLoading,
  localStats,
  onSelectDaily,
  onSaveProgress,
  onResumeSavedProgress,
  onClearSavedProgress,
}: ShuttleSidebarProps) {
  const savedModeLabel = savedProgress
    ? savedProgress.mode === 'daily'
      ? '오늘의 출근길'
      : savedProgress.mode === 'practice'
        ? `연습 ST.${savedProgress.stageNumber}`
        : `무한 ST.${savedProgress.stageNumber}`
    : '';

  const formattedSavedTime = (() => {
    if (!savedProgress?.updatedAt) return '';
    const dt = new Date(savedProgress.updatedAt);
    if (Number.isNaN(dt.getTime())) return '';
    const hh = String(dt.getHours()).padStart(2, '0');
    const mm = String(dt.getMinutes()).padStart(2, '0');
    return `${hh}:${mm}`;
  })();

  return (
    <aside className="w-full flex flex-col gap-3 select-none">
      {/* 0. 수동 저장 & 이어하기 카드 (로그인: 클라우드 DB / 비로그인: 브라우저 로컬) */}
      <div
        data-testid="save-status-card"
        className="bg-white rounded-2xl p-3.5 border border-[#EBE6DD] shadow-2xs space-y-2.5"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            {isLoggedIn ? (
              <Cloud className="w-4 h-4 text-indigo-600 shrink-0" />
            ) : (
              <HardDrive className="w-4 h-4 text-amber-600 shrink-0" />
            )}
            <h2 className="text-xs font-black text-[#2D2A26]">
              {isLoggedIn ? '클라우드 수동 저장' : '브라우저 로컬 수동 저장'}
            </h2>
          </div>
          <span
            className={`text-[10px] font-black px-2 py-0.5 rounded-full border ${
              isLoggedIn
                ? 'bg-indigo-50 border-indigo-200 text-indigo-800'
                : 'bg-amber-50 border-amber-200 text-amber-900'
            }`}
          >
            최고 ST.{highestStage}
          </span>
        </div>

        {isLoadingSave ? (
          <div className="py-3 text-center text-[11px] font-bold text-[#7A756D]">
            저장된 진행 상태를 불러오는 중입니다...
          </div>
        ) : savedProgress ? (
          <div className="p-2.5 rounded-xl bg-[#FAF8F5] border border-[#EBE6DD] space-y-2">
            <div className="flex items-center justify-between gap-2 text-[11px]">
              <span className="font-black text-[#2D2A26]">
                {savedModeLabel} · 이동 {savedProgress.gameState.movesCount}회
              </span>
              <span className="font-mono text-[10px] text-[#7A756D]">
                남은 승객 {savedProgress.gameState.queue.length}명
                {formattedSavedTime ? ` · ${formattedSavedTime}` : ''}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                data-testid="resume-save-btn"
                onClick={onResumeSavedProgress}
                className="flex-1 h-9 px-3 rounded-xl bg-gradient-to-r from-cyan-700 to-indigo-600 hover:brightness-105 text-white text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>이어하기</span>
              </button>
              <button
                type="button"
                data-testid="sidebar-save-btn"
                disabled={isSavingProgress}
                onClick={onSaveProgress}
                className="h-9 px-2.5 rounded-xl bg-white hover:bg-[#F7F4EE] border border-[#E5DDD0] text-[#2D2A26] text-[11px] font-black flex items-center gap-1 cursor-pointer disabled:opacity-60"
              >
                <Save className="w-3.5 h-3.5 text-indigo-600" />
                <span>덮어쓰기</span>
              </button>
              <button
                type="button"
                data-testid="clear-save-btn"
                disabled={isSavingProgress}
                onClick={onClearSavedProgress}
                aria-label="저장된 진행 데이터 비우기"
                title="저장 데이터 비우기"
                className="w-9 h-9 rounded-xl bg-white hover:bg-rose-50 border border-[#E5DDD0] text-[#7A756D] hover:text-rose-600 flex items-center justify-center cursor-pointer disabled:opacity-60"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ) : (
          <div className="p-2.5 rounded-xl bg-[#FAF8F5] border border-dashed border-[#D9D1C3] flex items-center justify-between gap-2">
            <span className="text-[11px] text-[#5C564E] leading-snug">
              아직 저장된 진행 내역이 없습니다. 플레이 중 [저장]을 눌러 수동 저장하세요.
            </span>
            <button
              type="button"
              data-testid="sidebar-save-btn"
              disabled={isSavingProgress}
              onClick={onSaveProgress}
              className="h-8 px-2.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-800 text-[11px] font-black flex items-center gap-1 shrink-0 cursor-pointer disabled:opacity-60"
            >
              <Save className="w-3.5 h-3.5" />
              <span>현재 판 저장</span>
            </button>
          </div>
        )}

        {saveFeedback && (
          <div
            data-testid="sidebar-save-feedback"
            className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold border ${
              saveFeedback.ok
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : 'bg-rose-50 border-rose-200 text-rose-900'
            }`}
          >
            {saveFeedback.message}
          </div>
        )}

        {!isLoggedIn && (
          <div className="flex items-center justify-between gap-2 text-[10px] text-[#7A756D] pt-0.5">
            <span>비회원 저장은 현재 브라우저에만 보관됩니다.</span>
            <a
              href="/login"
              target="_top"
              className="inline-flex items-center gap-1 font-black text-indigo-700 hover:text-indigo-900 shrink-0 underline"
            >
              <LogIn className="w-3 h-3" />
              <span>로그인 동기화</span>
            </a>
          </div>
        )}
      </div>

      {/* 1. 오늘의 출근길 & 실시간 현황 카드 */}
      <div className="bg-white rounded-2xl p-3.5 border border-[#EBE6DD] shadow-2xs space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <Calendar className="w-4 h-4 text-violet-700" />
            <h2 className="text-xs font-black text-[#2D2A26]">
              {mode === 'daily' ? '오늘의 출근길 (일일 챌린지)' : `무한 배차 · STAGE ${stageNumber}`}
            </h2>
          </div>
          <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-[#F7F4EE] border border-[#E5DDD0] text-[#7A756D] flex items-center gap-1">
            <Clock className="w-3 h-3 text-indigo-600" />
            <span>리셋 {countdownLabel}</span>
          </span>
        </div>

        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="p-2 rounded-xl bg-[#FAF8F5] border border-[#EBE6DD]">
            <span className="text-[10px] font-bold text-[#7A756D] block">잔여 슬롯</span>
            <span className="text-sm font-black font-mono text-cyan-700">
              {(remainingHalfSlots / 2).toFixed(1)}/4.0
            </span>
          </div>
          <div className="p-2 rounded-xl bg-[#FAF8F5] border border-[#EBE6DD]">
            <span className="text-[10px] font-bold text-[#7A756D] block">대기 승객</span>
            <span className="text-sm font-black font-mono text-emerald-700">{queueCount}명</span>
          </div>
          <div className="p-2 rounded-xl bg-[#FAF8F5] border border-[#EBE6DD]">
            <span className="text-[10px] font-bold text-[#7A756D] block">출차 이동</span>
            <span className="text-sm font-black font-mono text-[#2D2A26]">{movesCount}회</span>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 pt-1 text-[11px]">
          <span className="inline-flex items-center gap-1 font-bold text-[#7A756D]">
            <UserCheck className="w-3.5 h-3.5 text-emerald-600" />
            {isLoggedIn ? '회원 랭킹 자동 저장' : `비회원 로컬 모드 · 내 클리어 ${localStats.totalClears}회`}
          </span>
          {mode !== 'daily' && (
            <button
              type="button"
              onClick={onSelectDaily}
              className="text-[11px] font-black text-violet-700 hover:text-violet-900 underline cursor-pointer"
            >
              오늘의 출근길 도전 →
            </button>
          )}
        </div>

        {dailyMeta.userBestRecord && (
          <div className="px-2.5 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-[11px] font-bold text-emerald-900 flex items-center justify-between">
            <span>오늘 내 최고 기록</span>
            <span className="font-mono">
              남은 슬롯 {(dailyMeta.userBestRecord.remainingHalfSlots / 2).toFixed(1)} ·{' '}
              {(dailyMeta.userBestRecord.clearTimeMs / 1000).toFixed(1)}초
            </span>
          </div>
        )}
      </div>

      {/* 2. 차량 규격 & 기믹 범례 */}
      <div className="bg-white rounded-2xl p-3.5 border border-[#EBE6DD] shadow-2xs space-y-2">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-black text-[#2D2A26] flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-amber-600" />
            <span>차량 규격 &amp; 오리지널 기믹</span>
          </h3>
          <span className="text-[10px] font-bold text-[#7A756D]">색각 안전 기호</span>
        </div>

        <div className="grid grid-cols-3 gap-1.5 text-[11px]">
          <div className="p-2 rounded-xl bg-[#FAF8F5] border border-[#EBE6DD]">
            <div className="font-black text-cyan-800">일반 셔틀</div>
            <div className="text-[10px] text-[#7A756D] mt-0.5">1×1 · 4명 · 1.0슬롯</div>
          </div>
          <div className="p-2 rounded-xl bg-[#FAF8F5] border border-[#EBE6DD]">
            <div className="font-black text-violet-800">대형 리무진</div>
            <div className="text-[10px] text-[#7A756D] mt-0.5">2칸 직진 · 8명 · 1.0슬롯</div>
          </div>
          <div className="p-2 rounded-xl bg-[#FAF8F5] border border-[#EBE6DD]">
            <div className="font-black text-emerald-800">마이크로 카</div>
            <div className="text-[10px] text-[#7A756D] mt-0.5">1×1 · 2명 · 0.5슬롯</div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-1.5 text-[10px] text-[#5C564E] pt-0.5">
          <div className="px-2 py-1.5 rounded-lg bg-[#F7F4EE] border border-[#E5DDD0] flex items-center gap-1.5">
            <span className="w-4 h-4 rounded bg-[#EAE4D8] border border-[#C7BFB0] font-black flex items-center justify-center text-[10px]">
              ?
            </span>
            <span>앞사람 탑승 시 색상 공개</span>
          </div>
          <div className="px-2 py-1.5 rounded-lg bg-[#F7F4EE] border border-[#E5DDD0] flex items-center gap-1.5">
            <span className="font-black text-indigo-700">BTN▸GATE</span>
            <span>스위치 밟으면 차단기 개방</span>
          </div>
        </div>
      </div>

      {/* 3. 실시간 효율 랭킹 (무의미한 가짜/목업 데이터 0건, 단일 네이티브 스크롤) */}
      <div className="bg-white rounded-2xl p-3.5 border border-[#EBE6DD] shadow-2xs space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-black text-[#2D2A26] flex items-center gap-1.5">
            <Trophy className="w-4 h-4 text-amber-600" />
            <span>배차 효율 랭킹</span>
          </h3>
          <div className="flex items-center gap-1 bg-[#F7F4EE] p-0.5 rounded-lg border border-[#E5DDD0] text-[10px] font-black">
            {(
              [
                { key: 'daily', label: '일일' },
                { key: 'infinite', label: '무한' },
                { key: 'all', label: '전체' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => onChangeLeaderboardMode(tab.key)}
                className={`px-2 py-0.5 rounded-md cursor-pointer transition-colors ${
                  leaderboardMode === tab.key
                    ? 'bg-white text-indigo-700 shadow-2xs'
                    : 'text-[#7A756D] hover:text-[#2D2A26]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {isLeaderboardLoading ? (
          <div className="py-6 text-center text-xs font-bold text-[#7A756D]">
            랭킹 기록을 불러오는 중입니다...
          </div>
        ) : leaderboard.length === 0 ? (
          <div className="py-6 px-3 text-center bg-[#FAF8F5] rounded-xl border border-dashed border-[#D9D1C3] space-y-1.5">
            <div className="w-9 h-9 mx-auto rounded-full bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center">
              <Medal className="w-4 h-4" />
            </div>
            <div className="text-xs font-black text-[#2D2A26]">
              아직 등록된 기록이 없습니다.
            </div>
            <div className="text-[11px] text-[#7A756D]">
              첫 번째로 스테이지를 완주하고 효율 1위에 도전해 보세요!
            </div>
          </div>
        ) : (
          <div className="space-y-1.5">
            {leaderboard.slice(0, 8).map((entry) => (
              <div
                key={`${entry.rank}-${entry.email}-${entry.created_at}`}
                className="flex items-center justify-between px-2.5 py-2 rounded-xl bg-[#FAF8F5] border border-[#EBE6DD] text-xs"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className={`w-5 h-5 rounded-full text-[10px] font-black flex items-center justify-center shrink-0 ${
                      entry.rank === 1
                        ? 'bg-amber-400 text-[#2D2A26]'
                        : entry.rank === 2
                          ? 'bg-stone-300 text-[#2D2A26]'
                          : entry.rank === 3
                            ? 'bg-amber-700 text-white'
                            : 'bg-[#EFEAE1] text-[#7A756D]'
                    }`}
                  >
                    {entry.rank}
                  </span>
                  <span className="font-bold text-[#2D2A26] truncate">
                    {maskEmail(entry.email)}
                  </span>
                </div>
                <div className="text-right font-mono shrink-0">
                  <span className="font-black text-cyan-700">
                    {(entry.remainingHalfSlots / 2).toFixed(1)}/4.0
                  </span>
                  <span className="text-[10px] text-[#7A756D] ml-1.5">
                    {(entry.clearTimeMs / 1000).toFixed(1)}초
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="flex items-center gap-1.5 text-[10px] text-[#7A756D] pt-0.5">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
          <span>정렬 기준: 잔여 정류장 슬롯(내림차순) → 최단 시간(오름차순)</span>
        </div>
      </div>
    </aside>
  );
}
