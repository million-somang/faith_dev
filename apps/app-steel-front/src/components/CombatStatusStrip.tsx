import {
  ArrowLeft,
  Coins,
  FastForward,
  Pause,
  Play,
  ShieldAlert,
  ShieldCheck,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import type { SteelFrontGameState } from '../types/steelFront';

interface CombatStatusStripProps {
  readonly gameState: SteelFrontGameState;
  readonly isMuted: boolean;
  readonly onReturnLobby: () => void;
  readonly onStartWave: () => void;
  readonly onTogglePause: () => void;
  readonly onToggleSpeed: () => void;
  readonly onEmergencyRecovery: () => void;
  readonly onToggleMute: () => void;
}

export function CombatStatusStrip({
  gameState,
  isMuted,
  onReturnLobby,
  onStartWave,
  onTogglePause,
  onToggleSpeed,
  onEmergencyRecovery,
  onToggleMute,
}: CombatStatusStripProps) {
  const wallPct = Math.max(
    0,
    Math.min(100, Math.round((gameState.wallHp / Math.max(1, gameState.maxWallHp)) * 100))
  );

  const wallProgressClass =
    wallPct > 60
      ? 'steel-progress-emerald'
      : wallPct > 30
        ? 'steel-progress-amber'
        : 'steel-progress-rose';

  const waveBadge = gameState.isEndless
    ? `W${gameState.wave} ∞`
    : `W${String(gameState.wave).padStart(2, '0')}/10`;

  const canStartWave =
    !gameState.waveActive &&
    gameState.status !== 'defeat' &&
    gameState.status !== 'victory';

  return (
    <header
      aria-label="전투 상태 HUD"
      className="shrink-0 w-full flex items-center justify-between gap-1 px-1.5 sm:px-3 py-1 bg-white border-b border-[#EBE6DD] min-w-0"
    >
      {/* 1. 로비 복귀 */}
      <button
        type="button"
        onClick={onReturnLobby}
        aria-label="로비로 돌아가기"
        className="shrink-0 inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-lg bg-[#F7F4EE] hover:bg-[#EFEAE1] border border-[#E5DDD0] text-[#2D2A26] text-[10px] font-black whitespace-nowrap cursor-pointer active:scale-95"
      >
        <ArrowLeft className="w-3 h-3 shrink-0" />
        <span>로비</span>
      </button>

      {/* 2. 웨이브 배지 */}
      <span className="shrink-0 px-1.5 py-0.5 rounded-lg bg-indigo-600 text-white font-mono-num text-[10px] font-black whitespace-nowrap">
        {waveBadge}
      </span>

      {/* 3. 방벽 HP */}
      <div
        className="min-w-0 shrink flex items-center gap-1"
        title={`방벽 내구도 ${Math.ceil(gameState.wallHp)} / ${gameState.maxWallHp}`}
      >
        <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
        <progress
          className={`steel-progress ${wallProgressClass} w-10 sm:w-20 h-2 rounded-full block shrink-0`}
          value={wallPct}
          max={100}
          aria-label="방벽 체력"
        />
        <span className="font-mono-num text-[10px] font-black text-[#2D2A26] whitespace-nowrap sm:hidden">
          {Math.ceil(gameState.wallHp)}
        </span>
        <span className="font-mono-num text-[10px] font-black text-[#2D2A26] whitespace-nowrap hidden sm:inline">
          {Math.ceil(gameState.wallHp)}/{gameState.maxWallHp}
        </span>
      </div>

      {/* 4. 보유 코인 강조 */}
      <span
        data-testid="hud-coins"
        className="shrink-0 inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-lg bg-amber-50 border border-amber-300 text-amber-900 font-mono-num text-[10px] sm:text-xs font-black whitespace-nowrap shadow-2xs"
        title="보유 코인 (배치 · 강화 · 수리)"
      >
        <Coins className="w-3 h-3 text-amber-700 shrink-0" />
        <span>{gameState.funds}G</span>
      </span>

      {/* 5. 웨이브 시작 / 일시정지 */}
      {canStartWave ? (
        <button
          type="button"
          onClick={onStartWave}
          data-screenshot-click="result"
          className="shrink-0 inline-flex items-center gap-0.5 px-1.5 sm:px-2.5 py-0.5 sm:py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[10px] sm:text-[11px] font-black whitespace-nowrap shadow-2xs transition-colors cursor-pointer active:scale-95"
        >
          <Play className="w-3 h-3 fill-current shrink-0" />
          <span className="sm:hidden">시작</span>
          <span className="hidden sm:inline">웨이브 시작</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={onTogglePause}
          data-screenshot-click="result"
          disabled={gameState.status === 'defeat' || gameState.status === 'victory'}
          className="shrink-0 inline-flex items-center gap-0.5 px-1.5 sm:px-2.5 py-0.5 sm:py-1 rounded-lg bg-[#F7F4EE] hover:bg-[#EFEAE1] border border-[#E5DDD0] text-[#2D2A26] text-[10px] sm:text-[11px] font-black whitespace-nowrap transition-colors cursor-pointer active:scale-95 disabled:opacity-50"
        >
          {gameState.status === 'paused' ? (
            <>
              <Play className="w-3 h-3 text-indigo-600 fill-current shrink-0" />
              <span>재개</span>
            </>
          ) : (
            <>
              <Pause className="w-3 h-3 text-[#2D2A26] shrink-0" />
              <span className="sm:hidden">정지</span>
              <span className="hidden sm:inline">일시정지</span>
            </>
          )}
        </button>
      )}

      {/* 6. 배속 전환 */}
      <button
        type="button"
        onClick={onToggleSpeed}
        aria-label="배속 전환"
        className={`shrink-0 inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-lg border text-[10px] font-mono-num font-black whitespace-nowrap transition-colors cursor-pointer active:scale-95 ${
          gameState.speedMultiplier === 2
            ? 'bg-amber-100 border-amber-300 text-amber-900'
            : 'bg-[#F7F4EE] border-[#E5DDD0] text-[#2D2A26] hover:bg-[#EFEAE1]'
        }`}
      >
        <FastForward className="w-3 h-3 shrink-0" />
        <span>{gameState.speedMultiplier}x</span>
      </button>

      {/* 7. 비상복구 (E) */}
      <button
        type="button"
        onClick={onEmergencyRecovery}
        disabled={gameState.emergencyUsed || gameState.status === 'defeat'}
        title="방벽 HP 50% 회복 + 전장 적 3초 EMP 스턴 (판당 1회, E)"
        className={`shrink-0 inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-lg border text-[10px] font-black whitespace-nowrap transition-colors cursor-pointer active:scale-95 ${
          gameState.emergencyUsed
            ? 'bg-[#F7F4EE] border-[#EBE6DD] text-[#7A756D] opacity-55 cursor-not-allowed'
            : 'bg-emerald-50 hover:bg-emerald-100 border-emerald-300 text-emerald-800'
        }`}
      >
        {gameState.emergencyUsed ? (
          <ShieldAlert className="w-3 h-3 shrink-0" />
        ) : (
          <Zap className="w-3 h-3 text-emerald-600 shrink-0" />
        )}
        <span className="sm:hidden">{gameState.emergencyUsed ? '완료' : '복구'}</span>
        <span className="hidden sm:inline">{gameState.emergencyUsed ? '복구됨' : '비상복구'}</span>
      </button>

      {/* 8. SFX 음소거 */}
      <button
        type="button"
        onClick={onToggleMute}
        aria-label={isMuted ? '효과음 켜기' : '효과음 음소거'}
        title={isMuted ? '효과음 켜기 (M)' : '효과음 음소거 (M)'}
        className="shrink-0 w-6 h-6 sm:w-7 sm:h-7 rounded-lg bg-[#F7F4EE] hover:bg-[#EFEAE1] border border-[#E5DDD0] flex items-center justify-center text-[#2D2A26] cursor-pointer active:scale-95"
      >
        {isMuted ? (
          <VolumeX className="w-3.5 h-3.5 text-rose-600" />
        ) : (
          <Volume2 className="w-3.5 h-3.5 text-emerald-600" />
        )}
      </button>
    </header>
  );
}
