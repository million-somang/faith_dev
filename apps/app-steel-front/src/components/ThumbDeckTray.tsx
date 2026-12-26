import { useCallback, useRef } from 'react';
import { ArrowUpCircle, Coins, Heart, Trash2, Wrench, X, Zap } from 'lucide-react';
import { SUPPORT_MAP } from '../data/supports';
import { SYNERGY_MAP } from '../data/synergies';
import {
  UNIT_MAP,
  getUnitRepairCost,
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
import { STEEL_FRONT_I18N, resolveMiniAppLocale } from '../i18n';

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
  readonly onRepairUnit: (instanceId: string) => void;
  readonly onUpgradeUnit: (instanceId: string) => void;
  readonly onSellUnit: (instanceId: string) => void;
  readonly onDeselectPlacedUnit: () => void;
  readonly onShowFeedback: (msg: string) => void;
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
  onRepairUnit,
  onUpgradeUnit,
  onSellUnit,
  onDeselectPlacedUnit,
  onShowFeedback,
}: ThumbDeckTrayProps) {
  const locale = resolveMiniAppLocale();
  const t = STEEL_FRONT_I18N[locale];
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
    (unitId: AllyUnitId, canAfford: boolean, clientX: number, clientY: number) => {
      if (!canAfford) {
        dragStartRef.current = null;
        return;
      }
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
  const repairCost = selectedUnit ? getUnitRepairCost(selectedUnit) : 0;
  const isDamaged = selectedUnit ? selectedUnit.hp < selectedUnit.maxHp : false;

  return (
    <div className="shrink-0 w-full max-w-xl mx-auto px-2 pb-1.5">
      <section
        aria-label="출격 덱 및 전술 지원 트레이"
        className="w-full bg-white rounded-2xl border border-[#EBE6DD] shadow-2xs p-1.5 sm:p-2 space-y-1.5"
      >
        {/* 선택된 배치 유닛 인스펙터 바 (수리 / 강화 / 철거) */}
        {selectedUnit && (
          <div
            data-testid="unit-inspector-bar"
            className="flex flex-wrap items-center justify-between gap-1 bg-[#F7F4EE] border border-indigo-200 rounded-xl px-2 py-1 animate-fadeIn"
          >
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="text-[11px] font-black text-[#2D2A26] truncate">
                {UNIT_MAP[selectedUnit.unitId].name}
              </span>
              <span
                className={`px-1.5 py-0.2 rounded text-white font-mono-num text-[10px] font-black shrink-0 ${
                  selectedUnit.level === 5
                    ? 'bg-amber-500'
                    : selectedUnit.level === 4
                      ? 'bg-purple-600'
                      : 'bg-indigo-600'
                }`}
              >
                {selectedUnit.level === 5 ? 'Lv.5 MAX' : `Lv.${selectedUnit.level}`}
              </span>
              <span
                className={`inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded border font-mono-num text-[10px] font-black shrink-0 ${
                  isDamaged
                    ? 'bg-rose-50 border-rose-200 text-rose-700'
                    : 'bg-emerald-50 border-emerald-200 text-emerald-700'
                }`}
              >
                <Heart className="w-2.5 h-2.5 shrink-0" />
                <span>
                  {Math.ceil(selectedUnit.hp)}/{selectedUnit.maxHp}
                </span>
              </span>
              {selectedUnit.activeSynergies.map((synId) => (
                <span
                  key={synId}
                  className="hidden sm:inline-block px-1.5 py-0.2 rounded bg-white border border-[#E5DDD0] text-[9px] font-black text-indigo-700 shrink-0"
                >
                  {SYNERGY_MAP[synId].shortLabel}
                </span>
              ))}
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {selectedUnit.isTemporaryDropPod ? (
                <span className="text-[10px] font-bold text-indigo-700 px-1.5">
                  {t.tempDropLabel(Math.ceil(selectedUnit.remainingLifetimeSec ?? 0))}
                </span>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => onRepairUnit(selectedUnit.instanceId)}
                    disabled={!isDamaged}
                    className={`inline-flex items-center gap-0.5 px-2 py-1 rounded-lg text-[10px] font-black cursor-pointer transition-colors ${
                      !isDamaged
                        ? 'bg-white border border-[#E5DDD0] text-[#7A756D] opacity-60 cursor-not-allowed'
                        : gameState.funds >= repairCost
                          ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                          : 'bg-rose-50 border border-rose-300 text-rose-700 hover:bg-rose-100'
                    }`}
                  >
                    <Wrench className="w-3 h-3 shrink-0" />
                    <span>{isDamaged ? `${t.repairBtn} (${repairCost}G)` : t.fullHpBtn}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onUpgradeUnit(selectedUnit.instanceId)}
                    disabled={upgradeCost === null}
                    className={`inline-flex items-center gap-0.5 px-2 py-1 rounded-lg text-[10px] font-black cursor-pointer transition-colors ${
                      upgradeCost === null
                        ? 'bg-white border border-[#E5DDD0] text-[#7A756D] opacity-60 cursor-not-allowed'
                        : gameState.funds >= upgradeCost
                          ? 'bg-indigo-600 hover:bg-indigo-700 text-white'
                          : 'bg-indigo-50 border border-indigo-200 text-indigo-700 opacity-75'
                    }`}
                  >
                    <ArrowUpCircle className="w-3 h-3 shrink-0" />
                    <span>
                      {upgradeCost !== null
                        ? t.upgradeBtn(selectedUnit.level + 1, upgradeCost)
                        : t.maxLvBtn}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onSellUnit(selectedUnit.instanceId)}
                    className="inline-flex items-center gap-0.5 px-2 py-1 rounded-lg bg-white hover:bg-rose-50 border border-rose-200 text-rose-700 text-[10px] font-black cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3 shrink-0" />
                    <span>{t.sellBtn(sellRefund)}</span>
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={onDeselectPlacedUnit}
                aria-label={t.closeInspector}
                className="w-6 h-6 rounded-lg bg-white border border-[#E5DDD0] flex items-center justify-center text-[#7A756D] cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          </div>
        )}

        {/* 상단 바: 보유 코인 강조 + 전술 에너지 게이지 */}
        <div className="flex items-center justify-between gap-2 px-0.5">
          <div
            data-testid="tray-coins"
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-amber-50 border border-amber-300 text-amber-900 font-mono-num text-[11px] font-black shrink-0"
          >
            <Coins className="w-3.5 h-3.5 text-amber-700 shrink-0" />
            <span>{t.coinsLabel} {gameState.funds}G</span>
          </div>

          <div className="flex items-center gap-1.5 flex-1 min-w-0">
            <span className="inline-flex items-center gap-0.5 text-[10px] font-black text-indigo-700 shrink-0">
              <Zap className="w-3 h-3 shrink-0" />
              <span className="hidden sm:inline">{t.energyLabel}</span>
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
        </div>

        {/* 4 출격 유닛 + 2 전술 지원 카드 (한 손 엄지 영역) */}
        <div className="grid grid-cols-6 gap-1 sm:gap-1.5">
          {selectedDeck.slice(0, 4).map((unitId, idx) => {
            const def = UNIT_MAP[unitId];
            const isSelected = selectedDeployUnitId === unitId;
            const canAfford = gameState.funds >= def.deployCost;
            const deficit = Math.max(0, def.deployCost - gameState.funds);

            return (
              <button
                key={unitId}
                type="button"
                data-screenshot-click={idx === 0 ? 'action' : undefined}
                onPointerDown={(e) =>
                  handleUnitPointerDown(unitId, canAfford, e.clientX, e.clientY)
                }
                onPointerMove={(e) => handleUnitPointerMove(e.clientX, e.clientY)}
                onPointerUp={handleUnitPointerUp}
                onClick={() => {
                  if (!canAfford) {
                    onSelectDeployUnit(null);
                    onShowFeedback(t.lowFundsMsg(def.name, def.deployCost, deficit));
                    return;
                  }
                  onSelectDeployUnit(isSelected ? null : unitId);
                }}
                title={`${def.name} (${def.roleLabel}) — 비용 ${def.deployCost}G [단축키 ${idx + 1}]`}
                className={`relative flex flex-col items-center justify-between p-1 rounded-xl border transition-all cursor-pointer touch-none ${
                  isSelected
                    ? 'bg-indigo-50 border-indigo-500 ring-2 ring-indigo-300'
                    : canAfford
                      ? 'bg-[#F7F4EE] hover:bg-[#EFEAE1] border-[#E5DDD0]'
                      : 'bg-[#F7F4EE] border-rose-200 opacity-75'
                }`}
              >
                <span className="absolute top-0.5 left-1 text-[8px] font-mono-num font-black text-[#7A756D]">
                  {idx + 1}
                </span>
                {!canAfford && (
                  <span className="absolute top-0.5 right-0.5 px-1 rounded bg-rose-100 border border-rose-200 text-rose-700 font-mono-num text-[8px] font-black leading-tight">
                    -{deficit}G
                  </span>
                )}
                <img
                  src={resolveSteelFrontAssetUrl(`unit-${unitId}`)}
                  alt={def.name}
                  className="w-7 h-7 sm:w-9 sm:h-9 object-contain pointer-events-none"
                />
                <span className="text-[9px] font-black text-[#2D2A26] truncate w-full text-center leading-tight">
                  {def.name.split(' ')[0]}
                </span>
                <span
                  className={`inline-flex items-center gap-0.5 text-[9px] font-mono-num font-black ${
                    canAfford ? 'text-amber-800' : 'text-rose-700'
                  }`}
                >
                  <Coins className="w-2.5 h-2.5 shrink-0" />
                  <span>{def.deployCost}G</span>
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
                      : 'bg-[#F7F4EE] border-[#EBE6DD] opacity-65'
                }`}
              >
                <span className="absolute top-0.5 left-1 text-[8px] font-mono-num font-black text-indigo-700">
                  {keyLabel}
                </span>
                <img
                  src={resolveSteelFrontAssetUrl(`support-${supportId}`)}
                  alt={def.name}
                  className="w-7 h-7 sm:w-9 sm:h-9 object-contain pointer-events-none"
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
    </div>
  );
}
