import { useState } from 'react';
import {
  Check,
  Coins,
  Cpu,
  Lock,
  Map as MapIcon,
  Shield,
  Sparkles,
  Swords,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { MAP_LIST } from '../data/maps';
import { SUPPORT_DEFINITIONS, UNLOCK_QUEUE } from '../data/supports';
import { UNIT_DEFINITIONS } from '../data/units';
import { getOutpostUpgradeCost } from '../hooks/useSteelFrontGame';
import type {
  AllyUnitId,
  MapId,
  OutpostUpgrades,
  PersistentMetaState,
  SupportSkillId,
  UnlockQueueItem,
} from '../types/steelFront';
import {
  getSupportAssetKey,
  getUnitAssetKey,
  resolveSteelFrontAssetUrl,
} from '../utils/steelFrontAssets';

interface OutpostPanelProps {
  readonly meta: PersistentMetaState;
  readonly nextUnlockItem: UnlockQueueItem | null;
  readonly isMuted: boolean;
  readonly onToggleMute: () => void;
  readonly onUnlockNext: () => void;
  readonly onUpgradeOutpost: (stat: keyof OutpostUpgrades) => void;
  readonly onSelectDeckUnit: (unitId: AllyUnitId, slotIndex?: number) => void;
  readonly onSelectDeckSupport: (supportId: SupportSkillId, slotIndex?: number) => void;
  readonly onSwitchMap: (mapId: MapId) => void;
}

export function OutpostPanel({
  meta,
  nextUnlockItem,
  isMuted,
  onToggleMute,
  onUnlockNext,
  onUpgradeOutpost,
  onSelectDeckUnit,
  onSelectDeckSupport,
  onSwitchMap,
}: OutpostPanelProps) {
  const [activeUnitSlot, setActiveUnitSlot] = useState<number>(0);
  const [activeSupportSlot, setActiveSupportSlot] = useState<number>(0);

  const outpostStats: Array<{
    readonly key: keyof OutpostUpgrades;
    readonly label: string;
    readonly desc: string;
    readonly lv: number;
    readonly icon: typeof Shield;
  }> = [
    {
      key: 'wallDurabilityLv',
      label: '방벽 내구도 강화',
      desc: `레벨당 방벽 최대 HP +10% (현재 +${meta.outpost.wallDurabilityLv * 10}%)`,
      lv: meta.outpost.wallDurabilityLv,
      icon: Shield,
    },
    {
      key: 'startingFundsLv',
      label: '초기 군자금 보급',
      desc: `레벨당 시작 코인 +20G (기본 150G · 현재 ${150 + meta.outpost.startingFundsLv * 20}G)`,
      lv: meta.outpost.startingFundsLv,
      icon: Coins,
    },
    {
      key: 'armyFirepowerLv',
      label: '전군 화력 증폭',
      desc: `레벨당 모든 아군 공격력 +5% (현재 +${meta.outpost.armyFirepowerLv * 5}%)`,
      lv: meta.outpost.armyFirepowerLv,
      icon: Swords,
    },
  ];

  return (
    <div className="space-y-4">
      {/* 상단 보유 코어 및 사운드 설정 */}
      <section className="bg-white rounded-3xl border border-[#EBE6DD] shadow-2xs p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-indigo-50 border border-indigo-200 flex items-center justify-center text-indigo-600">
            <Cpu className="w-6 h-6" />
          </div>
          <div>
            <p className="text-[11px] font-bold text-[#7A756D]">보유 보상 코어</p>
            <p className="text-lg font-black font-mono-num text-[#2D2A26]">
              {meta.rewardCores} <span className="text-xs font-bold text-indigo-600">CORES</span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="text-right hidden sm:block mr-2">
            <p className="text-[10px] font-bold text-[#7A756D]">최고 도달 / 최고 점수</p>
            <p className="text-xs font-black font-mono-num text-[#2D2A26]">
              W{meta.bestWave} · {meta.bestScore.toLocaleString()}점
            </p>
          </div>
          <button
            type="button"
            onClick={onToggleMute}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#F7F4EE] hover:bg-[#EFEAE1] border border-[#E5DDD0] text-xs font-black text-[#2D2A26] cursor-pointer"
          >
            {isMuted ? (
              <>
                <VolumeX className="w-4 h-4 text-rose-600" />
                <span>효과음 꺼짐</span>
              </>
            ) : (
              <>
                <Volume2 className="w-4 h-4 text-emerald-600" />
                <span>효과음 켜짐</span>
              </>
            )}
          </button>
        </div>
      </section>

      {/* 순차 보상 코어 해금 큐 (8종) */}
      <section className="bg-white rounded-3xl border border-[#EBE6DD] shadow-2xs p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-black text-[#2D2A26] flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-indigo-600" />
              <span>순차 부대 · 전술 지원 해금 (8단계)</span>
            </h2>
            <p className="text-[11px] text-[#7A756D]">
              웨이브를 돌파해 모은 보상 코어로 6종의 정예 아군과 2종의 고급 지원을 순서대로 해금하세요.
            </p>
          </div>

          {nextUnlockItem ? (
            <button
              type="button"
              onClick={onUnlockNext}
              disabled={meta.rewardCores < nextUnlockItem.coreCost}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black shadow-2xs cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
            >
              <Cpu className="w-3.5 h-3.5" />
              <span>
                {nextUnlockItem.name} 해금 ({nextUnlockItem.coreCost} 코어)
              </span>
            </button>
          ) : (
            <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-black">
              <Check className="w-3.5 h-3.5" />
              <span>전체 해금 완료</span>
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {UNLOCK_QUEUE.map((item) => {
            const isUnlocked =
              item.kind === 'unit'
                ? meta.unlockedUnits.includes(item.id)
                : meta.unlockedSupports.includes(item.id);
            const isNext = nextUnlockItem?.unlockOrder === item.unlockOrder;
            const assetKey =
              item.kind === 'unit'
                ? getUnitAssetKey(item.id)
                : getSupportAssetKey(item.id);

            return (
              <div
                key={`${item.kind}-${item.id}`}
                className={`rounded-2xl border p-2.5 flex items-center gap-2 ${
                  isUnlocked
                    ? 'bg-emerald-50/50 border-emerald-200'
                    : isNext
                      ? 'bg-indigo-50/60 border-indigo-300'
                      : 'bg-[#F7F4EE] border-[#EBE6DD] opacity-75'
                }`}
              >
                <img
                  src={resolveSteelFrontAssetUrl(assetKey)}
                  alt={item.name}
                  className="w-9 h-9 object-contain shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-black text-[#2D2A26] truncate">
                    {item.unlockOrder}. {item.name}
                  </p>
                  <p className="text-[10px] font-bold text-[#7A756D]">
                    {isUnlocked ? (
                      <span className="text-emerald-700">해금 완료</span>
                    ) : (
                      <span className="inline-flex items-center gap-0.5 text-indigo-700">
                        <Lock className="w-2.5 h-2.5" /> {item.coreCost} 코어
                      </span>
                    )}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 전초기지 영구 업그레이드 3종 */}
      <section className="bg-white rounded-3xl border border-[#EBE6DD] shadow-2xs p-4 space-y-3">
        <h2 className="text-sm font-black text-[#2D2A26]">전초기지 영구 업그레이드</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
          {outpostStats.map((item) => {
            const Icon = item.icon;
            const cost = getOutpostUpgradeCost(item.lv);
            return (
              <div
                key={item.key}
                className="rounded-2xl bg-[#F7F4EE] border border-[#E5DDD0] p-3 flex flex-col justify-between gap-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-xl bg-white border border-[#EBE6DD] flex items-center justify-center text-indigo-600 shrink-0">
                      <Icon className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="text-xs font-black text-[#2D2A26]">{item.label}</p>
                      <p className="text-[10px] font-mono-num font-bold text-indigo-700">
                        Lv.{item.lv} / 10
                      </p>
                    </div>
                  </div>
                </div>
                <p className="text-[11px] text-[#7A756D] leading-snug">{item.desc}</p>
                <progress
                  className="steel-progress w-full h-2 rounded-full block"
                  value={item.lv * 10}
                  max={100}
                  aria-label={item.label}
                />
                <button
                  type="button"
                  onClick={() => onUpgradeOutpost(item.key)}
                  disabled={cost === null || meta.rewardCores < cost}
                  className="w-full py-2 rounded-xl bg-white hover:bg-indigo-50 border border-[#D8D0C3] text-xs font-black text-indigo-700 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                >
                  {cost !== null ? `강화 (${cost} 코어)` : '최대 레벨 달성'}
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* 출격 덱 4유닛 + 전술 지원 2스킬 편성 */}
      <section className="bg-white rounded-3xl border border-[#EBE6DD] shadow-2xs p-4 space-y-3">
        <div>
          <h2 className="text-sm font-black text-[#2D2A26]">출격 덱 편성 (유닛 4 + 지원 2)</h2>
          <p className="text-[11px] text-[#7A756D]">
            교체할 슬롯을 먼저 선택한 뒤 아래 해금된 부대/지원을 클릭하면 즉시 편성됩니다.
          </p>
        </div>

        {/* 현재 4+2 슬롯 */}
        <div className="grid grid-cols-6 gap-1.5 bg-[#F7F4EE] p-2 rounded-2xl border border-[#E5DDD0]">
          {meta.selectedDeck.slice(0, 4).map((unitId, idx) => {
            const def = UNIT_DEFINITIONS.find((u) => u.id === unitId);
            return (
              <button
                key={`slot-u-${idx}`}
                type="button"
                onClick={() => setActiveUnitSlot(idx)}
                className={`p-1.5 rounded-xl border flex flex-col items-center gap-1 cursor-pointer transition-all ${
                  activeUnitSlot === idx
                    ? 'bg-white border-indigo-500 ring-2 ring-indigo-200'
                    : 'bg-white/75 border-[#EBE6DD]'
                }`}
              >
                <span className="text-[9px] font-mono-num font-black text-[#7A756D]">
                  슬롯 {idx + 1}
                </span>
                <img
                  src={resolveSteelFrontAssetUrl(`unit-${unitId}`)}
                  alt={def?.name ?? unitId}
                  className="w-8 h-8 object-contain"
                />
                <span className="text-[9px] font-black text-[#2D2A26] truncate w-full text-center">
                  {def?.name.split(' ')[0]}
                </span>
              </button>
            );
          })}
          {meta.selectedSupports.slice(0, 2).map((supportId, idx) => {
            const def = SUPPORT_DEFINITIONS.find((s) => s.id === supportId);
            return (
              <button
                key={`slot-s-${idx}`}
                type="button"
                onClick={() => setActiveSupportSlot(idx)}
                className={`p-1.5 rounded-xl border flex flex-col items-center gap-1 cursor-pointer transition-all ${
                  activeSupportSlot === idx
                    ? 'bg-indigo-50 border-indigo-500 ring-2 ring-indigo-200'
                    : 'bg-white/75 border-[#EBE6DD]'
                }`}
              >
                <span className="text-[9px] font-mono-num font-black text-indigo-700">
                  지원 {idx === 0 ? 'Q' : 'W'}
                </span>
                <img
                  src={resolveSteelFrontAssetUrl(`support-${supportId}`)}
                  alt={def?.name ?? supportId}
                  className="w-8 h-8 object-contain"
                />
                <span className="text-[9px] font-black text-[#2D2A26] truncate w-full text-center">
                  {def?.name.split(' ')[0]}
                </span>
              </button>
            );
          })}
        </div>

        {/* 보유 유닛 목록 */}
        <div className="space-y-1.5">
          <p className="text-xs font-black text-[#2D2A26]">
            아군 부대 선택 (현재 대상: 슬롯 {activeUnitSlot + 1})
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {UNIT_DEFINITIONS.map((unit) => {
              const unlocked = meta.unlockedUnits.includes(unit.id);
              const inDeck = meta.selectedDeck.includes(unit.id);
              return (
                <button
                  key={unit.id}
                  type="button"
                  disabled={!unlocked}
                  onClick={() => onSelectDeckUnit(unit.id, activeUnitSlot)}
                  className={`p-2 rounded-2xl border text-left flex items-center gap-2 transition-all cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                    inDeck
                      ? 'bg-indigo-50 border-indigo-400'
                      : 'bg-[#F7F4EE] hover:bg-[#EFEAE1] border-[#E5DDD0]'
                  }`}
                >
                  <img
                    src={resolveSteelFrontAssetUrl(`unit-${unit.id}`)}
                    alt={unit.name}
                    className="w-8 h-8 object-contain shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="text-[11px] font-black text-[#2D2A26] truncate">{unit.name}</p>
                    <p className="text-[9px] font-bold text-[#7A756D] truncate">
                      {unlocked ? `${unit.deployCost}G · ${unit.roleLabel}` : '미해금'}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* 보유 전술 지원 목록 */}
        <div className="space-y-1.5">
          <p className="text-xs font-black text-[#2D2A26]">
            전술 지원 선택 (현재 대상: 지원 {activeSupportSlot === 0 ? 'Q' : 'W'})
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {SUPPORT_DEFINITIONS.map((sup) => {
              const unlocked = meta.unlockedSupports.includes(sup.id);
              const inDeck = meta.selectedSupports.includes(sup.id);
              return (
                <button
                  key={sup.id}
                  type="button"
                  disabled={!unlocked}
                  onClick={() => onSelectDeckSupport(sup.id, activeSupportSlot)}
                  className={`p-2 rounded-2xl border text-left flex items-center gap-2 transition-all cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                    inDeck
                      ? 'bg-indigo-50 border-indigo-400'
                      : 'bg-[#F7F4EE] hover:bg-[#EFEAE1] border-[#E5DDD0]'
                  }`}
                >
                  <img
                    src={resolveSteelFrontAssetUrl(`support-${sup.id}`)}
                    alt={sup.name}
                    className="w-8 h-8 object-contain shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="text-[11px] font-black text-[#2D2A26] truncate">{sup.name}</p>
                    <p className="text-[9px] font-bold text-[#7A756D] truncate">
                      {unlocked ? `E ${sup.energyCost} · CD ${sup.cooldownSec}s` : '미해금'}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* 전선 맵 선택 */}
      <section className="bg-white rounded-3xl border border-[#EBE6DD] shadow-2xs p-4 space-y-3">
        <h2 className="text-sm font-black text-[#2D2A26] flex items-center gap-1.5">
          <MapIcon className="w-4 h-4 text-indigo-600" />
          <span>전선 맵 선택</span>
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {MAP_LIST.map((map) => {
            const active = meta.selectedMap === map.id;
            return (
              <button
                key={map.id}
                type="button"
                onClick={() => onSwitchMap(map.id)}
                className={`p-3 rounded-2xl border text-left transition-all cursor-pointer space-y-1 ${
                  active
                    ? 'bg-indigo-50 border-indigo-500 ring-2 ring-indigo-200'
                    : 'bg-[#F7F4EE] hover:bg-[#EFEAE1] border-[#E5DDD0]'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-[#2D2A26]">{map.name}</span>
                  <span className="text-[10px] font-bold text-indigo-700 bg-white px-2 py-0.5 rounded-lg border border-indigo-200">
                    {active ? '선택됨' : map.subtitle}
                  </span>
                </div>
                <p className="text-[11px] text-[#7A756D] leading-relaxed">{map.description}</p>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
