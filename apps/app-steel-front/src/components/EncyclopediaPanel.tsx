import { useState } from 'react';
import { Bug, Link2, Shield, Zap } from 'lucide-react';
import { ENEMY_DEFINITIONS } from '../data/enemies';
import { SUPPORT_DEFINITIONS } from '../data/supports';
import { SYNERGY_DEFINITIONS } from '../data/synergies';
import { UNIT_DEFINITIONS } from '../data/units';
import type { PersistentMetaState } from '../types/steelFront';
import { resolveSteelFrontAssetUrl } from '../utils/steelFrontAssets';

type EncyclopediaCategory = 'allies' | 'supports' | 'enemies' | 'synergies';

interface EncyclopediaPanelProps {
  readonly meta: PersistentMetaState;
}

export function EncyclopediaPanel({ meta }: EncyclopediaPanelProps) {
  const [category, setCategory] = useState<EncyclopediaCategory>('allies');

  const tabs: Array<{
    readonly id: EncyclopediaCategory;
    readonly label: string;
    readonly count: number;
    readonly icon: typeof Shield;
  }> = [
    { id: 'allies', label: '아군 부대', count: UNIT_DEFINITIONS.length, icon: Shield },
    { id: 'supports', label: '전술 지원', count: SUPPORT_DEFINITIONS.length, icon: Zap },
    { id: 'enemies', label: '크리살리스', count: ENEMY_DEFINITIONS.length, icon: Bug },
    { id: 'synergies', label: '화선 시너지', count: SYNERGY_DEFINITIONS.length, icon: Link2 },
  ];

  return (
    <div className="space-y-3">
      {/* 가로 스크롤 알약 필터 칩 (세로 중첩 스크롤 금지 규격 준수) */}
      <div className="flex items-center gap-1.5 overflow-x-auto hide-scrollbar pb-1">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = category === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setCategory(tab.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-black whitespace-nowrap shrink-0 border transition-colors cursor-pointer ${
                active
                  ? 'bg-indigo-600 text-white border-indigo-600 shadow-2xs'
                  : 'bg-white text-[#2D2A26] border-[#EBE6DD] hover:bg-[#F7F4EE]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
              <span
                className={`text-[10px] font-mono-num px-1.5 py-0.2 rounded-full ${
                  active ? 'bg-white/20 text-white' : 'bg-[#F7F4EE] text-[#7A756D]'
                }`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* 아군 10종 */}
      {category === 'allies' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {UNIT_DEFINITIONS.map((unit) => {
            const unlocked = meta.unlockedUnits.includes(unit.id);
            return (
              <article
                key={unit.id}
                className="bg-white rounded-2xl border border-[#EBE6DD] shadow-2xs p-3 flex items-start gap-3"
              >
                <div className="w-14 h-14 rounded-2xl bg-[#F7F4EE] border border-[#E5DDD0] flex items-center justify-center shrink-0">
                  <img
                    src={resolveSteelFrontAssetUrl(`unit-${unit.id}`)}
                    alt={unit.name}
                    className="w-12 h-12 object-contain"
                  />
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center justify-between gap-1">
                    <h3 className="text-xs font-black text-[#2D2A26] truncate">{unit.name}</h3>
                    <span
                      className={`text-[10px] font-black px-1.5 py-0.5 rounded-md shrink-0 ${
                        unlocked
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-amber-50 text-amber-800 border border-amber-200'
                      }`}
                    >
                      {unlocked ? '해금됨' : `순차 #${unit.unlockOrder}`}
                    </span>
                  </div>
                  <p className="text-[10px] font-bold text-indigo-700">
                    {unit.roleLabel} · 비용 {unit.deployCost}G · HP {unit.baseHp} · 공격 {unit.baseDamage} · 사거리 {unit.rangeCells}
                  </p>
                  <p className="text-[11px] text-[#7A756D] leading-relaxed">{unit.summary}</p>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* 전술 지원 4종 */}
      {category === 'supports' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {SUPPORT_DEFINITIONS.map((sup) => {
            const unlocked = meta.unlockedSupports.includes(sup.id);
            return (
              <article
                key={sup.id}
                className="bg-white rounded-2xl border border-[#EBE6DD] shadow-2xs p-3 flex items-start gap-3"
              >
                <div className="w-14 h-14 rounded-2xl bg-[#F7F4EE] border border-[#E5DDD0] flex items-center justify-center shrink-0">
                  <img
                    src={resolveSteelFrontAssetUrl(`support-${sup.id}`)}
                    alt={sup.name}
                    className="w-12 h-12 object-contain"
                  />
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center justify-between gap-1">
                    <h3 className="text-xs font-black text-[#2D2A26] truncate">{sup.name}</h3>
                    <span
                      className={`text-[10px] font-black px-1.5 py-0.5 rounded-md shrink-0 ${
                        unlocked
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-amber-50 text-amber-800 border border-amber-200'
                      }`}
                    >
                      {unlocked ? '해금됨' : `순차 #${sup.unlockOrder}`}
                    </span>
                  </div>
                  <p className="text-[10px] font-bold text-indigo-700">
                    에너지 {sup.energyCost} · 재사용 {sup.cooldownSec}초 · 피해 {sup.damage}
                  </p>
                  <p className="text-[11px] text-[#7A756D] leading-relaxed">{sup.summary}</p>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* 크리살리스 외계 적군 9종 */}
      {category === 'enemies' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {ENEMY_DEFINITIONS.map((enemy) => (
            <article
              key={enemy.id}
              className="bg-white rounded-2xl border border-[#EBE6DD] shadow-2xs p-3 flex items-start gap-3"
            >
              <div className="w-14 h-14 rounded-2xl bg-[#F7F4EE] border border-[#E5DDD0] flex items-center justify-center shrink-0">
                <img
                  src={resolveSteelFrontAssetUrl(`enemy-${enemy.id}`)}
                  alt={enemy.name}
                  className="w-12 h-12 object-contain"
                />
              </div>
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-center justify-between gap-1">
                  <h3 className="text-xs font-black text-[#2D2A26] truncate">{enemy.name}</h3>
                  <span
                    className={`text-[10px] font-black px-1.5 py-0.5 rounded-md shrink-0 ${
                      enemy.tier === 'boss'
                        ? 'bg-rose-50 text-rose-700 border border-rose-200'
                        : enemy.tier === 'miniboss'
                          ? 'bg-amber-50 text-amber-800 border border-amber-200'
                          : 'bg-[#F7F4EE] text-[#7A756D] border border-[#E5DDD0]'
                    }`}
                  >
                    W{enemy.firstWave}+ · {enemy.tier.toUpperCase()}
                  </span>
                </div>
                <p className="text-[10px] font-bold text-rose-700 font-mono-num">
                  HP {enemy.baseHp} · 장갑 {Math.round(enemy.baseArmor * 100)}% · 실드 {enemy.baseShield} · 반격 {enemy.attackDamage}
                </p>
                <p className="text-[11px] text-[#7A756D] leading-relaxed">{enemy.abilitySummary}</p>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* 화선 링크 시너지 3종 */}
      {category === 'synergies' && (
        <div className="grid grid-cols-1 gap-2.5">
          {SYNERGY_DEFINITIONS.map((syn) => (
            <article
              key={syn.id}
              className="bg-white rounded-2xl border border-[#EBE6DD] shadow-2xs p-4 space-y-1.5"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-black text-[#2D2A26]">{syn.name}</h3>
                <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
                  {syn.shortLabel}
                </span>
              </div>
              <p className="text-xs font-bold text-[#2D2A26]">발동 조건: {syn.conditionText}</p>
              <p className="text-xs text-[#7A756D]">시너지 효과: {syn.effectText}</p>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
