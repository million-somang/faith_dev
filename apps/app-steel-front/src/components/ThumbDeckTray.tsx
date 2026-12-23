import { useCallback, useRef } from 'react';
import { ArrowUpCircle, Coins, Trash2, X, Zap } from 'lucide-react';
import { SUPPORT_MAP } from '../data/supports';
import { SYNERGY_MAP } from '../data/synergies';
import {
  UNIT_MAP,
  getUnitSellRefund,
  getUnitUpgradeCost,
} from '../data/units';
import type {
  AllyUnitId,
  PlacedUnit,
  SteelFrontGameState,
  SupportSkillId,
} from '../types/steelFront';
import { resolveSteelFrontAssetUrl } from '../utils/steelFrontAssets';

interface ThumbDeckTrayProps {
  readonly gameState: SteelFrontGameState;
  readonly selectedDeck: readonly AllyUnitId[];
  readonly selectedSupports: readonly SupportSkillId[];
  readonly selectedDeployUnitId: AllyUnitId | null;
  readonly selectedSupportId: SupportSkillId | null;
  readonly selectedUnit: PlacedUnit | null;
  readonly onSelectDeployUnit: (unitId: AllyUnitId | null) => void;
  readonly onStartDragUnit: (unitId: AllyUnitId, clientX: number, clientY: number) => void;
  readonly onSelectSupport: (supportId: SupportSkillId) => void;
  readonly onUpgradeUnit: (instanceId: string) => void;
  readonly onSellUnit: (instanceId: string) => void;
  readonly onDeselectPlacedUnit: () => void;
}

