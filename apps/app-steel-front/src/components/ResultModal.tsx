import { ArrowLeft, CheckCircle2, Cpu, Infinity as InfinityIcon, RotateCcw, ShieldAlert, Trophy, X } from 'lucide-react';
import type { ScoreSubmitStatus } from '../hooks/useSteelFrontGame';
import type { SteelFrontGameState } from '../types/steelFront';

interface ResultModalProps {
  readonly gameState: SteelFrontGameState;
  readonly isOpen: boolean;
  readonly scoreSubmitStatus: ScoreSubmitStatus;
  readonly onContinueEndless: () => void;
  readonly onRestart: () => void;
  readonly onReturnLobby: () => void;
  readonly onRetrySubmit: () => void;
  readonly onClose: () => void;
}

export function ResultModal({
  gameState,
  isOpen,
  scoreSubmitStatus,
  onContinueEndless,
  onRestart,
  onReturnLobby,
  onRetrySubmit,
  onClose,
}: ResultModalProps) {
  if (!isOpen || (gameState.status !== 'victory' && gameState.status !== 'defeat')) {
    return null;
  }

  const isVictory = gameState.status === 'victory';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isVictory ? '작전 승리 결과' : '방벽 함락 결과'}
      className="fixed inset-0 z-[65] bg-[#2D2A26]/40 flex items-center justify-center p-4 select-none animate-fadeIn"
    >
      <div className="w-full max-w-sm max-h-[90vh] overflow-y-auto bg-white rounded-3xl border-2 border-[#EBE6DD] shadow-xl p-5 space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div
              className={`w-11 h-11 rounded-2xl border flex items-center justify-center shrink-0 ${
                isVictory
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-600'
                  : 'bg-rose-50 border-rose-200 text-rose-600'
              }`}
            >
              {isVictory ? <Trophy className="w-6 h-6" /> : <ShieldAlert className="w-6 h-6" />}
            </div>
            <div>
              <h2 className="text-base font-black text-[#2D2A26]">
                {isVictory
                  ? '작전 승리! 오메가 스파이어 격파'
                  : gameState.isEndless
                    ? `무한 방어 종료 (웨이브 ${gameState.wave})`
                    : '최후 방벽 함락'}
              </h2>
              <p className="text-xs text-[#7A756D]">
                {isVictory
                  ? '10웨이브를 완주했습니다. 무한 방어 모드(W11+)에 도전할 수 있습니다.'
                  : '획득한 보상 코어는 유지됩니다. 전초기지를 강화해 다시 도전하세요.'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="결과창 닫기"
            className="w-7 h-7 rounded-lg bg-[#F7F4EE] hover:bg-[#EFEAE1] border border-[#E5DDD0] flex items-center justify-center text-[#2D2A26] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 요약 지표 */}
        <div className="grid grid-cols-2 gap-2 bg-[#F7F4EE] border border-[#E5DDD0] rounded-2xl p-3">
          <div>
            <p className="text-[10px] font-bold text-[#7A756D]">최종 점수</p>
            <p className="text-base font-black font-mono-num text-indigo-700">
              {gameState.score.toLocaleString()}점
            </p>
          </div>
          <div>
            <p className="text-[10px] font-bold text-[#7A756D]">도달 웨이브 / 격파</p>
            <p className="text-sm font-black font-mono-num text-[#2D2A26]">
              W{gameState.wave} · {gameState.kills}기
            </p>
          </div>
          <div>
            <p className="text-[10px] font-bold text-[#7A756D]">방벽 잔여</p>
            <p className="text-xs font-black font-mono-num text-[#2D2A26]">
              {Math.ceil(gameState.wallHp)} / {gameState.maxWallHp}
            </p>
          </div>
          <div>
            <p className="text-[10px] font-bold text-[#7A756D]">이번 작전 획득 코어</p>
            <p className="text-xs font-black font-mono-num text-emerald-700 inline-flex items-center gap-1">
              <Cpu className="w-3.5 h-3.5" />+{gameState.coresEarnedThisRun} Cores
            </p>
          </div>
        </div>

        {/* 랭킹 등록 상태 */}
        <div className="rounded-xl bg-[#FAF8F5] border border-[#EBE6DD] px-3 py-2 text-[11px] font-bold text-[#7A756D] flex items-center justify-between gap-2">
          {scoreSubmitStatus === 'submitting' && <span>명예의 전당 점수 등록 중...</span>}
          {scoreSubmitStatus === 'submitted' && (
            <span className="text-emerald-700 inline-flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5" /> 명예의 전당 기록 등록 완료
            </span>
          )}
          {scoreSubmitStatus === 'guest' && (
            <span>비회원 모드: 로컬 최고 기록으로 저장되었습니다.</span>
          )}
          {scoreSubmitStatus === 'error' && (
            <>
              <span className="text-rose-700">점수 등록에 실패했습니다.</span>
              <button
                type="button"
                onClick={onRetrySubmit}
                className="px-2 py-0.5 rounded-lg bg-white border border-rose-200 text-rose-700 font-black cursor-pointer"
              >
                재시도
              </button>
            </>
          )}
          {scoreSubmitStatus === 'idle' && <span>전술 리포트가 동기화되었습니다.</span>}
        </div>

        {/* 액션 버튼 */}
        <div className="space-y-2">
          {isVictory && (
            <button
              type="button"
              onClick={onContinueEndless}
              className="w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black shadow-xs cursor-pointer active:scale-95 flex items-center justify-center gap-1.5"
            >
              <InfinityIcon className="w-4 h-4" />
              <span>무한 방어 모드(W11+) 계속하기</span>
            </button>
          )}
          <button
            type="button"
            onClick={onRestart}
            className={`w-full py-2.5 rounded-xl text-xs font-black cursor-pointer active:scale-95 flex items-center justify-center gap-1.5 ${
              isVictory
                ? 'bg-[#F7F4EE] hover:bg-[#EFEAE1] border border-[#E5DDD0] text-[#2D2A26]'
                : 'bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs'
            }`}
          >
            <RotateCcw className="w-4 h-4" />
            <span>새 작전 시작</span>
          </button>
          <button
            type="button"
            onClick={onReturnLobby}
            className="w-full py-2.5 rounded-xl bg-[#F7F4EE] hover:bg-[#EFEAE1] border border-[#E5DDD0] text-[#2D2A26] text-xs font-black cursor-pointer active:scale-95 flex items-center justify-center gap-1.5"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>로비 / 전초기지</span>
          </button>
        </div>
      </div>
    </div>
  );
}
