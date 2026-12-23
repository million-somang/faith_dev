import {
  Coins,
  Cpu,
  FastForward,
  Map as MapIcon,
  Pause,
  Play,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import { getBiomeLabel } from '../data/maps';
import type { MapId, SteelFrontGameState } from '../types/steelFront';

interface CombatStatusStripProps {
  readonly gameState: SteelFrontGameState;
  readonly rewardCores: number;
  readonly callsign: string;
  readonly onCallsignChange: (val: string) => void;
  readonly onStartWave: () => void;
  readonly onTogglePause: () => void;
  readonly onToggleSpeed: () => void;
  readonly onEmergencyRecovery: () => void;
  readonly onRestart: () => void;
  readonly onSwitchMap: (mapId: MapId) => void;
}

export function CombatStatusStrip({
  gameState,
  rewardCores,
  callsign,
  onCallsignChange,
  onStartWave,
  onTogglePause,
  onToggleSpeed,
  onEmergencyRecovery,
  onRestart,
  onSwitchMap,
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
    : `W${gameState.wave}/10`;

  const canStartWave =
    !gameState.waveActive &&
    gameState.status !== 'defeat' &&
    gameState.status !== 'victory';

  return (
    <section
      aria-label="전투 상태 HUD"
      className="w-full bg-white rounded-2xl border border-[#EBE6DD] shadow-2xs px-2.5 py-2 space-y-1.5"
    >
      {/* 상단 1줄: 웨이브 · 방벽 HP · 군자금 · 코어 */}
      <div className="flex items-center justify-between gap-1.5 flex-wrap">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="px-2 py-0.5 rounded-lg bg-indigo-600 text-white font-mono-num text-[11px] font-black shrink-0">
            {waveBadge}
          </span>
          <span className="hidden sm:inline-block text-[10px] font-bold text-[#7A756D] bg-[#F7F4EE] border border-[#E5DDD0] px-1.5 py-0.5 rounded-md truncate">
            {getBiomeLabel(gameState.biome)}
          </span>
        </div>

        {/* 방벽 HP 게이지 */}
        <div className="flex items-center gap-1.5 flex-1 min-w-[115px] max-w-[180px]">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
          <progress
            className={`steel-progress ${wallProgressClass} w-full h-2.5 rounded-full block`}
            value={wallPct}
            max={100}
            aria-label="방벽 체력"
          />
          <span className="font-mono-num text-[10px] font-black text-[#2D2A26] shrink-0">
            {Math.ceil(gameState.wallHp)}
          </span>
        </div>

        {/* 군자금 & 보상 코어 */}
        <div className="flex items-center gap-1.5 shrink-0">
          <span
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 font-mono-num text-[11px] font-black"
            title="배치 및 강화 군자금"
          >
            <Coins className="w-3 h-3 text-amber-700" />
            <span>{gameState.funds}</span>
          </span>
          <span
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-indigo-50 border border-indigo-200 text-indigo-800 font-mono-num text-[11px] font-black"
            title="누적 보상 코어"
          >
            <Cpu className="w-3 h-3 text-indigo-600" />
            <span>{rewardCores}</span>
          </span>
        </div>
      </div>

      {/* 하단 1줄: 웨이브 시작/일시정지 · 배속 · 비상복구 · 맵 · 소대 호출부호 */}
      <div className="flex items-center justify-between gap-1.5 flex-wrap">
        <div className="flex items-center gap-1">
          {canStartWave ? (
            <button
              type="button"
              onClick={onStartWave}
              data-screenshot-click="result"
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-black shadow-2xs transition-colors cursor-pointer active:scale-95"
            >
              <Play className="w-3 h-3 fill-current" />
              <span>웨이브 시작</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onTogglePause}
              data-screenshot-click="result"
              disabled={gameState.status === 'defeat' || gameState.status === 'victory'}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-[#F7F4EE] hover:bg-[#EFEAE1] border border-[#E5DDD0] text-[#2D2A26] text-[11px] font-black transition-colors cursor-pointer active:scale-95 disabled:opacity-50"
            >
              {gameState.status === 'paused' ? (
                <>
                  <Play className="w-3 h-3 text-indigo-600 fill-current" />
                  <span>재개</span>
                </>
              ) : (
                <>
                  <Pause className="w-3 h-3 text-[#2D2A26]" />
                  <span>일시정지</span>
                </>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={onToggleSpeed}
            aria-label="배속 전환"
            className={`inline-flex items-center gap-0.5 px-2 py-1 rounded-xl border text-[11px] font-mono-num font-black transition-colors cursor-pointer active:scale-95 ${
              gameState.speedMultiplier === 2
                ? 'bg-amber-100 border-amber-300 text-amber-900'
                : 'bg-[#F7F4EE] border-[#E5DDD0] text-[#2D2A26] hover:bg-[#EFEAE1]'
            }`}
          >
            <FastForward className="w-3 h-3" />
            <span>{gameState.speedMultiplier}x</span>
          </button>

          <button
            type="button"
            onClick={onEmergencyRecovery}
            disabled={gameState.emergencyUsed || gameState.status === 'defeat'}
            title="방벽 HP 50% 회복 + 전장 적 3초 EMP 스턴 (판당 1회, E)"
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-xl border text-[11px] font-black transition-colors cursor-pointer active:scale-95 ${
              gameState.emergencyUsed
                ? 'bg-[#F7F4EE] border-[#EBE6DD] text-[#7A756D] opacity-55 cursor-not-allowed'
                : 'bg-emerald-50 hover:bg-emerald-100 border-emerald-300 text-emerald-800'
            }`}
          >
            {gameState.emergencyUsed ? (
              <ShieldAlert className="w-3 h-3" />
            ) : (
              <Zap className="w-3 h-3 text-emerald-600" />
            )}
            <span>{gameState.emergencyUsed ? '복구됨' : '비상복구'}</span>
          </button>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onSwitchMap(gameState.mapId === 's-curve' ? 'y-branch' : 's-curve')}
            title="전선 맵 전환 (S-커브 ↔ Y-분기)"
            className="inline-flex items-center gap-1 px-2 py-1 rounded-xl bg-[#F7F4EE] hover:bg-[#EFEAE1] border border-[#E5DDD0] text-[10px] font-black text-[#2D2A26] cursor-pointer"
          >
            <MapIcon className="w-3 h-3 text-indigo-600" />
            <span>{gameState.mapId === 's-curve' ? 'S-커브' : 'Y-분기'}</span>
          </button>

          <input
            type="text"
            value={callsign}
            onChange={(e) => onCallsignChange(e.target.value)}
            maxLength={24}
            aria-label="작전 소대명"
            data-screenshot-input="강철 전선 1소대"
            placeholder="작전 소대명"
            className="w-24 sm:w-28 px-2 py-1 rounded-xl bg-[#F7F4EE] border border-[#E5DDD0] text-[10px] font-bold text-[#2D2A26] focus:outline-none focus:border-indigo-500"
          />

          <button
            type="button"
            onClick={onRestart}
            aria-label="작전 재시작"
            title="처음부터 재시작"
            className="w-7 h-7 rounded-xl bg-[#F7F4EE] hover:bg-[#EFEAE1] border border-[#E5DDD0] flex items-center justify-center text-[#2D2A26] cursor-pointer active:scale-95"
          >
            <RotateCcw className="w-3 h-3" />
          </button>
        </div>
      </div>
    </section>
  );
}