export function ThumbDeckTray({
  gameState,
  selectedDeck,
  selectedSupports,
  selectedDeployUnitId,
  selectedSupportId,
  selectedUnit,
  onSelectDeployUnit,
  onStartDragUnit,
  onSelectSupport,
  onUpgradeUnit,
  onSellUnit,
  onDeselectPlacedUnit,
}: ThumbDeckTrayProps) {
  const dragStartRef = useRef<{
    unitId: AllyUnitId;
    startX: number;
    startY: number;
    active: boolean;
  } | null>(null);

  const energyPct = Math.max(
    0,
    Math.min(
      100,
      Math.round((gameState.supportEnergy / Math.max(1, gameState.maxSupportEnergy)) * 100)
    )
  );

  const handleUnitPointerDown = useCallback(
    (unitId: AllyUnitId, clientX: number, clientY: number) => {
      dragStartRef.current = { unitId, startX: clientX, startY: clientY, active: false };
    },
    []
  );

  const handleUnitPointerMove = useCallback(
    (clientX: number, clientY: number) => {
      const ref = dragStartRef.current;
      if (!ref || ref.active) return;
      if (Math.hypot(clientX - ref.startX, clientY - ref.startY) >= 8) {
        ref.active = true;
        onStartDragUnit(ref.unitId, clientX, clientY);
      }
    },
    [onStartDragUnit]
  );

  const handleUnitPointerUp = useCallback(() => {
    dragStartRef.current = null;
  }, []);

  const upgradeCost = selectedUnit
    ? getUnitUpgradeCost(selectedUnit.unitId, selectedUnit.level)
    : null;
  const sellRefund = selectedUnit
    ? getUnitSellRefund(selectedUnit.unitId, selectedUnit.level)
    : 0;

  return (
    <section
      aria-label="출격 덱 및 전술 지원 트레이"
      className="w-full bg-white rounded-2xl border border-[#EBE6DD] shadow-2xs p-2 space-y-1.5"
    >
      {/* 선택된 배치 유닛 인스펙터 바 (강화 / 회수) */}
      {selectedUnit && (
        <div className="flex items-center justify-between gap-1.5 bg-[#F7F4EE] border border-indigo-200 rounded-xl px-2.5 py-1.5 animate-fadeIn">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="text-[11px] font-black text-[#2D2A26] truncate">
              {UNIT_MAP[selectedUnit.unitId].name}
            </span>
            <span className="px-1.5 py-0.5 rounded bg-indigo-600 text-white font-mono-num text-[10px] font-black shrink-0">
              Lv.{selectedUnit.level}
            </span>
            {selectedUnit.activeSynergies.map((synId) => (
              <span
                key={synId}
                className="hidden sm:inline-block px-1.5 py-0.5 rounded bg-white border border-[#E5DDD0] text-[9px] font-black text-indigo-700 shrink-0"
              >
                {SYNERGY_MAP[synId].shortLabel}
              </span>
            ))}
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {selectedUnit.isTemporaryDropPod ? (
              <span className="text-[10px] font-bold text-indigo-700 px-2">
                임시 강습병 ({Math.ceil(selectedUnit.remainingLifetimeSec ?? 0)}s)
              </span>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => onUpgradeUnit(selectedUnit.instanceId)}
                  disabled={upgradeCost === null || gameState.funds < upgradeCost}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[10px] font-black cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                >
                  <ArrowUpCircle className="w-3 h-3" />
                  <span>{upgradeCost !== null ? `강화 ${upgradeCost}` : 'MAX'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onSellUnit(selectedUnit.instanceId)}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white hover:bg-rose-50 border border-rose-200 text-rose-700 text-[10px] font-black cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" />
                  <span>+{sellRefund}</span>
                </button>
              </>
            )}
            <button
              type="button"
              onClick={onDeselectPlacedUnit}
              aria-label="유닛 선택 닫기"
              className="w-6 h-6 rounded-lg bg-white border border-[#E5DDD0] flex items-center justify-center text-[#7A756D] cursor-pointer"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        </div>
      )}

      {/* 전술 에너지 게이지 (1줄 초슬림) */}
      <div className="flex items-center gap-2 px-0.5">
        <span className="inline-flex items-center gap-1 text-[10px] font-black text-indigo-700 shrink-0">
          <Zap className="w-3 h-3" />
          <span>전술 에너지</span>
        </span>
        <progress
          className="steel-progress w-full h-2 rounded-full block"
          value={energyPct}
          max={100}
          aria-label="전술 지원 에너지"
        />
        <span className="font-mono-num text-[10px] font-black text-[#2D2A26] shrink-0">
          {Math.floor(gameState.supportEnergy)}/100
        </span>
      </div>

      {/* 4 출격 유닛 + 2 전술 지원 카드 (한 손 엄지 영역) */}
      <div className="grid grid-cols-6 gap-1 sm:gap-1.5">
        {selectedDeck.slice(0, 4).map((unitId, idx) => {
          const def = UNIT_MAP[unitId];
          const isSelected = selectedDeployUnitId === unitId;
          const canAfford = gameState.funds >= def.deployCost;

          return (
            <button
              key={unitId}
              type="button"
              data-screenshot-click={idx === 0 ? 'action' : undefined}
              onPointerDown={(e) => handleUnitPointerDown(unitId, e.clientX, e.clientY)}
              onPointerMove={(e) => handleUnitPointerMove(e.clientX, e.clientY)}
              onPointerUp={handleUnitPointerUp}
              onClick={() => onSelectDeployUnit(isSelected ? null : unitId)}
              title={`${def.name} (${def.roleLabel}) — 비용 ${def.deployCost} [단축키 ${idx + 1}]`}
              className={`relative flex flex-col items-center justify-between p-1 rounded-xl border transition-all cursor-pointer touch-none ${
                isSelected
                  ? 'bg-indigo-50 border-indigo-500 ring-2 ring-indigo-300'
                  : canAfford
                    ? 'bg-[#F7F4EE] hover:bg-[#EFEAE1] border-[#E5DDD0]'
                    : 'bg-[#F7F4EE] border-[#EBE6DD] opacity-60'
              }`}
            >
              <span className="absolute top-0.5 left-1 text-[8px] font-mono-num font-black text-[#7A756D]">
                {idx + 1}
              </span>
              <img
                src={resolveSteelFrontAssetUrl(`unit-${unitId}`)}
                alt={def.name}
                className="w-8 h-8 sm:w-9 sm:h-9 object-contain pointer-events-none"
              />
              <span className="text-[9px] font-black text-[#2D2A26] truncate w-full text-center leading-tight">
                {def.name.split(' ')[0]}
              </span>
              <span className="inline-flex items-center gap-0.5 text-[9px] font-mono-num font-black text-amber-800">
                <Coins className="w-2.5 h-2.5 text-amber-700" />
                <span>{def.deployCost}</span>
              </span>
            </button>
          );
        })}

        {selectedSupports.slice(0, 2).map((supportId, idx) => {
          const def = SUPPORT_MAP[supportId];
          const cd = gameState.supportCooldowns[supportId] ?? 0;
          const isSelected = selectedSupportId === supportId;
          const hasEnergy = gameState.supportEnergy >= def.energyCost;
          const isReady = cd <= 0.05 && hasEnergy;
          const keyLabel = idx === 0 ? 'Q' : 'W';

          return (
            <button
              key={supportId}
              type="button"
              onClick={() => onSelectSupport(supportId)}
              title={`${def.name} — 에너지 ${def.energyCost} [단축키 ${keyLabel}]`}
              className={`relative flex flex-col items-center justify-between p-1 rounded-xl border transition-all cursor-pointer ${
                isSelected
                  ? 'bg-rose-50 border-rose-500 ring-2 ring-rose-300'
                  : isReady
                    ? 'bg-indigo-50/70 hover:bg-indigo-100/70 border-indigo-200'
                    : 'bg-[#F7F4EE] border-[#EBE6DD] opacity-60'
              }`}
            >
              <span className="absolute top-0.5 left-1 text-[8px] font-mono-num font-black text-indigo-700">
                {keyLabel}
              </span>
              <img
                src={resolveSteelFrontAssetUrl(`support-${supportId}`)}
                alt={def.name}
                className="w-8 h-8 sm:w-9 sm:h-9 object-contain pointer-events-none"
              />
              <span className="text-[9px] font-black text-[#2D2A26] truncate w-full text-center leading-tight">
                {def.name.split(' ')[0]}
              </span>
              <span className="inline-flex items-center gap-0.5 text-[9px] font-mono-num font-black text-indigo-700">
                {cd > 0.05 ? (
                  <span>{Math.ceil(cd)}s</span>
                ) : (
                  <>
                    <Zap className="w-2.5 h-2.5" />
                    <span>{def.energyCost}</span>
                  </>
                )}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
