import { AlertTriangle, ArrowRight, CheckCircle2, Home, RotateCcw, Star, Trophy } from 'lucide-react';
import type { FailReason, GameStatus, ShuttleMode } from '../engine/types.js';

interface ResultModalProps {
  readonly status: GameStatus;
  readonly failReason?: FailReason;
  readonly mode: ShuttleMode;
  readonly stageNumber: number;
  readonly remainingHalfSlots: number;
  readonly clearTimeMs: number;
  readonly movesCount: number;
  readonly efficiencyScore: number;
  readonly isLoggedIn: boolean;
  readonly isSavingRecord: boolean;
  readonly recordSavedOk: boolean;
  readonly onNextStage: () => void;
  readonly onRetry: () => void;
  readonly onReturnLobby: () => void;
}

export function ResultModal({
  status,
  failReason,
  mode,
  stageNumber,
  remainingHalfSlots,
  clearTimeMs,
  movesCount,
  efficiencyScore,
  isLoggedIn,
  isSavingRecord,
  recordSavedOk,
  onNextStage,
  onRetry,
  onReturnLobby,
}: ResultModalProps) {
  if (status === 'playing') return null;

  const isWon = status === 'won';
  const earnedStars = !isWon ? 0 : remainingHalfSlots >= 5 ? 3 : remainingHalfSlots >= 2 ? 2 : 1;
  const failLabel =
    failReason === 'STATION_FULL'
      ? '정류장 슬롯이 가득 차 더 이상 출차할 수 없습니다.'
      : '남은 차량의 출차 경로가 모두 막혀 교착 상태가 되었습니다.';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isWon ? '배차 작전 완료' : '배차 작전 실패'}
      data-testid="result-modal"
      className="fixed inset-0 z-50 bg-[#2D2A26]/35 backdrop-blur-xs flex items-center justify-center p-4 select-none animate-fade-in"
    >
      <div className="w-full max-w-sm bg-white rounded-3xl p-5 sm:p-6 border-2 border-[#EBE6DD] shadow-xl text-center space-y-4 relative overflow-clip">
        <div
          className={`absolute top-0 inset-x-0 h-1.5 ${
            isWon
              ? 'bg-gradient-to-r from-cyan-600 via-emerald-500 to-indigo-600'
              : 'bg-gradient-to-r from-amber-500 to-rose-500'
          }`}
        />

        {isWon ? (
          <div className="flex flex-col items-center gap-2 pt-1">
            <div className="flex items-end justify-center gap-2">
              {[1, 2, 3].map((idx) => {
                const active = idx <= earnedStars;
                return (
                  <div
                    key={idx}
                    style={{ animationDelay: `${(idx - 1) * 110}ms` }}
                    className={`animate-star-pop rounded-2xl border flex items-center justify-center shadow-xs ${
                      idx === 2 ? 'w-14 h-14 -translate-y-1.5' : 'w-11 h-11'
                    } ${
                      active
                        ? 'bg-amber-50 border-amber-300 text-amber-500'
                        : 'bg-[#F7F4EE] border-[#E5DDD0] text-[#CFC7B9]'
                    }`}
                  >
                    <Star
                      className={`${idx === 2 ? 'w-7 h-7' : 'w-5 h-5'} ${
                        active ? 'fill-amber-400 text-amber-500' : ''
                      }`}
                    />
                  </div>
                );
              })}
            </div>
            <div className="inline-flex items-center gap-1 text-[10px] font-black text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
              <Trophy className="w-3 h-3" />
              <span>효율 등급 {earnedStars}★</span>
            </div>
          </div>
        ) : (
          <div className="mx-auto w-16 h-16 rounded-2xl border flex items-center justify-center bg-amber-50 border-amber-200 text-amber-600">
            <AlertTriangle className="w-8 h-8" />
          </div>
        )}

        <div className="space-y-1">
          <span
            className={`inline-block text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full ${
              isWon
                ? 'bg-emerald-100 text-emerald-800'
                : 'bg-amber-100 text-amber-900'
            }`}
          >
            {mode === 'daily' ? '오늘의 출근길' : `STAGE ${stageNumber}`} ·{' '}
            {isWon ? 'CLEAR' : failReason ?? 'FAILED'}
          </span>
          <h2 className="text-xl font-black text-[#2D2A26]">
            {isWon ? '모든 승객 탑승 완료!' : '배차 작전 중단'}
          </h2>
          <p className="text-xs text-[#7A756D] leading-relaxed">
            {isWon
              ? '정류장 슬롯을 효율적으로 유지하며 배차 임무를 완수했습니다.'
              : failLabel}
          </p>
        </div>

        {/* 지표 3열 그리드 */}
        <div className="grid grid-cols-3 gap-2 bg-[#FAF8F5] p-3 rounded-2xl border border-[#EBE6DD]">
          <div>
            <span className="text-[10px] font-bold text-[#7A756D] block">잔여 슬롯</span>
            <span className="text-sm font-black font-mono text-cyan-700">
              {(remainingHalfSlots / 2).toFixed(1)}/4.0
            </span>
          </div>
          <div className="border-x border-[#EBE6DD]">
            <span className="text-[10px] font-bold text-[#7A756D] block">소요 시간</span>
            <span className="text-sm font-black font-mono text-[#2D2A26]">
              {(clearTimeMs / 1000).toFixed(1)}초
            </span>
          </div>
          <div>
            <span className="text-[10px] font-bold text-[#7A756D] block">출차 횟수</span>
            <span className="text-sm font-black font-mono text-indigo-700">
              {movesCount}회
            </span>
          </div>
        </div>

        {isWon && (
          <div
            className={`px-3 py-2 rounded-xl text-[11px] font-bold border flex items-center justify-center gap-1.5 ${
              isSavingRecord
                ? 'bg-indigo-50 border-indigo-200 text-indigo-800'
                : isLoggedIn && recordSavedOk
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-[#F7F4EE] border-[#E5DDD0] text-[#5C564E]'
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            <span>
              {isSavingRecord
                ? '효율 랭킹 기록을 저장 중입니다...'
                : isLoggedIn && recordSavedOk
                  ? `공식 랭킹 반영 완료 (효율 ${efficiencyScore.toLocaleString()}점)`
                  : '브라우저 로컬 기록 저장됨 · 로그인 시 클라우드 저장 & 공식 랭킹 자동 등재'}
            </span>
          </div>
        )}

        <div className="space-y-2 pt-1">
          {isWon && mode !== 'daily' && (
            <button
              type="button"
              data-testid="next-stage-btn"
              onClick={onNextStage}
              className="w-full py-3 rounded-2xl bg-gradient-to-r from-cyan-700 to-indigo-600 hover:brightness-105 text-white font-black text-sm shadow-sm flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <span>다음 스테이지 ({stageNumber + 1}단계)</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          )}

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              data-testid="retry-btn"
              onClick={onRetry}
              className="py-2.5 rounded-2xl bg-[#F7F4EE] hover:bg-[#EFEAE1] border border-[#E5DDD0] text-[#2D2A26] font-black text-xs flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>다시 도전</span>
            </button>
            <button
              type="button"
              data-testid="result-lobby-btn"
              onClick={onReturnLobby}
              className="py-2.5 rounded-2xl bg-white hover:bg-[#FAF8F5] border border-[#EBE6DD] text-[#2D2A26] font-black text-xs flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Home className="w-3.5 h-3.5" />
              <span>로비로 이동</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
