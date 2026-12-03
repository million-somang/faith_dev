export type CombatMercRole = 'tank' | 'dealer' | 'ranger' | 'mage' | 'healer' | 'omni';

export type CombatChessPieceKind = 'king' | 'queen' | 'bishop' | 'rook' | 'knight' | 'pawn';

/** @deprecated Legacy aliases normalized to 'dealer' inside the combat engine */
export type CombatLegacyMercRole = 'berserker' | 'allrounder';

export type CombatRole =
    | CombatMercRole
    | CombatLegacyMercRole
    | 'enemy-melee'
    | 'enemy-ranged'
    | 'enemy-boss';

export interface CombatMercAttributes {
    str: number;
    agi: number;
    int: number;
    wis: number;
}

export type CombatPassiveTrigger =
    | 'always'
    | 'below_hp_pct'
    | 'on_attack'
    | 'on_skill'
    | 'party_aura';

export interface CombatPassiveSkillSpec {
    id: string;
    name: string;
    emoji: string;
    trigger: CombatPassiveTrigger;
    thresholdPct?: number;
    baseValuePct: number;
    perLevelPct: number;
    secondaryBasePct?: number;
    secondaryPerLevelPct?: number;
    description: string;
    effectSummary: string;
}

export type CombatStatusKind =
    | 'shield'
    | 'regen'
    | 'atkUp'
    | 'defUp'
    | 'defDown'
    | 'burn'
    | 'solar_burn'
    | 'stun';

export type CombatSkillEffectKind =
    | 'damage'
    | 'aoe_damage'
    | 'heal'
    | 'heal_all'
    | 'buff'
    | 'debuff'
    | 'shield'
    | 'summon';

export type CombatTargetScope =
    | 'enemy_single'
    | 'enemy_aoe'
    | 'enemy_all'
    | 'ally_lowest'
    | 'ally_all'
    | 'self';

export interface CombatSkillStatusSpec {
    kind: CombatStatusKind;
    durationMs: number;
    value: number;
    chancePct?: number;
}

export interface CombatSkillSpec {
    id: string;
    name: string;
    emoji: string;
    slot: 'main' | 'sub';
    effectKind: CombatSkillEffectKind;
    targetScope: CombatTargetScope;
    cooldownMs: number;
    powerPct: number;
    perLevelPct: number;
    range: number;
    aoeRadius: number;
    description: string;
    statusEffect?: CombatSkillStatusSpec;
    secondaryStatusEffect?: CombatSkillStatusSpec;
    lifestealPct?: number;
    critMult?: number;
}

export interface CombatUnitInput {
    unitId: string;
    side: 'ally' | 'enemy';
    code: string;
    name: string;
    emoji: string;
    combatRole: CombatRole;
    level: number;
    maxHp: number;
    atk: number;
    def: number;
    moveSpeed: number;
    attackIntervalMs: number;
    range: number;
    critPct?: number;
    isBoss?: boolean;
    wave?: number;
    isSummon?: boolean;
    summonerUnitId?: string;
    chessPiece?: CombatChessPieceKind;
    summonSlotKey?: string;
    attributes?: CombatMercAttributes;
    upgradeLevel?: number;
    hitPct?: number;
    evasionPct?: number;
    cooldownHastePct?: number;
    statusResistPct?: number;
    critDamagePct?: number;
    mainSkill: CombatSkillSpec;
    subSkill: CombatSkillSpec;
    mainSkillLevel: number;
    subSkillLevel: number;
    passiveSkill?: CombatPassiveSkillSpec;
    passiveSkillLevel?: number;
}

export interface CombatStatusInstance {
    kind: CombatStatusKind;
    remainingMs: number;
    value: number;
    sourceUnitId?: string;
}

export type CombatUnitAction =
    | 'idle'
    | 'move'
    | 'attack'
    | 'skill_main'
    | 'skill_sub'
    | 'stunned'
    | 'dead';

export interface CombatUnitState extends CombatUnitInput {
    spawnIndex: number;
    x: number;
    y: number;
    facing: 1 | -1;
    hp: number;
    alive: boolean;
    attackCooldownMs: number;
    mainSkillCooldownMs: number;
    subSkillCooldownMs: number;
    periodicTimerMs: number;
    auraTimerMs: number;
    solarFlameTimerMs: number;
    marsShieldCooldownMs: number;
    marsEnergyTimerMs: number;
    marsEnergyStacks: number;
    baseSummonAtk?: number;
    summonUpgradeStack?: number;
    passiveCooldownMs: number;
    tauntRemainingMs: number;
    tauntedByUnitId: string | null;
    basicAttackCounter: number;
    resolvedAttributes: CombatMercAttributes;
    statuses: CombatStatusInstance[];
    damageDealt: number;
    healingDone: number;
    kills: number;
    action: CombatUnitAction;
    activeSkillName?: string;
}

export interface CombatFrameUnit {
    unitId: string;
    side: 'ally' | 'enemy';
    code: string;
    name: string;
    emoji: string;
    combatRole: CombatRole;
    level: number;
    isBoss: boolean;
    isSummon?: boolean;
    chessPiece?: CombatChessPieceKind;
    summonUpgradeStack?: number;
    x: number;
    y: number;
    hp: number;
    maxHp: number;
    shield: number;
    facing: 1 | -1;
    alive: boolean;
    action: CombatUnitAction;
    activeSkillName?: string;
    statuses: CombatStatusKind[];
}

export type CombatVfxKind =
    | 'slash'
    | 'arrow'
    | 'fireball'
    | 'heal'
    | 'shield'
    | 'meteor'
    | 'whirlwind'
    | 'dash'
    | 'solar_wave'
    | 'solar_explosion'
    | 'bullet'
    | 'infinite_swords'
    | 'mars_intercept'
    | 'summon_chess'
    | 'hit'
    | 'status';

export interface CombatVfxEvent {
    kind: CombatVfxKind;
    fromX: number;
    fromY: number;
    toX: number;
    toY: number;
    color: string;
    radius?: number;
    value?: number;
    isCrit?: boolean;
    isHeal?: boolean;
    label?: string;
}

export interface CombatFrame {
    tick: number;
    timeMs: number;
    wave?: number;
    totalWaves?: number;
    remainingEnemies?: number;
    totalEnemies?: number;
    units: CombatFrameUnit[];
    effects: CombatVfxEvent[];
}

export interface CombatEvent {
    tick: number;
    elapsedMs: number;
    type: 'attack' | 'skill' | 'heal' | 'status' | 'death';
    sourceId: string;
    targetIds: string[];
    skillSlot?: 'main' | 'sub';
    skillName?: string;
    amount?: number;
    isCrit?: boolean;
    statusKind?: CombatStatusKind;
    x: number;
    y: number;
    message: string;
}

export interface CombatDishBuffsInput {
    powerBonusPct?: number;
    winRateBonusPct?: number;
    rewardBonusPct?: number;
    mercXpBonusPct?: number;
    expeditionSpeedBonusPct?: number;
    maxWinRateCap?: number;
}

export interface CombatSimulationInput {
    mode: 'expedition' | 'tower';
    seed: number;
    allies: CombatUnitInput[];
    enemies: CombatUnitInput[];
    dishBuffs?: CombatDishBuffsInput;
    elixirBoostPct?: number;
    deathRiskPct?: number;
    maxDurationMs?: number;
    recordFrames?: boolean;
    frameIntervalTicks?: number;
}

export interface CombatUnitOutcome {
    unitId: string;
    code: string;
    name: string;
    side: 'ally' | 'enemy';
    hp: number;
    maxHp: number;
    alive: boolean;
    damageDealt: number;
    healingDone: number;
    kills: number;
}

export interface CombatSimulationResult {
    won: boolean;
    durationMs: number;
    seed: number;
    frames: CombatFrame[];
    events: CombatEvent[];
    battleLog: string[];
    casualties: string[];
    mvpMercCode: string | null;
    totalDamageDealt: number;
    totalHealingDone: number;
    survivingAllies: number;
    survivingEnemies: number;
    unitOutcomes: CombatUnitOutcome[];
}

export interface CombatState {
    mode: 'expedition' | 'tower';
    seed: number;
    rng: () => number;
    tick: number;
    timeMs: number;
    maxDurationMs: number;
    recordFrames: boolean;
    frameIntervalTicks: number;
    deathRiskPct: number;
    units: CombatUnitState[];
    currentWave: number;
    totalWaves: number;
    totalEnemyCount: number;
    pendingEnemies: CombatUnitInput[];
    nextSpawnIndex: number;
    frames: CombatFrame[];
    events: CombatEvent[];
    finished: boolean;
    winner: 'ally' | 'enemy' | null;
}

export interface CombatTickResult {
    finished: boolean;
    winner: 'ally' | 'enemy' | null;
    tick: number;
    timeMs: number;
}

export interface EstimateExpeditionWinRateParams {
    allies: CombatUnitInput[];
    enemies: CombatUnitInput[];
    dishBuffs?: CombatDishBuffsInput;
    elixirBoostPct?: number;
    partyWinBonusPct?: number;
    deathRiskPct?: number;
    maxWinRateCap?: number;
    seeds?: number[];
}

export interface EstimateExpeditionWinRateResult {
    winRatePct: number;
    simulatedWinRatePct: number;
    wins: number;
    runs: number;
    avgDurationMs: number;
    avgSurvivingAllies: number;
    avgAllyHpRatio: number;
}

// === SHARED DETERMINISTIC COMBAT KERNEL START ===
export const ARENA_WIDTH = 800;
export const ARENA_HEIGHT = 360;
export const ARENA_BOUNDS = {
    minX: 44,
    maxX: 756,
    minY: 96,
    maxY: 312,
} as const;
export const COMBAT_TICK_MS = 100;
export const DEFAULT_MAX_DURATION_MS = 120_000;
const STAT_MAX_HP_CAP = 500_000_000;
const STAT_MAX_ATK_CAP = 20_000_000;
const STAT_MAX_DEF_CAP = 2_000_000;

export function createSeededRng(seed: number): () => number {
    let a = (Math.floor(seed) >>> 0) || 1;
    return () => {
        a = (a + 0x6d2b79f5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

function clamp(val: number, min: number, max: number): number {
    return Math.max(min, Math.min(max, val));
}

function clampFinite(val: number | undefined, fallback: number, min: number, max: number): number {
    if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
    return clamp(val, min, max);
}

function distance(ax: number, ay: number, bx: number, by: number): number {
    const dx = ax - bx;
    const dy = ay - by;
    return Math.sqrt(dx * dx + dy * dy);
}

export function normalizeCombatRole(role: CombatRole): CombatRole {
    if (role === 'berserker' || role === 'allrounder') return 'dealer';
    return role;
}

export function resolveUnitAttributes(u: CombatUnitInput): CombatMercAttributes {
    if (
        u.attributes &&
        Number.isFinite(u.attributes.str) &&
        Number.isFinite(u.attributes.agi) &&
        Number.isFinite(u.attributes.int) &&
        Number.isFinite(u.attributes.wis)
    ) {
        return {
            str: Math.max(1, Math.round(u.attributes.str)),
            agi: Math.max(1, Math.round(u.attributes.agi)),
            int: Math.max(1, Math.round(u.attributes.int)),
            wis: Math.max(1, Math.round(u.attributes.wis)),
        };
    }

    const lv = clampFinite(u.level, 1, 1, 200);
    const role = normalizeCombatRole(u.combatRole);
    const enemyLv = Math.min(120, lv);
    switch (role) {
        case 'tank':
            return {
                str: Math.round(12 + lv * 2.4),
                agi: Math.round(8 + lv * 0.9),
                int: Math.round(6 + lv * 0.6),
                wis: Math.round(10 + lv * 1.6),
            };
        case 'enemy-melee':
            return {
                str: Math.round(10 + enemyLv * 1.1),
                agi: Math.round(8 + enemyLv * 0.6),
                int: Math.round(6 + enemyLv * 0.4),
                wis: Math.round(10 + enemyLv * 0.8),
            };
        case 'dealer':
            return {
                str: Math.round(14 + lv * 2.6),
                agi: Math.round(12 + lv * 2.0),
                int: Math.round(8 + lv * 0.9),
                wis: Math.round(10 + lv * 1.4),
            };
        case 'ranger':
            return {
                str: Math.round(10 + lv * 1.1),
                agi: Math.round(15 + lv * 2.8),
                int: Math.round(8 + lv * 0.9),
                wis: Math.round(11 + lv * 1.5),
            };
        case 'enemy-ranged':
            return {
                str: Math.round(8 + enemyLv * 0.7),
                agi: Math.round(12 + enemyLv * 1.1),
                int: Math.round(10 + enemyLv * 1.0),
                wis: Math.round(10 + enemyLv * 0.8),
            };
        case 'mage':
            return {
                str: Math.round(7 + lv * 0.6),
                agi: Math.round(9 + lv * 1.1),
                int: Math.round(16 + lv * 2.9),
                wis: Math.round(12 + lv * 1.7),
            };
        case 'healer':
            return {
                str: Math.round(8 + lv * 0.7),
                agi: Math.round(9 + lv * 1.1),
                int: Math.round(14 + lv * 2.2),
                wis: Math.round(16 + lv * 2.6),
            };
        case 'omni':
            return {
                str: Math.round(14 + lv * 2.2),
                agi: Math.round(14 + lv * 2.1),
                int: Math.round(14 + lv * 2.2),
                wis: Math.round(14 + lv * 2.1),
            };
        case 'enemy-boss':
        default:
            return {
                str: Math.round(12 + enemyLv * 1.2),
                agi: Math.round(10 + enemyLv * 0.9),
                int: Math.round(12 + enemyLv * 1.1),
                wis: Math.round(11 + enemyLv * 0.9),
            };
    }
}

function getPassiveScaledValue(passive: CombatPassiveSkillSpec, level: number): { primary: number; secondary: number } {
    const lvOffset = Math.max(0, clampFinite(level, 1, 1, 10) - 1);
    return {
        primary: passive.baseValuePct + lvOffset * passive.perLevelPct,
        secondary: (passive.secondaryBasePct ?? 0) + lvOffset * (passive.secondaryPerLevelPct ?? 0),
    };
}

function getPartyAuraBonuses(allies: CombatUnitState[]): {
    healPct: number;
    resistPct: number;
    dmgReductionPct: number;
} {
    let healPct = 0;
    let resistPct = 0;
    let dmgReductionPct = 0;
    for (const a of allies) {
        if (!a.alive || !a.passiveSkill || a.passiveSkill.trigger !== 'party_aura') continue;
        const { primary, secondary } = getPassiveScaledValue(a.passiveSkill, a.passiveSkillLevel ?? 1);
        healPct += primary;
        resistPct += secondary;
        dmgReductionPct += Math.min(18, Math.round(primary * 0.65));
    }
    return {
        healPct: clamp(healPct, 0, 60),
        resistPct: clamp(resistPct, 0, 35),
        dmgReductionPct: clamp(dmgReductionPct, 0, 22),
    };
}

function getShieldAmount(unit: CombatUnitState): number {
    let total = 0;
    for (const s of unit.statuses) {
        if (s.kind === 'shield' && s.remainingMs > 0) {
            total += Math.max(0, s.value);
        }
    }
    return Math.round(total);
}

function addOrRefreshStatus(
    unit: CombatUnitState,
    kind: CombatStatusKind,
    durationMs: number,
    value: number
): void {
    if (!unit.alive) return;
    if (kind === 'shield') {
        const existing = unit.statuses.find((s) => s.kind === 'shield');
        if (existing) {
            existing.remainingMs = Math.max(existing.remainingMs, durationMs);
            existing.value = Math.max(existing.value, value);
        } else {
            unit.statuses.push({ kind, remainingMs: durationMs, value });
        }
        return;
    }
    const existing = unit.statuses.find((s) => s.kind === kind);
    if (existing) {
        existing.remainingMs = Math.max(existing.remainingMs, durationMs);
        existing.value = Math.max(existing.value, value);
    } else {
        unit.statuses.push({ kind, remainingMs: durationMs, value });
    }
}

function getCooldownScale(wis: number): number {
    const haste = clamp(Math.max(0, wis - 10) * 0.007, 0, 0.35);
    return 1 - haste;
}

function getEffectiveSkillCooldownMs(unit: CombatUnitState, baseCooldownMs: number): number {
    return Math.max(1500, Math.round(baseCooldownMs * getCooldownScale(unit.resolvedAttributes.wis)));
}

function getEffectiveAttackIntervalMs(unit: CombatUnitState): number {
    const agi = unit.resolvedAttributes.agi;
    const speedFactor = 1 + Math.max(0, agi - 10) * 0.0045;
    return Math.max(450, Math.round(unit.attackIntervalMs / speedFactor));
}

function getStatusResistPct(state: CombatState, target: CombatUnitState): number {
    const allies = state.units.filter((u) => u.alive && u.side === target.side);
    const aura = getPartyAuraBonuses(allies);
    const wisResist = Math.max(0, target.resolvedAttributes.wis - 10) * 0.65;
    return clamp(wisResist + aura.resistPct, 0, 50);
}

function applyHarmfulStatusWithResist(
    state: CombatState,
    target: CombatUnitState,
    kind: CombatStatusKind,
    durationMs: number,
    value: number,
    baseChancePct = 100
): boolean {
    if (!target.alive) return false;
    const resist = getStatusResistPct(state, target);
    const effectiveChance = clamp(baseChancePct * (1 - resist / 160), 25, 100);
    if (effectiveChance < 100 && state.rng() * 100 >= effectiveChance) {
        return false;
    }
    const effectiveDuration = Math.max(450, Math.round(durationMs * (1 - resist / 180)));
    addOrRefreshStatus(target, kind, effectiveDuration, value);
    return true;
}

function applyTauntToTarget(
    state: CombatState,
    caster: CombatUnitState,
    target: CombatUnitState,
    durationMs: number,
    effects: CombatVfxEvent[]
): void {
    if (!target.alive) return;
    const resist = getStatusResistPct(state, target);
    const effectiveDuration = Math.max(1200, Math.round(durationMs * (1 - resist / 240)));
    target.tauntRemainingMs = Math.max(target.tauntRemainingMs, effectiveDuration);
    target.tauntedByUnitId = caster.unitId;
    effects.push({
        kind: 'status',
        fromX: caster.x,
        fromY: caster.y,
        toX: target.x,
        toY: target.y,
        color: '#fbbf24',
        label: '도발!',
    });
}

function getAtkMultiplier(unit: CombatUnitState): number {
    let bonusPct = 0;
    for (const s of unit.statuses) {
        if (s.kind === 'atkUp') {
            bonusPct += s.value;
        }
    }
    if (unit.marsEnergyStacks > 0) {
        bonusPct += unit.marsEnergyStacks * 3;
    }
    const role = normalizeCombatRole(unit.combatRole);
    const attr = unit.resolvedAttributes;
    const isMagicCaster = role === 'mage' || role === 'healer';

    if (unit.passiveSkill && unit.passiveSkill.trigger === 'below_hp_pct') {
        const threshold = (unit.passiveSkill.thresholdPct ?? 60) / 100;
        if (unit.passiveSkill.id !== 'passive-leo-guardian' && unit.hp <= unit.maxHp * threshold) {
            const { primary } = getPassiveScaledValue(unit.passiveSkill, unit.passiveSkillLevel ?? 1);
            bonusPct += primary;
        }
    } else if (!unit.passiveSkill && unit.combatRole === 'berserker' && unit.hp < unit.maxHp * 0.55) {
        bonusPct += 15;
    }

    const attrMult = isMagicCaster
        ? 1 + Math.max(0, attr.int - 10) * 0.0045
        : 1 + Math.max(0, attr.str - 10) * 0.0042 + Math.max(0, attr.agi - 10) * 0.0012;

    return Math.max(0.5, (1 + bonusPct / 100) * attrMult);
}

function getSkillPotencyMultiplier(caster: CombatUnitState): number {
    const role = normalizeCombatRole(caster.combatRole);
    const attr = caster.resolvedAttributes;
    const isMagicCaster = role === 'mage' || role === 'healer';
    let mult = isMagicCaster
        ? 1 + Math.max(0, attr.int - 10) * 0.0055
        : 1 + Math.max(0, attr.int - 10) * 0.003 + Math.max(0, attr.str - 10) * 0.0025;
    if (caster.passiveSkill?.id === 'passive-kael-resonance') {
        const { secondary } = getPassiveScaledValue(caster.passiveSkill, caster.passiveSkillLevel ?? 1);
        mult *= 1 + secondary / 100;
    }
    return mult;
}

function getHealMultiplier(state: CombatState, caster: CombatUnitState, target: CombatUnitState): number {
    const attr = caster.resolvedAttributes;
    const allies = state.units.filter((u) => u.alive && u.side === target.side);
    const aura = getPartyAuraBonuses(allies);
    const casterScale = 1 + Math.max(0, attr.int - 10) * 0.0055 + Math.max(0, attr.wis - 10) * 0.0045;
    const targetAuraScale = 1 + aura.healPct / 100;
    return casterScale * targetAuraScale;
}

function getDefMultiplier(unit: CombatUnitState): number {
    let deltaPct = 0;
    for (const s of unit.statuses) {
        if (s.kind === 'defUp') deltaPct += s.value;
        if (s.kind === 'defDown') deltaPct -= s.value;
    }
    if (unit.marsEnergyStacks > 0) {
        deltaPct += unit.marsEnergyStacks * 3;
    }
    return Math.max(0.3, 1 + deltaPct / 100);
}

function getIncomingDamageMultiplier(
    state: CombatState,
    attacker: CombatUnitState | null,
    target: CombatUnitState,
    isCrit: boolean
): number {
    let mult = 1;
    const targetRole = normalizeCombatRole(target.combatRole);
    if (targetRole === 'tank') {
        mult *= 0.86;
    }
    if (target.passiveSkill?.id === 'passive-leo-guardian') {
        const lvOffset = Math.max(0, (target.passiveSkillLevel ?? 1) - 1);
        const reduction = clamp(8 + lvOffset * 1.5, 8, 25);
        mult *= 1 - reduction / 100;
    }
    const targetAllies = state.units.filter((u) => u.alive && u.side === target.side);
    const aura = getPartyAuraBonuses(targetAllies);
    if (aura.dmgReductionPct > 0) {
        mult *= 1 - aura.dmgReductionPct / 100;
    }
    if (isCrit) {
        const critMitigation = clamp(Math.max(0, target.resolvedAttributes.wis - 10) * 0.004, 0, 0.25);
        mult *= 1 - critMitigation;
    }
    if (attacker && attacker.passiveSkill?.id === 'passive-aria-valkyrie' && target.isBoss) {
        const { secondary } = getPassiveScaledValue(attacker.passiveSkill, attacker.passiveSkillLevel ?? 1);
        mult *= 1 + secondary / 100;
    }
    return Math.max(0.35, mult);
}

function computeHitAndCrit(
    state: CombatState,
    attacker: CombatUnitState,
    target: CombatUnitState,
    isSkill: boolean,
    skillCritBonus = 0
): { hit: boolean; isCrit: boolean; critMult: number } {
    const aAttr = attacker.resolvedAttributes;
    const tAttr = target.resolvedAttributes;
    const targetRole = normalizeCombatRole(target.combatRole);

    let passiveAccBonus = 0;
    let passiveCritBonus = 0;
    if (attacker.passiveSkill?.id === 'passive-rina-hawkeye') {
        const { primary, secondary } = getPassiveScaledValue(
            attacker.passiveSkill,
            attacker.passiveSkillLevel ?? 1
        );
        passiveAccBonus += primary;
        passiveCritBonus += secondary;
    }

    const accuracy = 90 + Math.max(0, aAttr.agi - 10) * 0.4 + Math.max(0, aAttr.wis - 10) * 0.15 + passiveAccBonus;
    const evasion = clamp(
        3 + Math.max(0, tAttr.agi - 10) * 0.44 + (targetRole === 'ranger' ? 4 : 0),
        2,
        38
    );
    const hitChancePct = clamp(accuracy - evasion + (isSkill ? 6 : 0), 55, 98);
    const hit = state.rng() * 100 < hitChancePct;
    if (!hit) {
        return { hit: false, isCrit: false, critMult: 1 };
    }

    const critChancePct = clamp(
        (attacker.critPct ?? 8) + Math.max(0, aAttr.agi - 10) * 0.35 + passiveCritBonus + skillCritBonus,
        4,
        68
    );
    const isCrit = state.rng() * 100 < critChancePct;
    const critMult = isCrit
        ? 1.45 + clamp(Math.max(0, aAttr.agi - 10) * 0.006 + Math.max(0, aAttr.wis - 10) * 0.003, 0, 0.55)
        : 1;
    return { hit: true, isCrit, critMult };
}

function getEffectiveDefense(attacker: CombatUnitState | null, target: CombatUnitState, isCrit: boolean): number {
    let baseDef = Math.max(0, target.def * getDefMultiplier(target));
    if (attacker) {
        const role = normalizeCombatRole(attacker.combatRole);
        const isMagic = role === 'mage' || role === 'healer';
        let pen = isMagic ? 0.12 : clamp(Math.max(0, attacker.resolvedAttributes.str - 10) * 0.004, 0, 0.45);
        if (isCrit && attacker.passiveSkill?.id === 'passive-rina-hawkeye') {
            const lvOffset = Math.max(0, (attacker.passiveSkillLevel ?? 1) - 1);
            pen = Math.min(0.7, pen + 0.15 + lvOffset * 0.015);
        }
        baseDef *= 1 - pen;
    }
    return Math.max(0, baseDef);
}

function snapshotFrame(state: CombatState, effects: CombatVfxEvent[]): CombatFrame {
    const visibleUnits = state.units.filter(
        (u) =>
            (u.side === 'ally' && (!u.isSummon || u.alive)) ||
            Math.max(1, Math.round(u.wave ?? 1)) === state.currentWave
    );
    const units: CombatFrameUnit[] = visibleUnits.map((u) => {
        const uniqueStatuses: CombatStatusKind[] = [];
        for (const s of u.statuses) {
            if (s.remainingMs > 0 && !uniqueStatuses.includes(s.kind)) {
                uniqueStatuses.push(s.kind);
            }
        }
        return {
            unitId: u.unitId,
            side: u.side,
            code: u.code,
            name: u.name,
            emoji: u.emoji,
            combatRole: normalizeCombatRole(u.combatRole),
            level: Math.max(1, Math.round(u.level || 1)),
            isBoss: Boolean(u.isBoss),
            ...(u.isSummon ? { isSummon: true } : {}),
            ...(u.chessPiece ? { chessPiece: u.chessPiece } : {}),
            ...(typeof u.summonUpgradeStack === 'number' && u.summonUpgradeStack > 0
                ? { summonUpgradeStack: u.summonUpgradeStack }
                : {}),
            x: Math.round(u.x * 10) / 10,
            y: Math.round(u.y * 10) / 10,
            hp: u.hp,
            maxHp: u.maxHp,
            shield: getShieldAmount(u),
            facing: u.facing,
            alive: u.alive,
            action: u.alive ? u.action : 'dead',
            activeSkillName: u.activeSkillName,
            statuses: uniqueStatuses,
        };
    });
    const aliveArenaEnemies = state.units.filter((u) => u.side === 'enemy' && u.alive).length;
    const remainingEnemies = aliveArenaEnemies + state.pendingEnemies.length;
    return {
        tick: state.tick,
        timeMs: state.timeMs,
        wave: state.currentWave,
        totalWaves: state.totalWaves,
        remainingEnemies,
        totalEnemies: state.totalEnemyCount,
        units,
        effects,
    };
}

function applyDamageToUnit(
    state: CombatState,
    attacker: CombatUnitState | null,
    target: CombatUnitState,
    rawAmount: number,
    effects: CombatVfxEvent[],
    isCrit: boolean,
    label?: string
): number {
    if (!target.alive) return 0;
    const mitigatedAmount = Math.max(
        1,
        Math.round(rawAmount * getIncomingDamageMultiplier(state, attacker, target, isCrit))
    );
    let remaining = mitigatedAmount;

    for (let i = target.statuses.length - 1; i >= 0 && remaining > 0; i -= 1) {
        const st = target.statuses[i];
        if (st.kind === 'shield' && st.value > 0) {
            const absorbed = Math.min(st.value, remaining);
            st.value -= absorbed;
            remaining -= absorbed;
            if (st.value <= 0) {
                target.statuses.splice(i, 1);
            }
        }
    }

    const hpLost = Math.min(target.hp, remaining);
    target.hp = Math.max(0, target.hp - remaining);

    if (attacker) {
        attacker.damageDealt += mitigatedAmount;
        if (
            attacker.alive &&
            attacker.passiveSkill?.trigger === 'below_hp_pct' &&
            attacker.passiveSkill.id !== 'passive-leo-guardian'
        ) {
            const threshold = (attacker.passiveSkill.thresholdPct ?? 60) / 100;
            if (attacker.hp <= attacker.maxHp * threshold && (attacker.passiveSkill.secondaryBasePct ?? 0) > 0) {
                const { secondary } = getPassiveScaledValue(
                    attacker.passiveSkill,
                    attacker.passiveSkillLevel ?? 1
                );
                const steal = Math.max(1, Math.round((mitigatedAmount * secondary) / 100));
                const prev = attacker.hp;
                attacker.hp = Math.min(attacker.maxHp, attacker.hp + steal);
                attacker.healingDone += attacker.hp - prev;
            }
        }
    }

    effects.push({
        kind: 'hit',
        fromX: attacker ? attacker.x : target.x,
        fromY: attacker ? attacker.y : target.y,
        toX: target.x,
        toY: target.y,
        color: isCrit ? '#facc15' : '#ef4444',
        value: mitigatedAmount,
        isCrit,
        label,
    });

    if (target.hp <= 0) {
        target.alive = false;
        target.action = 'dead';
        target.statuses = [];
        target.tauntRemainingMs = 0;
        target.tauntedByUnitId = null;
        if (attacker) {
            attacker.kills += 1;
        }
        state.events.push({
            tick: state.tick,
            elapsedMs: state.timeMs,
            type: 'death',
            sourceId: attacker ? attacker.unitId : target.unitId,
            targetIds: [target.unitId],
            x: target.x,
            y: target.y,
            message: `💀 ${target.name}이(가) 쓰러졌습니다!`,
        });
    }

    return hpLost;
}

function applyHealToUnit(
    attacker: CombatUnitState,
    target: CombatUnitState,
    healAmount: number,
    effects: CombatVfxEvent[]
): number {
    if (!target.alive) return 0;
    const safeHeal = Math.max(1, Math.round(healAmount));
    const prevHp = target.hp;
    target.hp = Math.min(target.maxHp, target.hp + safeHeal);
    const actual = target.hp - prevHp;
    attacker.healingDone += safeHeal;
    effects.push({
        kind: 'heal',
        fromX: attacker.x,
        fromY: attacker.y,
        toX: target.x,
        toY: target.y,
        color: '#22c55e',
        value: safeHeal,
        isHeal: true,
    });
    return actual;
}

function selectPrimaryEnemy(
    unit: CombatUnitState,
    enemies: CombatUnitState[],
    allies: CombatUnitState[]
): CombatUnitState | null {
    if (enemies.length === 0) return null;

    if (unit.tauntRemainingMs > 0 && unit.tauntedByUnitId) {
        const taunter = enemies.find((e) => e.unitId === unit.tauntedByUnitId);
        if (taunter) return taunter;
    }

    const role = normalizeCombatRole(unit.combatRole);

    if (role === 'tank') {
        const nonTankAllies = allies.filter((a) => normalizeCombatRole(a.combatRole) !== 'tank');
        let best = enemies[0];
        let bestScore = Number.NEGATIVE_INFINITY;
        for (const e of enemies) {
            const distToTank = distance(unit.x, unit.y, e.x, e.y);
            let minNonTankDist = Number.POSITIVE_INFINITY;
            for (const na of nonTankAllies) {
                const d = distance(e.x, e.y, na.x, na.y);
                if (d < minNonTankDist) minNonTankDist = d;
            }
            const threatBonus = minNonTankDist < distToTank ? 360 : 0;
            const score = e.atk * 1.4 + (e.isBoss ? 350 : 0) + threatBonus - distToTank * 0.55;
            if (score > bestScore) {
                best = e;
                bestScore = score;
            }
        }
        return best;
    }

    if (role === 'ranger') {
        let best = enemies[0];
        let bestScore = Number.NEGATIVE_INFINITY;
        for (const e of enemies) {
            const d = distance(unit.x, unit.y, e.x, e.y);
            const missingRatio = 1 - e.hp / Math.max(1, e.maxHp);
            const rangedBonus = normalizeCombatRole(e.combatRole) === 'enemy-ranged' || normalizeCombatRole(e.combatRole) === 'ranger' || normalizeCombatRole(e.combatRole) === 'mage' ? 350 : 0;
            const score = missingRatio * 1400 + rangedBonus - e.def * 4 - d * 0.25;
            if (score > bestScore) {
                best = e;
                bestScore = score;
            }
        }
        return best;
    }

    if (role === 'mage') {
        const clusterRadius = Math.max(95, unit.mainSkill.aoeRadius || 135);
        let best = enemies[0];
        let bestScore = Number.NEGATIVE_INFINITY;
        for (const e of enemies) {
            let neighbors = 0;
            for (const other of enemies) {
                if (distance(e.x, e.y, other.x, other.y) <= clusterRadius) {
                    neighbors += 1;
                }
            }
            const d = distance(unit.x, unit.y, e.x, e.y);
            const missingRatio = 1 - e.hp / Math.max(1, e.maxHp);
            const score = neighbors * 1000 + missingRatio * 200 - d * 0.35;
            if (score > bestScore) {
                best = e;
                bestScore = score;
            }
        }
        return best;
    }

    if (role === 'dealer') {
        let best = enemies[0];
        let bestScore = Number.NEGATIVE_INFINITY;
        for (const e of enemies) {
            const d = distance(unit.x, unit.y, e.x, e.y);
            const missingRatio = 1 - e.hp / Math.max(1, e.maxHp);
            const backlineBonus = normalizeCombatRole(e.combatRole) === 'enemy-ranged' || normalizeCombatRole(e.combatRole) === 'mage' || normalizeCombatRole(e.combatRole) === 'healer' ? 240 : 0;
            const score = e.atk * 2.0 + missingRatio * 520 + backlineBonus + (e.isBoss ? 180 : 0) - d * 0.45;
            if (score > bestScore) {
                best = e;
                bestScore = score;
            }
        }
        return best;
    }

    if (role === 'enemy-boss') {
        let best = enemies[0];
        let bestScore = Number.NEGATIVE_INFINITY;
        for (const e of enemies) {
            const d = distance(unit.x, unit.y, e.x, e.y);
            const tankPriority = normalizeCombatRole(e.combatRole) === 'tank' ? 420 : 0;
            const score = tankPriority + e.atk * 1.5 - d * 0.4;
            if (score > bestScore) {
                best = e;
                bestScore = score;
            }
        }
        return best;
    }

    if (role === 'enemy-melee' || role === 'enemy-ranged') {
        let nearestDist = Number.POSITIVE_INFINITY;
        for (const e of enemies) {
            const d = distance(unit.x, unit.y, e.x, e.y);
            if (d < nearestDist) nearestDist = d;
        }
        const tankBonusMargin = role === 'enemy-ranged' ? 140 : 95;
        let best = enemies[0];
        let bestScore = Number.NEGATIVE_INFINITY;
        for (const e of enemies) {
            const d = distance(unit.x, unit.y, e.x, e.y);
            const isFrontTank = normalizeCombatRole(e.combatRole) === 'tank' && d <= nearestDist + tankBonusMargin;
            const score = (isFrontTank ? 850 : 0) - d;
            if (score > bestScore) {
                best = e;
                bestScore = score;
            }
        }
        return best;
    }

    let nearest = enemies[0];
    let nearestDist = distance(unit.x, unit.y, nearest.x, nearest.y);
    for (let i = 1; i < enemies.length; i += 1) {
        const e = enemies[i];
        const d = distance(unit.x, unit.y, e.x, e.y);
        if (d < nearestDist) {
            nearest = e;
            nearestDist = d;
        }
    }
    return nearest;
}

function hasHarmfulDebuff(unit: CombatUnitState): boolean {
    return unit.statuses.some(
        (s) =>
            s.remainingMs > 0 &&
            (s.kind === 'burn' || s.kind === 'solar_burn' || s.kind === 'defDown' || s.kind === 'stun')
    );
}

function selectLowestHpAlly(allies: CombatUnitState[]): CombatUnitState | null {
    if (allies.length === 0) return null;
    let lowest = allies[0];
    let lowestScore = lowest.hp / Math.max(1, lowest.maxHp);
    if (normalizeCombatRole(lowest.combatRole) === 'tank' && lowestScore < 0.5) {
        lowestScore -= 0.08;
    }
    if (hasHarmfulDebuff(lowest)) {
        lowestScore -= 0.04;
    }
    for (let i = 1; i < allies.length; i += 1) {
        const a = allies[i];
        let ratio = a.hp / Math.max(1, a.maxHp);
        if (normalizeCombatRole(a.combatRole) === 'tank' && ratio < 0.5) {
            ratio -= 0.08;
        }
        if (hasHarmfulDebuff(a)) {
            ratio -= 0.04;
        }
        if (ratio < lowestScore) {
            lowest = a;
            lowestScore = ratio;
        }
    }
    return lowest;
}

function getPriorityHealScore(unit: CombatUnitState): number {
    const ratio = unit.hp / Math.max(1, unit.maxHp);
    const isTank = normalizeCombatRole(unit.combatRole) === 'tank';
    const hasDebuff = hasHarmfulDebuff(unit);
    return ratio - (isTank && ratio < 0.5 ? 0.12 : 0) - (hasDebuff ? 0.28 : 0);
}

function selectPriorityHealTarget(
    allies: CombatUnitState[],
    threshold: number
): CombatUnitState | null {
    const qualifying = allies.filter(
        (a) => a.alive && (a.hp / Math.max(1, a.maxHp) < threshold || hasHarmfulDebuff(a))
    );
    if (qualifying.length === 0) return null;

    let best = qualifying[0];
    let bestScore = getPriorityHealScore(best);
    for (let i = 1; i < qualifying.length; i += 1) {
        const candidate = qualifying[i];
        const score = getPriorityHealScore(candidate);
        if (score < bestScore) {
            best = candidate;
            bestScore = score;
        }
    }
    return best;
}

function getBasicAttackVfxKind(unit: CombatUnitState): { kind: CombatVfxKind; color: string } {
    if (unit.code === 'merc-jupiter') {
        return { kind: 'bullet', color: '#38bdf8' };
    }
    if (unit.chessPiece === 'queen' || unit.chessPiece === 'bishop') {
        return { kind: 'arrow', color: '#38bdf8' };
    }
    const role = normalizeCombatRole(unit.combatRole);
    if (role === 'ranger' || role === 'enemy-ranged') {
        return { kind: 'arrow', color: unit.side === 'ally' ? '#22c55e' : '#f59e0b' };
    }
    if (role === 'mage' || role === 'healer') {
        return { kind: 'fireball', color: role === 'healer' ? '#fde047' : '#f97316' };
    }
    return { kind: 'slash', color: unit.side === 'ally' ? '#38bdf8' : '#ef4444' };
}

function checkBelowHpPassiveTrigger(
    state: CombatState,
    u: CombatUnitState,
    effects: CombatVfxEvent[]
): void {
    if (!u.alive || !u.passiveSkill || u.passiveSkill.trigger !== 'below_hp_pct') return;
    if (u.passiveCooldownMs > 0) return;
    const threshold = clampFinite(u.passiveSkill.thresholdPct, 60, 5, 95) / 100;
    if (u.hp > u.maxHp * threshold) return;

    u.passiveCooldownMs = 10_000;
    const { primary, secondary } = getPassiveScaledValue(u.passiveSkill, u.passiveSkillLevel ?? 1);
    if (u.passiveSkill.id === 'passive-leo-guardian') {
        const shieldAmt = Math.round(u.maxHp * (primary / 100));
        addOrRefreshStatus(u, 'shield', 4000, shieldAmt);
        addOrRefreshStatus(u, 'defUp', 4000, Math.round(secondary));
        effects.push({
            kind: 'shield',
            fromX: u.x,
            fromY: u.y,
            toX: u.x,
            toY: u.y,
            color: '#60a5fa',
            radius: 34,
            label: u.passiveSkill.name,
        });
    } else {
        addOrRefreshStatus(u, 'atkUp', 4000, Math.round(primary));
        effects.push({
            kind: 'status',
            fromX: u.x,
            fromY: u.y,
            toX: u.x,
            toY: u.y,
            color: '#f97316',
            label: u.passiveSkill.name,
        });
    }

    state.events.push({
        tick: state.tick,
        elapsedMs: state.timeMs,
        type: 'status',
        sourceId: u.unitId,
        targetIds: [u.unitId],
        skillName: u.passiveSkill.name,
        x: u.x,
        y: u.y,
        message: `${u.passiveSkill.emoji} ${u.name}의 패시브 [${u.passiveSkill.name}] 발동!`,
    });
}

function executeOnAttackPassive(
    state: CombatState,
    attacker: CombatUnitState,
    target: CombatUnitState,
    wasCrit: boolean,
    effects: CombatVfxEvent[]
): void {
    if (!attacker.alive || !attacker.passiveSkill || attacker.passiveSkill.trigger !== 'on_attack') return;
    attacker.basicAttackCounter += 1;
    const p = attacker.passiveSkill;
    const { primary, secondary } = getPassiveScaledValue(p, attacker.passiveSkillLevel ?? 1);

    if (p.id === 'passive-aria-valkyrie') {
        if (attacker.basicAttackCounter % 3 === 0) {
            if (target.alive) {
                const bonusDmg = Math.max(2, Math.round(attacker.atk * getAtkMultiplier(attacker) * (primary / 100)));
                applyDamageToUnit(state, attacker, target, bonusDmg, effects, false, p.name);
            }
            addOrRefreshStatus(attacker, 'atkUp', 3000, Math.round(secondary));
            state.events.push({
                tick: state.tick,
                elapsedMs: state.timeMs,
                type: 'status',
                sourceId: attacker.unitId,
                targetIds: [target.unitId],
                skillName: p.name,
                x: attacker.x,
                y: attacker.y,
                message: `${p.emoji} ${attacker.name}의 [${p.name}] 추격 발동!`,
            });
        }
        return;
    }

    if (p.id === 'passive-rina-hawkeye') {
        if (wasCrit) {
            attacker.subSkillCooldownMs = Math.max(0, attacker.subSkillCooldownMs - 500);
        }
        if (target.alive && (wasCrit || attacker.basicAttackCounter % 2 === 0)) {
            const defDownVal = Math.round(10 + Math.max(0, (attacker.passiveSkillLevel ?? 1) - 1) * 1.5);
            const applied = applyHarmfulStatusWithResist(state, target, 'defDown', 3000, defDownVal, 100);
            if (applied) {
                effects.push({
                    kind: 'status',
                    fromX: attacker.x,
                    fromY: attacker.y,
                    toX: target.x,
                    toY: target.y,
                    color: '#22c55e',
                    label: p.name,
                });
                state.events.push({
                    tick: state.tick,
                    elapsedMs: state.timeMs,
                    type: 'status',
                    sourceId: attacker.unitId,
                    targetIds: [target.unitId],
                    skillName: p.name,
                    statusKind: 'defDown',
                    x: target.x,
                    y: target.y,
                    message: `${p.emoji} ${attacker.name}의 [${p.name}] 약점 노출!`,
                });
            }
        }
        return;
    }

    if (attacker.basicAttackCounter % 3 === 0 && target.alive) {
        const bonusDmg = Math.max(2, Math.round(attacker.atk * getAtkMultiplier(attacker) * (primary / 100)));
        applyDamageToUnit(state, attacker, target, bonusDmg, effects, false, p.name);
        state.events.push({
            tick: state.tick,
            elapsedMs: state.timeMs,
            type: 'status',
            sourceId: attacker.unitId,
            targetIds: [target.unitId],
            skillName: p.name,
            x: target.x,
            y: target.y,
            message: `${p.emoji} ${attacker.name}의 패시브 [${p.name}] 발동!`,
        });
    }
}

function executeOnSkillPassive(
    state: CombatState,
    caster: CombatUnitState,
    skill: CombatSkillSpec,
    impactedTargets: CombatUnitState[],
    effects: CombatVfxEvent[]
): void {
    if (!caster.alive || !caster.passiveSkill) return;
    const p = caster.passiveSkill;
    const isSerenaHealCleanse =
        p.id === 'passive-serena-aura' &&
        (skill.effectKind === 'heal' || skill.effectKind === 'heal_all');
    if (p.trigger !== 'on_skill' && !isSerenaHealCleanse) return;
    const { primary } = getPassiveScaledValue(p, caster.passiveSkillLevel ?? 1);
    const lvOffset = Math.max(0, (caster.passiveSkillLevel ?? 1) - 1);

    if (p.id === 'passive-kael-resonance') {
        const refundMs = 400 + lvOffset * 40;
        if (skill.slot === 'main') {
            caster.subSkillCooldownMs = Math.max(0, caster.subSkillCooldownMs - refundMs);
        } else {
            caster.mainSkillCooldownMs = Math.max(0, caster.mainSkillCooldownMs - refundMs);
        }
        const burnVal = Math.max(4, Math.round(caster.atk * (primary / 100)));
        const hitIds: string[] = [];
        for (const enemy of impactedTargets.slice(0, 2)) {
            if (!enemy.alive || enemy.side === caster.side) continue;
            if (applyHarmfulStatusWithResist(state, enemy, 'burn', 3000, burnVal, 100)) {
                hitIds.push(enemy.unitId);
            }
        }
        if (hitIds.length > 0) {
            effects.push({
                kind: 'fireball',
                fromX: caster.x,
                fromY: caster.y,
                toX: impactedTargets[0].x,
                toY: impactedTargets[0].y,
                color: '#fb923c',
                radius: 42,
                label: p.name,
            });
            state.events.push({
                tick: state.tick,
                elapsedMs: state.timeMs,
                type: 'status',
                sourceId: caster.unitId,
                targetIds: hitIds,
                skillName: p.name,
                statusKind: 'burn',
                x: caster.x,
                y: caster.y,
                message: `${p.emoji} ${caster.name}의 [${p.name}] 비전 화상 공명!`,
            });
        }
        return;
    }

    if (skill.effectKind === 'heal' || skill.effectKind === 'heal_all') {
        const cleansedIds: string[] = [];
        for (const ally of impactedTargets) {
            if (!ally.alive || ally.side !== caster.side) continue;
            const idx = ally.statuses.findIndex(
                (s) => s.kind === 'burn' || s.kind === 'solar_burn' || s.kind === 'defDown' || s.kind === 'stun'
            );
            if (idx >= 0) {
                ally.statuses.splice(idx, 1);
                cleansedIds.push(ally.unitId);
                effects.push({
                    kind: 'status',
                    fromX: caster.x,
                    fromY: caster.y,
                    toX: ally.x,
                    toY: ally.y,
                    color: '#34d399',
                    isHeal: true,
                    label: '정화!',
                });
            }
        }
        if (cleansedIds.length > 0) {
            state.events.push({
                tick: state.tick,
                elapsedMs: state.timeMs,
                type: 'status',
                sourceId: caster.unitId,
                targetIds: cleansedIds,
                skillName: p.name,
                x: caster.x,
                y: caster.y,
                message: `${p.emoji} ${caster.name}의 [${p.name}] 상태이상 정화!`,
            });
        }
        return;
    }

    addOrRefreshStatus(caster, 'atkUp', 2500, Math.round(primary));
    state.events.push({
        tick: state.tick,
        elapsedMs: state.timeMs,
        type: 'status',
        sourceId: caster.unitId,
        targetIds: [caster.unitId],
        skillName: p.name,
        x: caster.x,
        y: caster.y,
        message: `${p.emoji} ${caster.name}의 [${p.name}] 발동!`,
    });
}

function isRangedAttack(attacker: CombatUnitState | null, skill?: CombatSkillSpec): boolean {
    if (!attacker) return false;
    if (skill && skill.range >= 130) return true;
    const role = normalizeCombatRole(attacker.combatRole);
    if (role === 'enemy-ranged' || role === 'ranger' || role === 'mage' || role === 'omni') {
        return true;
    }
    return attacker.range >= 130;
}

function tryInterceptWithMarsSatellite(
    state: CombatState,
    attacker: CombatUnitState | null,
    target: CombatUnitState,
    effects: CombatVfxEvent[],
    skill?: CombatSkillSpec
): boolean {
    if (!target.alive) return false;
    if (target.passiveSkill?.id !== 'passive-jupiter-mars' && target.code !== 'merc-jupiter') {
        return false;
    }
    if (target.marsShieldCooldownMs > 0) return false;
    if (!isRangedAttack(attacker, skill)) return false;

    target.marsShieldCooldownMs = 1000;
    effects.push({
        kind: 'mars_intercept',
        fromX: attacker ? attacker.x : target.x + 80,
        fromY: attacker ? attacker.y : target.y,
        toX: target.x,
        toY: target.y,
        color: '#38bdf8',
        radius: 34,
        label: '마르스 차단!',
    });
    state.events.push({
        tick: state.tick,
        elapsedMs: state.timeMs,
        type: 'status',
        sourceId: target.unitId,
        targetIds: attacker ? [attacker.unitId] : [],
        skillName: '아공간 마르스',
        x: target.x,
        y: target.y,
        message: `🛰️ ${target.name}의 [아공간 마르스] 방어 위성이 원거리 공격을 차단했습니다!`,
    });
    return true;
}

const JUPITER_CHESS_ROSTER: ReadonlyArray<{
    key: string;
    piece: CombatChessPieceKind;
    name: string;
    emoji: string;
    combatRole: CombatMercRole;
    range: number;
    moveSpeed: number;
    attackIntervalMs: number;
    offsetX: number;
    offsetY: number;
}> = [
    { key: 'king', piece: 'king', name: '오리하르콘 킹', emoji: '♔', combatRole: 'tank', range: 66, moveSpeed: 118, attackIntervalMs: 980, offsetX: 52, offsetY: 0 },
    { key: 'queen', piece: 'queen', name: '오리하르콘 퀸', emoji: '♕', combatRole: 'mage', range: 210, moveSpeed: 120, attackIntervalMs: 920, offsetX: 24, offsetY: -44 },
    { key: 'bishop', piece: 'bishop', name: '오리하르콘 비숍', emoji: '♗', combatRole: 'ranger', range: 220, moveSpeed: 118, attackIntervalMs: 960, offsetX: 24, offsetY: 44 },
    { key: 'rook', piece: 'rook', name: '오리하르콘 캐슬', emoji: '♖', combatRole: 'tank', range: 64, moveSpeed: 108, attackIntervalMs: 1020, offsetX: 66, offsetY: -36 },
    { key: 'knight', piece: 'knight', name: '오리하르콘 나이트', emoji: '♘', combatRole: 'dealer', range: 70, moveSpeed: 142, attackIntervalMs: 840, offsetX: 66, offsetY: 36 },
    { key: 'pawn-1', piece: 'pawn', name: '오리하르콘 폰 A', emoji: '♙', combatRole: 'dealer', range: 58, moveSpeed: 124, attackIntervalMs: 940, offsetX: 88, offsetY: -22 },
    { key: 'pawn-2', piece: 'pawn', name: '오리하르콘 폰 B', emoji: '♙', combatRole: 'dealer', range: 58, moveSpeed: 124, attackIntervalMs: 940, offsetX: 88, offsetY: 22 },
];

function executeJupiterChessSummon(
    state: CombatState,
    caster: CombatUnitState,
    skill: CombatSkillSpec,
    effects: CombatVfxEvent[]
): void {
    const forwardDir = caster.side === 'ally' ? 1 : -1;
    const halfHp = Math.max(20, Math.round(caster.maxHp * 0.5));
    const halfAtk = Math.max(5, Math.round(caster.atk * getAtkMultiplier(caster) * 0.5));
    const halfDef = Math.max(1, Math.round(caster.def * getDefMultiplier(caster) * 0.5));

    let summonedCount = 0;
    let upgradedCount = 0;
    const impactedIds: string[] = [];

    for (const slot of JUPITER_CHESS_ROSTER) {
        const existing = state.units.find(
            (u) =>
                u.isSummon &&
                u.summonerUnitId === caster.unitId &&
                u.summonSlotKey === slot.key &&
                u.alive
        );
        if (existing) {
            const healed = Math.max(0, existing.maxHp - existing.hp);
            existing.hp = existing.maxHp;
            if (healed > 0) {
                caster.healingDone += healed;
            }
            const nextStack = Math.min(5, (existing.summonUpgradeStack ?? 0) + 1);
            existing.summonUpgradeStack = nextStack;
            const baseAtk = existing.baseSummonAtk ?? halfAtk;
            existing.atk = Math.max(1, Math.round(baseAtk * (1 + nextStack * 0.30)));
            upgradedCount += 1;
            impactedIds.push(existing.unitId);
            effects.push({
                kind: 'summon_chess',
                fromX: caster.x,
                fromY: caster.y,
                toX: existing.x,
                toY: existing.y,
                color: '#fbbf24',
                radius: 26,
                label: `⬆️ 강화 +${nextStack}`,
            });
            continue;
        }

        const spawnX = clamp(caster.x + slot.offsetX * forwardDir, ARENA_BOUNDS.minX, ARENA_BOUNDS.maxX);
        const spawnY = clamp(caster.y + slot.offsetY, ARENA_BOUNDS.minY, ARENA_BOUNDS.maxY);
        const unitId = `${caster.unitId}-chess-${slot.key}-t${state.tick}`;
        const pieceMainSkill: CombatSkillSpec = {
            id: `skill-chess-${slot.piece}-strike`,
            name: `${slot.name} 일격`,
            emoji: slot.emoji,
            slot: 'main',
            effectKind: 'damage',
            targetScope: 'enemy_single',
            cooldownMs: 7500,
            powerPct: 145,
            perLevelPct: 0,
            range: slot.range + 20,
            aoeRadius: 0,
            description: '오리하르콘 체스말의 정교한 협공 일격입니다.',
        };
        const pieceSubSkill: CombatSkillSpec = {
            id: `skill-chess-${slot.piece}-guard`,
            name: '오리하르콘 결계',
            emoji: '🛡️',
            slot: 'sub',
            effectKind: 'shield',
            targetScope: 'self',
            cooldownMs: 8500,
            powerPct: 100,
            perLevelPct: 0,
            range: 80,
            aoeRadius: 0,
            description: '체스말 표면에 오리하르콘 보호막을 두릅니다.',
            statusEffect: { kind: 'shield', durationMs: 3000, value: 18 },
        };

        const summonUnit: CombatUnitState = {
            unitId,
            side: caster.side,
            code: `summon-chess-${slot.piece}`,
            name: slot.name,
            emoji: slot.emoji,
            combatRole: slot.combatRole,
            level: caster.level,
            maxHp: halfHp,
            atk: halfAtk,
            def: halfDef,
            moveSpeed: slot.moveSpeed,
            attackIntervalMs: slot.attackIntervalMs,
            range: slot.range,
            critPct: Math.max(10, Math.round((caster.critPct ?? 14) * 0.7)),
            isBoss: false,
            isSummon: true,
            summonerUnitId: caster.unitId,
            chessPiece: slot.piece,
            summonSlotKey: slot.key,
            baseSummonAtk: halfAtk,
            summonUpgradeStack: 0,
            mainSkill: pieceMainSkill,
            subSkill: pieceSubSkill,
            mainSkillLevel: 1,
            subSkillLevel: 1,
            passiveSkillLevel: 1,
            spawnIndex: state.nextSpawnIndex,
            x: spawnX,
            y: spawnY,
            facing: caster.facing,
            hp: halfHp,
            alive: true,
            attackCooldownMs: 200,
            mainSkillCooldownMs: 2800,
            subSkillCooldownMs: 3600,
            periodicTimerMs: 0,
            auraTimerMs: 0,
            solarFlameTimerMs: 0,
            marsShieldCooldownMs: 0,
            marsEnergyTimerMs: 0,
            marsEnergyStacks: 0,
            passiveCooldownMs: 0,
            tauntRemainingMs: 0,
            tauntedByUnitId: null,
            basicAttackCounter: 0,
            resolvedAttributes: {
                str: Math.max(10, Math.round(caster.resolvedAttributes.str * 0.5)),
                agi: Math.max(10, Math.round(caster.resolvedAttributes.agi * 0.5)),
                int: Math.max(10, Math.round(caster.resolvedAttributes.int * 0.5)),
                wis: Math.max(10, Math.round(caster.resolvedAttributes.wis * 0.5)),
            },
            statuses: [],
            damageDealt: 0,
            healingDone: 0,
            kills: 0,
            action: 'idle',
        };
        state.nextSpawnIndex += 1;
        state.units.push(summonUnit);
        summonedCount += 1;
        impactedIds.push(unitId);
        effects.push({
            kind: 'summon_chess',
            fromX: caster.x,
            fromY: caster.y,
            toX: spawnX,
            toY: spawnY,
            color: '#38bdf8',
            radius: 26,
            label: slot.emoji,
        });
    }

    state.events.push({
        tick: state.tick,
        elapsedMs: state.timeMs,
        type: 'skill',
        sourceId: caster.unitId,
        targetIds: impactedIds,
        skillSlot: skill.slot,
        skillName: skill.name,
        x: caster.x,
        y: caster.y,
        message: `${skill.emoji} ${caster.name}의 [${skill.name}]! (신규 소환 ${summonedCount}기 · 생존 유지 풀회복/강화 ${upgradedCount}기)`,
    });
}

function executeSkill(
    state: CombatState,
    caster: CombatUnitState,
    skill: CombatSkillSpec,
    skillLevel: number,
    primaryEnemy: CombatUnitState,
    allies: CombatUnitState[],
    enemies: CombatUnitState[],
    effects: CombatVfxEvent[]
): boolean {
    const atkMult = getAtkMultiplier(caster);
    const lvOffset = Math.max(0, clampFinite(skillLevel, 1, 1, 10) - 1);
    const effectivePowerPct = skill.powerPct + lvOffset * skill.perLevelPct;
    const wisHealThreshold = clamp(
        0.72 + Math.max(0, caster.resolvedAttributes.wis - 10) * 0.0035,
        0.72,
        0.95
    );

    let effectiveScope = skill.targetScope;
    let effectiveEffect = skill.effectKind;
    let targetForCast: CombatUnitState = primaryEnemy;

    if (skill.id === 'skill-serena-mend' && effectiveScope === 'ally_lowest') {
        const healTarget = selectPriorityHealTarget(allies, Math.max(0.88, wisHealThreshold));
        if (healTarget) {
            targetForCast = healTarget;
        } else {
            effectiveScope = 'enemy_single';
            effectiveEffect = 'damage';
            targetForCast = primaryEnemy;
        }
    } else if (effectiveScope === 'ally_lowest') {
        targetForCast = selectPriorityHealTarget(allies, 1.01) ?? selectLowestHpAlly(allies) ?? caster;
    } else if (effectiveScope === 'ally_all' || effectiveScope === 'self') {
        targetForCast = caster;
    }

    if (
        effectiveScope !== 'ally_all' &&
        effectiveScope !== 'self' &&
        effectiveScope !== 'enemy_all' &&
        distance(caster.x, caster.y, targetForCast.x, targetForCast.y) > skill.range
    ) {
        return false;
    }

    caster.facing = targetForCast.x >= caster.x ? 1 : -1;
    caster.action = skill.slot === 'main' ? 'skill_main' : 'skill_sub';
    caster.activeSkillName = skill.name;

    const effectiveCd = getEffectiveSkillCooldownMs(caster, skill.cooldownMs);
    if (skill.slot === 'main') {
        caster.mainSkillCooldownMs = effectiveCd;
    } else {
        caster.subSkillCooldownMs = effectiveCd;
    }

    const impactedIds: string[] = [];
    let totalAmount = 0;

    if (effectiveEffect === 'summon' || skill.id === 'skill-jupiter-chess-summon') {
        executeJupiterChessSummon(state, caster, skill, effects);
        executeOnSkillPassive(state, caster, skill, allies, effects);
        return true;
    }

    if (effectiveEffect === 'heal' || effectiveEffect === 'heal_all') {
        const targets = effectiveScope === 'ally_all' ? allies : [targetForCast];
        const baseHeal =
            caster.atk * atkMult * (effectivePowerPct / 100) * (0.95 + state.rng() * 0.1);
        for (const t of targets) {
            const scaledHeal = baseHeal * getHealMultiplier(state, caster, t);
            const healed = applyHealToUnit(caster, t, scaledHeal, effects);
            totalAmount += Math.max(healed, Math.round(scaledHeal));
            impactedIds.push(t.unitId);
            if (skill.statusEffect) {
                const scaledVal =
                    skill.statusEffect.kind === 'regen'
                        ? Math.round(caster.atk * ((28 + lvOffset * 4) / 100) * getHealMultiplier(state, caster, t))
                        : skill.statusEffect.value + lvOffset * 2;
                addOrRefreshStatus(t, skill.statusEffect.kind, skill.statusEffect.durationMs, scaledVal);
            }
            if (skill.secondaryStatusEffect) {
                addOrRefreshStatus(
                    t,
                    skill.secondaryStatusEffect.kind,
                    skill.secondaryStatusEffect.durationMs,
                    skill.secondaryStatusEffect.value + lvOffset * 2
                );
            }
        }
        state.events.push({
            tick: state.tick,
            elapsedMs: state.timeMs,
            type: 'heal',
            sourceId: caster.unitId,
            targetIds: impactedIds,
            skillSlot: skill.slot,
            skillName: skill.name,
            amount: totalAmount,
            x: caster.x,
            y: caster.y,
            message: `${skill.emoji} ${caster.name}의 [${skill.name}] 발동! (회복 ${totalAmount})`,
        });
        executeOnSkillPassive(state, caster, skill, targets, effects);
        return true;
    }

    if (effectiveEffect === 'buff' || effectiveEffect === 'shield') {
        const targets = effectiveScope === 'ally_all' ? allies : [caster];
        const intScale = 1 + Math.max(0, caster.resolvedAttributes.int - 10) * 0.006;
        for (const t of targets) {
            impactedIds.push(t.unitId);
            if (skill.statusEffect) {
                const val =
                    skill.statusEffect.kind === 'shield'
                        ? Math.round(caster.maxHp * ((skill.statusEffect.value + lvOffset * 2) / 100) * intScale)
                        : Math.round((skill.statusEffect.value + lvOffset * 2) * intScale);
                addOrRefreshStatus(t, skill.statusEffect.kind, skill.statusEffect.durationMs, val);
            }
            effects.push({
                kind: 'shield',
                fromX: caster.x,
                fromY: caster.y,
                toX: t.x,
                toY: t.y,
                color: '#38bdf8',
                radius: 30,
                label: skill.name,
            });
        }
        state.events.push({
            tick: state.tick,
            elapsedMs: state.timeMs,
            type: 'skill',
            sourceId: caster.unitId,
            targetIds: impactedIds,
            skillSlot: skill.slot,
            skillName: skill.name,
            x: caster.x,
            y: caster.y,
            message: `${skill.emoji} ${caster.name}의 [${skill.name}] 발동!`,
        });
        executeOnSkillPassive(state, caster, skill, targets, effects);
        return true;
    }

    let hitTargets: CombatUnitState[];
    if (effectiveScope === 'enemy_all') {
        hitTargets = enemies;
    } else if (effectiveScope === 'enemy_aoe') {
        const origin = skill.range <= 145 ? caster : targetForCast;
        const radius = Math.max(50, skill.aoeRadius);
        const inRadius = enemies.filter((e) => distance(origin.x, origin.y, e.x, e.y) <= radius);
        hitTargets = inRadius.length > 0 ? inRadius : [targetForCast];
        if (skill.id === 'skill-rina-volley' && hitTargets.length > 3) {
            hitTargets = hitTargets.slice(0, 3);
        }
    } else {
        hitTargets = [targetForCast];
    }

    const vfxKind: CombatVfxKind =
        skill.id === 'skill-kain-solar-power'
            ? 'solar_wave'
            : skill.id === 'skill-kain-solar-explosion'
              ? 'solar_explosion'
              : skill.id === 'skill-jupiter-infinite-swords'
                ? 'infinite_swords'
                : skill.id.includes('meteor')
                  ? 'meteor'
                  : skill.id.includes('whirlwind')
                    ? 'whirlwind'
                    : skill.id.includes('valkyrie')
                      ? 'dash'
                      : skill.id.includes('volley') || skill.id.includes('pierce')
                        ? 'arrow'
                        : skill.id.includes('flame') || skill.id.includes('fire')
                          ? 'fireball'
                          : caster.code === 'merc-jupiter'
                            ? 'bullet'
                            : 'slash';

    const vfxOrigin =
        effectiveScope === 'enemy_all'
            ? {
                  x: hitTargets.reduce((sum, e) => sum + e.x, 0) / Math.max(1, hitTargets.length),
                  y: hitTargets.reduce((sum, e) => sum + e.y, 0) / Math.max(1, hitTargets.length),
              }
            : skill.range <= 145 && effectiveScope === 'enemy_aoe'
              ? caster
              : targetForCast;
    effects.push({
        kind: vfxKind,
        fromX: caster.x,
        fromY: caster.y,
        toX: vfxOrigin.x,
        toY: vfxOrigin.y,
        color:
            caster.side === 'ally'
                ? skill.slot === 'main'
                    ? '#f59e0b'
                    : '#38bdf8'
                : '#dc2626',
        radius: skill.aoeRadius > 0 ? skill.aoeRadius : 40,
        label: skill.name,
    });

    const critBonus = skill.critMult ?? 1;
    const skillPotency = getSkillPotencyMultiplier(caster);
    let totalDamage = 0;

    for (const enemyTarget of hitTargets) {
        if (tryInterceptWithMarsSatellite(state, caster, enemyTarget, effects, skill)) {
            continue;
        }
        const roll = computeHitAndCrit(
            state,
            caster,
            enemyTarget,
            true,
            skill.slot === 'main' ? 6 : 3
        );
        if (!roll.hit && critBonus <= 1) {
            effects.push({
                kind: 'status',
                fromX: caster.x,
                fromY: caster.y,
                toX: enemyTarget.x,
                toY: enemyTarget.y,
                color: '#94a3b8',
                label: '회피!',
            });
            state.events.push({
                tick: state.tick,
                elapsedMs: state.timeMs,
                type: 'attack',
                sourceId: caster.unitId,
                targetIds: [enemyTarget.unitId],
                skillSlot: skill.slot,
                skillName: skill.name,
                amount: 0,
                x: enemyTarget.x,
                y: enemyTarget.y,
                message: `💨 ${enemyTarget.name}이(가) [${skill.name}]을(를) 회피했습니다!`,
            });
            continue;
        }

        const effectiveIsCrit = critBonus > 1 || roll.isCrit;
        const effectiveDef = getEffectiveDefense(caster, enemyTarget, effectiveIsCrit);
        const mitigation = 100 / (100 + effectiveDef);
        const variance = 0.94 + state.rng() * 0.12;
        const critFactor = critBonus > 1 ? Math.max(critBonus, roll.critMult) : roll.critMult;
        const dmg = Math.max(
            2,
            Math.round(
                caster.atk *
                    atkMult *
                    skillPotency *
                    (effectivePowerPct / 100) *
                    mitigation *
                    variance *
                    critFactor
            )
        );
        applyDamageToUnit(state, caster, enemyTarget, dmg, effects, effectiveIsCrit, skill.name);
        totalDamage += dmg;
        impactedIds.push(enemyTarget.unitId);

        if (enemyTarget.alive && skill.statusEffect) {
            const chance = skill.statusEffect.chancePct ?? 100;
            const isHarmful =
                skill.statusEffect.kind === 'burn' ||
                skill.statusEffect.kind === 'defDown' ||
                skill.statusEffect.kind === 'stun';
            if (isHarmful) {
                if (skill.id === 'skill-jupiter-infinite-swords' && skill.statusEffect.kind === 'defDown') {
                    addOrRefreshStatus(enemyTarget, 'defDown', skill.statusEffect.durationMs, skill.statusEffect.value);
                } else {
                    const statusVal =
                        skill.statusEffect.kind === 'burn'
                            ? Math.round(caster.atk * ((30 + lvOffset * 4) / 100) * (1 + Math.max(0, caster.resolvedAttributes.int - 10) * 0.006))
                            : skill.statusEffect.value + Math.round(lvOffset * 1.5);
                    applyHarmfulStatusWithResist(
                        state,
                        enemyTarget,
                        skill.statusEffect.kind,
                        skill.statusEffect.durationMs,
                        statusVal,
                        chance
                    );
                }
            }
        }

        if (enemyTarget.alive && (skill.id === 'skill-leo-provoke' || skill.id === 'skill-leo-aegis')) {
            const tauntDur = skill.id === 'skill-leo-provoke' ? 3400 + lvOffset * 150 : 2600;
            applyTauntToTarget(state, caster, enemyTarget, tauntDur, effects);
        }
    }

    if (skill.lifestealPct && skill.lifestealPct > 0 && totalDamage > 0) {
        const healAmt = Math.round(totalDamage * ((skill.lifestealPct + lvOffset * 2) / 100));
        applyHealToUnit(caster, caster, healAmt, effects);
    }

    if (skill.id === 'skill-leo-aegis') {
        const shieldHp = Math.round(caster.maxHp * ((30 + lvOffset * 2.5) / 100));
        addOrRefreshStatus(caster, 'shield', 4000, shieldHp);
        const lowest = selectLowestHpAlly(allies.filter((a) => a.unitId !== caster.unitId));
        if (lowest) {
            addOrRefreshStatus(lowest, 'shield', 4000, shieldHp);
        }
        effects.push({
            kind: 'shield',
            fromX: caster.x,
            fromY: caster.y,
            toX: caster.x,
            toY: caster.y,
            color: '#60a5fa',
            radius: 36,
            label: '배리어',
        });
    } else if (skill.id === 'skill-leo-provoke') {
        addOrRefreshStatus(caster, 'defUp', 3500, 28 + lvOffset * 3);
    } else if (skill.id === 'skill-garr-frenzy') {
        addOrRefreshStatus(caster, 'atkUp', 3500, 24 + lvOffset * 3);
    } else if (skill.id === 'skill-aria-valkyrie') {
        const atkBonus = 18 + lvOffset * 2;
        const shieldHp = Math.round(caster.maxHp * ((8 + lvOffset * 1.0) / 100));
        for (const a of allies) {
            addOrRefreshStatus(a, 'atkUp', 4000, atkBonus);
            addOrRefreshStatus(a, 'shield', 3500, shieldHp);
        }
    } else if (
        skill.statusEffect &&
        (skill.statusEffect.kind === 'defUp' ||
            skill.statusEffect.kind === 'atkUp' ||
            skill.statusEffect.kind === 'shield')
    ) {
        const val =
            skill.statusEffect.kind === 'shield'
                ? Math.round(caster.maxHp * ((skill.statusEffect.value + lvOffset * 2) / 100))
                : skill.statusEffect.value + lvOffset * 2;
        addOrRefreshStatus(caster, skill.statusEffect.kind, skill.statusEffect.durationMs, val);
    }

    state.events.push({
        tick: state.tick,
        elapsedMs: state.timeMs,
        type: 'skill',
        sourceId: caster.unitId,
        targetIds: impactedIds,
        skillSlot: skill.slot,
        skillName: skill.name,
        amount: totalDamage,
        x: vfxOrigin.x,
        y: vfxOrigin.y,
        message: `${skill.emoji} ${caster.name}의 [${skill.name}]! (피해 ${totalDamage})`,
    });

    executeOnSkillPassive(state, caster, skill, hitTargets, effects);
    return true;
}

function getRoleSpawnAnchorX(role: CombatRole, side: 'ally' | 'enemy', roleIdx: number): number {
    const norm = normalizeCombatRole(role);
    let baseAllyX = 158;
    if (norm === 'tank' || norm === 'enemy-melee') baseAllyX = 198;
    else if (norm === 'dealer' || norm === 'enemy-boss') baseAllyX = 158;
    else if (norm === 'omni') baseAllyX = 136;
    else if (norm === 'mage' || norm === 'enemy-ranged') baseAllyX = 108;
    else if (norm === 'ranger' || norm === 'healer') baseAllyX = 76;

    const stagger = (roleIdx % 3) * 10;
    const allyX = clamp(baseAllyX - stagger, ARENA_BOUNDS.minX, ARENA_BOUNDS.maxX);
    if (side === 'ally') return allyX;
    return clamp(ARENA_WIDTH - allyX, ARENA_BOUNDS.minX, ARENA_BOUNDS.maxX);
}

function buildEnemyUnitState(
    u: CombatUnitInput,
    spawnIndex: number,
    x: number,
    y: number
): CombatUnitState {
    const resolvedAttributes = resolveUnitAttributes(u);
    const safeMaxHp = Math.max(1, Math.round(clampFinite(u.maxHp, 100, 1, STAT_MAX_HP_CAP)));
    const safeAtk = Math.max(1, Math.round(clampFinite(u.atk, 10, 1, STAT_MAX_ATK_CAP)));
    const safeDef = Math.max(0, Math.round(clampFinite(u.def, 0, 0, STAT_MAX_DEF_CAP)));
    const safeMove = clampFinite(u.moveSpeed, 95, 20, 400);
    const safeInterval = clampFinite(u.attackIntervalMs, 1100, 300, 5000);
    const safeRange = clampFinite(u.range, 60, 30, 600);
    const cdScale = getCooldownScale(resolvedAttributes.wis);

    return {
        ...u,
        wave: Math.max(1, Math.round(u.wave ?? 1)),
        maxHp: safeMaxHp,
        atk: safeAtk,
        def: safeDef,
        moveSpeed: safeMove,
        attackIntervalMs: safeInterval,
        range: safeRange,
        level: Math.max(1, Math.round(clampFinite(u.level, 1, 1, 200))),
        mainSkillLevel: Math.max(1, Math.round(clampFinite(u.mainSkillLevel, 1, 1, 10))),
        subSkillLevel: Math.max(1, Math.round(clampFinite(u.subSkillLevel, 1, 1, 10))),
        passiveSkillLevel: Math.max(1, Math.round(clampFinite(u.passiveSkillLevel, 1, 1, 10))),
        spawnIndex,
        x,
        y,
        facing: -1,
        hp: safeMaxHp,
        alive: true,
        attackCooldownMs: Math.round(safeInterval * 0.25),
        mainSkillCooldownMs: Math.round(u.mainSkill.cooldownMs * cdScale * 0.45),
        subSkillCooldownMs: Math.round(u.subSkill.cooldownMs * cdScale * 0.28),
        periodicTimerMs: 0,
        auraTimerMs: 0,
        solarFlameTimerMs: 0,
        marsShieldCooldownMs: 0,
        marsEnergyTimerMs: 0,
        marsEnergyStacks: 0,
        passiveCooldownMs: 0,
        tauntRemainingMs: 0,
        tauntedByUnitId: null,
        basicAttackCounter: 0,
        resolvedAttributes,
        statuses: [],
        damageDealt: 0,
        healingDone: 0,
        kills: 0,
        action: 'idle',
    };
}

function getEnemyFormationColumn(role: CombatRole): 'front' | 'mid' | 'back' {
    const norm = normalizeCombatRole(role);
    if (norm === 'enemy-ranged' || norm === 'ranger' || norm === 'mage' || norm === 'healer') {
        return 'back';
    }
    if (norm === 'enemy-boss') {
        return 'mid';
    }
    return 'front';
}

function spawnEnemyWave(
    units: CombatUnitState[],
    waveEnemies: CombatUnitInput[],
    startSpawnIndex: number,
    isReinforcement: boolean
): number {
    const columns: Record<'front' | 'mid' | 'back', CombatUnitInput[]> = {
        front: [],
        mid: [],
        back: [],
    };
    for (const enemy of waveEnemies) {
        columns[getEnemyFormationColumn(enemy.combatRole)].push(enemy);
    }

    const baseColX: Record<'front' | 'mid' | 'back', number> = {
        front: isReinforcement ? 648 : 548,
        mid: isReinforcement ? 690 : 620,
        back: isReinforcement ? 728 : 684,
    };

    const yMin = ARENA_BOUNDS.minY + 12;
    const ySpan = ARENA_BOUNDS.maxY - 12 - yMin;
    let spawnIndex = startSpawnIndex;

    (['front', 'mid', 'back'] as const).forEach((colKey) => {
        const list = columns[colKey];
        const count = list.length;
        list.forEach((enemy, colIdx) => {
            const y = count === 1 ? 204 : yMin + (colIdx / (count - 1)) * ySpan;
            const staggerX = ((colIdx % 3) - 1) * 14;
            const x = clamp(baseColX[colKey] + staggerX, ARENA_BOUNDS.minX, ARENA_BOUNDS.maxX);
            units.push(buildEnemyUnitState(enemy, spawnIndex, x, y));
            spawnIndex += 1;
        });
    });

    return spawnIndex;
}

export function initCombatState(input: CombatSimulationInput): CombatState {
    const rng = createSeededRng(input.seed);
    const dishPowerPct = Math.max(0, clampFinite(input.dishBuffs?.powerBonusPct, 0, 0, 500));
    const elixirPct = Math.max(0, clampFinite(input.elixirBoostPct, 0, 0, 200));
    const allyStatScale = 1 + dishPowerPct / 200 + elixirPct / 100;

    const units: CombatUnitState[] = [];
    const allyCount = Math.max(1, input.allies.length);

    const allyRoleCounts = new Map<CombatRole, number>();
    input.allies.forEach((u, idx) => {
        const resolvedAttributes = resolveUnitAttributes(u);
        const normRole = normalizeCombatRole(u.combatRole);
        const roleIdx = allyRoleCounts.get(normRole) ?? 0;
        allyRoleCounts.set(normRole, roleIdx + 1);

        let passiveHpMult = 1;
        let passiveAtkMult = 1;
        let passiveDefMult = 1;
        if (
            u.passiveSkill?.trigger === 'always' &&
            u.passiveSkill.id !== 'passive-kain-solar' &&
            u.passiveSkill.id !== 'passive-jupiter-mars'
        ) {
            const { primary } = getPassiveScaledValue(u.passiveSkill, u.passiveSkillLevel ?? 1);
            passiveHpMult += (primary * 0.6) / 100;
            passiveAtkMult += primary / 100;
            passiveDefMult += (primary * 0.5) / 100;
        }

        const safeMaxHp = Math.max(1, Math.round(clampFinite(u.maxHp, 100, 1, STAT_MAX_HP_CAP) * allyStatScale * passiveHpMult));
        const safeAtk = Math.max(1, Math.round(clampFinite(u.atk, 10, 1, STAT_MAX_ATK_CAP) * allyStatScale * passiveAtkMult));
        const safeDef = Math.max(0, Math.round(clampFinite(u.def, 0, 0, STAT_MAX_DEF_CAP) * passiveDefMult));
        const safeMove = clampFinite(u.moveSpeed, 100, 20, 400);
        const safeInterval = clampFinite(u.attackIntervalMs, 1000, 300, 5000);
        const safeRange = clampFinite(u.range, 60, 30, 600);

        const x = getRoleSpawnAnchorX(normRole, 'ally', roleIdx);
        const y = clamp(204 + (idx - (allyCount - 1) / 2) * 58, ARENA_BOUNDS.minY, ARENA_BOUNDS.maxY);
        const cdScale = getCooldownScale(resolvedAttributes.wis);

        units.push({
            ...u,
            maxHp: safeMaxHp,
            atk: safeAtk,
            def: safeDef,
            moveSpeed: safeMove,
            attackIntervalMs: safeInterval,
            range: safeRange,
            level: Math.max(1, Math.round(clampFinite(u.level, 1, 1, 200))),
            mainSkillLevel: Math.max(1, Math.round(clampFinite(u.mainSkillLevel, 1, 1, 10))),
            subSkillLevel: Math.max(1, Math.round(clampFinite(u.subSkillLevel, 1, 1, 10))),
            passiveSkillLevel: Math.max(1, Math.round(clampFinite(u.passiveSkillLevel, 1, 1, 10))),
            spawnIndex: idx,
            x,
            y,
            facing: 1,
            hp: safeMaxHp,
            alive: true,
            attackCooldownMs: Math.round(safeInterval * 0.15),
            mainSkillCooldownMs: Math.round(
                u.mainSkill.cooldownMs * cdScale * (u.mainSkill.effectKind === 'summon' ? 0.15 : 0.35)
            ),
            subSkillCooldownMs: Math.round(u.subSkill.cooldownMs * cdScale * 0.2),
            periodicTimerMs: 0,
            auraTimerMs: 0,
            solarFlameTimerMs: 0,
            marsShieldCooldownMs: 0,
            marsEnergyTimerMs: 0,
            marsEnergyStacks: 0,
            passiveCooldownMs: 0,
            tauntRemainingMs: 0,
            tauntedByUnitId: null,
            basicAttackCounter: 0,
            resolvedAttributes,
            statuses: [],
            damageDealt: 0,
            healingDone: 0,
            kills: 0,
            action: 'idle',
        });
    });

    const normalizedEnemies = input.enemies.map((u) => ({
        ...u,
        wave: Math.max(1, Math.round(u.wave ?? 1)),
    }));
    const minWave =
        normalizedEnemies.length > 0
            ? Math.min(...normalizedEnemies.map((u) => u.wave))
            : 1;
    const totalWaves =
        normalizedEnemies.length > 0
            ? Math.max(...normalizedEnemies.map((u) => u.wave))
            : 1;
    const initialWaveEnemies = normalizedEnemies.filter((u) => u.wave === minWave);
    const pendingEnemies = normalizedEnemies.filter((u) => u.wave > minWave);

    const nextSpawnIndex = spawnEnemyWave(units, initialWaveEnemies, input.allies.length, false);

    const recordFrames = input.recordFrames !== false;
    const state: CombatState = {
        mode: input.mode,
        seed: Number.isFinite(input.seed) ? input.seed : 1,
        rng,
        tick: 0,
        timeMs: 0,
        maxDurationMs: clampFinite(input.maxDurationMs, DEFAULT_MAX_DURATION_MS, 1000, 300_000),
        recordFrames,
        frameIntervalTicks: Math.max(1, Math.round(clampFinite(input.frameIntervalTicks, 1, 1, 100))),
        deathRiskPct: clampFinite(input.deathRiskPct, 25, 0, 100),
        units,
        currentWave: minWave,
        totalWaves,
        totalEnemyCount: normalizedEnemies.length,
        pendingEnemies,
        nextSpawnIndex,
        frames: [],
        events: [],
        finished: false,
        winner: null,
    };

    if (recordFrames) {
        state.frames.push(snapshotFrame(state, []));
    }

    return state;
}

export function stepCombatTick(state: CombatState, dtMs = COMBAT_TICK_MS): CombatTickResult {
    if (state.finished) {
        return {
            finished: true,
            winner: state.winner,
            tick: state.tick,
            timeMs: state.timeMs,
        };
    }

    const safeDtMs = Number.isFinite(dtMs) && dtMs > 0 ? dtMs : COMBAT_TICK_MS;
    state.tick += 1;
    state.timeMs += safeDtMs;
    const effects: CombatVfxEvent[] = [];

    for (const u of state.units) {
        if (!u.alive) continue;
        u.action = 'idle';
        u.activeSkillName = undefined;

        u.passiveCooldownMs = Math.max(0, u.passiveCooldownMs - safeDtMs);
        if (u.marsShieldCooldownMs > 0) {
            u.marsShieldCooldownMs = Math.max(0, u.marsShieldCooldownMs - safeDtMs);
        }
        if (u.tauntRemainingMs > 0) {
            u.tauntRemainingMs = Math.max(0, u.tauntRemainingMs - safeDtMs);
            if (u.tauntRemainingMs <= 0) {
                u.tauntedByUnitId = null;
            }
        }

        for (const st of u.statuses) {
            st.remainingMs -= safeDtMs;
        }

        u.periodicTimerMs += safeDtMs;
        if (u.periodicTimerMs >= 1000) {
            u.periodicTimerMs -= 1000;
            for (const st of [...u.statuses]) {
                if (!u.statuses.includes(st)) continue;
                if (st.remainingMs <= -safeDtMs) continue;
                if ((st.kind === 'burn' || st.kind === 'solar_burn') && u.alive) {
                    const burnDmg = Math.max(2, Math.round(st.value));
                    const sourceUnit =
                        st.sourceUnitId
                            ? (state.units.find((cand) => cand.unitId === st.sourceUnitId) ?? null)
                            : null;
                    const label = st.kind === 'solar_burn' ? '태양의 불꽃' : '화상';
                    applyDamageToUnit(state, sourceUnit, u, burnDmg, effects, false, label);
                    state.events.push({
                        tick: state.tick,
                        elapsedMs: state.timeMs,
                        type: 'status',
                        sourceId: sourceUnit ? sourceUnit.unitId : u.unitId,
                        targetIds: [u.unitId],
                        amount: burnDmg,
                        statusKind: st.kind,
                        x: u.x,
                        y: u.y,
                        message:
                            st.kind === 'solar_burn'
                                ? `☀️ ${u.name} 태양의 불꽃 피해 ${burnDmg}`
                                : `🔥 ${u.name} 화상 피해 ${burnDmg}`,
                    });
                } else if (st.kind === 'regen' && u.alive) {
                    const regenHeal = Math.max(2, Math.round(st.value));
                    const prev = u.hp;
                    u.hp = Math.min(u.maxHp, u.hp + regenHeal);
                    const actual = u.hp - prev;
                    if (actual > 0) {
                        effects.push({
                            kind: 'heal',
                            fromX: u.x,
                            fromY: u.y,
                            toX: u.x,
                            toY: u.y,
                            color: '#4ade80',
                            value: actual,
                            isHeal: true,
                        });
                    }
                }
            }
            if (u.alive && u.passiveSkill?.id === 'passive-kain-solar' && u.hp < u.maxHp) {
                const selfHealAmt = Math.max(1, Math.round(u.atk * 0.10));
                applyHealToUnit(u, u, selfHealAmt, effects);
            }
            if (
                u.alive &&
                (u.passiveSkill?.id === 'passive-jupiter-mars' || u.code === 'merc-jupiter') &&
                u.hp < u.maxHp
            ) {
                const marsHealAmt = Math.max(1, Math.round(u.maxHp * 0.05));
                applyHealToUnit(u, u, marsHealAmt, effects);
            }
        }

        if (
            u.alive &&
            (u.passiveSkill?.id === 'passive-jupiter-mars' || u.code === 'merc-jupiter')
        ) {
            u.marsEnergyTimerMs += safeDtMs;
            while (u.marsEnergyTimerMs >= 10_000) {
                u.marsEnergyTimerMs -= 10_000;
                if (u.marsEnergyStacks < 12) {
                    u.marsEnergyStacks += 1;
                    const boostPct = u.marsEnergyStacks * 3;
                    effects.push({
                        kind: 'status',
                        fromX: u.x,
                        fromY: u.y,
                        toX: u.x,
                        toY: u.y,
                        color: '#38bdf8',
                        radius: 32,
                        label: `⚡ 마르스 +${boostPct}%`,
                    });
                    state.events.push({
                        tick: state.tick,
                        elapsedMs: state.timeMs,
                        type: 'status',
                        sourceId: u.unitId,
                        targetIds: [u.unitId],
                        skillName: '아공간 마르스',
                        x: u.x,
                        y: u.y,
                        message: `🛰️ ${u.name}의 [아공간 마르스] 에너지 공급! 공격력·방어력 +${boostPct}%`,
                    });
                }
            }
        }

        if (u.alive && u.passiveSkill?.trigger === 'party_aura') {
            u.auraTimerMs += safeDtMs;
            if (u.auraTimerMs >= 2000) {
                u.auraTimerMs -= 2000;
                const lvOffset = Math.max(0, (u.passiveSkillLevel ?? 1) - 1);
                const regenPct = 1.5 + lvOffset * 0.25;
                const sideAllies = state.units.filter((other) => other.alive && other.side === u.side);
                for (const ally of sideAllies) {
                    const healAmt = Math.max(1, Math.round(ally.maxHp * (regenPct / 100)));
                    if (ally.hp < ally.maxHp) {
                        applyHealToUnit(u, ally, healAmt, effects);
                    }
                }
            }
        }

        u.statuses = u.statuses.filter((st) => st.remainingMs > 0);
        if (u.alive) {
            checkBelowHpPassiveTrigger(state, u, effects);
        }
    }

    // 카인 전용 10초 주기 [태양의 불꽃] 별도 페이즈 (동일 틱 순서 의존성 방지 + 저항 단축 우회)
    for (const u of state.units) {
        if (!u.alive) continue;
        if (u.mainSkill?.id !== 'skill-kain-solar-power' && u.code !== 'merc-kain') continue;
        u.solarFlameTimerMs += safeDtMs;
        while (u.solarFlameTimerMs >= 10_000) {
            u.solarFlameTimerMs -= 10_000;
            const liveEnemies = state.units.filter((other) => other.alive && other.side !== u.side);
            if (liveEnemies.length === 0) break;
            const burnTickDmg = Math.max(2, Math.round(u.atk * 0.10));
            const impactedIds: string[] = [];
            for (const enemy of liveEnemies) {
                const existing = enemy.statuses.find((s) => s.kind === 'solar_burn');
                if (existing) {
                    existing.remainingMs = 10_000;
                    existing.value = Math.max(existing.value, burnTickDmg);
                    existing.sourceUnitId = u.unitId;
                } else {
                    enemy.statuses.push({
                        kind: 'solar_burn',
                        remainingMs: 10_000,
                        value: burnTickDmg,
                        sourceUnitId: u.unitId,
                    });
                }
                impactedIds.push(enemy.unitId);
                effects.push({
                    kind: 'fireball',
                    fromX: u.x,
                    fromY: u.y,
                    toX: enemy.x,
                    toY: enemy.y,
                    color: '#f59e0b',
                    radius: 36,
                    label: '태양의 불꽃',
                });
            }
            state.events.push({
                tick: state.tick,
                elapsedMs: state.timeMs,
                type: 'status',
                sourceId: u.unitId,
                targetIds: impactedIds,
                skillName: '태양의 불꽃',
                statusKind: 'solar_burn',
                amount: burnTickDmg,
                x: u.x,
                y: u.y,
                message: `☀️ ${u.name}의 [태양의 불꽃] 발동! 적 전체 10초간 매초 ${burnTickDmg} 피해`,
            });
        }
    }

    const activeOrder = state.units
        .filter((u) => u.alive)
        .sort((a, b) => b.moveSpeed - a.moveSpeed || a.spawnIndex - b.spawnIndex);

    for (const u of activeOrder) {
        if (!u.alive) continue;

        u.attackCooldownMs = Math.max(0, u.attackCooldownMs - safeDtMs);
        u.mainSkillCooldownMs = Math.max(0, u.mainSkillCooldownMs - safeDtMs);
        u.subSkillCooldownMs = Math.max(0, u.subSkillCooldownMs - safeDtMs);

        if (u.statuses.some((st) => st.kind === 'stun')) {
            u.action = 'stunned';
            continue;
        }

        const allies = state.units.filter((other) => other.alive && other.side === u.side);
        const enemies = state.units.filter((other) => other.alive && other.side !== u.side);
        if (enemies.length === 0) break;

        const primaryEnemy = selectPrimaryEnemy(u, enemies, allies);
        if (!primaryEnemy) break;

        if (u.mainSkillCooldownMs <= 0) {
            const castMain = executeSkill(
                state,
                u,
                u.mainSkill,
                u.mainSkillLevel,
                primaryEnemy,
                allies,
                enemies,
                effects
            );
            if (castMain) continue;
        }

        if (u.subSkillCooldownMs <= 0) {
            const castSub = executeSkill(
                state,
                u,
                u.subSkill,
                u.subSkillLevel,
                primaryEnemy,
                allies,
                enemies,
                effects
            );
            if (castSub) continue;
        }

        const role = normalizeCombatRole(u.combatRole);
        const distToEnemy = distance(u.x, u.y, primaryEnemy.x, primaryEnemy.y);
        const healerWisThreshold = clamp(
            0.70 + Math.max(0, u.resolvedAttributes.wis - 10) * 0.0035,
            0.70,
            0.92
        );
        const basicHealTarget =
            role === 'healer' ? selectPriorityHealTarget(allies, healerWisThreshold) : null;
        const anyAllyNeedsHeal = Boolean(basicHealTarget);
        const healerCanAttackEnemy = role !== 'healer' || !anyAllyNeedsHeal;
        const needsBasicHeal =
            role === 'healer' &&
            basicHealTarget !== null &&
            distance(u.x, u.y, basicHealTarget.x, basicHealTarget.y) <= u.range + 10;

        if (u.attackCooldownMs <= 0 && (needsBasicHeal || (healerCanAttackEnemy && distToEnemy <= u.range))) {
            u.attackCooldownMs = getEffectiveAttackIntervalMs(u);
            u.action = 'attack';
            if (needsBasicHeal && basicHealTarget) {
                u.facing = basicHealTarget.x >= u.x ? 1 : -1;
                const baseHeal = u.atk * getAtkMultiplier(u) * 0.72 * getHealMultiplier(state, u, basicHealTarget);
                const healVal = Math.max(2, Math.round(baseHeal));
                applyHealToUnit(u, basicHealTarget, healVal, effects);
                state.events.push({
                    tick: state.tick,
                    elapsedMs: state.timeMs,
                    type: 'heal',
                    sourceId: u.unitId,
                    targetIds: [basicHealTarget.unitId],
                    amount: healVal,
                    x: basicHealTarget.x,
                    y: basicHealTarget.y,
                    message: `✨ ${u.name}의 기본 치유 (+${healVal})`,
                });
            } else {
                u.facing = primaryEnemy.x >= u.x ? 1 : -1;
                if (tryInterceptWithMarsSatellite(state, u, primaryEnemy, effects)) {
                    continue;
                }
                const roll = computeHitAndCrit(state, u, primaryEnemy, false, 0);
                const vfx = getBasicAttackVfxKind(u);
                if (!roll.hit) {
                    effects.push({
                        kind: 'status',
                        fromX: u.x,
                        fromY: u.y,
                        toX: primaryEnemy.x,
                        toY: primaryEnemy.y,
                        color: '#94a3b8',
                        label: '회피!',
                    });
                    state.events.push({
                        tick: state.tick,
                        elapsedMs: state.timeMs,
                        type: 'attack',
                        sourceId: u.unitId,
                        targetIds: [primaryEnemy.unitId],
                        amount: 0,
                        x: primaryEnemy.x,
                        y: primaryEnemy.y,
                        message: `💨 ${primaryEnemy.name}이(가) ${u.name}의 공격을 회피했습니다!`,
                    });
                } else {
                    const variance = 0.92 + state.rng() * 0.16;
                    const effectiveDef = getEffectiveDefense(u, primaryEnemy, roll.isCrit);
                    const mitigation = 100 / (100 + effectiveDef);
                    const dmg = Math.max(
                        1,
                        Math.round(u.atk * getAtkMultiplier(u) * mitigation * variance * roll.critMult)
                    );
                    effects.push({
                        kind: vfx.kind,
                        fromX: u.x,
                        fromY: u.y,
                        toX: primaryEnemy.x,
                        toY: primaryEnemy.y,
                        color: vfx.color,
                        isCrit: roll.isCrit,
                    });
                    applyDamageToUnit(state, u, primaryEnemy, dmg, effects, roll.isCrit);
                    state.events.push({
                        tick: state.tick,
                        elapsedMs: state.timeMs,
                        type: 'attack',
                        sourceId: u.unitId,
                        targetIds: [primaryEnemy.unitId],
                        amount: dmg,
                        isCrit: roll.isCrit,
                        x: primaryEnemy.x,
                        y: primaryEnemy.y,
                        message: `⚔️ ${u.name} → ${primaryEnemy.name} (${dmg}${roll.isCrit ? ' 치명타!' : ''})`,
                    });
                    executeOnAttackPassive(state, u, primaryEnemy, roll.isCrit, effects);
                }
            }
            continue;
        }

        const stepPx = u.moveSpeed * (safeDtMs / 1000);
        let moveDx = 0;
        let moveDy = 0;

        let nearestEnemy = primaryEnemy;
        let nearestEnemyDist = distToEnemy;
        for (const e of enemies) {
            const d = distance(u.x, u.y, e.x, e.y);
            if (d < nearestEnemyDist) {
                nearestEnemy = e;
                nearestEnemyDist = d;
            }
        }

        if (role === 'ranger' && nearestEnemyDist < 120) {
            const midX = (ARENA_BOUNDS.minX + ARENA_BOUNDS.maxX) / 2;
            const midY = (ARENA_BOUNDS.minY + ARENA_BOUNDS.maxY) / 2;
            const awayX = u.x - nearestEnemy.x;
            const centerBiasY = (midY - u.y) * 0.35;
            const awayY = u.y - nearestEnemy.y + centerBiasY;
            const pinnedLeft = u.x <= ARENA_BOUNDS.minX + 14 && awayX <= 0;
            const pinnedRight = u.x >= ARENA_BOUNDS.maxX - 14 && awayX >= 0;
            const pinnedTop = u.y >= ARENA_BOUNDS.maxY - 14 && awayY >= 0 && Math.abs(awayX) < 18;
            const pinnedBottom = u.y <= ARENA_BOUNDS.minY + 14 && awayY <= 0 && Math.abs(awayX) < 18;

            let moveVecX = awayX;
            let moveVecY = awayY;
            if (pinnedLeft || pinnedRight) {
                const inwardX = pinnedLeft ? 0.55 : -0.55;
                let tangentY: number;
                if (u.y >= ARENA_BOUNDS.maxY - 18) {
                    tangentY = -1;
                } else if (u.y <= ARENA_BOUNDS.minY + 18) {
                    tangentY = 1;
                } else if (Math.abs(u.y - nearestEnemy.y) >= 18) {
                    tangentY = u.y > nearestEnemy.y ? 1 : -1;
                } else {
                    tangentY = nearestEnemy.y <= midY ? 1 : -1;
                }
                moveVecX = inwardX;
                moveVecY = tangentY;
            } else if (pinnedTop || pinnedBottom) {
                const inwardY = pinnedBottom ? 0.55 : -0.55;
                const tangentX = nearestEnemy.x <= midX ? 1 : -1;
                moveVecX = tangentX;
                moveVecY = inwardY;
            }

            const len = Math.max(1, Math.hypot(moveVecX, moveVecY));
            moveDx = (moveVecX / len) * stepPx;
            moveDy = (moveVecY / len) * stepPx;
            u.facing = primaryEnemy.x >= u.x ? 1 : -1;
        } else if (role === 'mage' && nearestEnemyDist < 85) {
            const awayX = u.x - nearestEnemy.x;
            const awayY = u.y - nearestEnemy.y + (204 - u.y) * 0.25;
            const len = Math.max(1, Math.hypot(awayX, awayY));
            moveDx = (awayX / len) * stepPx;
            moveDy = (awayY / len) * stepPx;
            u.facing = primaryEnemy.x >= u.x ? 1 : -1;
        } else if (role === 'omni') {
            if (nearestEnemyDist < 65) {
                const awayX = u.x - nearestEnemy.x;
                const awayY = u.y - nearestEnemy.y + (204 - u.y) * 0.25;
                const len = Math.max(1, Math.hypot(awayX, awayY));
                moveDx = (awayX / len) * stepPx;
                moveDy = (awayY / len) * stepPx;
                u.facing = primaryEnemy.x >= u.x ? 1 : -1;
            } else {
                const desiredRange = Math.max(48, u.range - 10);
                if (distToEnemy > desiredRange) {
                    const toX = primaryEnemy.x - u.x;
                    const toY = primaryEnemy.y - u.y;
                    const len = Math.max(1, Math.hypot(toX, toY));
                    moveDx = (toX / len) * stepPx;
                    moveDy = (toY / len) * stepPx;
                    u.facing = primaryEnemy.x >= u.x ? 1 : -1;
                }
            }
        } else if (role === 'healer') {
            if (nearestEnemyDist < 125) {
                const awayX = u.x - nearestEnemy.x;
                const awayY = u.y - nearestEnemy.y + (204 - u.y) * 0.3;
                const len = Math.max(1, Math.hypot(awayX, awayY));
                moveDx = (awayX / len) * stepPx;
                moveDy = (awayY / len) * stepPx;
                u.facing = primaryEnemy.x >= u.x ? 1 : -1;
            } else {
                const otherAllies = allies.filter((a) => a.unitId !== u.unitId);
                const frontlineAvgX =
                    otherAllies.length > 0
                        ? otherAllies.reduce((sum, a) => sum + a.x, 0) / otherAllies.length
                        : u.x;
                const forwardDir = u.side === 'ally' ? 1 : -1;
                const safeAnchorX = clamp(
                    frontlineAvgX - 95 * forwardDir,
                    ARENA_BOUNDS.minX + 16,
                    ARENA_BOUNDS.maxX - 16
                );
                const healTarget = basicHealTarget ?? selectLowestHpAlly(allies) ?? u;
                const distToHealTarget = distance(u.x, u.y, healTarget.x, healTarget.y);
                const desiredX =
                    distToHealTarget > u.range - 20 ? healTarget.x - 80 * forwardDir : safeAnchorX;
                const desiredY = healTarget.y;
                const toX = desiredX - u.x;
                const toY = desiredY - u.y;
                const len = Math.hypot(toX, toY);
                if (len > 10) {
                    const ratio = Math.min(1, stepPx / len);
                    moveDx = toX * ratio;
                    moveDy = toY * ratio;
                }
                u.facing = primaryEnemy.x >= u.x ? 1 : -1;
            }
        } else if (role === 'tank') {
            const nonTankAllies = allies.filter((a) => normalizeCombatRole(a.combatRole) !== 'tank');
            let interceptX = primaryEnemy.x;
            let interceptY = primaryEnemy.y;
            if (nonTankAllies.length > 0 && distToEnemy > u.range - 8) {
                let threatened = nonTankAllies[0];
                let minD = distance(primaryEnemy.x, primaryEnemy.y, threatened.x, threatened.y);
                for (let i = 1; i < nonTankAllies.length; i += 1) {
                    const d = distance(primaryEnemy.x, primaryEnemy.y, nonTankAllies[i].x, nonTankAllies[i].y);
                    if (d < minD) {
                        minD = d;
                        threatened = nonTankAllies[i];
                    }
                }
                if (minD < distToEnemy) {
                    interceptX = (primaryEnemy.x * 2 + threatened.x) / 3;
                    interceptY = (primaryEnemy.y * 2 + threatened.y) / 3;
                }
            }
            const desiredRange = Math.max(36, u.range - 8);
            if (distToEnemy > desiredRange) {
                const toX = interceptX - u.x;
                const toY = interceptY - u.y;
                const len = Math.max(1, Math.hypot(toX, toY));
                moveDx = (toX / len) * stepPx;
                moveDy = (toY / len) * stepPx;
                u.facing = primaryEnemy.x >= u.x ? 1 : -1;
            }
        } else if (role === 'dealer') {
            const desiredRange = Math.max(36, u.range - 8);
            if (distToEnemy > desiredRange) {
                const flankOffsetY = (u.spawnIndex % 2 === 0 ? -1 : 1) * 24;
                const targetY = clamp(primaryEnemy.y + flankOffsetY, ARENA_BOUNDS.minY, ARENA_BOUNDS.maxY);
                const toX = primaryEnemy.x - u.x;
                const toY = targetY - u.y;
                const len = Math.max(1, Math.hypot(toX, toY));
                moveDx = (toX / len) * stepPx;
                moveDy = (toY / len) * stepPx;
                u.facing = primaryEnemy.x >= u.x ? 1 : -1;
            }
        } else {
            const desiredRange = Math.max(36, u.range - 8);
            if (distToEnemy > desiredRange) {
                const toX = primaryEnemy.x - u.x;
                const toY = primaryEnemy.y - u.y;
                const len = Math.max(1, Math.hypot(toX, toY));
                moveDx = (toX / len) * stepPx;
                moveDy = (toY / len) * stepPx;
                u.facing = primaryEnemy.x >= u.x ? 1 : -1;
            }
        }

        for (const ally of allies) {
            if (ally.unitId === u.unitId) continue;
            const sepDist = distance(u.x, u.y, ally.x, ally.y);
            if (sepDist > 0 && sepDist < 32) {
                const push = ((32 - sepDist) / 32) * (stepPx * 0.45);
                moveDx += ((u.x - ally.x) / sepDist) * push;
                moveDy += ((u.y - ally.y) / sepDist) * push;
            }
        }

        if (Math.abs(moveDx) > 0.05 || Math.abs(moveDy) > 0.05) {
            u.x = clamp(u.x + moveDx, ARENA_BOUNDS.minX, ARENA_BOUNDS.maxX);
            u.y = clamp(u.y + moveDy, ARENA_BOUNDS.minY, ARENA_BOUNDS.maxY);
            u.action = 'move';
        }
    }

    const aliveAllies = state.units.filter((u) => u.side === 'ally' && !u.isSummon && u.alive).length;
    const aliveEnemies = state.units.filter((u) => u.side === 'enemy' && u.alive).length;

    if (aliveAllies === 0 || state.timeMs >= state.maxDurationMs) {
        if (aliveEnemies === 0 && state.pendingEnemies.length === 0 && aliveAllies > 0) {
            state.finished = true;
            state.winner = 'ally';
        } else {
            state.finished = true;
            state.winner = 'enemy';
        }
    } else if (aliveEnemies === 0) {
        if (state.pendingEnemies.length > 0) {
            const nextWave = Math.min(
                ...state.pendingEnemies.map((e) => Math.max(1, Math.round(e.wave ?? 1)))
            );
            const waveBatch = state.pendingEnemies.filter(
                (e) => Math.max(1, Math.round(e.wave ?? 1)) === nextWave
            );
            state.pendingEnemies = state.pendingEnemies.filter(
                (e) => Math.max(1, Math.round(e.wave ?? 1)) > nextWave
            );
            state.currentWave = nextWave;
            state.nextSpawnIndex = spawnEnemyWave(
                state.units,
                waveBatch,
                state.nextSpawnIndex,
                true
            );
            state.events.push({
                tick: state.tick,
                elapsedMs: state.timeMs,
                type: 'status',
                sourceId: 'system',
                targetIds: [],
                x: ARENA_WIDTH / 2,
                y: 120,
                message: `⚔️ WAVE ${state.currentWave}/${state.totalWaves} 증원 군단 ${waveBatch.length}체 출현!`,
            });
            effects.push({
                kind: 'status',
                fromX: 660,
                fromY: 140,
                toX: 660,
                toY: 140,
                color: '#f59e0b',
                radius: 52,
                label: `WAVE ${state.currentWave}/${state.totalWaves} 증원!`,
            });
        } else {
            state.finished = true;
            state.winner = 'ally';
        }
    }

    if (state.recordFrames && (state.finished || state.tick % state.frameIntervalTicks === 0)) {
        state.frames.push(snapshotFrame(state, effects));
    }

    return {
        finished: state.finished,
        winner: state.winner,
        tick: state.tick,
        timeMs: state.timeMs,
    };
}

function buildCombatBattleLog(
    state: CombatState,
    won: boolean,
    casualties: string[],
    mvpMercCode: string | null,
    summonDamageBySummoner?: Map<string, number>
): string[] {
    const allies = state.units.filter((u) => u.side === 'ally' && !u.isSummon);
    const enemies = state.units.filter((u) => u.side === 'enemy');
    const allyNames = allies.map((u) => u.name).join(', ');
    const totalEnemyCount = state.totalEnemyCount;
    const enemyNames =
        totalEnemyCount > 4
            ? `${enemies[0]?.name ?? '적 군단'} 외 ${totalEnemyCount - 1}체 (${state.totalWaves}웨이브)`
            : [...enemies.map((u) => u.name), ...state.pendingEnemies.map((u) => u.name)].join(', ');
    const log: string[] = [];

    log.push(`⚔️ [${allyNames}] 용병대가 [${enemyNames}] 진영과 교전을 시작했습니다.`);

    const skillEvents = state.events.filter((e) => e.type === 'skill' || e.type === 'heal');
    const maxHighlights = 4;
    if (skillEvents.length > 0) {
        const stride = Math.max(1, Math.floor(skillEvents.length / maxHighlights));
        let picked = 0;
        for (let i = 0; i < skillEvents.length && picked < maxHighlights; i += stride) {
            log.push(skillEvents[i].message);
            picked += 1;
        }
    }

    const durationSec = (state.timeMs / 1000).toFixed(1);
    const mvpUnit = mvpMercCode ? allies.find((a) => a.code === mvpMercCode) : null;
    const mvpDmg = mvpUnit
        ? mvpUnit.damageDealt + (summonDamageBySummoner?.get(mvpUnit.unitId) ?? 0)
        : 0;
    if (won) {
        log.push(
            `🏆 ${durationSec}초 만에 전투 승리!${mvpUnit ? ` (MVP: ${mvpUnit.name} · 피해 ${mvpDmg.toLocaleString()})` : ''}`
        );
    } else {
        log.push(`⚠️ ${durationSec}초 교전 끝에 전열이 무너져 패배했습니다.`);
        if (casualties.length > 0) {
            const fallenNames = allies
                .filter((a) => casualties.includes(a.code))
                .map((a) => a.name)
                .join(', ');
            log.push(`💀 원정 중 전사자 발생: ${fallenNames} (부활 아이템으로만 회복 가능)`);
        } else if (state.mode === 'tower') {
            log.push(`🛡️ 베라의 탑 수호 결계로 용병들이 부상 없이 전원 회복되었습니다.`);
        }
    }

    return log;
}

export function runCombatSimulation(input: CombatSimulationInput): CombatSimulationResult {
    const state = initCombatState(input);
    while (!state.finished) {
        stepCombatTick(state, COMBAT_TICK_MS);
    }

    const won = state.winner === 'ally';
    const allies = state.units.filter((u) => u.side === 'ally' && !u.isSummon);
    const summons = state.units.filter((u) => u.side === 'ally' && u.isSummon);
    const enemies = state.units.filter((u) => u.side === 'enemy');

    const casualties: string[] = [];
    if (state.mode === 'expedition') {
        for (const ally of allies) {
            if (!ally.alive) {
                if (state.rng() * 100 < state.deathRiskPct) {
                    casualties.push(ally.code);
                }
            } else if (!won) {
                if (state.rng() * 100 < Math.round(state.deathRiskPct * 0.5)) {
                    casualties.push(ally.code);
                }
            }
        }
    }

    let mvpUnit: CombatUnitState | null = null;
    let bestScore = -1;
    let totalDamageDealt = 0;
    let totalHealingDone = 0;
    const summonDamageBySummoner = new Map<string, number>();

    for (const s of summons) {
        totalDamageDealt += s.damageDealt;
        totalHealingDone += s.healingDone;
        if (s.summonerUnitId) {
            summonDamageBySummoner.set(
                s.summonerUnitId,
                (summonDamageBySummoner.get(s.summonerUnitId) ?? 0) + s.damageDealt
            );
        }
    }

    for (const ally of allies) {
        totalDamageDealt += ally.damageDealt;
        totalHealingDone += ally.healingDone;
        const summonBonus = summonDamageBySummoner.get(ally.unitId) ?? 0;
        const score = ally.damageDealt + summonBonus + ally.healingDone;
        if (score > bestScore) {
            bestScore = score;
            mvpUnit = ally;
        }
    }

    const mvpMercCode = mvpUnit ? mvpUnit.code : null;
    const battleLog = buildCombatBattleLog(state, won, casualties, mvpMercCode, summonDamageBySummoner);

    const unitOutcomes: CombatUnitOutcome[] = [
        ...state.units
            .filter((u) => !u.isSummon)
            .map((u) => ({
                unitId: u.unitId,
                code: u.code,
                name: u.name,
                side: u.side,
                hp: u.hp,
                maxHp: u.maxHp,
                alive: u.alive,
                damageDealt: u.damageDealt + (summonDamageBySummoner.get(u.unitId) ?? 0),
                healingDone: u.healingDone,
                kills: u.kills,
            })),
        ...state.pendingEnemies.map((e) => {
            const safeMaxHp = Math.max(1, Math.round(clampFinite(e.maxHp, 100, 1, STAT_MAX_HP_CAP)));
            return {
                unitId: e.unitId,
                code: e.code,
                name: e.name,
                side: 'enemy' as const,
                hp: safeMaxHp,
                maxHp: safeMaxHp,
                alive: true,
                damageDealt: 0,
                healingDone: 0,
                kills: 0,
            };
        }),
    ];

    return {
        won,
        durationMs: state.timeMs,
        seed: state.seed,
        frames: state.frames,
        events: state.events,
        battleLog,
        casualties,
        mvpMercCode,
        totalDamageDealt,
        totalHealingDone,
        survivingAllies: allies.filter((u) => u.alive).length,
        survivingEnemies: enemies.filter((u) => u.alive).length + state.pendingEnemies.length,
        unitOutcomes,
    };
}

export function estimateExpeditionWinRate(
    params: EstimateExpeditionWinRateParams
): EstimateExpeditionWinRateResult {
    const seeds =
        Array.isArray(params.seeds) && params.seeds.length > 0
            ? params.seeds
            : [1009, 2003, 3001, 4001, 5003];
    const maxCap = Math.round(clampFinite(params.maxWinRateCap, 99, 5, 99));
    if (params.allies.length === 0 || params.enemies.length === 0) {
        return {
            winRatePct: 5,
            simulatedWinRatePct: 0,
            wins: 0,
            runs: seeds.length,
            avgDurationMs: 0,
            avgSurvivingAllies: 0,
            avgAllyHpRatio: 0,
        };
    }

    let wins = 0;
    let totalDurationMs = 0;
    let totalSurvivingAllies = 0;
    let totalAllyHpRatio = 0;
    let totalEnemyRemainingRatio = 0;

    for (const seed of seeds) {
        const res = runCombatSimulation({
            mode: 'expedition',
            seed,
            allies: params.allies,
            enemies: params.enemies,
            dishBuffs: params.dishBuffs,
            elixirBoostPct: params.elixirBoostPct,
            deathRiskPct: params.deathRiskPct ?? 0,
            recordFrames: false,
            frameIntervalTicks: 1,
        });
        if (res.won) wins += 1;
        totalDurationMs += res.durationMs;
        totalSurvivingAllies += res.survivingAllies;

        const allyOutcomes = res.unitOutcomes.filter((u) => u.side === 'ally');
        const enemyOutcomes = res.unitOutcomes.filter((u) => u.side === 'enemy');
        const allyHpSum = allyOutcomes.reduce((s, u) => s + u.hp, 0);
        const allyMaxSum = Math.max(1, allyOutcomes.reduce((s, u) => s + u.maxHp, 0));
        const enemyHpSum = enemyOutcomes.reduce((s, u) => s + u.hp, 0);
        const enemyMaxSum = Math.max(1, enemyOutcomes.reduce((s, u) => s + u.maxHp, 0));

        totalAllyHpRatio += allyHpSum / allyMaxSum;
        totalEnemyRemainingRatio += enemyHpSum / enemyMaxSum;
    }

    const runs = seeds.length;
    const simulatedWinRatePct = Math.round((wins / runs) * 100);
    const avgDurationMs = Math.round(totalDurationMs / runs);
    const avgSurvivingAllies = Math.round((totalSurvivingAllies / runs) * 100) / 100;
    const avgAllyHpRatio = Math.round((totalAllyHpRatio / runs) * 1000) / 1000;
    const avgEnemyDmgRatio = 1 - totalEnemyRemainingRatio / runs;

    const dishBonus = clampFinite(params.dishBuffs?.winRateBonusPct, 0, 0, 50) * 0.3;
    const partyBonus = clampFinite(params.partyWinBonusPct, 0, 0, 40);

    let winRatePct: number;
    if (wins === 0) {
        winRatePct = Math.round(
            clamp(5 + avgEnemyDmgRatio * 22 + partyBonus * 0.4 + dishBonus * 0.6, 5, Math.min(35, maxCap))
        );
    } else {
        winRatePct = Math.round(
            clamp((wins / runs) * 82 + avgAllyHpRatio * 14 + partyBonus + dishBonus, 10, maxCap)
        );
    }

    return {
        winRatePct,
        simulatedWinRatePct,
        wins,
        runs,
        avgDurationMs,
        avgSurvivingAllies,
        avgAllyHpRatio,
    };
}
// === SHARED DETERMINISTIC COMBAT KERNEL END ===
