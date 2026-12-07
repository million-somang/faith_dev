import crypto from 'crypto';
import {
    estimateExpeditionWinRate,
    type CombatMercAttributes,
    type CombatMercRole,
    type CombatPassiveSkillSpec,
    type CombatPassiveTrigger,
    type CombatRole,
    type CombatSkillSpec,
    type CombatUnitInput,
} from './azit-combat.engine.js';

export type AzitCropId =
    | 'crop-carrot'
    | 'crop-pepper'
    | 'crop-tomato'
    | 'crop-lettuce'
    | 'crop-potato'
    | 'crop-strawberry'
    | 'crop-blueberry'
    | 'crop-pumpkin'
    | 'crop-melon'
    | 'crop-ginseng'
    | 'crop-truffle'
    | 'crop-moonfruit';

export type AzitFertilizerId = 'fert-basic' | 'fert-rapid';

export type AzitMaterialId =
    | 'mat-slime-jelly'
    | 'mat-goblin-spice'
    | 'mat-forest-honey'
    | 'mat-wyvern-jerky'
    | 'mat-dragon-powder'
    | 'mat-merc-core'
    | 'mat-tactical-crest'
    | 'mat-vera-essence';

export type AzitRecipeId =
    | 'dish-carrot-soup'
    | 'dish-spicy-rice'
    | 'dish-tomato-stew'
    | 'dish-fresh-wrap'
    | 'dish-potato-gratin'
    | 'dish-strawberry-tart'
    | 'dish-knight-feast'
    | 'dish-dragon-elixir'
    | 'dish-blueberry-parfait'
    | 'dish-pumpkin-risotto'
    | 'dish-melon-sorbet'
    | 'dish-ginseng-tonic'
    | 'dish-truffle-steak'
    | 'dish-moon-elixir';

export type AzitChefCode = 'chef-momo' | 'chef-bulta' | 'chef-claire' | 'chef-dragon';

export type AzitFarmerCode = 'farmer-bomi' | 'farmer-dori' | 'farmer-eldin';

export type AzitFarmerRole = 'water' | 'harvest' | 'plant' | 'fertilize';

export type AzitMercCode =
    | 'merc-leo'
    | 'merc-rina'
    | 'merc-kael'
    | 'merc-serena'
    | 'merc-garr'
    | 'merc-aria'
    | 'merc-kain'
    | 'merc-jupiter';

export type AzitZoneId =
    | 'zone-slime'
    | 'zone-goblin'
    | 'zone-forest'
    | 'zone-golem'
    | 'zone-wyvern'
    | 'zone-dragon';

export type AzitZoneThemeId =
    | 'theme-slime-marsh'
    | 'theme-goblin-camp'
    | 'theme-ancient-forest'
    | 'theme-obsidian-canyon'
    | 'theme-wyvern-peak'
    | 'theme-dragon-abyss';

export type AzitItemId =
    | 'item-revival-herb'
    | 'item-phoenix-feather'
    | 'item-skill-stone'
    | 'item-skill-tome'
    | 'item-battle-elixir';

export type AzitItemCategory = 'revival' | 'skill_mat' | 'consumable';

export type AzitTowerThemeId =
    | 'tower-1-forgotten'
    | 'tower-2-spirit'
    | 'tower-3-obsidian'
    | 'tower-4-wyvern'
    | 'tower-5-abyss';

export type AzitTowerFloorType = 'normal' | 'mini_boss' | 'major_boss';

export interface AzitCropDef {
    cropId: AzitCropId;
    name: string;
    shortName: string;
    emoji: string;
    requiredAzitLevel: number;
    seedPrice: number;
    harvestYield: number;
    sellPrice: number;
    description: string;
}

export interface AzitPlotUnlockDef {
    plotIndex: number;
    unlockLevel: number;
    unlockCost: number;
}

export interface AzitFertilizerDef {
    fertilizerId: AzitFertilizerId;
    name: string;
    shortName: string;
    emoji: string;
    requiredAzitLevel: number;
    price: number;
    reductionMs: number;
    reductionHours: number;
    description: string;
}

export interface AzitSoilLevelDef {
    level: number;
    name: string;
    upgradeCost: number;
    requiredAzitLevel: number;
    guaranteedBonusYield: number;
    bonusChancePct: number;
    description: string;
}

export interface SoilHarvestYieldResult {
    baseYield: number;
    guaranteedBonus: number;
    chanceBonus: number;
    totalBonus: number;
    totalYield: number;
}

export interface AzitMaterialDef {
    materialId: AzitMaterialId;
    name: string;
    emoji: string;
    category: 'cook' | 'upgrade';
    shopPrice: number | null;
    description: string;
}

export interface AzitRecipeIngredient {
    kind: 'crop' | 'material';
    id: AzitCropId | AzitMaterialId;
    qty: number;
}

export type AzitDishQuality = 'normal' | 'special';

export interface AzitDishEffectiveBuffs {
    powerBonusPct: number;
    winRateBonusPct: number;
    rewardBonusPct: number;
    mercXpBonusPct: number;
    expeditionSpeedBonusPct: number;
    maxWinRateCap: number;
}

export interface AzitRecipeDef {
    recipeId: AzitRecipeId;
    name: string;
    emoji: string;
    tier: 1 | 2 | 3 | 4;
    cookDurationSec: number;
    sellPrice: number;
    powerBonusPct: number;
    winRateBonusPct: number;
    rewardBonusPct: number;
    mercXpBonusPct: number;
    expeditionSpeedBonusPct: number;
    azitXpReward: number;
    requiredAzitLevel: number;
    description: string;
    ingredients: AzitRecipeIngredient[];
}

export interface AzitChefDef {
    chefCode: AzitChefCode;
    name: string;
    title: string;
    emoji: string;
    hireCost: number;
    requiredAzitLevel: number;
    baseSpeedBonusPct: number;
    baseGreatChancePct: number;
    maxLevel: number;
    description: string;
}

export interface AzitFarmerDef {
    farmerCode: AzitFarmerCode;
    name: string;
    title: string;
    emoji: string;
    hireCost: number;
    requiredAzitLevel: number;
    maxLevel: number;
    description: string;
}

export interface AzitFarmerLevelStats {
    level: number;
    grade: 1 | 2 | 3 | 4;
    gradeName: string;
    roles: AzitFarmerRole[];
    workIntervalMs: number;
    waterCooldownReductionPct: number;
}

export type AzitMercCombatRole = CombatMercRole;
export type AzitMercRoleLabel = '탱커' | '딜러' | '원거리' | '마법' | '힐러';
/** @deprecated Legacy aliases retained strictly for pre-M3 compatibility */
export type AzitLegacyMercCombatRole = 'berserker' | 'allrounder';
export type AzitMercAttributes = CombatMercAttributes;
export type AzitPassiveTrigger = CombatPassiveTrigger;
export type AzitPassiveSkillSpec = CombatPassiveSkillSpec;

export interface AzitMercUpgradeMaterialReq {
    materialId: AzitMaterialId;
    name: string;
    emoji: string;
    qty: number;
}

export interface AzitMercUpgradeCost {
    materials: AzitMercUpgradeMaterialReq[];
}

export interface AzitMercStatDelta {
    hp: number;
    atk: number;
    def: number;
    moveSpeed: number;
    critPct: number;
    power: number;
    attributes: AzitMercAttributes;
}

export interface AzitMercSkillUpgradeCosts {
    main: AzitMercUpgradeCost | null;
    sub: AzitMercUpgradeCost | null;
    passive: AzitMercUpgradeCost | null;
}

export interface AzitMercBaseCombatStats {
    combatRole: AzitMercCombatRole | AzitLegacyMercCombatRole;
    hp: number;
    atk: number;
    def: number;
    moveSpeed: number;
    attackIntervalMs: number;
    range: number;
    critPct: number;
}

export interface AzitMonsterDef {
    monsterId: string;
    name: string;
    emoji: string;
    role: '탱커' | '딜러' | '원거리' | '마법' | '힐러' | '보스';
    combatRole: CombatRole;
    level: number;
    wave?: number;
    maxHp: number;
    atk: number;
    def: number;
    moveSpeed: number;
    attackIntervalMs: number;
    range: number;
    isBoss: boolean;
    mainSkill: CombatSkillSpec;
    subSkill: CombatSkillSpec;
}

export interface AzitZoneItemDropDef {
    itemId: AzitItemId;
    chancePct: number;
    minQty: number;
    maxQty: number;
}

export interface AzitItemDef {
    itemId: AzitItemId;
    name: string;
    emoji: string;
    category: AzitItemCategory;
    shopPrice: number | null;
    requiredAzitLevel: number;
    bonusMercXp?: number;
    description: string;
}

export interface AzitCraftIngredient {
    kind: 'crop' | 'material' | 'item';
    id: AzitCropId | AzitMaterialId | AzitItemId;
    qty: number;
}

export interface AzitCraftRecipeDef {
    recipeId: string;
    resultItemId: AzitItemId;
    resultQty: number;
    name: string;
    emoji: string;
    requiredAzitLevel: number;
    pointsCost: number;
    ingredients: AzitCraftIngredient[];
    description: string;
}

export interface AzitTowerThemeDef {
    themeId: AzitTowerThemeId;
    name: string;
    floorStart: number;
    floorEnd: number;
    themeColor: string;
    primaryMaterialId: AzitMaterialId;
    description: string;
}

export interface AzitTowerRewardBundle {
    veraPoints: number;
    mercXp: number;
    azitXp: number;
    materials: Partial<Record<AzitMaterialId, number>>;
    crops: Partial<Record<AzitCropId, number>>;
    items: Partial<Record<AzitItemId, number>>;
}

export interface AzitTowerFloorDef {
    floor: number;
    themeId: AzitTowerThemeId;
    themeName: string;
    floorType: AzitTowerFloorType;
    isBoss: boolean;
    name: string;
    recommendedPower: number;
    monsters: AzitMonsterDef[];
    firstClearReward: AzitTowerRewardBundle;
    repeatReward: AzitTowerRewardBundle;
}

export interface AzitTowerFloorSummary {
    floor: number;
    themeId: AzitTowerThemeId;
    themeName: string;
    floorType: AzitTowerFloorType;
    isBoss: boolean;
    name: string;
    recommendedPower: number;
    monsterLevel: number;
    bossEmoji: string;
    bossName: string;
    firstClearPoints: number;
    firstClearMercXp: number;
    repeatPoints: number;
}

export interface AzitMercenaryDef {
    mercCode: AzitMercCode;
    name: string;
    role: AzitMercRoleLabel | '만능';
    emoji: string;
    hireCost: number;
    requiredAzitLevel: number;
    basePower: number;
    partyWinBonusPct: number;
    bossRewardBonusPct: number;
    maxLevel: number;
    description: string;
    combatRole: AzitMercCombatRole;
    baseStats: AzitMercBaseCombatStats;
    baseAttributes: AzitMercAttributes;
    attributesPerLevel: AzitMercAttributes;
    attributesPerUpgrade: AzitMercAttributes;
    mainSkill: CombatSkillSpec;
    subSkill: CombatSkillSpec;
    passiveSkill: AzitPassiveSkillSpec;
    isSpecial?: boolean;
    obtainMethod?: 'hire' | 'gacha';
}

export interface AzitZoneUpgradeMaterialDropDef {
    materialId: AzitMaterialId;
    chancePct: number;
    minQty: number;
    maxQty: number;
}

export interface AzitExpeditionZoneDef {
    zoneId: AzitZoneId;
    name: string;
    monsterName: string;
    emoji: string;
    durationSec: number;
    entryCost: number;
    minDishTier: 1 | 2 | 3 | 4;
    recommendedPower: number;
    rewardPoints: number;
    rewardAzitXp: number;
    rewardMercXp: number;
    dropMaterialId: AzitMaterialId;
    dropMinQty: number;
    dropMaxQty: number;
    isBoss: boolean;
    requiredAzitLevel: number;
    description: string;
    zoneTheme: AzitZoneThemeId;
    deathRiskPct: number;
    lossMercXp: number;
    monsters: AzitMonsterDef[];
    itemDrops: AzitZoneItemDropDef[];
    upgradeMaterialDrops?: AzitZoneUpgradeMaterialDropDef[];
    cropDropPool: AzitCropId[];
    bonusMaterialId?: AzitMaterialId;
    bonusMaterialMinQty?: number;
    bonusMaterialMaxQty?: number;
}

export interface AzitLevelStep {
    level: number;
    requiredXp: number;
    title: string;
    kitchenSlots: number;
    maxChefs: number;
    maxMercs: number;
    maxPartySize: number;
    maxActiveExpeditions: number;
    gardenPlots: number;
    maxFarmers: number;
}

export const MERC_GOLD_UPGRADE_ENABLED = false;
export const MAX_MERC_LEVEL = 60;
export const MAX_MERC_UPGRADE_LEVEL = 10;
export const MAX_MERC_STAR_LEVEL = 7;
export const MAX_SKILL_LEVEL = 10;
export const MAX_TOWER_FLOOR = 200;

export const MERC_STAR_MULTIPLIERS = [1.0, 1.65, 2.65, 4.2, 6.5, 9.8, 14.5] as const;
export const MERC_STAR_ATTR_BONUS = [0, 6, 13, 21, 30, 40, 52] as const;

export function normalizeMercStarLevel(starLevel?: number): number {
    if (typeof starLevel !== 'number' || !Number.isFinite(starLevel)) return 1;
    return Math.max(1, Math.min(MAX_MERC_STAR_LEVEL, Math.floor(starLevel)));
}

export function getMercStarMultiplier(starLevel?: number): number {
    const safe = normalizeMercStarLevel(starLevel);
    return MERC_STAR_MULTIPLIERS[safe - 1] ?? 1.0;
}

export function getMercStarAttrBonus(starLevel?: number): number {
    const safe = normalizeMercStarLevel(starLevel);
    return MERC_STAR_ATTR_BONUS[safe - 1] ?? 0;
}

export function getNextMercStarMultiplier(starLevel?: number): number | null {
    const safe = normalizeMercStarLevel(starLevel);
    if (safe >= MAX_MERC_STAR_LEVEL) return null;
    return MERC_STAR_MULTIPLIERS[safe] ?? null;
}

export interface AzitGachaMaxRefundRule {
    points: number;
    materials: Array<{ materialId: AzitMaterialId; qty: number }>;
}

export const AZIT_GACHA_CONFIG = {
    singleCost: 1500,
    tenPullCost: 13500,
    pityThreshold: 30,
    specialMercCode: 'merc-kain' as AzitMercCode,
    specialMercCodes: ['merc-kain', 'merc-jupiter'] as readonly AzitMercCode[],
    specialRatePct: 8,
    regularMercCodes: [
        'merc-leo',
        'merc-rina',
        'merc-kael',
        'merc-serena',
        'merc-garr',
        'merc-aria',
    ] as readonly AzitMercCode[],
    maxStarRefund: {
        regular: {
            points: 500,
            materials: [
                { materialId: 'mat-merc-core' as AzitMaterialId, qty: 3 },
                { materialId: 'mat-tactical-crest' as AzitMaterialId, qty: 2 },
            ],
        },
        special: {
            points: 1200,
            materials: [
                { materialId: 'mat-vera-essence' as AzitMaterialId, qty: 2 },
                { materialId: 'mat-tactical-crest' as AzitMaterialId, qty: 3 },
            ],
        },
    } satisfies { regular: AzitGachaMaxRefundRule; special: AzitGachaMaxRefundRule },
} as const;

export const MAX_AZIT_LEVEL = 50;
export const STARTER_GARDEN_PLOTS = 6;
export const MAX_GARDEN_PLOTS = 16;
export const DEFAULT_FERTILIZER_ID: AzitFertilizerId = 'fert-basic';
export const MAX_FERTILIZER_PER_CROP = 4;
export const MAX_SOIL_LEVEL = 5;
export const GARDEN_WATER_COOLDOWN_MS = 8 * 60 * 60 * 1000;
export const GARDEN_HARVEST_AZIT_XP = 8;
export const MAX_FARMER_LEVEL = 20;
export const FARMER_TASK_XP = 5;
export const MIN_COOK_DURATION_SEC = 60;
export const MAX_CHEF_SPEED_BONUS_PCT = 40;
export const SPECIAL_DISH_BUFF_MULTIPLIER = 1.2;
export const SPECIAL_DISH_SELL_MULTIPLIER = 1.5;
export const DISH_TIER_MAX_WIN_RATE: Record<1 | 2 | 3 | 4, number> = {
    1: 92,
    2: 95,
    3: 97,
    4: 99,
};

export const AZIT_CROPS: AzitCropDef[] = [
    {
        cropId: 'crop-carrot',
        name: '달콤 미니당근',
        shortName: '당근',
        emoji: '🥕',
        requiredAzitLevel: 1,
        seedPrice: 0,
        harvestYield: 2,
        sellPrice: 8,
        description: '초보 농부를 위한 0P 무료 씨앗! 언제든 심어 포인트를 회복할 수 있습니다.',
    },
    {
        cropId: 'crop-pepper',
        name: '알싸한 청양고추',
        shortName: '고추',
        emoji: '🌶️',
        requiredAzitLevel: 1,
        seedPrice: 12,
        harvestYield: 2,
        sellPrice: 16,
        description: '불향 볶음밥의 핵심 재료로 인기가 높은 매콤한 작물입니다.',
    },
    {
        cropId: 'crop-tomato',
        name: '탱글 방울토마토',
        shortName: '토마토',
        emoji: '🍅',
        requiredAzitLevel: 1,
        seedPrice: 18,
        harvestYield: 2,
        sellPrice: 22,
        description: '진한 토마토 스튜와 그라탕에 감칠맛을 더하는 붉은 열매입니다.',
    },
    {
        cropId: 'crop-lettuce',
        name: '아삭 유기농 청상추',
        shortName: '상추',
        emoji: '🥬',
        requiredAzitLevel: 1,
        seedPrice: 24,
        harvestYield: 2,
        sellPrice: 28,
        description: '신선한 쌈 도시락과 고급 정식에 빠질 수 없는 잎채소입니다.',
    },
    {
        cropId: 'crop-potato',
        name: '포슬포슬 햇감자',
        shortName: '감자',
        emoji: '🥔',
        requiredAzitLevel: 1,
        seedPrice: 30,
        harvestYield: 2,
        sellPrice: 36,
        description: '든든한 그라탕과 기사단 만찬을 책임지는 황금빛 뿌리작물입니다.',
    },
    {
        cropId: 'crop-strawberry',
        name: '설향 꿀딸기',
        shortName: '딸기',
        emoji: '🍓',
        requiredAzitLevel: 1,
        seedPrice: 45,
        harvestYield: 2,
        sellPrice: 55,
        description: '최고급 디저트와 드래곤 정식에 쓰이는 희귀 고급 과일입니다.',
    },
    {
        cropId: 'crop-blueberry',
        name: '서리 빛 블루베리',
        shortName: '블루베리',
        emoji: '🫐',
        requiredAzitLevel: 20,
        seedPrice: 55,
        harvestYield: 2,
        sellPrice: 68,
        description: '아지트 Lv.20부터 재배할 수 있는 새콤달콤한 서리 과실입니다.',
    },
    {
        cropId: 'crop-pumpkin',
        name: '황금 잭오 호박',
        shortName: '황금호박',
        emoji: '🎃',
        requiredAzitLevel: 25,
        seedPrice: 70,
        harvestYield: 2,
        sellPrice: 86,
        description: '아지트 Lv.25부터 재배 가능한 묵직하고 달콤한 황금 호박입니다.',
    },
    {
        cropId: 'crop-melon',
        name: '왕실 머스크멜론',
        shortName: '멜론',
        emoji: '🍈',
        requiredAzitLevel: 30,
        seedPrice: 90,
        harvestYield: 2,
        sellPrice: 110,
        description: '아지트 Lv.30부터 재배 가능한 왕실 진상품 최고급 멜론입니다.',
    },
    {
        cropId: 'crop-ginseng',
        name: '천년 산삼',
        shortName: '산삼',
        emoji: '🌿',
        requiredAzitLevel: 36,
        seedPrice: 115,
        harvestYield: 2,
        sellPrice: 140,
        description: '아지트 Lv.36부터 재배할 수 있는 영험한 기운이 담긴 희귀 약초입니다.',
    },
    {
        cropId: 'crop-truffle',
        name: '심연 블랙 트러플',
        shortName: '트러플',
        emoji: '🍄',
        requiredAzitLevel: 42,
        seedPrice: 145,
        harvestYield: 2,
        sellPrice: 175,
        description: '아지트 Lv.42부터 재배 가능한 미식가들의 보물 블랙 트러플입니다.',
    },
    {
        cropId: 'crop-moonfruit',
        name: '영원의 달빛 열매',
        shortName: '달빛열매',
        emoji: '🌙',
        requiredAzitLevel: 50,
        seedPrice: 180,
        harvestYield: 2,
        sellPrice: 220,
        description: '아지트 최고 레벨 Lv.50에 해금되는 전설의 영약 열매입니다.',
    },
];

export const AZIT_PLOT_UNLOCKS: AzitPlotUnlockDef[] = [
    { plotIndex: 0, unlockLevel: 1, unlockCost: 0 },
    { plotIndex: 1, unlockLevel: 1, unlockCost: 0 },
    { plotIndex: 2, unlockLevel: 1, unlockCost: 0 },
    { plotIndex: 3, unlockLevel: 1, unlockCost: 0 },
    { plotIndex: 4, unlockLevel: 1, unlockCost: 0 },
    { plotIndex: 5, unlockLevel: 1, unlockCost: 0 },
    { plotIndex: 6, unlockLevel: 5, unlockCost: 60 },
    { plotIndex: 7, unlockLevel: 10, unlockCost: 100 },
    { plotIndex: 8, unlockLevel: 15, unlockCost: 150 },
    { plotIndex: 9, unlockLevel: 20, unlockCost: 220 },
    { plotIndex: 10, unlockLevel: 25, unlockCost: 300 },
    { plotIndex: 11, unlockLevel: 30, unlockCost: 400 },
    { plotIndex: 12, unlockLevel: 35, unlockCost: 520 },
    { plotIndex: 13, unlockLevel: 40, unlockCost: 660 },
    { plotIndex: 14, unlockLevel: 45, unlockCost: 820 },
    { plotIndex: 15, unlockLevel: 50, unlockCost: 1000 },
];

export const AZIT_FERTILIZERS: AzitFertilizerDef[] = [
    {
        fertilizerId: 'fert-basic',
        name: '일반 성장 비료',
        shortName: '일반 비료',
        emoji: '🧪',
        requiredAzitLevel: 1,
        price: 40,
        reductionMs: 4 * 60 * 60 * 1000,
        reductionHours: 4,
        description: '작물의 다음 물주기 대기 시간을 4시간 단축시킵니다.',
    },
    {
        fertilizerId: 'fert-rapid',
        name: '고농축 급속 비료',
        shortName: '급속 비료',
        emoji: '⚡',
        requiredAzitLevel: 1,
        price: 75,
        reductionMs: 8 * 60 * 60 * 1000,
        reductionHours: 8,
        description: '작물의 다음 물주기 대기 시간을 8시간 단축하여 즉시 물주기가 가능하게 합니다.',
    },
];

export const AZIT_SOIL_LEVELS: AzitSoilLevelDef[] = [
    {
        level: 0,
        name: '기본 흙',
        upgradeCost: 0,
        requiredAzitLevel: 1,
        guaranteedBonusYield: 0,
        bonusChancePct: 0,
        description: '기본 상태의 텃밭 토양입니다. 기본 수확량만 획득합니다.',
    },
    {
        level: 1,
        name: '비옥한 겉흙',
        upgradeCost: 80,
        requiredAzitLevel: 1,
        guaranteedBonusYield: 0,
        bonusChancePct: 25,
        description: '수확 시 25% 확률로 보너스 작물 +1개를 추가 획득합니다.',
    },
    {
        level: 2,
        name: '유기농 배양토',
        upgradeCost: 180,
        requiredAzitLevel: 5,
        guaranteedBonusYield: 1,
        bonusChancePct: 0,
        description: '수확 시 확정 보너스 작물 +1개를 추가로 획득합니다.',
    },
    {
        level: 3,
        name: '미네랄 황금토',
        upgradeCost: 350,
        requiredAzitLevel: 12,
        guaranteedBonusYield: 1,
        bonusChancePct: 35,
        description: '확정 보너스 +1개 및 35% 확률로 추가 보너스 +1개를 획득합니다.',
    },
    {
        level: 4,
        name: '정령의 축복토',
        upgradeCost: 620,
        requiredAzitLevel: 22,
        guaranteedBonusYield: 2,
        bonusChancePct: 25,
        description: '확정 보너스 +2개 및 25% 확률로 추가 보너스 +1개를 획득합니다.',
    },
    {
        level: 5,
        name: '전설의 에덴 토양',
        upgradeCost: 1000,
        requiredAzitLevel: 35,
        guaranteedBonusYield: 2,
        bonusChancePct: 60,
        description: '최고 등급 토양! 확정 보너스 +2개 및 60% 확률로 추가 보너스 +1개를 획득합니다.',
    },
];

export const AZIT_MATERIALS: AzitMaterialDef[] = [
    {
        materialId: 'mat-slime-jelly',
        name: '슬라임 젤리',
        emoji: '🫧',
        category: 'cook',
        shopPrice: null,
        description: '초원 슬라임에게서 얻는 탱글한 천연 감미 재료입니다.',
    },
    {
        materialId: 'mat-goblin-spice',
        name: '고블린 향신료',
        emoji: '🧂',
        category: 'cook',
        shopPrice: null,
        description: '고블린 야영지에서 노획한 진한 풍미의 특제 향신료입니다.',
    },
    {
        materialId: 'mat-forest-honey',
        name: '숲의 정령꿀',
        emoji: '🍯',
        category: 'cook',
        shopPrice: null,
        description: '안개 숲 정령들이 지키는 신비로운 황금빛 천연 꿀입니다.',
    },
    {
        materialId: 'mat-wyvern-jerky',
        name: '와이번 육포',
        emoji: '🍖',
        category: 'cook',
        shopPrice: null,
        description: '화산 협곡 와이번의 질기고 영양이 풍부한 최고급 육류 재료입니다.',
    },
    {
        materialId: 'mat-dragon-powder',
        name: '드래곤 비늘 가루',
        emoji: '✨',
        category: 'cook',
        shopPrice: null,
        description: '흑룡 토벌 성공 시에만 얻을 수 있는 전설의 비법 가루입니다.',
    },
    {
        materialId: 'mat-merc-core',
        name: '전장의 투혼석',
        emoji: '💠',
        category: 'upgrade',
        shopPrice: null,
        description: '원정 보스 및 베라의 탑에서만 획득 가능한 용병 본체 강화 전용 재료입니다. (골드 구매/조합 불가)',
    },
    {
        materialId: 'mat-tactical-crest',
        name: '고대 전술 문장',
        emoji: '🎖️',
        category: 'upgrade',
        shopPrice: null,
        description: '원정 보스 및 베라의 탑에서만 획득 가능한 용병 스킬(메인·서브·패시브) 강화 전용 재료입니다. (골드 구매/조합 불가)',
    },
    {
        materialId: 'mat-vera-essence',
        name: '베라의 정화 정수',
        emoji: '🔮',
        category: 'upgrade',
        shopPrice: null,
        description: '상위 원정 보스 및 베라의 탑 고층에서 드롭되는 고등급 용병·스킬 초월 전용 재료입니다. (골드 구매/조합 불가)',
    },
];

export const AZIT_RECIPES: AzitRecipeDef[] = [
    {
        recipeId: 'dish-carrot-soup',
        name: '따뜻한 당근 수프',
        emoji: '🥣',
        tier: 1,
        cookDurationSec: 300,
        sellPrice: 30,
        powerBonusPct: 15,
        winRateBonusPct: 4,
        rewardBonusPct: 0,
        mercXpBonusPct: 5,
        expeditionSpeedBonusPct: 0,
        azitXpReward: 12,
        requiredAzitLevel: 1,
        description: '무료 당근만으로 손쉽게 끓여내는 든든한 기초 원정 도시락입니다.',
        ingredients: [{ kind: 'crop', id: 'crop-carrot', qty: 2 }],
    },
    {
        recipeId: 'dish-spicy-rice',
        name: '불향 고추 볶음밥',
        emoji: '🍛',
        tier: 1,
        cookDurationSec: 720,
        sellPrice: 75,
        powerBonusPct: 25,
        winRateBonusPct: 7,
        rewardBonusPct: 3,
        mercXpBonusPct: 10,
        expeditionSpeedBonusPct: 2,
        azitXpReward: 18,
        requiredAzitLevel: 1,
        description: '매콤한 청양고추로 용병들의 사기를 돋우는 인기 메뉴입니다.',
        ingredients: [
            { kind: 'crop', id: 'crop-pepper', qty: 2 },
            { kind: 'crop', id: 'crop-carrot', qty: 1 },
        ],
    },
    {
        recipeId: 'dish-tomato-stew',
        name: '진한 토마토 스튜',
        emoji: '🍲',
        tier: 2,
        cookDurationSec: 1200,
        sellPrice: 130,
        powerBonusPct: 40,
        winRateBonusPct: 10,
        rewardBonusPct: 6,
        mercXpBonusPct: 14,
        expeditionSpeedBonusPct: 4,
        azitXpReward: 26,
        requiredAzitLevel: 1,
        description: '방울토마토와 햇감자를 푹 끓여낸 2티어 정통 보양 스튜입니다.',
        ingredients: [
            { kind: 'crop', id: 'crop-tomato', qty: 2 },
            { kind: 'crop', id: 'crop-potato', qty: 1 },
        ],
    },
    {
        recipeId: 'dish-fresh-wrap',
        name: '아삭 청상추 쌈 도시락',
        emoji: '🥗',
        tier: 2,
        cookDurationSec: 1800,
        sellPrice: 185,
        powerBonusPct: 50,
        winRateBonusPct: 12,
        rewardBonusPct: 8,
        mercXpBonusPct: 16,
        expeditionSpeedBonusPct: 6,
        azitXpReward: 32,
        requiredAzitLevel: 2,
        description: '슬라임 젤리 특제 소스를 곁들인 산뜻한 2티어 원정 도시락입니다.',
        ingredients: [
            { kind: 'crop', id: 'crop-lettuce', qty: 2 },
            { kind: 'crop', id: 'crop-pepper', qty: 1 },
            { kind: 'material', id: 'mat-slime-jelly', qty: 1 },
        ],
    },
    {
        recipeId: 'dish-potato-gratin',
        name: '황금 감자 그라탕',
        emoji: '🧀',
        tier: 2,
        cookDurationSec: 3000,
        sellPrice: 260,
        powerBonusPct: 65,
        winRateBonusPct: 15,
        rewardBonusPct: 10,
        mercXpBonusPct: 20,
        expeditionSpeedBonusPct: 8,
        azitXpReward: 40,
        requiredAzitLevel: 3,
        description: '고블린 향신료로 구워낸 고열량 프리미엄 그라탕입니다.',
        ingredients: [
            { kind: 'crop', id: 'crop-potato', qty: 2 },
            { kind: 'crop', id: 'crop-tomato', qty: 1 },
            { kind: 'material', id: 'mat-goblin-spice', qty: 1 },
        ],
    },
    {
        recipeId: 'dish-strawberry-tart',
        name: '로열 딸기 타르트',
        emoji: '🍰',
        tier: 3,
        cookDurationSec: 5400,
        sellPrice: 420,
        powerBonusPct: 85,
        winRateBonusPct: 18,
        rewardBonusPct: 14,
        mercXpBonusPct: 24,
        expeditionSpeedBonusPct: 10,
        azitXpReward: 50,
        requiredAzitLevel: 4,
        description: '숲의 정령꿀과 설향 딸기가 어우러진 3티어 보스 공략 디저트입니다.',
        ingredients: [
            { kind: 'crop', id: 'crop-strawberry', qty: 2 },
            { kind: 'crop', id: 'crop-lettuce', qty: 1 },
            { kind: 'material', id: 'mat-forest-honey', qty: 1 },
        ],
    },
    {
        recipeId: 'dish-knight-feast',
        name: '기사단 원정 만찬',
        emoji: '🍖',
        tier: 3,
        cookDurationSec: 7200,
        sellPrice: 680,
        powerBonusPct: 115,
        winRateBonusPct: 22,
        rewardBonusPct: 18,
        mercXpBonusPct: 30,
        expeditionSpeedBonusPct: 12,
        azitXpReward: 58,
        requiredAzitLevel: 5,
        description: '와이번 육포가 통째로 들어간 기사단 전용 스태미나 만찬입니다.',
        ingredients: [
            { kind: 'crop', id: 'crop-strawberry', qty: 2 },
            { kind: 'crop', id: 'crop-potato', qty: 2 },
            { kind: 'material', id: 'mat-wyvern-jerky', qty: 1 },
        ],
    },
    {
        recipeId: 'dish-dragon-elixir',
        name: '전설의 드래곤 정식',
        emoji: '👑',
        tier: 4,
        cookDurationSec: 10800,
        sellPrice: 1200,
        powerBonusPct: 175,
        winRateBonusPct: 29,
        rewardBonusPct: 25,
        mercXpBonusPct: 40,
        expeditionSpeedBonusPct: 16,
        azitXpReward: 75,
        requiredAzitLevel: 7,
        description: '드래곤 비늘 가루로 완성하는 최강 4티어 궁극 보스 공략 정식입니다.',
        ingredients: [
            { kind: 'crop', id: 'crop-strawberry', qty: 3 },
            { kind: 'crop', id: 'crop-tomato', qty: 2 },
            { kind: 'material', id: 'mat-dragon-powder', qty: 1 },
        ],
    },
    {
        recipeId: 'dish-blueberry-parfait',
        name: '서리 블루베리 파르페',
        emoji: '🍨',
        tier: 3,
        cookDurationSec: 6000,
        sellPrice: 520,
        powerBonusPct: 100,
        winRateBonusPct: 20,
        rewardBonusPct: 16,
        mercXpBonusPct: 27,
        expeditionSpeedBonusPct: 11,
        azitXpReward: 95,
        requiredAzitLevel: 20,
        description: '서리 빛 블루베리와 숲의 정령꿀을 겹겹이 쌓은 시원한 3티어 디저트입니다.',
        ingredients: [
            { kind: 'crop', id: 'crop-blueberry', qty: 2 },
            { kind: 'crop', id: 'crop-strawberry', qty: 1 },
            { kind: 'material', id: 'mat-forest-honey', qty: 1 },
        ],
    },
    {
        recipeId: 'dish-pumpkin-risotto',
        name: '황금 호박 리조또',
        emoji: '🥘',
        tier: 3,
        cookDurationSec: 7800,
        sellPrice: 620,
        powerBonusPct: 130,
        winRateBonusPct: 24,
        rewardBonusPct: 20,
        mercXpBonusPct: 33,
        expeditionSpeedBonusPct: 13,
        azitXpReward: 115,
        requiredAzitLevel: 25,
        description: '황금 호박과 고블린 향신료의 깊은 풍미가 살아있는 든든한 고급 요리입니다.',
        ingredients: [
            { kind: 'crop', id: 'crop-pumpkin', qty: 2 },
            { kind: 'crop', id: 'crop-potato', qty: 1 },
            { kind: 'material', id: 'mat-goblin-spice', qty: 1 },
        ],
    },
    {
        recipeId: 'dish-melon-sorbet',
        name: '왕실 멜론 샤베트',
        emoji: '🍧',
        tier: 3,
        cookDurationSec: 9000,
        sellPrice: 820,
        powerBonusPct: 150,
        winRateBonusPct: 26,
        rewardBonusPct: 22,
        mercXpBonusPct: 36,
        expeditionSpeedBonusPct: 14,
        azitXpReward: 140,
        requiredAzitLevel: 30,
        description: '왕실 머스크멜론의 과즙을 그대로 얼려낸 청량한 궁중 샤베트입니다.',
        ingredients: [
            { kind: 'crop', id: 'crop-melon', qty: 2 },
            { kind: 'crop', id: 'crop-blueberry', qty: 1 },
            { kind: 'material', id: 'mat-forest-honey', qty: 1 },
        ],
    },
    {
        recipeId: 'dish-ginseng-tonic',
        name: '천년 산삼 원기탕',
        emoji: '🫖',
        tier: 4,
        cookDurationSec: 11700,
        sellPrice: 1250,
        powerBonusPct: 195,
        winRateBonusPct: 32,
        rewardBonusPct: 28,
        mercXpBonusPct: 43,
        expeditionSpeedBonusPct: 17,
        azitXpReward: 175,
        requiredAzitLevel: 36,
        description: '천년 산삼과 와이번 육포를 오랜 시간 달여낸 4티어 최고급 보양 영약입니다.',
        ingredients: [
            { kind: 'crop', id: 'crop-ginseng', qty: 2 },
            { kind: 'crop', id: 'crop-pumpkin', qty: 1 },
            { kind: 'material', id: 'mat-wyvern-jerky', qty: 1 },
        ],
    },
    {
        recipeId: 'dish-truffle-steak',
        name: '심연 트러플 스테이크',
        emoji: '🥩',
        tier: 4,
        cookDurationSec: 12600,
        sellPrice: 1500,
        powerBonusPct: 225,
        winRateBonusPct: 35,
        rewardBonusPct: 31,
        mercXpBonusPct: 46,
        expeditionSpeedBonusPct: 18,
        azitXpReward: 210,
        requiredAzitLevel: 42,
        description: '블랙 트러플 향이 배어든 최상급 육포 스테이크로 파티 전투력을 극대화합니다.',
        ingredients: [
            { kind: 'crop', id: 'crop-truffle', qty: 2 },
            { kind: 'crop', id: 'crop-ginseng', qty: 1 },
            { kind: 'material', id: 'mat-wyvern-jerky', qty: 1 },
        ],
    },
    {
        recipeId: 'dish-moon-elixir',
        name: '영원의 달빛 만찬',
        emoji: '🌌',
        tier: 4,
        cookDurationSec: 14400,
        sellPrice: 2200,
        powerBonusPct: 260,
        winRateBonusPct: 38,
        rewardBonusPct: 35,
        mercXpBonusPct: 50,
        expeditionSpeedBonusPct: 20,
        azitXpReward: 280,
        requiredAzitLevel: 50,
        description: '달빛 열매와 트러플, 드래곤 비늘 가루가 어우러진 Lv.50 궁극의 만찬입니다.',
        ingredients: [
            { kind: 'crop', id: 'crop-moonfruit', qty: 2 },
            { kind: 'crop', id: 'crop-truffle', qty: 1 },
            { kind: 'material', id: 'mat-dragon-powder', qty: 1 },
        ],
    },
];

export const AZIT_CHEFS: AzitChefDef[] = [
    {
        chefCode: 'chef-momo',
        name: '모모',
        title: '수습 가정식 셰프',
        emoji: '👩‍🍳',
        hireCost: 80,
        requiredAzitLevel: 1,
        baseSpeedBonusPct: 8,
        baseGreatChancePct: 10,
        maxLevel: 10,
        description: '정성 어린 손맛으로 조리 시간을 줄이고 특제 요리를 빚어내는 수습 셰프입니다.',
    },
    {
        chefCode: 'chef-bulta',
        name: '불타',
        title: '화덕 중식 셰프',
        emoji: '🔥',
        hireCost: 250,
        requiredAzitLevel: 2,
        baseSpeedBonusPct: 14,
        baseGreatChancePct: 18,
        maxLevel: 10,
        description: '섬세한 불 조절로 요리를 안정적으로 완성하며 특제 대성공을 노립니다.',
    },
    {
        chefCode: 'chef-claire',
        name: '클레어',
        title: '로열 파티시에',
        emoji: '🧁',
        hireCost: 600,
        requiredAzitLevel: 4,
        baseSpeedBonusPct: 20,
        baseGreatChancePct: 25,
        maxLevel: 10,
        description: '정교한 레시피 계량으로 특제 요리 대성공 확률을 크게 높입니다.',
    },
    {
        chefCode: 'chef-dragon',
        name: '마스터 용왕',
        title: '전설 궁중 요리장',
        emoji: '🐲',
        hireCost: 1400,
        requiredAzitLevel: 6,
        baseSpeedBonusPct: 28,
        baseGreatChancePct: 35,
        maxLevel: 10,
        description: '궁중 비법으로 전설급 특제 요리를 완성해 내는 최고봉 셰프입니다.',
    },
];

export const AZIT_FARMERS: AzitFarmerDef[] = [
    {
        farmerCode: 'farmer-bomi',
        name: '보미',
        title: '새싹 농장지기',
        emoji: '👩‍🌾',
        hireCost: 350,
        requiredAzitLevel: 20,
        maxLevel: MAX_FARMER_LEVEL,
        description: '아지트 Lv.20부터 고용 가능한 성실한 전담 농부입니다. 텃밭 관리의 기초를 책임집니다.',
    },
    {
        farmerCode: 'farmer-dori',
        name: '도리',
        title: '수확 베테랑 농부',
        emoji: '🧑‍🌾',
        hireCost: 700,
        requiredAzitLevel: 30,
        maxLevel: MAX_FARMER_LEVEL,
        description: '아지트 Lv.30부터 합류하는 숙련 농부로 넓은 텃밭의 물주기와 수확을 거뜬히 돕습니다.',
    },
    {
        farmerCode: 'farmer-eldin',
        name: '엘딘',
        title: '대자연의 현자 농부',
        emoji: '🧙‍♂️',
        hireCost: 1400,
        requiredAzitLevel: 42,
        maxLevel: MAX_FARMER_LEVEL,
        description: '아지트 Lv.42부터 초빙 가능한 원로 농부로 텃밭 순환 자동화를 완성합니다.',
    },
];

export const AZIT_MERCENARIES: AzitMercenaryDef[] = [
    {
        mercCode: 'merc-leo',
        name: '레오',
        role: '탱커',
        emoji: '🛡️',
        hireCost: 60,
        requiredAzitLevel: 1,
        basePower: 55,
        partyWinBonusPct: 0,
        bossRewardBonusPct: 0,
        maxLevel: MAX_MERC_LEVEL,
        description: '선봉에서 도발과 보호막으로 적의 공격을 받아내며 아군을 지키는 철벽 수호 기사입니다.',
        combatRole: 'tank',
        baseStats: {
            combatRole: 'tank',
            hp: 540,
            atk: 26,
            def: 32,
            moveSpeed: 114,
            attackIntervalMs: 1050,
            range: 62,
            critPct: 8,
        },
        baseAttributes: { str: 20, agi: 10, int: 8, wis: 16 },
        attributesPerLevel: { str: 2.8, agi: 1.0, int: 0.7, wis: 2.0 },
        attributesPerUpgrade: { str: 4.2, agi: 1.4, int: 1.0, wis: 2.8 },
        mainSkill: {
            id: 'skill-leo-aegis',
            name: '아이기스 배리어',
            emoji: '🛡️',
            slot: 'main',
            effectKind: 'damage',
            targetScope: 'enemy_single',
            cooldownMs: 7000,
            powerPct: 145,
            perLevelPct: 18,
            range: 85,
            aoeRadius: 0,
            description: '강타와 기절·도발을 가하고 자신 및 체력이 가장 낮은 아군에게 보호막을 부여합니다.',
            statusEffect: { kind: 'stun', durationMs: 1000, value: 1 },
        },
        subSkill: {
            id: 'skill-leo-provoke',
            name: '수호자의 포효',
            emoji: '📣',
            slot: 'sub',
            effectKind: 'aoe_damage',
            targetScope: 'enemy_aoe',
            cooldownMs: 4600,
            powerPct: 115,
            perLevelPct: 12,
            range: 135,
            aoeRadius: 145,
            description: '주변 적들을 도발해 자신에게 집중시키고 방어력을 크게 강화합니다.',
            statusEffect: { kind: 'defUp', durationMs: 3600, value: 30 },
        },
        passiveSkill: {
            id: 'passive-leo-guardian',
            name: '철벽 수호 본능',
            emoji: '🛡️',
            trigger: 'below_hp_pct',
            thresholdPct: 60,
            baseValuePct: 16,
            perLevelPct: 2.2,
            secondaryBasePct: 16,
            secondaryPerLevelPct: 2.0,
            description: '받는 피해를 상시 경감하며, 체력이 60% 이하로 떨어지면 즉시 보호막과 방어력 상승을 발동합니다.',
            effectSummary: '상시 피해 감소 + HP 60% 이하 시 보호막·방어 강화',
        },
    },
    {
        mercCode: 'merc-rina',
        name: '리나',
        role: '원거리',
        emoji: '🏹',
        hireCost: 140,
        requiredAzitLevel: 1,
        basePower: 78,
        partyWinBonusPct: 0,
        bossRewardBonusPct: 0,
        maxLevel: MAX_MERC_LEVEL,
        description: '높은 민첩과 치명타로 적 후열과 저체력 대상을 정밀 저격하며 거리를 유지하는 원거리 궁수입니다.',
        combatRole: 'ranger',
        baseStats: {
            combatRole: 'ranger',
            hp: 240,
            atk: 39,
            def: 11,
            moveSpeed: 136,
            attackIntervalMs: 820,
            range: 265,
            critPct: 15,
        },
        baseAttributes: { str: 12, agi: 26, int: 10, wis: 14 },
        attributesPerLevel: { str: 1.3, agi: 3.4, int: 1.0, wis: 1.8 },
        attributesPerUpgrade: { str: 1.8, agi: 5.0, int: 1.4, wis: 2.4 },
        mainSkill: {
            id: 'skill-rina-volley',
            name: '에메랄드 애로우 레인',
            emoji: '🌧️',
            slot: 'main',
            effectKind: 'aoe_damage',
            targetScope: 'enemy_aoe',
            cooldownMs: 6800,
            powerPct: 185,
            perLevelPct: 22,
            range: 285,
            aoeRadius: 115,
            description: '최대 3명의 적에게 화살비를 퍼붓고 방어력을 약화시킵니다.',
            statusEffect: { kind: 'defDown', durationMs: 4000, value: 16 },
        },
        subSkill: {
            id: 'skill-rina-pierce',
            name: '관통 사격',
            emoji: '🏹',
            slot: 'sub',
            effectKind: 'damage',
            targetScope: 'enemy_single',
            cooldownMs: 4200,
            powerPct: 150,
            perLevelPct: 16,
            range: 290,
            aoeRadius: 0,
            description: '체력이 가장 낮은 적을 노려 확정 치명타 관통 화살을 발사합니다.',
            critMult: 1.35,
        },
        passiveSkill: {
            id: 'passive-rina-hawkeye',
            name: '매의 눈',
            emoji: '🦅',
            trigger: 'on_attack',
            baseValuePct: 10,
            perLevelPct: 1.5,
            secondaryBasePct: 8,
            secondaryPerLevelPct: 1.2,
            description: '명중률과 치명타 확률이 상시 상승하며, 치명타·연속 사격 시 방어 관통 및 약점 노출(방어 감소)을 부여합니다.',
            effectSummary: '명중·치명타·방어 관통 + 타격 시 방어력 약화',
        },
    },
    {
        mercCode: 'merc-kael',
        name: '카엘',
        role: '마법',
        emoji: '🔥',
        hireCost: 320,
        requiredAzitLevel: 2,
        basePower: 125,
        partyWinBonusPct: 0,
        bossRewardBonusPct: 0,
        maxLevel: MAX_MERC_LEVEL,
        description: '강력한 지능 기반 광역 화염 마법으로 적 밀집 진영을 초토화하는 마도사입니다.',
        combatRole: 'mage',
        baseStats: {
            combatRole: 'mage',
            hp: 250,
            atk: 46,
            def: 11,
            moveSpeed: 118,
            attackIntervalMs: 1020,
            range: 230,
            critPct: 12,
        },
        baseAttributes: { str: 8, agi: 12, int: 28, wis: 16 },
        attributesPerLevel: { str: 0.7, agi: 1.3, int: 3.6, wis: 2.0 },
        attributesPerUpgrade: { str: 1.0, agi: 1.8, int: 5.2, wis: 2.8 },
        mainSkill: {
            id: 'skill-kael-meteor',
            name: '인페르노 메테오',
            emoji: '☄️',
            slot: 'main',
            effectKind: 'aoe_damage',
            targetScope: 'enemy_aoe',
            cooldownMs: 7800,
            powerPct: 225,
            perLevelPct: 25,
            range: 250,
            aoeRadius: 140,
            description: '거대한 운석을 떨어뜨려 광역 화염 피해와 지속 화상을 입힙니다.',
            statusEffect: { kind: 'burn', durationMs: 3200, value: 30 },
        },
        subSkill: {
            id: 'skill-kael-flamebolt',
            name: '작열 화염구',
            emoji: '🔥',
            slot: 'sub',
            effectKind: 'aoe_damage',
            targetScope: 'enemy_aoe',
            cooldownMs: 4400,
            powerPct: 160,
            perLevelPct: 17,
            range: 245,
            aoeRadius: 65,
            description: '대상과 인접한 적에게 화염구를 폭발시켜 화상을 남깁니다.',
            statusEffect: { kind: 'burn', durationMs: 2200, value: 24 },
        },
        passiveSkill: {
            id: 'passive-kael-resonance',
            name: '비전 점화',
            emoji: '🔮',
            trigger: 'on_skill',
            baseValuePct: 22,
            perLevelPct: 3.0,
            secondaryBasePct: 10,
            secondaryPerLevelPct: 2.0,
            description: '스킬 위력이 상시 증가하고, 스킬 시전 시 추가 비전 화상을 점화하며 다른 스킬 쿨타임을 단축합니다.',
            effectSummary: '스킬 위력 강화 + 시전 시 화상 공명·쿨타임 단축',
        },
    },
    {
        mercCode: 'merc-serena',
        name: '세레나',
        role: '힐러',
        emoji: '✨',
        hireCost: 500,
        requiredAzitLevel: 3,
        basePower: 160,
        partyWinBonusPct: 6,
        bossRewardBonusPct: 0,
        maxLevel: MAX_MERC_LEVEL,
        description: '후열 안전 지대에서 아군 체력을 회복하고 상태이상을 정화하며 파티 승률을 +6% 높여주는 성녀입니다.',
        combatRole: 'healer',
        baseStats: {
            combatRole: 'healer',
            hp: 390,
            atk: 30,
            def: 18,
            moveSpeed: 122,
            attackIntervalMs: 940,
            range: 245,
            critPct: 10,
        },
        baseAttributes: { str: 9, agi: 12, int: 22, wis: 25 },
        attributesPerLevel: { str: 0.9, agi: 1.3, int: 2.8, wis: 3.4 },
        attributesPerUpgrade: { str: 1.2, agi: 1.8, int: 4.0, wis: 4.8 },
        mainSkill: {
            id: 'skill-serena-sanctuary',
            name: '성역의 축복',
            emoji: '🌟',
            slot: 'main',
            effectKind: 'heal_all',
            targetScope: 'ally_all',
            cooldownMs: 7400,
            powerPct: 225,
            perLevelPct: 26,
            range: 320,
            aoeRadius: 0,
            description: '모든 아군의 체력을 회복하고 지속 치유와 공격력 상승을 부여합니다.',
            statusEffect: { kind: 'regen', durationMs: 3200, value: 32 },
            secondaryStatusEffect: { kind: 'atkUp', durationMs: 4000, value: 18 },
        },
        subSkill: {
            id: 'skill-serena-mend',
            name: '치유의 빛',
            emoji: '💚',
            slot: 'sub',
            effectKind: 'heal',
            targetScope: 'ally_lowest',
            cooldownMs: 3500,
            powerPct: 215,
            perLevelPct: 22,
            range: 280,
            aoeRadius: 0,
            description: '부상당한 아군을 즉시 치유하며, 모두가 건강하면 적에게 성광을 내립니다.',
        },
        passiveSkill: {
            id: 'passive-serena-aura',
            name: '여명의 축복 오라',
            emoji: '🕊️',
            trigger: 'party_aura',
            baseValuePct: 8,
            perLevelPct: 1.5,
            secondaryBasePct: 10,
            secondaryPerLevelPct: 1.5,
            description: '생존 중 아군 전체의 회복 효율·상태이상 저항·피해 경감을 높이고 주기적으로 소량 회복하며, 치유 스킬 시 해로운 효과를 정화합니다.',
            effectSummary: '아군 전체 회복·저항·방호 오라 + 주기 치유',
        },
    },
    {
        mercCode: 'merc-garr',
        name: '가르',
        role: '딜러',
        emoji: '🪓',
        hireCost: 950,
        requiredAzitLevel: 5,
        basePower: 235,
        partyWinBonusPct: 0,
        bossRewardBonusPct: 0,
        maxLevel: MAX_MERC_LEVEL,
        description: '거대한 쌍도끼로 적 전열과 후열을 파고들어 흡혈 난무를 펼치는 근접 광전사 딜러입니다.',
        combatRole: 'dealer',
        baseStats: {
            combatRole: 'dealer',
            hp: 360,
            atk: 44,
            def: 17,
            moveSpeed: 138,
            attackIntervalMs: 880,
            range: 66,
            critPct: 15,
        },
        baseAttributes: { str: 24, agi: 18, int: 8, wis: 10 },
        attributesPerLevel: { str: 3.4, agi: 2.4, int: 0.8, wis: 1.2 },
        attributesPerUpgrade: { str: 5.0, agi: 3.4, int: 1.0, wis: 1.8 },
        mainSkill: {
            id: 'skill-garr-whirlwind',
            name: '혈풍 쌍부 난무',
            emoji: '🌪️',
            slot: 'main',
            effectKind: 'aoe_damage',
            targetScope: 'enemy_aoe',
            cooldownMs: 6800,
            powerPct: 235,
            perLevelPct: 26,
            range: 110,
            aoeRadius: 110,
            description: '주변 모든 적을 베어 넘기고 입힌 피해의 일부만큼 체력을 흡수합니다.',
            lifestealPct: 25,
        },
        subSkill: {
            id: 'skill-garr-frenzy',
            name: '광전사의 분노',
            emoji: '💢',
            slot: 'sub',
            effectKind: 'damage',
            targetScope: 'enemy_single',
            cooldownMs: 4600,
            powerPct: 175,
            perLevelPct: 17,
            range: 82,
            aoeRadius: 0,
            description: '강력한 도끼 일격 후 자신의 공격력을 크게 끌어올립니다.',
            statusEffect: { kind: 'atkUp', durationMs: 3500, value: 24 },
        },
        passiveSkill: {
            id: 'passive-garr-frenzy',
            name: '피의 광기',
            emoji: '🩸',
            trigger: 'below_hp_pct',
            thresholdPct: 60,
            baseValuePct: 18,
            perLevelPct: 3.0,
            secondaryBasePct: 8,
            secondaryPerLevelPct: 1.5,
            description: '체력이 60% 이하일 때 공격력이 폭발적으로 증가하고 모든 공격에 생명력 흡수가 적용됩니다.',
            effectSummary: 'HP 60% 이하 시 공격력 대폭 증가 + 전 공격 흡혈',
        },
    },
    {
        mercCode: 'merc-aria',
        name: '아리아',
        role: '딜러',
        emoji: '⚔️',
        hireCost: 1800,
        requiredAzitLevel: 7,
        basePower: 340,
        partyWinBonusPct: 0,
        bossRewardBonusPct: 20,
        maxLevel: MAX_MERC_LEVEL,
        description: '보스 토벌 승리 시 베라포인트 전리품을 +20% 더 가져오는 성검의 선봉 딜러입니다.',
        combatRole: 'dealer',
        baseStats: {
            combatRole: 'dealer',
            hp: 380,
            atk: 48,
            def: 19,
            moveSpeed: 146,
            attackIntervalMs: 800,
            range: 76,
            critPct: 17,
        },
        baseAttributes: { str: 22, agi: 22, int: 14, wis: 16 },
        attributesPerLevel: { str: 3.0, agi: 2.8, int: 1.8, wis: 2.0 },
        attributesPerUpgrade: { str: 4.5, agi: 4.0, int: 2.4, wis: 2.8 },
        mainSkill: {
            id: 'skill-aria-valkyrie',
            name: '천공 발키리 심판',
            emoji: '🪽',
            slot: 'main',
            effectKind: 'aoe_damage',
            targetScope: 'enemy_aoe',
            cooldownMs: 7400,
            powerPct: 255,
            perLevelPct: 27,
            range: 120,
            aoeRadius: 130,
            description: '적 진영에 광역 성검을 내리꽂고 아군 전원에게 공격력 상승과 보호막을 부여합니다.',
            statusEffect: { kind: 'atkUp', durationMs: 4000, value: 20 },
        },
        subSkill: {
            id: 'skill-aria-tempest',
            name: '섬광 연격',
            emoji: '⚡',
            slot: 'sub',
            effectKind: 'damage',
            targetScope: 'enemy_single',
            cooldownMs: 4000,
            powerPct: 180,
            perLevelPct: 18,
            range: 92,
            aoeRadius: 0,
            description: '보스 및 핵심 적을 향해 연속 섬광 베기를 가해 방어력을 깎습니다.',
            statusEffect: { kind: 'defDown', durationMs: 3000, value: 18 },
        },
        passiveSkill: {
            id: 'passive-aria-valkyrie',
            name: '발키리의 지휘',
            emoji: '⚔️',
            trigger: 'on_attack',
            baseValuePct: 24,
            perLevelPct: 3.0,
            secondaryBasePct: 12,
            secondaryPerLevelPct: 1.5,
            description: '보스에게 추가 피해를 가하고, 기본 공격 3회마다 성검 추격 피해와 공격력 상승을 발동합니다.',
            effectSummary: '보스 특효 피해 + 3타마다 성검 추격·공격력 상승',
        },
    },
    {
        mercCode: 'merc-kain',
        name: '카인',
        role: '딜러',
        emoji: '☀️',
        hireCost: 0,
        requiredAzitLevel: 1,
        basePower: 480,
        partyWinBonusPct: 0,
        bossRewardBonusPct: 25,
        maxLevel: MAX_MERC_LEVEL,
        isSpecial: true,
        obtainMethod: 'gacha',
        description:
            '태양의 화신으로 각성한 스페셜 용병. 적 전체에 태양의 힘과 10초 주기 태양의 불꽃을 쏟아붓고, 단일 적에게 태양의 폭발로 1500% 극딜을 가합니다. 상점 뽑기를 통해서만 획득할 수 있습니다.',
        combatRole: 'dealer',
        baseStats: {
            combatRole: 'dealer',
            hp: 460,
            atk: 62,
            def: 24,
            moveSpeed: 148,
            attackIntervalMs: 820,
            range: 84,
            critPct: 20,
        },
        baseAttributes: { str: 24, agi: 22, int: 22, wis: 16 },
        attributesPerLevel: { str: 3.4, agi: 3.0, int: 3.0, wis: 2.0 },
        attributesPerUpgrade: { str: 5.0, agi: 4.2, int: 4.2, wis: 2.8 },
        mainSkill: {
            id: 'skill-kain-solar-power',
            name: '태양의 힘',
            emoji: '☀️',
            slot: 'main',
            effectKind: 'aoe_damage',
            targetScope: 'enemy_all',
            cooldownMs: 8000,
            powerPct: 500,
            perLevelPct: 35,
            range: 999,
            aoeRadius: 0,
            description:
                '적 전체에게 공격력의 500% 태양 피해를 입힙니다. 또한 전투 중 10초마다 태양의 불꽃이 발동해 적 전체에 공격력의 10%씩 10초 동안 매초 화상 피해를 입힙니다.',
        },
        subSkill: {
            id: 'skill-kain-solar-explosion',
            name: '태양의 폭발',
            emoji: '💥',
            slot: 'sub',
            effectKind: 'damage',
            targetScope: 'enemy_single',
            cooldownMs: 10500,
            powerPct: 1500,
            perLevelPct: 100,
            range: 240,
            aoeRadius: 0,
            description: '적 1명에게 응축된 태양 에너지를 폭발시켜 공격력의 1500% 피해를 입힙니다.',
        },
        passiveSkill: {
            id: 'passive-kain-solar',
            name: '태양의 화신',
            emoji: '🔥',
            trigger: 'always',
            baseValuePct: 300,
            perLevelPct: 0,
            secondaryBasePct: 10,
            secondaryPerLevelPct: 0,
            description:
                '카인의 힘·민첩성·지능이 300%의 효과를 발휘하며, 전투 중 매초마다 공격력의 10%씩 체력을 회복합니다.',
            effectSummary: '힘·민첩·지능 300% 효과 + 매초 공격력 10% 체력 회복',
        },
    },
    {
        mercCode: 'merc-jupiter',
        name: '쥬피터',
        role: '만능',
        emoji: '🪐',
        hireCost: 0,
        requiredAzitLevel: 1,
        basePower: 500,
        partyWinBonusPct: 0,
        bossRewardBonusPct: 25,
        maxLevel: MAX_MERC_LEVEL,
        isSpecial: true,
        obtainMethod: 'gacha',
        description:
            '오리하르콘 병사들과 아공간 방어 위성 마르스를 지휘하는 만능 스페셜 용병. 총을 주무기로 싸우며 체스말 7기를 소환해 진형을 구축하고, 무한의 검으로 적 전체를 타격하며 방어력을 30% 낮춥니다.',
        combatRole: 'omni',
        baseStats: {
            combatRole: 'omni',
            hp: 490,
            atk: 56,
            def: 28,
            moveSpeed: 136,
            attackIntervalMs: 840,
            range: 210,
            critPct: 18,
        },
        baseAttributes: { str: 20, agi: 21, int: 21, wis: 18 },
        attributesPerLevel: { str: 2.9, agi: 3.1, int: 3.1, wis: 2.4 },
        attributesPerUpgrade: { str: 4.2, agi: 4.4, int: 4.4, wis: 3.2 },
        mainSkill: {
            id: 'skill-jupiter-chess-summon',
            name: '오리하르콘 병사 소환',
            emoji: '♟️',
            slot: 'main',
            effectKind: 'summon',
            targetScope: 'self',
            cooldownMs: 12000,
            powerPct: 100,
            perLevelPct: 5,
            range: 240,
            aoeRadius: 0,
            description:
                '쥬피터 능력치의 1/2을 지닌 7개의 체스말(킹·퀸·비숍·캐슬·나이트·폰×2)을 소환합니다. 다음 주스킬 시전까지 생존한 체스말은 체력을 100% 회복하고 공격력이 업그레이드(+30%, 최대 5중첩)됩니다.',
        },
        subSkill: {
            id: 'skill-jupiter-infinite-swords',
            name: '전능의 검: 무한의 검',
            emoji: '⚔️',
            slot: 'sub',
            effectKind: 'aoe_damage',
            targetScope: 'enemy_all',
            cooldownMs: 9500,
            powerPct: 500,
            perLevelPct: 35,
            range: 999,
            aoeRadius: 0,
            description:
                '전장에 수많은 전능의 검을 쏟아부어 적 전체에 공격력의 500% 피해를 입히고, 적의 방어력을 6초간 30% 낮춥니다.',
            statusEffect: {
                kind: 'defDown',
                durationMs: 6000,
                value: 30,
            },
        },
        passiveSkill: {
            id: 'passive-jupiter-mars',
            name: '아공간 마르스',
            emoji: '🛰️',
            trigger: 'always',
            baseValuePct: 3,
            perLevelPct: 0,
            secondaryBasePct: 5,
            secondaryPerLevelPct: 0,
            description:
                '아공간 방어 위성이 쥬피터에게 날아오는 원거리 공격을 1초에 1회 완전 차단합니다. 또한 10초마다 아공간 에너지 공급으로 공격력·방어력이 3%씩 영구 상승하며, 매초 최대 HP의 5%를 회복합니다.',
            effectSummary: '1초당 원거리 1회 차단 + 10초마다 공·방 +3% + 매초 HP 5% 회복',
        },
    },
];

function createMonsterSkill(
    id: string,
    name: string,
    emoji: string,
    slot: 'main' | 'sub',
    effectKind: CombatSkillSpec['effectKind'],
    targetScope: CombatSkillSpec['targetScope'],
    cooldownMs: number,
    powerPct: number,
    range: number,
    aoeRadius: number,
    description: string,
    statusEffect?: CombatSkillSpec['statusEffect']
): CombatSkillSpec {
    return {
        id,
        name,
        emoji,
        slot,
        effectKind,
        targetScope,
        cooldownMs,
        powerPct,
        perLevelPct: 10,
        range,
        aoeRadius,
        description,
        statusEffect,
    };
}

function spawnZoneSquad(
    template: Omit<AzitMonsterDef, 'wave'>,
    count: number,
    wave: number,
    scaleHp = 1,
    scaleAtk = 1
): AzitMonsterDef[] {
    const labels = ['선봉', '돌격', '정예', '척후', '수호', '친위'];
    const out: AzitMonsterDef[] = [];
    for (let i = 0; i < count; i += 1) {
        const suffix = count > 1 ? ` ${labels[i % labels.length]}${i >= labels.length ? i + 1 : ''}` : '';
        out.push({
            ...template,
            name: `${template.name}${suffix}`,
            wave,
            maxHp: Math.max(20, Math.round(template.maxHp * scaleHp)),
            atk: Math.max(5, Math.round(template.atk * scaleAtk)),
        });
    }
    return out;
}

export const AZIT_DIFFICULTY_STAT_MULTIPLIER = 5;
export const AZIT_DIFFICULTY_REWARD_MULTIPLIER = 2;

function scaleMonsterSkillBurn(skill: CombatSkillSpec, statMult: number): CombatSkillSpec {
    if (skill.statusEffect?.kind !== 'burn') {
        return skill;
    }
    return {
        ...skill,
        statusEffect: {
            ...skill.statusEffect,
            value: Math.round(skill.statusEffect.value * statMult),
        },
    };
}

function scaleMonsterDifficulty(mon: AzitMonsterDef, statMult: number): AzitMonsterDef {
    return {
        ...mon,
        maxHp: Math.round(mon.maxHp * statMult),
        atk: Math.round(mon.atk * statMult),
        def: Math.round(mon.def * statMult),
        mainSkill: scaleMonsterSkillBurn(mon.mainSkill, statMult),
        subSkill: scaleMonsterSkillBurn(mon.subSkill, statMult),
    };
}

function scaleRecordQuantities<K extends string>(
    rec: Partial<Record<K, number>>,
    mult: number
): Partial<Record<K, number>> {
    const out: Partial<Record<K, number>> = {};
    for (const [key, val] of Object.entries(rec) as Array<[K, number | undefined]>) {
        if (typeof val === 'number' && Number.isFinite(val)) {
            out[key] = Math.round(val * mult);
        }
    }
    return out;
}

const BASE_AZIT_EXPEDITION_ZONES: AzitExpeditionZoneDef[] = [
    {
        zoneId: 'zone-slime',
        name: '슬라임 습지대',
        monsterName: '킹 초원 슬라임',
        emoji: '🟢',
        durationSec: 3600,
        entryCost: 15,
        minDishTier: 1,
        recommendedPower: 140,
        rewardPoints: 120,
        rewardAzitXp: 35,
        rewardMercXp: 60,
        lossMercXp: 20,
        dropMaterialId: 'mat-slime-jelly',
        dropMinQty: 2,
        dropMaxQty: 4,
        isBoss: false,
        requiredAzitLevel: 1,
        zoneTheme: 'theme-slime-marsh',
        deathRiskPct: 15,
        description: '1시간 기초 원정 코스(1웨이브 4체). 슬라임 젤리와 기초 부활/강화 재료를 수집할 수 있습니다.',
        cropDropPool: ['crop-carrot', 'crop-pepper'],
        itemDrops: [
            { itemId: 'item-revival-herb', chancePct: 25, minQty: 1, maxQty: 1 },
            { itemId: 'item-skill-stone', chancePct: 40, minQty: 1, maxQty: 1 },
        ],
        upgradeMaterialDrops: [
            { materialId: 'mat-merc-core', chancePct: 35, minQty: 1, maxQty: 1 },
        ],
        monsters: [
            ...spawnZoneSquad(
                {
                    monsterId: 'mon-slime',
                    name: '초원 슬라임',
                    emoji: '🟢',
                    role: '딜러',
                    combatRole: 'enemy-melee',
                    level: 1,
                    maxHp: 115,
                    atk: 13,
                    def: 5,
                    moveSpeed: 88,
                    attackIntervalMs: 1250,
                    range: 56,
                    isBoss: false,
                    mainSkill: createMonsterSkill('mon-slime-splash', '점액 돌진', '🫧', 'main', 'damage', 'enemy_single', 7800, 125, 72, 0, '탄력 있는 몸통으로 들이받습니다.'),
                    subSkill: createMonsterSkill('mon-slime-bounce', '젤리 탄성', '🟢', 'sub', 'buff', 'self', 6400, 100, 70, 0, '방어 태세를 취합니다.', { kind: 'defUp', durationMs: 2500, value: 14 }),
                },
                3,
                1
            ),
            {
                monsterId: 'mon-king-slime',
                name: '킹 초원 슬라임',
                emoji: '👑',
                role: '탱커',
                combatRole: 'enemy-melee',
                level: 2,
                wave: 1,
                maxHp: 210,
                atk: 17,
                def: 8,
                moveSpeed: 82,
                attackIntervalMs: 1200,
                range: 62,
                isBoss: false,
                mainSkill: createMonsterSkill('mon-kslime-slam', '거대 점액 강타', '👑', 'main', 'aoe_damage', 'enemy_aoe', 7500, 135, 85, 85, '주변에 묵직한 점액 파동을 퍼뜨립니다.'),
                subSkill: createMonsterSkill('mon-kslime-gel', '점액 장막', '🫧', 'sub', 'shield', 'self', 6000, 100, 70, 0, '스스로에게 젤리 보호막을 씌웁니다.', { kind: 'shield', durationMs: 3000, value: 16 }),
            },
        ],
    },
    {
        zoneId: 'zone-goblin',
        name: '고블린 약탈 캠프',
        monsterName: '고블린 약탈대장',
        emoji: '👺',
        durationSec: 7200,
        entryCost: 35,
        minDishTier: 1,
        recommendedPower: 950,
        rewardPoints: 340,
        rewardAzitXp: 70,
        rewardMercXp: 140,
        lossMercXp: 40,
        dropMaterialId: 'mat-goblin-spice',
        dropMinQty: 2,
        dropMaxQty: 5,
        isBoss: false,
        requiredAzitLevel: 1,
        zoneTheme: 'theme-goblin-camp',
        deathRiskPct: 25,
        description: '2시간 중급 원정(2웨이브 8체)! 고블린 약탈 군단을 격파하고 향신료와 전장의 투혼석을 확보하세요.',
        cropDropPool: ['crop-pepper', 'crop-tomato'],
        itemDrops: [
            { itemId: 'item-revival-herb', chancePct: 35, minQty: 1, maxQty: 1 },
            { itemId: 'item-skill-stone', chancePct: 60, minQty: 1, maxQty: 1 },
            { itemId: 'item-battle-elixir', chancePct: 15, minQty: 1, maxQty: 1 },
        ],
        upgradeMaterialDrops: [
            { materialId: 'mat-merc-core', chancePct: 55, minQty: 1, maxQty: 2 },
        ],
        monsters: [
            ...spawnZoneSquad(
                {
                    monsterId: 'mon-goblin-chief',
                    name: '고블린 약탈병',
                    emoji: '👺',
                    role: '딜러',
                    combatRole: 'enemy-melee',
                    level: 7,
                    maxHp: 1350,
                    atk: 112,
                    def: 40,
                    moveSpeed: 102,
                    attackIntervalMs: 980,
                    range: 64,
                    isBoss: false,
                    mainSkill: createMonsterSkill('mon-gob-raid-slash', '약탈 도끼격', '🪓', 'main', 'damage', 'enemy_single', 7000, 155, 85, 0, '거친 도끼질로 내려찍습니다.'),
                    subSkill: createMonsterSkill('mon-gob-raid-cry', '약탈 함성', '📣', 'sub', 'buff', 'self', 5800, 100, 75, 0, '공격력을 끌어올립니다.', { kind: 'atkUp', durationMs: 3000, value: 20 }),
                },
                2,
                1
            ),
            ...spawnZoneSquad(
                {
                    monsterId: 'mon-goblin',
                    name: '고블린 궁수',
                    emoji: '🏹',
                    role: '원거리',
                    combatRole: 'enemy-ranged',
                    level: 7,
                    maxHp: 1050,
                    atk: 108,
                    def: 28,
                    moveSpeed: 106,
                    attackIntervalMs: 1000,
                    range: 215,
                    isBoss: false,
                    mainSkill: createMonsterSkill('mon-gob-poison', '독침 사격', '🏹', 'main', 'damage', 'enemy_single', 7200, 150, 225, 0, '독 묻은 화살을 쏩니다.', { kind: 'burn', durationMs: 2400, value: 45 }),
                    subSkill: createMonsterSkill('mon-gob-snipe', '급습 화살', '🎯', 'sub', 'damage', 'enemy_single', 5000, 130, 220, 0, '빠른 화살로 견제합니다.'),
                },
                2,
                1
            ),
            ...spawnZoneSquad(
                {
                    monsterId: 'mon-goblin-chief',
                    name: '고블린 친위대',
                    emoji: '👺',
                    role: '딜러',
                    combatRole: 'enemy-melee',
                    level: 8,
                    maxHp: 1650,
                    atk: 126,
                    def: 46,
                    moveSpeed: 104,
                    attackIntervalMs: 960,
                    range: 66,
                    isBoss: false,
                    mainSkill: createMonsterSkill('mon-gob-guard-cleave', '연속 베기', '⚔️', 'main', 'aoe_damage', 'enemy_aoe', 7000, 155, 90, 85, '주변 적을 동시에 베어냅니다.'),
                    subSkill: createMonsterSkill('mon-gob-guard-def', '방패 막기', '🛡️', 'sub', 'buff', 'self', 5600, 100, 75, 0, '방어 태세를 다집니다.', { kind: 'defUp', durationMs: 2800, value: 22 }),
                },
                2,
                2
            ),
            ...spawnZoneSquad(
                {
                    monsterId: 'mon-goblin',
                    name: '고블린 저격수',
                    emoji: '🏹',
                    role: '원거리',
                    combatRole: 'enemy-ranged',
                    level: 8,
                    maxHp: 1200,
                    atk: 118,
                    def: 32,
                    moveSpeed: 108,
                    attackIntervalMs: 980,
                    range: 220,
                    isBoss: false,
                    mainSkill: createMonsterSkill('mon-gob-poison2', '독화살 세례', '🏹', 'main', 'aoe_damage', 'enemy_aoe', 7000, 150, 225, 85, '독화살을 흩뿌립니다.', { kind: 'burn', durationMs: 2400, value: 48 }),
                    subSkill: createMonsterSkill('mon-gob-snipe2', '정밀 조준', '🎯', 'sub', 'damage', 'enemy_single', 4800, 135, 225, 0, '약점을 노립니다.'),
                },
                1,
                2
            ),
            {
                monsterId: 'mon-goblin-chief',
                name: '고블린 약탈대장',
                emoji: '👺',
                role: '딜러',
                combatRole: 'enemy-boss',
                level: 10,
                wave: 2,
                maxHp: 2600,
                atk: 148,
                def: 58,
                moveSpeed: 106,
                attackIntervalMs: 940,
                range: 70,
                isBoss: false,
                mainSkill: createMonsterSkill('mon-gchief-cleave', '약탈자의 도끼질', '🪓', 'main', 'aoe_damage', 'enemy_aoe', 6800, 175, 100, 100, '거친 도끼질로 주변 적을 베어냅니다.'),
                subSkill: createMonsterSkill('mon-gchief-roar', '전투 함성', '📣', 'sub', 'buff', 'self', 5400, 100, 75, 0, '공격력을 끌어올립니다.', { kind: 'atkUp', durationMs: 3200, value: 26 }),
            },
        ],
    },
    {
        zoneId: 'zone-forest',
        name: '고대 정령의 숲',
        monsterName: '안개 숲의 여왕 정령',
        emoji: '🧚',
        durationSec: 10800,
        entryCost: 70,
        minDishTier: 2,
        recommendedPower: 3800,
        rewardPoints: 650,
        rewardAzitXp: 120,
        rewardMercXp: 240,
        lossMercXp: 65,
        dropMaterialId: 'mat-forest-honey',
        dropMinQty: 3,
        dropMaxQty: 6,
        isBoss: false,
        requiredAzitLevel: 2,
        zoneTheme: 'theme-ancient-forest',
        deathRiskPct: 30,
        description: '3시간 심층 탐색(2웨이브 10체)! 일반 1★ 파티로는 돌파하기 어려운 정령 대군단 사냥터입니다.',
        cropDropPool: ['crop-lettuce', 'crop-potato', 'crop-strawberry'],
        itemDrops: [
            { itemId: 'item-revival-herb', chancePct: 50, minQty: 1, maxQty: 1 },
            { itemId: 'item-skill-stone', chancePct: 100, minQty: 1, maxQty: 2 },
            { itemId: 'item-battle-elixir', chancePct: 25, minQty: 1, maxQty: 1 },
        ],
        upgradeMaterialDrops: [
            { materialId: 'mat-merc-core', chancePct: 80, minQty: 1, maxQty: 2 },
            { materialId: 'mat-tactical-crest', chancePct: 45, minQty: 1, maxQty: 1 },
        ],
        monsters: [
            ...spawnZoneSquad(
                {
                    monsterId: 'mon-treant',
                    name: '고목 수호자',
                    emoji: '🌳',
                    role: '탱커',
                    combatRole: 'enemy-melee',
                    level: 16,
                    maxHp: 49000,
                    atk: 2850,
                    def: 520,
                    moveSpeed: 92,
                    attackIntervalMs: 970,
                    range: 68,
                    isBoss: false,
                    mainSkill: createMonsterSkill('mon-treant-root', '대지의 뿌리 강타', '🌳', 'main', 'damage', 'enemy_single', 7000, 175, 84, 0, '거대한 나무 뿌리로 내려쳐 기절시킵니다.', { kind: 'stun', durationMs: 900, value: 1 }),
                    subSkill: createMonsterSkill('mon-treant-bark', '단단한 껍질', '🛡️', 'sub', 'buff', 'self', 5600, 100, 70, 0, '방어력을 강화합니다.', { kind: 'defUp', durationMs: 3200, value: 28 }),
                },
                3,
                1
            ),
            ...spawnZoneSquad(
                {
                    monsterId: 'mon-spirit',
                    name: '안개 정령',
                    emoji: '🧚',
                    role: '원거리',
                    combatRole: 'enemy-ranged',
                    level: 16,
                    maxHp: 36000,
                    atk: 3050,
                    def: 380,
                    moveSpeed: 112,
                    attackIntervalMs: 900,
                    range: 220,
                    isBoss: false,
                    mainSkill: createMonsterSkill('mon-spirit-pulse', '정령 파동', '✨', 'main', 'aoe_damage', 'enemy_aoe', 6800, 175, 225, 105, '푸른 정령 탄환을 터뜨립니다.'),
                    subSkill: createMonsterSkill('mon-spirit-bolt', '마력 탄환', '💫', 'sub', 'damage', 'enemy_single', 4400, 150, 220, 0, '방어력을 깎는 마력 탄환을 날립니다.', { kind: 'defDown', durationMs: 2800, value: 20 }),
                },
                2,
                1
            ),
            ...spawnZoneSquad(
                {
                    monsterId: 'mon-treant',
                    name: '고대 고목 파수병',
                    emoji: '🌳',
                    role: '탱커',
                    combatRole: 'enemy-melee',
                    level: 18,
                    maxHp: 54000,
                    atk: 2980,
                    def: 560,
                    moveSpeed: 94,
                    attackIntervalMs: 960,
                    range: 70,
                    isBoss: false,
                    mainSkill: createMonsterSkill('mon-treant-root2', '거목 강타', '🌳', 'main', 'damage', 'enemy_single', 6800, 180, 88, 0, '나무 뿌리로 내려칩니다.', { kind: 'stun', durationMs: 900, value: 1 }),
                    subSkill: createMonsterSkill('mon-treant-bark2', '고대의 수피', '🛡️', 'sub', 'shield', 'self', 5600, 100, 70, 0, '보호막을 생성합니다.', { kind: 'shield', durationMs: 3200, value: 24 }),
                },
                2,
                2
            ),
            ...spawnZoneSquad(
                {
                    monsterId: 'mon-spirit',
                    name: '심림의 정령술사',
                    emoji: '🧚',
                    role: '원거리',
                    combatRole: 'enemy-ranged',
                    level: 18,
                    maxHp: 39800,
                    atk: 3180,
                    def: 410,
                    moveSpeed: 114,
                    attackIntervalMs: 890,
                    range: 225,
                    isBoss: false,
                    mainSkill: createMonsterSkill('mon-spirit-pulse2', '정령 연쇄 파동', '✨', 'main', 'aoe_damage', 'enemy_aoe', 6800, 180, 230, 110, '정령 마력을 폭발시킵니다.'),
                    subSkill: createMonsterSkill('mon-spirit-bolt2', '침식 마탄', '💫', 'sub', 'damage', 'enemy_single', 4400, 155, 225, 0, '방어력을 깎습니다.', { kind: 'defDown', durationMs: 3000, value: 22 }),
                },
                2,
                2
            ),
            {
                monsterId: 'mon-forest-queen',
                name: '안개 숲의 여왕 정령',
                emoji: '🌺',
                role: '마법',
                combatRole: 'enemy-boss',
                level: 20,
                wave: 2,
                maxHp: 88000,
                atk: 3700,
                def: 620,
                moveSpeed: 108,
                attackIntervalMs: 870,
                range: 215,
                isBoss: false,
                mainSkill: createMonsterSkill('mon-fqueen-bloom', '만개하는 폭풍', '🌺', 'main', 'aoe_damage', 'enemy_aoe', 6800, 195, 230, 125, '숲의 정령 마력을 광역으로 방출합니다.'),
                subSkill: createMonsterSkill('mon-fqueen-dew', '성수의 가호', '💧', 'sub', 'heal_all', 'ally_all', 5800, 130, 240, 0, '아군 몬스터를 치유합니다.'),
            },
        ],
    },
    {
        zoneId: 'zone-golem',
        name: '흑요석 골렘 협곡',
        monsterName: '룬 스톤 가디언',
        emoji: '🗿',
        durationSec: 14400,
        entryCost: 130,
        minDishTier: 2,
        recommendedPower: 14000,
        rewardPoints: 1350,
        rewardAzitXp: 210,
        rewardMercXp: 420,
        lossMercXp: 110,
        dropMaterialId: 'mat-forest-honey',
        dropMinQty: 4,
        dropMaxQty: 7,
        bonusMaterialId: 'mat-merc-core',
        bonusMaterialMinQty: 2,
        bonusMaterialMaxQty: 3,
        isBoss: false,
        requiredAzitLevel: 3,
        zoneTheme: 'theme-obsidian-canyon',
        deathRiskPct: 40,
        description: '4시간 고난도 협곡 원정(2웨이브 12체)! 3★ 이상 승급과 탱커/힐러 균형 조합이 필요한 사냥터입니다.',
        cropDropPool: ['crop-potato', 'crop-strawberry'],
        itemDrops: [
            { itemId: 'item-revival-herb', chancePct: 100, minQty: 1, maxQty: 1 },
            { itemId: 'item-skill-stone', chancePct: 100, minQty: 1, maxQty: 2 },
            { itemId: 'item-skill-tome', chancePct: 45, minQty: 1, maxQty: 1 },
        ],
        upgradeMaterialDrops: [
            { materialId: 'mat-merc-core', chancePct: 100, minQty: 2, maxQty: 3 },
            { materialId: 'mat-tactical-crest', chancePct: 75, minQty: 1, maxQty: 2 },
        ],
        monsters: [
            ...spawnZoneSquad(
                {
                    monsterId: 'mon-dark-knight',
                    name: '흑요석 암흑기사',
                    emoji: '🛡️',
                    role: '딜러',
                    combatRole: 'enemy-melee',
                    level: 25,
                    maxHp: 52000,
                    atk: 2650,
                    def: 460,
                    moveSpeed: 108,
                    attackIntervalMs: 940,
                    range: 70,
                    isBoss: false,
                    mainSkill: createMonsterSkill('mon-dk-slash', '암흑 파쇄격', '⚔️', 'main', 'damage', 'enemy_single', 6800, 185, 88, 0, '방어력을 찢는 암흑의 참격을 가합니다.', { kind: 'defDown', durationMs: 3200, value: 24 }),
                    subSkill: createMonsterSkill('mon-dk-guard', '흑요석 갑주', '🛡️', 'sub', 'shield', 'self', 5400, 100, 75, 0, '단단한 보호막을 전개합니다.', { kind: 'shield', durationMs: 3200, value: 24 }),
                },
                4,
                1
            ),
            ...spawnZoneSquad(
                {
                    monsterId: 'mon-spirit',
                    name: '룬 마도 골렘',
                    emoji: '🔮',
                    role: '원거리',
                    combatRole: 'enemy-ranged',
                    level: 25,
                    maxHp: 40000,
                    atk: 2800,
                    def: 350,
                    moveSpeed: 100,
                    attackIntervalMs: 960,
                    range: 220,
                    isBoss: false,
                    mainSkill: createMonsterSkill('mon-rgolem-beam', '룬 광선', '🔮', 'main', 'aoe_damage', 'enemy_aoe', 7000, 180, 225, 105, '고대 룬 마력을 쏟아붓습니다.'),
                    subSkill: createMonsterSkill('mon-rgolem-debuff', '중력 압박', '💢', 'sub', 'damage', 'enemy_single', 4600, 145, 220, 0, '중력으로 방어력을 깎습니다.', { kind: 'defDown', durationMs: 2800, value: 20 }),
                },
                2,
                1
            ),
            ...spawnZoneSquad(
                {
                    monsterId: 'mon-dark-knight',
                    name: '흑요석 친위기사',
                    emoji: '⚔️',
                    role: '딜러',
                    combatRole: 'enemy-melee',
                    level: 27,
                    maxHp: 58000,
                    atk: 2850,
                    def: 510,
                    moveSpeed: 110,
                    attackIntervalMs: 920,
                    range: 72,
                    isBoss: false,
                    mainSkill: createMonsterSkill('mon-dk-slash2', '흑요석 강타', '⚔️', 'main', 'aoe_damage', 'enemy_aoe', 6800, 185, 92, 95, '광역 암흑 참격을 내리칩니다.'),
                    subSkill: createMonsterSkill('mon-dk-guard2', '철벽의 룬', '🛡️', 'sub', 'buff', 'self', 5400, 100, 75, 0, '방어력을 끌어올립니다.', { kind: 'defUp', durationMs: 3200, value: 25 }),
                },
                3,
                2
            ),
            ...spawnZoneSquad(
                {
                    monsterId: 'mon-spirit',
                    name: '심층 룬 술사',
                    emoji: '🔮',
                    role: '원거리',
                    combatRole: 'enemy-ranged',
                    level: 27,
                    maxHp: 44000,
                    atk: 2950,
                    def: 380,
                    moveSpeed: 102,
                    attackIntervalMs: 940,
                    range: 225,
                    isBoss: false,
                    mainSkill: createMonsterSkill('mon-rgolem-beam2', '룬 폭발', '💥', 'main', 'aoe_damage', 'enemy_aoe', 6800, 185, 225, 110, '룬 폭풍을 일으킵니다.'),
                    subSkill: createMonsterSkill('mon-rgolem-debuff2', '룬 침식', '🔮', 'sub', 'damage', 'enemy_single', 4600, 150, 220, 0, '마력탄을 발사합니다.'),
                },
                2,
                2
            ),
            {
                monsterId: 'mon-golem',
                name: '룬 스톤 가디언',
                emoji: '🗿',
                role: '탱커',
                combatRole: 'enemy-boss',
                level: 30,
                wave: 2,
                maxHp: 105000,
                atk: 3400,
                def: 640,
                moveSpeed: 84,
                attackIntervalMs: 1040,
                range: 84,
                isBoss: false,
                mainSkill: createMonsterSkill('mon-golem-quake', '대지 분쇄', '💥', 'main', 'aoe_damage', 'enemy_aoe', 6800, 200, 120, 120, '협곡을 울리는 지진을 일으켜 기절시킵니다.', { kind: 'stun', durationMs: 1000, value: 1 }),
                subSkill: createMonsterSkill('mon-golem-rune', '룬 폭주', '🔮', 'sub', 'buff', 'self', 5600, 100, 80, 0, '고대 룬이 빛나며 공격력이 상승합니다.', { kind: 'atkUp', durationMs: 3500, value: 28 }),
            },
        ],
    },
    {
        zoneId: 'zone-wyvern',
        name: '창공 와이번 둥지',
        monsterName: '홍련의 와이번 로드',
        emoji: '🦅',
        durationSec: 21600,
        entryCost: 240,
        minDishTier: 3,
        recommendedPower: 42000,
        rewardPoints: 2500,
        rewardAzitXp: 360,
        rewardMercXp: 700,
        lossMercXp: 180,
        dropMaterialId: 'mat-wyvern-jerky',
        dropMinQty: 4,
        dropMaxQty: 8,
        bonusMaterialId: 'mat-tactical-crest',
        bonusMaterialMinQty: 2,
        bonusMaterialMaxQty: 3,
        isBoss: true,
        requiredAzitLevel: 5,
        zoneTheme: 'theme-wyvern-peak',
        deathRiskPct: 50,
        description: '6시간 정예 보스 원정(3웨이브 15체)! 5~6★ 고성급 용병단과 정교한 파티 조합이 필수입니다.',
        cropDropPool: ['crop-strawberry', 'crop-blueberry'],
        itemDrops: [
            { itemId: 'item-revival-herb', chancePct: 100, minQty: 1, maxQty: 2 },
            { itemId: 'item-skill-tome', chancePct: 100, minQty: 1, maxQty: 2 },
            { itemId: 'item-phoenix-feather', chancePct: 40, minQty: 1, maxQty: 1 },
        ],
        upgradeMaterialDrops: [
            { materialId: 'mat-merc-core', chancePct: 100, minQty: 3, maxQty: 4 },
            { materialId: 'mat-tactical-crest', chancePct: 100, minQty: 2, maxQty: 3 },
            { materialId: 'mat-vera-essence', chancePct: 75, minQty: 1, maxQty: 2 },
        ],
        monsters: [
            ...spawnZoneSquad(
                {
                    monsterId: 'mon-dark-knight',
                    name: '비룡 척후기사',
                    emoji: '🦅',
                    role: '딜러',
                    combatRole: 'enemy-melee',
                    level: 35,
                    maxHp: 295000,
                    atk: 6600,
                    def: 1200,
                    moveSpeed: 112,
                    attackIntervalMs: 940,
                    range: 82,
                    isBoss: false,
                    mainSkill: createMonsterSkill('mon-wyv-g1', '비룡 돌진격', '🦅', 'main', 'damage', 'enemy_single', 6800, 190, 96, 0, '맹렬하게 돌진해 타격합니다.'),
                    subSkill: createMonsterSkill('mon-wyv-g2', '용린 수호', '🛡️', 'sub', 'shield', 'self', 5500, 100, 80, 0, '비늘 보호막을 두릅니다.', { kind: 'shield', durationMs: 3200, value: 22 }),
                },
                3,
                1
            ),
            ...spawnZoneSquad(
                {
                    monsterId: 'mon-flame-mage',
                    name: '화염 마도사',
                    emoji: '🔥',
                    role: '마법',
                    combatRole: 'enemy-ranged',
                    level: 35,
                    maxHp: 235000,
                    atk: 7100,
                    def: 980,
                    moveSpeed: 104,
                    attackIntervalMs: 930,
                    range: 225,
                    isBoss: false,
                    mainSkill: createMonsterSkill('mon-fm-inferno', '화염 폭풍', '🔥', 'main', 'aoe_damage', 'enemy_aoe', 6800, 200, 235, 120, '불길의 소용돌이로 화상을 입힙니다.', { kind: 'burn', durationMs: 3200, value: 880 }),
                    subSkill: createMonsterSkill('mon-fm-ember', '불꽃 탄환', '💥', 'sub', 'damage', 'enemy_single', 4400, 165, 230, 0, '뜨거운 불덩이를 날립니다.'),
                },
                2,
                1
            ),
            ...spawnZoneSquad(
                {
                    monsterId: 'mon-dark-knight',
                    name: '비룡 정예근위',
                    emoji: '🛡️',
                    role: '딜러',
                    combatRole: 'enemy-melee',
                    level: 37,
                    maxHp: 335000,
                    atk: 7050,
                    def: 1280,
                    moveSpeed: 114,
                    attackIntervalMs: 920,
                    range: 84,
                    isBoss: false,
                    mainSkill: createMonsterSkill('mon-wyv-g3', '열풍 참격', '🌪️', 'main', 'aoe_damage', 'enemy_aoe', 6800, 195, 100, 100, '방어력을 깎는 열풍을 일으킵니다.', { kind: 'defDown', durationMs: 3000, value: 22 }),
                    subSkill: createMonsterSkill('mon-wyv-g4', '전투 본능', '💢', 'sub', 'buff', 'self', 5400, 100, 80, 0, '공격력을 강화합니다.', { kind: 'atkUp', durationMs: 3200, value: 24 }),
                },
                3,
                2
            ),
            ...spawnZoneSquad(
                {
                    monsterId: 'mon-flame-mage',
                    name: '홍련 마도사',
                    emoji: '🔥',
                    role: '마법',
                    combatRole: 'enemy-ranged',
                    level: 37,
                    maxHp: 265000,
                    atk: 7500,
                    def: 1050,
                    moveSpeed: 105,
                    attackIntervalMs: 920,
                    range: 230,
                    isBoss: false,
                    mainSkill: createMonsterSkill('mon-fm-inferno2', '홍련 폭염', '🔥', 'main', 'aoe_damage', 'enemy_aoe', 6600, 205, 235, 125, '화염 폭풍을 일으킵니다.', { kind: 'burn', durationMs: 3200, value: 940 }),
                    subSkill: createMonsterSkill('mon-fm-ember2', '화염 창', '💥', 'sub', 'damage', 'enemy_single', 4400, 170, 230, 0, '집중 화염탄을 발사합니다.'),
                },
                2,
                2
            ),
            ...spawnZoneSquad(
                {
                    monsterId: 'mon-dark-knight',
                    name: '와이번 수호대',
                    emoji: '⚔️',
                    role: '딜러',
                    combatRole: 'enemy-melee',
                    level: 38,
                    maxHp: 370000,
                    atk: 7450,
                    def: 1380,
                    moveSpeed: 115,
                    attackIntervalMs: 910,
                    range: 86,
                    isBoss: false,
                    mainSkill: createMonsterSkill('mon-wyv-g5', '비룡 쇄도', '🦅', 'main', 'damage', 'enemy_single', 6600, 200, 96, 0, '치명적인 일격을 가합니다.'),
                    subSkill: createMonsterSkill('mon-wyv-g6', '강철 비늘', '🛡️', 'sub', 'shield', 'self', 5400, 100, 80, 0, '보호막을 펼칩니다.', { kind: 'shield', durationMs: 3200, value: 24 }),
                },
                2,
                3
            ),
            ...spawnZoneSquad(
                {
                    monsterId: 'mon-flame-mage',
                    name: '홍련 주술사',
                    emoji: '☄️',
                    role: '마법',
                    combatRole: 'enemy-ranged',
                    level: 38,
                    maxHp: 285000,
                    atk: 7850,
                    def: 1120,
                    moveSpeed: 106,
                    attackIntervalMs: 910,
                    range: 230,
                    isBoss: false,
                    mainSkill: createMonsterSkill('mon-fm-inferno3', '유성 화염', '☄️', 'main', 'aoe_damage', 'enemy_aoe', 6600, 205, 240, 130, '불덩이를 퍼붓습니다.', { kind: 'burn', durationMs: 3200, value: 1000 }),
                    subSkill: createMonsterSkill('mon-fm-ember3', '열기 파동', '🔥', 'sub', 'damage', 'enemy_single', 4200, 170, 230, 0, '강력한 화염구를 발사합니다.'),
                },
                2,
                3
            ),
            {
                monsterId: 'mon-wyvern',
                name: '홍련의 와이번 로드',
                emoji: '🦅',
                role: '보스',
                combatRole: 'enemy-boss',
                level: 40,
                wave: 3,
                maxHp: 780000,
                atk: 9200,
                def: 1650,
                moveSpeed: 116,
                attackIntervalMs: 900,
                range: 118,
                isBoss: true,
                mainSkill: createMonsterSkill('mon-wyv-breath', '홍련 화염 브레스', '🔥', 'main', 'aoe_damage', 'enemy_aoe', 6400, 230, 195, 145, '창공에서 불꽃 브레스를 쏟아부어 화상을 입힙니다.', { kind: 'burn', durationMs: 3400, value: 1200 }),
                subSkill: createMonsterSkill('mon-wyv-wing', '강풍 날개치기', '🌪️', 'sub', 'aoe_damage', 'enemy_aoe', 4600, 180, 130, 125, '강력한 바람으로 방어력을 떨어뜨립니다.', { kind: 'defDown', durationMs: 3200, value: 26 }),
            },
        ],
    },
    {
        zoneId: 'zone-dragon',
        name: '적염 고대 용의 심연',
        monsterName: '심연의 흑룡 바하무트',
        emoji: '🐉',
        durationSec: 28800,
        entryCost: 450,
        minDishTier: 3,
        recommendedPower: 110000,
        rewardPoints: 4500,
        rewardAzitXp: 580,
        rewardMercXp: 1200,
        lossMercXp: 280,
        dropMaterialId: 'mat-dragon-powder',
        dropMinQty: 6,
        dropMaxQty: 12,
        bonusMaterialId: 'mat-vera-essence',
        bonusMaterialMinQty: 2,
        bonusMaterialMaxQty: 4,
        isBoss: true,
        requiredAzitLevel: 6,
        zoneTheme: 'theme-dragon-abyss',
        deathRiskPct: 60,
        description: '최고 난이도 8시간 최종 원정(3웨이브 18체)! 7★ 초월 성급 용병단과 스페셜 영웅 카인이 요구되는 극한 군단전입니다.',
        cropDropPool: ['crop-strawberry', 'crop-pumpkin', 'crop-ginseng'],
        itemDrops: [
            { itemId: 'item-phoenix-feather', chancePct: 100, minQty: 1, maxQty: 2 },
            { itemId: 'item-skill-tome', chancePct: 100, minQty: 2, maxQty: 3 },
            { itemId: 'item-battle-elixir', chancePct: 100, minQty: 1, maxQty: 2 },
        ],
        upgradeMaterialDrops: [
            { materialId: 'mat-merc-core', chancePct: 100, minQty: 4, maxQty: 7 },
            { materialId: 'mat-tactical-crest', chancePct: 100, minQty: 3, maxQty: 5 },
            { materialId: 'mat-vera-essence', chancePct: 100, minQty: 2, maxQty: 4 },
        ],
        monsters: [
            ...spawnZoneSquad(
                {
                    monsterId: 'mon-dark-knight',
                    name: '용족 근위기사',
                    emoji: '🛡️',
                    role: '탱커',
                    combatRole: 'enemy-melee',
                    level: 46,
                    maxHp: 520000,
                    atk: 7600,
                    def: 1550,
                    moveSpeed: 112,
                    attackIntervalMs: 920,
                    range: 78,
                    isBoss: false,
                    mainSkill: createMonsterSkill('mon-dk-dragon-cleave', '용혈 참격', '⚔️', 'main', 'damage', 'enemy_single', 6400, 210, 92, 0, '강력한 일격으로 방어력을 붕괴시킵니다.', { kind: 'defDown', durationMs: 3200, value: 28 }),
                    subSkill: createMonsterSkill('mon-dk-dragon-aegis', '용린 방패', '🛡️', 'sub', 'shield', 'self', 5400, 100, 75, 0, '용비늘 보호막을 두릅니다.', { kind: 'shield', durationMs: 3500, value: 26 }),
                },
                4,
                1
            ),
            ...spawnZoneSquad(
                {
                    monsterId: 'mon-flame-mage',
                    name: '심연 화염술사',
                    emoji: '🔥',
                    role: '마법',
                    combatRole: 'enemy-ranged',
                    level: 46,
                    maxHp: 420000,
                    atk: 8200,
                    def: 1250,
                    moveSpeed: 104,
                    attackIntervalMs: 920,
                    range: 230,
                    isBoss: false,
                    mainSkill: createMonsterSkill('mon-fm-abyss', '심연의 불기둥', '☄️', 'main', 'aoe_damage', 'enemy_aoe', 6600, 225, 240, 135, '타오르는 불기둥으로 광역 피해를 줍니다.', { kind: 'burn', durationMs: 3400, value: 1100 }),
                    subSkill: createMonsterSkill('mon-fm-spark', '멸망의 불꽃', '🔥', 'sub', 'damage', 'enemy_single', 4200, 175, 235, 0, '집중 화염탄을 발사합니다.'),
                },
                2,
                1
            ),
            ...spawnZoneSquad(
                {
                    monsterId: 'mon-dark-knight',
                    name: '용족 친위기사',
                    emoji: '⚔️',
                    role: '탱커',
                    combatRole: 'enemy-melee',
                    level: 48,
                    maxHp: 580000,
                    atk: 8200,
                    def: 1680,
                    moveSpeed: 114,
                    attackIntervalMs: 910,
                    range: 80,
                    isBoss: false,
                    mainSkill: createMonsterSkill('mon-dk-dragon-cleave2', '흑룡 파쇄격', '⚔️', 'main', 'aoe_damage', 'enemy_aoe', 6400, 215, 96, 105, '용혈의 참격을 휘두릅니다.', { kind: 'defDown', durationMs: 3200, value: 30 }),
                    subSkill: createMonsterSkill('mon-dk-dragon-aegis2', '흑룡 가호', '🛡️', 'sub', 'shield', 'self', 5400, 100, 75, 0, '강력한 보호막을 생성합니다.', { kind: 'shield', durationMs: 3500, value: 28 }),
                },
                4,
                2
            ),
            ...spawnZoneSquad(
                {
                    monsterId: 'mon-flame-mage',
                    name: '심연 대마술사',
                    emoji: '☄️',
                    role: '마법',
                    combatRole: 'enemy-ranged',
                    level: 48,
                    maxHp: 460000,
                    atk: 8800,
                    def: 1350,
                    moveSpeed: 106,
                    attackIntervalMs: 910,
                    range: 235,
                    isBoss: false,
                    mainSkill: createMonsterSkill('mon-fm-abyss2', '지옥 불기둥', '☄️', 'main', 'aoe_damage', 'enemy_aoe', 6400, 230, 240, 140, '광역 흑염을 쏟아붓습니다.', { kind: 'burn', durationMs: 3400, value: 1200 }),
                    subSkill: createMonsterSkill('mon-fm-spark2', '심연의 화염구', '🔥', 'sub', 'damage', 'enemy_single', 4200, 180, 235, 0, '집중 화염탄을 발사합니다.'),
                },
                2,
                2
            ),
            ...spawnZoneSquad(
                {
                    monsterId: 'mon-dark-knight',
                    name: '흑룡 근위장',
                    emoji: '🛡️',
                    role: '탱커',
                    combatRole: 'enemy-melee',
                    level: 49,
                    maxHp: 640000,
                    atk: 8800,
                    def: 1800,
                    moveSpeed: 114,
                    attackIntervalMs: 900,
                    range: 82,
                    isBoss: false,
                    mainSkill: createMonsterSkill('mon-dk-dragon-cleave3', '용왕의 검격', '⚔️', 'main', 'aoe_damage', 'enemy_aoe', 6200, 220, 100, 110, '방어력을 무너뜨립니다.', { kind: 'defDown', durationMs: 3400, value: 30 }),
                    subSkill: createMonsterSkill('mon-dk-dragon-aegis3', '불멸의 용린', '🛡️', 'sub', 'shield', 'self', 5200, 100, 80, 0, '용비늘 보호막을 펼칩니다.', { kind: 'shield', durationMs: 3500, value: 28 }),
                },
                3,
                3
            ),
            ...spawnZoneSquad(
                {
                    monsterId: 'mon-flame-mage',
                    name: '흑염 대사제',
                    emoji: '🔥',
                    role: '마법',
                    combatRole: 'enemy-ranged',
                    level: 49,
                    maxHp: 500000,
                    atk: 9400,
                    def: 1450,
                    moveSpeed: 108,
                    attackIntervalMs: 900,
                    range: 235,
                    isBoss: false,
                    mainSkill: createMonsterSkill('mon-fm-abyss3', '종말의 흑염', '☄️', 'main', 'aoe_damage', 'enemy_aoe', 6200, 235, 240, 145, '흑염을 퍼붓습니다.', { kind: 'burn', durationMs: 3500, value: 1350 }),
                    subSkill: createMonsterSkill('mon-fm-spark3', '흑염 작열', '🔥', 'sub', 'damage', 'enemy_single', 4200, 185, 235, 0, '단일 화염 강타를 가합니다.'),
                },
                2,
                3
            ),
            {
                monsterId: 'mon-dragon',
                name: '심연의 흑룡 바하무트',
                emoji: '🐉',
                role: '보스',
                combatRole: 'enemy-boss',
                level: 50,
                wave: 3,
                maxHp: 1450000,
                atk: 11200,
                def: 2100,
                moveSpeed: 112,
                attackIntervalMs: 880,
                range: 128,
                isBoss: true,
                mainSkill: createMonsterSkill('mon-bahamut-megaflare', '메가 플레어', '🐉', 'main', 'aoe_damage', 'enemy_aoe', 6200, 260, 225, 175, '심연의 흑염을 쏟아부어 전장을 초토화합니다.', { kind: 'burn', durationMs: 3600, value: 1600 }),
                subSkill: createMonsterSkill('mon-bahamut-roar', '용왕의 위압', '💥', 'sub', 'aoe_damage', 'enemy_aoe', 4600, 195, 150, 145, '포효로 주변을 뒤흔들어 기절시킵니다.', { kind: 'stun', durationMs: 1100, value: 1 }),
            },
        ],
    },
];

export const AZIT_EXPEDITION_ZONES: AzitExpeditionZoneDef[] = BASE_AZIT_EXPEDITION_ZONES.map((z) => ({
    ...z,
    recommendedPower: Math.round(z.recommendedPower * AZIT_DIFFICULTY_STAT_MULTIPLIER),
    rewardPoints: Math.round(z.rewardPoints * AZIT_DIFFICULTY_REWARD_MULTIPLIER),
    rewardAzitXp: Math.round(z.rewardAzitXp * AZIT_DIFFICULTY_REWARD_MULTIPLIER),
    rewardMercXp: Math.round(z.rewardMercXp * AZIT_DIFFICULTY_REWARD_MULTIPLIER),
    lossMercXp: Math.round(z.lossMercXp * AZIT_DIFFICULTY_REWARD_MULTIPLIER),
    dropMinQty: z.dropMinQty * AZIT_DIFFICULTY_REWARD_MULTIPLIER,
    dropMaxQty: z.dropMaxQty * AZIT_DIFFICULTY_REWARD_MULTIPLIER,
    bonusMaterialMinQty:
        typeof z.bonusMaterialMinQty === 'number'
            ? z.bonusMaterialMinQty * AZIT_DIFFICULTY_REWARD_MULTIPLIER
            : undefined,
    bonusMaterialMaxQty:
        typeof z.bonusMaterialMaxQty === 'number'
            ? z.bonusMaterialMaxQty * AZIT_DIFFICULTY_REWARD_MULTIPLIER
            : undefined,
    itemDrops: z.itemDrops?.map((d) => ({
        ...d,
        minQty: d.minQty * AZIT_DIFFICULTY_REWARD_MULTIPLIER,
        maxQty: d.maxQty * AZIT_DIFFICULTY_REWARD_MULTIPLIER,
    })) ?? [],
    upgradeMaterialDrops: z.upgradeMaterialDrops?.map((d) => ({
        ...d,
        minQty: d.minQty * AZIT_DIFFICULTY_REWARD_MULTIPLIER,
        maxQty: d.maxQty * AZIT_DIFFICULTY_REWARD_MULTIPLIER,
    })),
    monsters: z.monsters.map((m) => scaleMonsterDifficulty(m, AZIT_DIFFICULTY_STAT_MULTIPLIER)),
}));

export const AZIT_LEVEL_TABLE: AzitLevelStep[] = [
    { level: 1, requiredXp: 0, title: '새내기 개척지', kitchenSlots: 1, maxChefs: 1, maxMercs: 3, maxPartySize: 2, maxActiveExpeditions: 2, gardenPlots: 6, maxFarmers: 0 },
    { level: 2, requiredXp: 80, title: '활기찬 초원 아지트', kitchenSlots: 1, maxChefs: 2, maxMercs: 4, maxPartySize: 3, maxActiveExpeditions: 2, gardenPlots: 6, maxFarmers: 0 },
    { level: 3, requiredXp: 220, title: '향긋한 비스트로 아지트', kitchenSlots: 2, maxChefs: 2, maxMercs: 5, maxPartySize: 3, maxActiveExpeditions: 2, gardenPlots: 6, maxFarmers: 0 },
    { level: 4, requiredXp: 460, title: '모험가 길드 쉼터', kitchenSlots: 2, maxChefs: 3, maxMercs: 7, maxPartySize: 3, maxActiveExpeditions: 2, gardenPlots: 6, maxFarmers: 0 },
    { level: 5, requiredXp: 820, title: '이중 원정 사령부', kitchenSlots: 2, maxChefs: 3, maxMercs: 7, maxPartySize: 3, maxActiveExpeditions: 3, gardenPlots: 7, maxFarmers: 0 },
    { level: 6, requiredXp: 1350, title: '황금 화덕 대저택', kitchenSlots: 3, maxChefs: 4, maxMercs: 7, maxPartySize: 3, maxActiveExpeditions: 3, gardenPlots: 7, maxFarmers: 0 },
    { level: 7, requiredXp: 2100, title: '로열 토벌 기사단 본부', kitchenSlots: 3, maxChefs: 4, maxMercs: 7, maxPartySize: 3, maxActiveExpeditions: 3, gardenPlots: 7, maxFarmers: 0 },
    { level: 8, requiredXp: 3100, title: '영웅의 성채 아지트', kitchenSlots: 3, maxChefs: 4, maxMercs: 7, maxPartySize: 3, maxActiveExpeditions: 3, gardenPlots: 7, maxFarmers: 0 },
    { level: 9, requiredXp: 4400, title: '그랜드 마스터 요새', kitchenSlots: 3, maxChefs: 4, maxMercs: 7, maxPartySize: 3, maxActiveExpeditions: 3, gardenPlots: 7, maxFarmers: 0 },
    { level: 10, requiredXp: 6200, title: '전설의 베라 왕국 아지트', kitchenSlots: 3, maxChefs: 4, maxMercs: 7, maxPartySize: 3, maxActiveExpeditions: 3, gardenPlots: 8, maxFarmers: 0 },
    { level: 11, requiredXp: 8300, title: '은빛 개척단 전초기지', kitchenSlots: 3, maxChefs: 4, maxMercs: 6, maxPartySize: 3, maxActiveExpeditions: 3, gardenPlots: 8, maxFarmers: 0 },
    { level: 12, requiredXp: 10700, title: '비옥한 햇살 농원', kitchenSlots: 3, maxChefs: 4, maxMercs: 6, maxPartySize: 3, maxActiveExpeditions: 4, gardenPlots: 8, maxFarmers: 0 },
    { level: 13, requiredXp: 13400, title: '상아탑 보급 장원', kitchenSlots: 3, maxChefs: 4, maxMercs: 6, maxPartySize: 3, maxActiveExpeditions: 4, gardenPlots: 8, maxFarmers: 0 },
    { level: 14, requiredXp: 16400, title: '황금 이삭 영지', kitchenSlots: 3, maxChefs: 4, maxMercs: 6, maxPartySize: 3, maxActiveExpeditions: 4, gardenPlots: 8, maxFarmers: 0 },
    { level: 15, requiredXp: 19700, title: '수호자의 성역 농장', kitchenSlots: 3, maxChefs: 4, maxMercs: 6, maxPartySize: 3, maxActiveExpeditions: 4, gardenPlots: 9, maxFarmers: 0 },
    { level: 16, requiredXp: 23300, title: '번영의 길드 대농원', kitchenSlots: 3, maxChefs: 4, maxMercs: 6, maxPartySize: 3, maxActiveExpeditions: 4, gardenPlots: 9, maxFarmers: 0 },
    { level: 17, requiredXp: 27200, title: '창공의 바람 요새', kitchenSlots: 3, maxChefs: 4, maxMercs: 6, maxPartySize: 3, maxActiveExpeditions: 4, gardenPlots: 9, maxFarmers: 0 },
    { level: 18, requiredXp: 31400, title: '성좌의 축복 영지', kitchenSlots: 3, maxChefs: 4, maxMercs: 6, maxPartySize: 3, maxActiveExpeditions: 4, gardenPlots: 9, maxFarmers: 0 },
    { level: 19, requiredXp: 35900, title: '여명의 대공국 아지트', kitchenSlots: 3, maxChefs: 4, maxMercs: 6, maxPartySize: 3, maxActiveExpeditions: 4, gardenPlots: 9, maxFarmers: 0 },
    { level: 20, requiredXp: 40700, title: '농부 길드 개척령', kitchenSlots: 3, maxChefs: 4, maxMercs: 6, maxPartySize: 3, maxActiveExpeditions: 4, gardenPlots: 10, maxFarmers: 1 },
    { level: 21, requiredXp: 45900, title: '청록빛 숲의 장원', kitchenSlots: 3, maxChefs: 4, maxMercs: 6, maxPartySize: 3, maxActiveExpeditions: 4, gardenPlots: 10, maxFarmers: 1 },
    { level: 22, requiredXp: 51500, title: '정령이 깃든 온실', kitchenSlots: 3, maxChefs: 4, maxMercs: 6, maxPartySize: 3, maxActiveExpeditions: 4, gardenPlots: 10, maxFarmers: 1 },
    { level: 23, requiredXp: 57500, title: '백은 기사단 농원', kitchenSlots: 3, maxChefs: 4, maxMercs: 6, maxPartySize: 3, maxActiveExpeditions: 4, gardenPlots: 10, maxFarmers: 1 },
    { level: 24, requiredXp: 63900, title: '풍요의 대지 성채', kitchenSlots: 3, maxChefs: 4, maxMercs: 6, maxPartySize: 3, maxActiveExpeditions: 4, gardenPlots: 10, maxFarmers: 1 },
    { level: 25, requiredXp: 70700, title: '황금 호박 대영지', kitchenSlots: 3, maxChefs: 4, maxMercs: 6, maxPartySize: 3, maxActiveExpeditions: 4, gardenPlots: 11, maxFarmers: 1 },
    { level: 26, requiredXp: 77900, title: '붉은 노을 왕립 농장', kitchenSlots: 3, maxChefs: 4, maxMercs: 6, maxPartySize: 3, maxActiveExpeditions: 4, gardenPlots: 11, maxFarmers: 1 },
    { level: 27, requiredXp: 85500, title: '고대 수호수의 쉼터', kitchenSlots: 3, maxChefs: 4, maxMercs: 6, maxPartySize: 3, maxActiveExpeditions: 4, gardenPlots: 11, maxFarmers: 1 },
    { level: 28, requiredXp: 93500, title: '비취빛 현자의 정원', kitchenSlots: 3, maxChefs: 4, maxMercs: 6, maxPartySize: 3, maxActiveExpeditions: 4, gardenPlots: 11, maxFarmers: 1 },
    { level: 29, requiredXp: 101900, title: '별빛 마도원의 영지', kitchenSlots: 3, maxChefs: 4, maxMercs: 6, maxPartySize: 3, maxActiveExpeditions: 4, gardenPlots: 11, maxFarmers: 1 },
    { level: 30, requiredXp: 110700, title: '왕실 직할 대농장', kitchenSlots: 3, maxChefs: 4, maxMercs: 6, maxPartySize: 3, maxActiveExpeditions: 4, gardenPlots: 12, maxFarmers: 1 },
    { level: 31, requiredXp: 120000, title: '오색 무지개 비경', kitchenSlots: 3, maxChefs: 4, maxMercs: 6, maxPartySize: 3, maxActiveExpeditions: 4, gardenPlots: 12, maxFarmers: 1 },
    { level: 32, requiredXp: 129800, title: '백금 수확단 본부', kitchenSlots: 3, maxChefs: 4, maxMercs: 6, maxPartySize: 3, maxActiveExpeditions: 4, gardenPlots: 12, maxFarmers: 1 },
    { level: 33, requiredXp: 140100, title: '용의 숨결 온실 성채', kitchenSlots: 3, maxChefs: 4, maxMercs: 6, maxPartySize: 3, maxActiveExpeditions: 4, gardenPlots: 12, maxFarmers: 1 },
    { level: 34, requiredXp: 150900, title: '천공 정원의 관문', kitchenSlots: 3, maxChefs: 4, maxMercs: 6, maxPartySize: 3, maxActiveExpeditions: 4, gardenPlots: 12, maxFarmers: 1 },
    { level: 35, requiredXp: 162200, title: '쌍둥이 농부 대영지', kitchenSlots: 3, maxChefs: 4, maxMercs: 6, maxPartySize: 3, maxActiveExpeditions: 4, gardenPlots: 13, maxFarmers: 2 },
    { level: 36, requiredXp: 174000, title: '천년 영약의 계곡', kitchenSlots: 3, maxChefs: 4, maxMercs: 6, maxPartySize: 3, maxActiveExpeditions: 4, gardenPlots: 13, maxFarmers: 2 },
    { level: 37, requiredXp: 186300, title: '태양왕의 황금 성소', kitchenSlots: 3, maxChefs: 4, maxMercs: 6, maxPartySize: 3, maxActiveExpeditions: 4, gardenPlots: 13, maxFarmers: 2 },
    { level: 38, requiredXp: 199100, title: '대현자의 아카데미 농원', kitchenSlots: 3, maxChefs: 4, maxMercs: 6, maxPartySize: 3, maxActiveExpeditions: 4, gardenPlots: 13, maxFarmers: 2 },
    { level: 39, requiredXp: 212400, title: '성운의 축복 요새', kitchenSlots: 3, maxChefs: 4, maxMercs: 6, maxPartySize: 3, maxActiveExpeditions: 4, gardenPlots: 13, maxFarmers: 2 },
    { level: 40, requiredXp: 226200, title: '제국 최상급 영빈 장원', kitchenSlots: 3, maxChefs: 4, maxMercs: 6, maxPartySize: 3, maxActiveExpeditions: 4, gardenPlots: 14, maxFarmers: 2 },
    { level: 41, requiredXp: 240600, title: '영원한 봄의 낙원', kitchenSlots: 3, maxChefs: 4, maxMercs: 6, maxPartySize: 3, maxActiveExpeditions: 4, gardenPlots: 14, maxFarmers: 2 },
    { level: 42, requiredXp: 255600, title: '심연 트러플 성역', kitchenSlots: 3, maxChefs: 4, maxMercs: 6, maxPartySize: 3, maxActiveExpeditions: 4, gardenPlots: 14, maxFarmers: 2 },
    { level: 43, requiredXp: 271200, title: '은하수 별빛 궁전', kitchenSlots: 3, maxChefs: 4, maxMercs: 6, maxPartySize: 3, maxActiveExpeditions: 4, gardenPlots: 14, maxFarmers: 2 },
    { level: 44, requiredXp: 287400, title: '황혼의 대군주 요새', kitchenSlots: 3, maxChefs: 4, maxMercs: 6, maxPartySize: 3, maxActiveExpeditions: 4, gardenPlots: 14, maxFarmers: 2 },
    { level: 45, requiredXp: 304200, title: '신화의 대지 아발론', kitchenSlots: 3, maxChefs: 4, maxMercs: 6, maxPartySize: 3, maxActiveExpeditions: 4, gardenPlots: 15, maxFarmers: 2 },
    { level: 46, requiredXp: 321600, title: '초월자의 황금 수목원', kitchenSlots: 3, maxChefs: 4, maxMercs: 6, maxPartySize: 3, maxActiveExpeditions: 4, gardenPlots: 15, maxFarmers: 2 },
    { level: 47, requiredXp: 339600, title: '성황의 천상 대정원', kitchenSlots: 3, maxChefs: 4, maxMercs: 6, maxPartySize: 3, maxActiveExpeditions: 4, gardenPlots: 15, maxFarmers: 2 },
    { level: 48, requiredXp: 358200, title: '불멸의 아르카디아 성채', kitchenSlots: 3, maxChefs: 4, maxMercs: 6, maxPartySize: 3, maxActiveExpeditions: 4, gardenPlots: 15, maxFarmers: 2 },
    { level: 49, requiredXp: 377400, title: '창세의 에덴 전당', kitchenSlots: 3, maxChefs: 4, maxMercs: 6, maxPartySize: 3, maxActiveExpeditions: 4, gardenPlots: 15, maxFarmers: 2 },
    { level: 50, requiredXp: 397200, title: '절대군주의 달빛 에덴', kitchenSlots: 3, maxChefs: 4, maxMercs: 6, maxPartySize: 3, maxActiveExpeditions: 4, gardenPlots: 16, maxFarmers: 2 },
];

export const AZIT_ITEMS: AzitItemDef[] = [
    {
        itemId: 'item-revival-herb',
        name: '생명의 약초',
        emoji: '🌿',
        category: 'revival',
        shopPrice: 150,
        requiredAzitLevel: 1,
        description: '원정에서 쓰러진 용병 1명을 소생시켜 즉시 캠프 대기 상태로 복귀시킵니다.',
    },
    {
        itemId: 'item-phoenix-feather',
        name: '불사조의 깃털',
        emoji: '🪶',
        category: 'revival',
        shopPrice: 420,
        requiredAzitLevel: 3,
        bonusMercXp: 30,
        description: '쓰러진 용병 1명을 즉시 부활시키고 보너스 전투 경험치 +30을 부여합니다.',
    },
    {
        itemId: 'item-skill-stone',
        name: '전술 연마석',
        emoji: '💎',
        category: 'skill_mat',
        shopPrice: null,
        requiredAzitLevel: 1,
        description: '용병의 서브 스킬 레벨(Lv.1~10)을 강화하는 마법 연마석입니다.',
    },
    {
        itemId: 'item-skill-tome',
        name: '비전 스킬 교본',
        emoji: '📘',
        category: 'skill_mat',
        shopPrice: null,
        requiredAzitLevel: 3,
        description: '용병의 고유 메인 스킬 레벨(Lv.1~10)을 강화하는 고급 전술 교본입니다.',
    },
    {
        itemId: 'item-battle-elixir',
        name: '투지의 비약',
        emoji: '⚗️',
        category: 'consumable',
        shopPrice: 120,
        requiredAzitLevel: 1,
        description: '원정 또는 베라의 탑 출전 시 파티 전원 공격력과 최대 체력을 +12% 높여줍니다.',
    },
];

export const AZIT_CRAFT_RECIPES: AzitCraftRecipeDef[] = [
    {
        recipeId: 'craft-revival-herb',
        resultItemId: 'item-revival-herb',
        resultQty: 1,
        name: '생명의 약초 조합',
        emoji: '🌿',
        requiredAzitLevel: 1,
        pointsCost: 40,
        ingredients: [
            { kind: 'crop', id: 'crop-lettuce', qty: 2 },
            { kind: 'material', id: 'mat-slime-jelly', qty: 2 },
        ],
        description: '유기농 청상추와 슬라임 젤리를 정제해 부활 약초를 조합합니다.',
    },
    {
        recipeId: 'craft-battle-elixir',
        resultItemId: 'item-battle-elixir',
        resultQty: 1,
        name: '투지의 비약 연성',
        emoji: '⚗️',
        requiredAzitLevel: 1,
        pointsCost: 50,
        ingredients: [
            { kind: 'crop', id: 'crop-pepper', qty: 2 },
            { kind: 'crop', id: 'crop-tomato', qty: 1 },
            { kind: 'material', id: 'mat-goblin-spice', qty: 1 },
        ],
        description: '알싸한 고추와 고블린 향신료로 전투력을 끌어올리는 비약을 제조합니다.',
    },
    {
        recipeId: 'craft-phoenix-feather',
        resultItemId: 'item-phoenix-feather',
        resultQty: 1,
        name: '불사조의 깃털 비법',
        emoji: '🪶',
        requiredAzitLevel: 5,
        pointsCost: 120,
        ingredients: [
            { kind: 'crop', id: 'crop-strawberry', qty: 2 },
            { kind: 'material', id: 'mat-wyvern-jerky', qty: 1 },
            { kind: 'material', id: 'mat-dragon-powder', qty: 1 },
        ],
        description: '드래곤 비늘 가루의 불꽃을 담아 최상급 부활 깃털을 연성합니다.',
    },
];

export function getPlotUnlockDef(plotIndex: number): AzitPlotUnlockDef | undefined {
    return AZIT_PLOT_UNLOCKS.find((p) => p.plotIndex === plotIndex);
}

export function getFertilizerDef(fertilizerId: string): AzitFertilizerDef | undefined {
    return AZIT_FERTILIZERS.find((f) => f.fertilizerId === fertilizerId);
}

export function getSoilLevelDef(level: number): AzitSoilLevelDef | undefined {
    return AZIT_SOIL_LEVELS.find((s) => s.level === level);
}

export function getNextSoilLevelDef(currentLevel: number): AzitSoilLevelDef | undefined {
    if (currentLevel >= MAX_SOIL_LEVEL) return undefined;
    return AZIT_SOIL_LEVELS.find((s) => s.level === currentLevel + 1);
}

export function calculateHarvestYieldWithSoil(
    baseYield: number,
    soilLevel: number,
    rollPct?: number
): SoilHarvestYieldResult {
    const safeBase = Math.max(0, Math.floor(baseYield));
    const clampedSoil = Math.max(0, Math.min(MAX_SOIL_LEVEL, Math.floor(soilLevel)));
    const soilDef = getSoilLevelDef(clampedSoil);
    const guaranteedBonus = soilDef ? soilDef.guaranteedBonusYield : 0;
    const bonusChancePct = soilDef ? soilDef.bonusChancePct : 0;
    let chanceBonus = 0;
    if (bonusChancePct > 0) {
        const roll = typeof rollPct === 'number' ? rollPct : crypto.randomInt(1, 101);
        if (roll <= bonusChancePct) {
            chanceBonus = 1;
        }
    }
    const totalBonus = guaranteedBonus + chanceBonus;
    return {
        baseYield: safeBase,
        guaranteedBonus,
        chanceBonus,
        totalBonus,
        totalYield: safeBase + totalBonus,
    };
}

export function getCropDef(cropId: string): AzitCropDef | undefined {
    return AZIT_CROPS.find((c) => c.cropId === cropId);
}

export function getMaterialDef(materialId: string): AzitMaterialDef | undefined {
    return AZIT_MATERIALS.find((m) => m.materialId === materialId);
}

export function getRecipeDef(recipeId: string): AzitRecipeDef | undefined {
    return AZIT_RECIPES.find((r) => r.recipeId === recipeId);
}

export function getChefDef(chefCode: string): AzitChefDef | undefined {
    return AZIT_CHEFS.find((c) => c.chefCode === chefCode);
}

export function getMercDef(mercCode: string): AzitMercenaryDef | undefined {
    return AZIT_MERCENARIES.find((m) => m.mercCode === mercCode);
}

export function getZoneDef(zoneId: string): AzitExpeditionZoneDef | undefined {
    return AZIT_EXPEDITION_ZONES.find((z) => z.zoneId === zoneId);
}

export function getFarmerDef(farmerCode: string): AzitFarmerDef | undefined {
    return AZIT_FARMERS.find((f) => f.farmerCode === farmerCode);
}

export function getFarmerLevelStats(level: number): AzitFarmerLevelStats {
    const safeRaw = Number.isFinite(level) ? Math.floor(level) : 1;
    const lv = Math.max(1, Math.min(MAX_FARMER_LEVEL, safeRaw));

    if (lv <= 4) {
        return {
            level: lv,
            grade: 1,
            gradeName: '견습 농부',
            roles: ['water'],
            workIntervalMs: Math.round(120 - ((lv - 1) * 30) / 3) * 1000,
            waterCooldownReductionPct: Math.round(2 + ((lv - 1) * 4) / 3),
        };
    }
    if (lv <= 9) {
        return {
            level: lv,
            grade: 2,
            gradeName: '숙련 농부',
            roles: ['water', 'harvest'],
            workIntervalMs: Math.round(75 - ((lv - 5) * 25) / 4) * 1000,
            waterCooldownReductionPct: Math.round(8 + ((lv - 5) * 6) / 4),
        };
    }
    if (lv <= 14) {
        return {
            level: lv,
            grade: 3,
            gradeName: '전문 농부',
            roles: ['water', 'harvest', 'plant'],
            workIntervalMs: Math.round(40 - ((lv - 10) * 15) / 4) * 1000,
            waterCooldownReductionPct: Math.round(15 + ((lv - 10) * 7) / 4),
        };
    }
    return {
        level: lv,
        grade: 4,
        gradeName: '마스터 농부',
        roles: ['water', 'harvest', 'plant', 'fertilize'],
        workIntervalMs: Math.round(20 - ((lv - 15) * 10) / 5) * 1000,
        waterCooldownReductionPct: Math.round(24 + ((lv - 15) * 6) / 5),
    };
}

export function getFarmerNextLevelXp(currentLevel: number): number {
    const safeRaw = Number.isFinite(currentLevel) ? Math.floor(currentLevel) : 1;
    return Math.max(1, Math.min(MAX_FARMER_LEVEL, safeRaw)) * 25;
}

export function getFarmerUpgradeCost(currentLevel: number): number {
    const safeRaw = Number.isFinite(currentLevel) ? Math.floor(currentLevel) : 1;
    return 80 * Math.max(1, Math.min(MAX_FARMER_LEVEL, safeRaw));
}

export function getAzitLevelInfo(xp: number): AzitLevelStep & {
    nextLevelXp: number | null;
    progressPct: number;
} {
    const safeXp = Number.isFinite(xp) ? Math.max(0, Math.floor(xp)) : 0;
    let current = AZIT_LEVEL_TABLE[0];
    for (const step of AZIT_LEVEL_TABLE) {
        if (safeXp >= step.requiredXp) {
            current = step;
        }
    }
    const nextStep = AZIT_LEVEL_TABLE.find((s) => s.level === current.level + 1);
    if (!nextStep) {
        return {
            ...current,
            nextLevelXp: null,
            progressPct: 100,
        };
    }
    const span = Math.max(1, nextStep.requiredXp - current.requiredXp);
    const gained = Math.max(0, safeXp - current.requiredXp);
    const progressPct = Math.min(100, Math.max(0, Math.round((gained / span) * 100)));
    return {
        ...current,
        nextLevelXp: nextStep.requiredXp,
        progressPct,
    };
}

export function getChefUpgradeCost(currentLevel: number): number {
    return 50 * Math.max(1, currentLevel);
}

export function getChefEffectiveStats(
    chefCode: AzitChefCode | null | undefined,
    level: number
): { speedBonusPct: number; greatChancePct: number } {
    if (!chefCode) {
        return { speedBonusPct: 0, greatChancePct: 0 };
    }
    const def = getChefDef(chefCode);
    if (!def) {
        return { speedBonusPct: 0, greatChancePct: 0 };
    }
    const bonusLv = Math.max(0, level - 1);
    return {
        speedBonusPct: Math.min(MAX_CHEF_SPEED_BONUS_PCT, def.baseSpeedBonusPct + bonusLv * 1),
        greatChancePct: Math.min(70, def.baseGreatChancePct + bonusLv * 2),
    };
}

export function getEffectiveCookDurationSec(baseDurationSec: number, speedBonusPct: number): number {
    const clampedSpeed = Math.max(0, Math.min(MAX_CHEF_SPEED_BONUS_PCT, speedBonusPct));
    return Math.max(MIN_COOK_DURATION_SEC, Math.round(baseDurationSec * (1 - clampedSpeed / 100)));
}

export function getDishSellPrice(recipe: AzitRecipeDef, quality: AzitDishQuality = 'normal'): number {
    return quality === 'special'
        ? Math.round(recipe.sellPrice * SPECIAL_DISH_SELL_MULTIPLIER)
        : recipe.sellPrice;
}

export function getDishMaxWinRateCap(tier: 1 | 2 | 3 | 4, quality: AzitDishQuality = 'normal'): number {
    const baseCap = DISH_TIER_MAX_WIN_RATE[tier] ?? 95;
    return Math.min(99, baseCap + (quality === 'special' ? 1 : 0));
}

export function getDishEffectiveBuffs(
    recipe: AzitRecipeDef,
    quality: AzitDishQuality = 'normal'
): AzitDishEffectiveBuffs {
    const maxWinRateCap = getDishMaxWinRateCap(recipe.tier, quality);
    if (quality !== 'special') {
        return {
            powerBonusPct: recipe.powerBonusPct,
            winRateBonusPct: recipe.winRateBonusPct,
            rewardBonusPct: recipe.rewardBonusPct,
            mercXpBonusPct: recipe.mercXpBonusPct,
            expeditionSpeedBonusPct: recipe.expeditionSpeedBonusPct,
            maxWinRateCap,
        };
    }
    return {
        powerBonusPct: Math.round(recipe.powerBonusPct * SPECIAL_DISH_BUFF_MULTIPLIER),
        winRateBonusPct: Math.round(recipe.winRateBonusPct * SPECIAL_DISH_BUFF_MULTIPLIER),
        rewardBonusPct:
            recipe.rewardBonusPct > 0
                ? Math.round(recipe.rewardBonusPct * SPECIAL_DISH_BUFF_MULTIPLIER)
                : 2,
        mercXpBonusPct: Math.round(recipe.mercXpBonusPct * SPECIAL_DISH_BUFF_MULTIPLIER),
        expeditionSpeedBonusPct: Math.min(
            30,
            recipe.expeditionSpeedBonusPct > 0
                ? Math.round(recipe.expeditionSpeedBonusPct * SPECIAL_DISH_BUFF_MULTIPLIER)
                : 2
        ),
        maxWinRateCap,
    };
}

/**
 * @deprecated Legacy gold upgrade helper retained only for pre-M2 compilation compatibility.
 * Body/skill upgrades MUST use `getMercBodyUpgradeCost` and `getMercSkillUpgradeCost` (dedicated materials only).
 */
export function getMercUpgradeCost(currentLevel: number): number {
    return 40 * Math.max(1, currentLevel);
}

export function getMercNextXp(currentLevel: number): number {
    const n = Math.max(1, Number.isFinite(currentLevel) ? Math.floor(currentLevel) : 1);
    return Math.round((100 + n * 40 + n * n * 5.5 + Math.pow(n, 3) * 0.76) / 10) * 10;
}

export function getMercAttributesAtLevel(
    mercCode: string,
    level: number,
    upgradeLevel = 0,
    starLevel = 1
): AzitMercAttributes {
    const def = getMercDef(mercCode) ?? AZIT_MERCENARIES[0];
    const rawLv = Number.isFinite(level) ? Math.floor(level) : 1;
    const rawUp = Number.isFinite(upgradeLevel) ? Math.floor(upgradeLevel) : 0;
    const safeLv = Math.max(1, Math.min(def.maxLevel, rawLv));
    const safeUp = Math.max(0, Math.min(MAX_MERC_UPGRADE_LEVEL, rawUp));
    const starBonus = getMercStarAttrBonus(starLevel);
    const baseStr = Math.round(
        def.baseAttributes.str +
            (safeLv - 1) * def.attributesPerLevel.str +
            safeUp * def.attributesPerUpgrade.str +
            starBonus
    );
    const baseAgi = Math.round(
        def.baseAttributes.agi +
            (safeLv - 1) * def.attributesPerLevel.agi +
            safeUp * def.attributesPerUpgrade.agi +
            starBonus
    );
    const baseInt = Math.round(
        def.baseAttributes.int +
            (safeLv - 1) * def.attributesPerLevel.int +
            safeUp * def.attributesPerUpgrade.int +
            starBonus
    );
    const baseWis = Math.round(
        def.baseAttributes.wis +
            (safeLv - 1) * def.attributesPerLevel.wis +
            safeUp * def.attributesPerUpgrade.wis +
            starBonus
    );
    // 카인 패시브 [태양의 화신]: 힘·민첩성·지능 300% 효과 (×3)
    const kainStatMult = def.mercCode === 'merc-kain' ? 3 : 1;
    return {
        str: baseStr * kainStatMult,
        agi: baseAgi * kainStatMult,
        int: baseInt * kainStatMult,
        wis: baseWis,
    };
}

export function getMercenaryEffectivePower(
    mercCode: string,
    level: number,
    upgradeLevel = 0,
    mainSkillLevel = 1,
    subSkillLevel = 1,
    passiveSkillLevel = 1,
    starLevel = 1
): number {
    const def = getMercDef(mercCode);
    if (!def) return 0;
    const safeLv = Math.max(1, Math.min(def.maxLevel, Number.isFinite(level) ? Math.floor(level) : 1));
    const safeUp = Math.max(0, Math.min(MAX_MERC_UPGRADE_LEVEL, Number.isFinite(upgradeLevel) ? Math.floor(upgradeLevel) : 0));
    const safeMain = Math.max(1, Math.min(MAX_SKILL_LEVEL, Number.isFinite(mainSkillLevel) ? Math.floor(mainSkillLevel) : 1));
    const safeSub = Math.max(1, Math.min(MAX_SKILL_LEVEL, Number.isFinite(subSkillLevel) ? Math.floor(subSkillLevel) : 1));
    const safePassive = Math.max(1, Math.min(MAX_SKILL_LEVEL, Number.isFinite(passiveSkillLevel) ? Math.floor(passiveSkillLevel) : 1));
    const lvScale = 1 + (safeLv - 1) * 0.14;
    const bodyScale = 1 + safeUp * 0.19 + (safeUp >= 6 ? (safeUp - 5) * 0.05 : 0);
    const skillScale = 1 + (safeMain + safeSub + safePassive - 3) * 0.025;
    const starScale = getMercStarMultiplier(starLevel);
    return Math.round(def.basePower * lvScale * bodyScale * skillScale * starScale);
}

function makeMaterialReq(materialId: AzitMaterialId, qty: number): AzitMercUpgradeMaterialReq {
    const mat = getMaterialDef(materialId);
    return {
        materialId,
        name: mat?.name ?? materialId,
        emoji: mat?.emoji ?? '💠',
        qty,
    };
}

export function getMercBodyUpgradeCost(currentUpgradeLevel: number): AzitMercUpgradeCost | null {
    const safeUp = Number.isFinite(currentUpgradeLevel) ? Math.floor(currentUpgradeLevel) : 0;
    if (safeUp < 0 || safeUp >= MAX_MERC_UPGRADE_LEVEL) return null;
    const coreQty = [2, 3, 5, 7, 10, 12, 15, 18, 22, 28][safeUp] ?? 10;
    const materials: AzitMercUpgradeMaterialReq[] = [makeMaterialReq('mat-merc-core', coreQty)];
    if (safeUp >= 5) {
        const essenceQty = [2, 3, 5, 7, 10][safeUp - 5] ?? 2;
        materials.push(makeMaterialReq('mat-vera-essence', essenceQty));
    }
    return { materials };
}

export function getMercSkillUpgradeCost(
    skillSlot: 'main' | 'sub' | 'passive',
    currentSkillLevel: number
): AzitMercUpgradeCost | null {
    const safeLv = Number.isFinite(currentSkillLevel) ? Math.floor(currentSkillLevel) : 1;
    if (safeLv < 1 || safeLv >= MAX_SKILL_LEVEL) return null;
    const crestQty = skillSlot === 'main' ? safeLv + 1 : safeLv;
    const materials: AzitMercUpgradeMaterialReq[] = [makeMaterialReq('mat-tactical-crest', crestQty)];
    if (safeLv >= 5) {
        materials.push(makeMaterialReq('mat-vera-essence', safeLv - 4));
    }
    return { materials };
}

export function getMercNextBodyStatDelta(
    mercCode: AzitMercCode,
    level: number,
    currentUpgradeLevel: number,
    mainSkillLevel = 1,
    subSkillLevel = 1,
    passiveSkillLevel = 1,
    starLevel = 1
): AzitMercStatDelta | null {
    const safeUp = Number.isFinite(currentUpgradeLevel) ? Math.floor(currentUpgradeLevel) : 0;
    if (safeUp < 0 || safeUp >= MAX_MERC_UPGRADE_LEVEL) return null;
    const cur = getMercenaryCombatStats(
        mercCode,
        level,
        mainSkillLevel,
        subSkillLevel,
        safeUp,
        passiveSkillLevel,
        starLevel
    );
    const next = getMercenaryCombatStats(
        mercCode,
        level,
        mainSkillLevel,
        subSkillLevel,
        safeUp + 1,
        passiveSkillLevel,
        starLevel
    );
    const curPow = getMercenaryEffectivePower(mercCode, level, safeUp, mainSkillLevel, subSkillLevel, passiveSkillLevel, starLevel);
    const nextPow = getMercenaryEffectivePower(mercCode, level, safeUp + 1, mainSkillLevel, subSkillLevel, passiveSkillLevel, starLevel);
    return {
        hp: next.hp - cur.hp,
        atk: next.atk - cur.atk,
        def: next.def - cur.def,
        moveSpeed: next.moveSpeed - cur.moveSpeed,
        critPct: next.critPct - cur.critPct,
        power: nextPow - curPow,
        attributes: {
            str: next.attributes.str - cur.attributes.str,
            agi: next.attributes.agi - cur.attributes.agi,
            int: next.attributes.int - cur.attributes.int,
            wis: next.attributes.wis - cur.attributes.wis,
        },
    };
}

export function getMercUpgradeCostsBundle(params: {
    mercCode: AzitMercCode;
    level: number;
    upgradeLevel: number;
    mainSkillLevel: number;
    subSkillLevel: number;
    passiveSkillLevel: number;
    starLevel?: number;
}): {
    bodyUpgradeCost: AzitMercUpgradeCost | null;
    nextBodyStatDelta: AzitMercStatDelta | null;
    skillUpgradeCosts: AzitMercSkillUpgradeCosts;
} {
    return {
        bodyUpgradeCost: getMercBodyUpgradeCost(params.upgradeLevel),
        nextBodyStatDelta: getMercNextBodyStatDelta(
            params.mercCode,
            params.level,
            params.upgradeLevel,
            params.mainSkillLevel,
            params.subSkillLevel,
            params.passiveSkillLevel,
            params.starLevel ?? 1
        ),
        skillUpgradeCosts: {
            main: getMercSkillUpgradeCost('main', params.mainSkillLevel),
            sub: getMercSkillUpgradeCost('sub', params.subSkillLevel),
            passive: getMercSkillUpgradeCost('passive', params.passiveSkillLevel),
        },
    };
}

export function calculateExpeditionWinRate(params: {
    mercenaries: Array<{
        mercCode: string;
        level: number;
        upgradeLevel?: number;
        mainSkillLevel?: number;
        subSkillLevel?: number;
        passiveSkillLevel?: number;
        starLevel?: number;
    }>;
    recipeId: AzitRecipeId;
    zoneId: AzitZoneId;
    dishQuality?: AzitDishQuality;
    elixirBoostPct?: number;
}): {
    rawPower: number;
    effectivePower: number;
    winRatePct: number;
    maxWinRateCap: number;
    buffs: AzitDishEffectiveBuffs;
} {
    const recipe = getRecipeDef(params.recipeId);
    const zone = getZoneDef(params.zoneId);
    const dishQuality: AzitDishQuality = params.dishQuality === 'special' ? 'special' : 'normal';
    const emptyBuffs: AzitDishEffectiveBuffs = {
        powerBonusPct: 0,
        winRateBonusPct: 0,
        rewardBonusPct: 0,
        mercXpBonusPct: 0,
        expeditionSpeedBonusPct: 0,
        maxWinRateCap: 92,
    };
    if (!recipe || !zone || params.mercenaries.length === 0) {
        return {
            rawPower: 0,
            effectivePower: 0,
            winRatePct: 5,
            maxWinRateCap: recipe ? getDishMaxWinRateCap(recipe.tier, dishQuality) : 92,
            buffs: recipe ? getDishEffectiveBuffs(recipe, dishQuality) : emptyBuffs,
        };
    }

    const buffs = getDishEffectiveBuffs(recipe, dishQuality);
    let rawPower = 0;
    let partyWinBonus = 0;
    const allies: CombatUnitInput[] = [];
    params.mercenaries.forEach((m, idx) => {
        const upg = m.upgradeLevel ?? 0;
        const mainLv = m.mainSkillLevel ?? 1;
        const subLv = m.subSkillLevel ?? 1;
        const passLv = m.passiveSkillLevel ?? 1;
        const starLv = normalizeMercStarLevel(m.starLevel);
        rawPower += getMercenaryEffectivePower(m.mercCode, m.level, upg, mainLv, subLv, passLv, starLv);
        const def = getMercDef(m.mercCode);
        if (def) {
            partyWinBonus += def.partyWinBonusPct;
            allies.push(
                buildMercCombatUnit({
                    mercCode: def.mercCode,
                    level: m.level,
                    upgradeLevel: upg,
                    mainSkillLevel: mainLv,
                    subSkillLevel: subLv,
                    passiveSkillLevel: passLv,
                    starLevel: starLv,
                    unitId: `sim-ally-${idx}-${def.mercCode}`,
                })
            );
        }
    });

    const effectivePower = Math.round(rawPower * (1 + buffs.powerBonusPct / 100));
    const enemies = buildZoneEnemyUnits(zone);
    const simEstimate = estimateExpeditionWinRate({
        allies,
        enemies,
        dishBuffs: buffs,
        elixirBoostPct: params.elixirBoostPct ?? 0,
        partyWinBonusPct: partyWinBonus,
        deathRiskPct: 0,
        maxWinRateCap: buffs.maxWinRateCap,
    });

    return {
        rawPower,
        effectivePower,
        winRatePct: simEstimate.winRatePct,
        maxWinRateCap: buffs.maxWinRateCap,
        buffs,
    };
}

export function generateBattleLog(params: {
    won: boolean;
    zone: AzitExpeditionZoneDef;
    mercenaryNames: string[];
    dishName: string;
    dishEmoji: string;
    dishQuality?: AzitDishQuality;
    buffs?: AzitDishEffectiveBuffs;
    rewardPoints: number;
    materialName: string;
    materialEmoji: string;
    dropQty: number;
}): string[] {
    const partyLabel = params.mercenaryNames.join(', ');
    const leadMerc = params.mercenaryNames[0] || '용병대';
    const dishLabel = params.dishQuality === 'special' ? `★특제 ${params.dishName}` : params.dishName;
    const buffParts: string[] = [];
    if (params.buffs) {
        if (params.buffs.powerBonusPct > 0) buffParts.push(`전투력 +${params.buffs.powerBonusPct}%`);
        if (params.buffs.rewardBonusPct > 0) buffParts.push(`전리품 +${params.buffs.rewardBonusPct}%`);
        if (params.buffs.mercXpBonusPct > 0) buffParts.push(`용병EXP +${params.buffs.mercXpBonusPct}%`);
        if (params.buffs.expeditionSpeedBonusPct > 0) {
            buffParts.push(`시간 -${params.buffs.expeditionSpeedBonusPct}%`);
        }
    }
    const buffNote = buffParts.length > 0 ? ` (${buffParts.join(' · ')})` : '';
    if (params.won) {
        return [
            `${params.dishEmoji} 출정 전 [${dishLabel}] 도시락으로 파티 사기가 크게 상승했습니다!${buffNote}`,
            `⚔️ [${partyLabel}] 용병단이 ${params.zone.name}에 돌입해 ${params.zone.monsterName}의 약점을 포착했습니다.`,
            `💥 ${leadMerc}의 결정적인 일격으로 ${params.zone.monsterName} 토벌에 성공했습니다!`,
            `🏆 전리품으로 🪙 ${params.rewardPoints.toLocaleString()}P 및 ${params.materialEmoji} ${params.materialName} ×${params.dropQty}을 회수해 아지트로 귀환했습니다.`,
        ];
    }
    return [
        `${params.dishEmoji} [${dishLabel}] 도시락을 나누어 먹고 ${params.zone.name}에 진입했습니다.`,
        `⚔️ [${partyLabel}] 용병단이 ${params.zone.monsterName}와 격렬한 교전을 벌였습니다.`,
        `⚠️ ${params.zone.monsterName}의 맹공에 부대가 밀리며 전열이 무너져 전략적 후퇴를 감행했습니다.`,
        `💔 토벌에 실패해 출정비와 보급 도시락이 소실되었습니다. 용병 강화 또는 상위 도시락 준비 후 재도전하세요!`,
    ];
}

// =============================================================================
// F2: Mercenary Combat Stats & Combat-Only XP Helpers
// =============================================================================

export interface MercenaryComputedCombatStats {
    mercCode: AzitMercCode;
    level: number;
    starLevel: number;
    starMultiplier: number;
    upgradeLevel: number;
    mainSkillLevel: number;
    subSkillLevel: number;
    passiveSkillLevel: number;
    combatRole: AzitMercCombatRole;
    hp: number;
    atk: number;
    def: number;
    moveSpeed: number;
    attackIntervalMs: number;
    range: number;
    critPct: number;
    critDamagePct: number;
    hitPct: number;
    evasionPct: number;
    cooldownHastePct: number;
    statusResistPct: number;
    attributes: AzitMercAttributes;
    mainSkillPowerPct: number;
    subSkillPowerPct: number;
    passiveSkillPowerPct: number;
}

export function getMercenaryCombatStats(
    mercCode: AzitMercCode,
    level: number,
    mainSkillLevel = 1,
    subSkillLevel = 1,
    upgradeLevel = 0,
    passiveSkillLevel = 1,
    starLevel = 1
): MercenaryComputedCombatStats {
    const def = getMercDef(mercCode) ?? AZIT_MERCENARIES[0];
    const rawLv = Number.isFinite(level) ? Math.floor(level) : 1;
    const rawMainLv = Number.isFinite(mainSkillLevel) ? Math.floor(mainSkillLevel) : 1;
    const rawSubLv = Number.isFinite(subSkillLevel) ? Math.floor(subSkillLevel) : 1;
    const rawUpLv = Number.isFinite(upgradeLevel) ? Math.floor(upgradeLevel) : 0;
    const rawPassiveLv = Number.isFinite(passiveSkillLevel) ? Math.floor(passiveSkillLevel) : 1;

    const safeLv = Math.max(1, Math.min(def.maxLevel, rawLv));
    const safeMainLv = Math.max(1, Math.min(MAX_SKILL_LEVEL, rawMainLv));
    const safeSubLv = Math.max(1, Math.min(MAX_SKILL_LEVEL, rawSubLv));
    const safeUpLv = Math.max(0, Math.min(MAX_MERC_UPGRADE_LEVEL, rawUpLv));
    const safePassiveLv = Math.max(1, Math.min(MAX_SKILL_LEVEL, rawPassiveLv));
    const safeStarLv = normalizeMercStarLevel(starLevel);
    const starMult = getMercStarMultiplier(safeStarLv);

    const attributes = getMercAttributesAtLevel(def.mercCode, safeLv, safeUpLv, safeStarLv);
    const lvFactor = 1 + (safeLv - 1) * 0.14;
    const defFactor = 1 + (safeLv - 1) * 0.13;
    const bodyScale = 1 + safeUpLv * 0.19 + (safeUpLv >= 6 ? (safeUpLv - 5) * 0.05 : 0);

    const hp = Math.round((def.baseStats.hp * lvFactor * bodyScale + attributes.str * 3.5 + attributes.wis * 1.5) * starMult);
    let atkBonusFromAttr = attributes.str * 0.95 + attributes.agi * 0.35;
    if (def.combatRole === 'mage' || def.combatRole === 'healer') {
        atkBonusFromAttr = attributes.int * 1.1 + attributes.wis * 0.35;
    } else if (def.combatRole === 'ranger') {
        atkBonusFromAttr = attributes.agi * 1.0 + attributes.str * 0.35;
    } else if (def.combatRole === 'omni') {
        atkBonusFromAttr = (attributes.str + attributes.agi + attributes.int) * 0.45 + attributes.wis * 0.25;
    }
    const atk = Math.round((def.baseStats.atk * lvFactor * bodyScale + atkBonusFromAttr) * starMult);
    const defense = Math.round((def.baseStats.def * defFactor * bodyScale + attributes.str * 0.45 + attributes.wis * 0.25) * starMult);

    const moveSpeed = def.baseStats.moveSpeed + Math.min(36, Math.round(Math.max(0, attributes.agi - 10) * 0.35));
    const attackIntervalMs = Math.max(
        480,
        Math.round(def.baseStats.attackIntervalMs / (1 + Math.max(0, attributes.agi - 10) * 0.0045))
    );
    const critPct = Math.min(
        65,
        Math.round(def.baseStats.critPct + Math.max(0, attributes.agi - 10) * 0.28 + Math.max(0, attributes.wis - 10) * 0.1)
    );
    const critDamagePct = Math.round(145 + Math.max(0, attributes.agi - 10) * 0.6 + Math.max(0, attributes.wis - 10) * 0.3);
    const hitPct = Math.min(100, Math.round(90 + Math.max(0, attributes.agi - 10) * 0.4 + Math.max(0, attributes.wis - 10) * 0.15));
    const evasionPct = Math.min(38, Math.round(3 + Math.max(0, attributes.agi - 10) * 0.44 + (def.combatRole === 'ranger' ? 4 : 0)));
    const cooldownHastePct = Math.min(35, Math.round(Math.max(0, attributes.wis - 10) * 0.7 * 10) / 10);
    const statusResistPct = Math.min(50, Math.round(Math.max(0, attributes.wis - 10) * 0.65));

    return {
        mercCode: def.mercCode,
        level: safeLv,
        starLevel: safeStarLv,
        starMultiplier: starMult,
        upgradeLevel: safeUpLv,
        mainSkillLevel: safeMainLv,
        subSkillLevel: safeSubLv,
        passiveSkillLevel: safePassiveLv,
        combatRole: def.combatRole,
        hp,
        atk,
        def: defense,
        moveSpeed,
        attackIntervalMs,
        range: def.baseStats.range,
        critPct,
        critDamagePct,
        hitPct,
        evasionPct,
        cooldownHastePct,
        statusResistPct,
        attributes,
        mainSkillPowerPct: def.mainSkill.powerPct + (safeMainLv - 1) * def.mainSkill.perLevelPct,
        subSkillPowerPct: def.subSkill.powerPct + (safeSubLv - 1) * def.subSkill.perLevelPct,
        passiveSkillPowerPct: def.passiveSkill.baseValuePct + (safePassiveLv - 1) * def.passiveSkill.perLevelPct,
    };
}

export function applyMercenaryCombatXp(
    currentLevel: number,
    currentXp: number,
    gainedXp: number,
    maxLevel = MAX_MERC_LEVEL
): { level: number; xp: number; levelsGained: number; nextXp: number } {
    const safeMax = Number.isFinite(maxLevel) ? Math.max(1, Math.floor(maxLevel)) : MAX_MERC_LEVEL;
    const rawLv = Number.isFinite(currentLevel) ? Math.floor(currentLevel) : 1;
    const rawCurXp = Number.isFinite(currentXp) ? Math.floor(currentXp) : 0;
    const rawGainXp = Number.isFinite(gainedXp) ? Math.floor(gainedXp) : 0;
    let lv = Math.max(1, Math.min(safeMax, rawLv));
    let xp = Math.max(0, rawCurXp) + Math.max(0, rawGainXp);
    let levelsGained = 0;

    while (lv < safeMax) {
        const needed = getMercNextXp(lv);
        if (xp < needed) break;
        xp -= needed;
        lv += 1;
        levelsGained += 1;
    }

    if (lv >= safeMax) {
        lv = safeMax;
        xp = 0;
    }

    return {
        level: lv,
        xp,
        levelsGained,
        nextXp: getMercNextXp(lv),
    };
}

export function buildMercCombatUnit(params: {
    mercCode: AzitMercCode;
    level: number;
    mainSkillLevel?: number;
    subSkillLevel?: number;
    upgradeLevel?: number;
    passiveSkillLevel?: number;
    starLevel?: number;
    unitId?: string;
}): CombatUnitInput {
    const def = getMercDef(params.mercCode) ?? AZIT_MERCENARIES[0];
    const stats = getMercenaryCombatStats(
        def.mercCode,
        params.level,
        params.mainSkillLevel ?? 1,
        params.subSkillLevel ?? 1,
        params.upgradeLevel ?? 0,
        params.passiveSkillLevel ?? 1,
        params.starLevel ?? 1
    );
    return {
        unitId: params.unitId ?? `ally-${def.mercCode}`,
        side: 'ally',
        code: def.mercCode,
        name: def.name,
        emoji: def.emoji,
        combatRole: stats.combatRole,
        level: stats.level,
        maxHp: stats.hp,
        atk: stats.atk,
        def: stats.def,
        moveSpeed: stats.moveSpeed,
        attackIntervalMs: stats.attackIntervalMs,
        range: stats.range,
        critPct: stats.critPct,
        attributes: stats.attributes,
        upgradeLevel: stats.upgradeLevel,
        hitPct: stats.hitPct,
        evasionPct: stats.evasionPct,
        cooldownHastePct: stats.cooldownHastePct,
        statusResistPct: stats.statusResistPct,
        critDamagePct: stats.critDamagePct,
        mainSkill: def.mainSkill,
        subSkill: def.subSkill,
        mainSkillLevel: stats.mainSkillLevel,
        subSkillLevel: stats.subSkillLevel,
        passiveSkill: def.passiveSkill,
        passiveSkillLevel: stats.passiveSkillLevel,
    };
}

export function buildZoneEnemyUnits(zone: AzitExpeditionZoneDef): CombatUnitInput[] {
    return zone.monsters.map((m, idx) => {
        const lv = Math.max(1, m.level ?? zone.requiredAzitLevel);
        const skillLv = Math.max(1, Math.min(MAX_SKILL_LEVEL, Math.round(lv / 3)));
        const wave = Math.max(1, Math.round(m.wave ?? 1));
        return {
            unitId: `enemy-${zone.zoneId}-w${wave}-${idx}-${m.monsterId}`,
            side: 'enemy',
            code: m.monsterId,
            name: m.name,
            emoji: m.emoji,
            combatRole: m.combatRole,
            level: lv,
            wave,
            maxHp: m.maxHp,
            atk: m.atk,
            def: m.def,
            moveSpeed: m.moveSpeed,
            attackIntervalMs: m.attackIntervalMs,
            range: m.range,
            critPct: m.isBoss ? 12 : 7,
            isBoss: m.isBoss,
            mainSkill: m.mainSkill,
            subSkill: m.subSkill,
            mainSkillLevel: skillLv,
            subSkillLevel: skillLv,
        };
    });
}

// =============================================================================
// F4: Item & Craft Recipe Lookup Helpers
// =============================================================================

export function getItemDef(itemId: string): AzitItemDef | undefined {
    return AZIT_ITEMS.find((item) => item.itemId === itemId);
}

export function getCraftRecipeDef(recipeId: string): AzitCraftRecipeDef | undefined {
    return AZIT_CRAFT_RECIPES.find((recipe) => recipe.recipeId === recipeId);
}

// =============================================================================
// F5: Vera's Tower 1–200F Catalog & Deterministic Floor Generator
// =============================================================================

export const AZIT_TOWER_THEMES: AzitTowerThemeDef[] = [
    {
        themeId: 'tower-1-forgotten',
        name: '잊혀진 탑 하층',
        floorStart: 1,
        floorEnd: 40,
        themeColor: '#64748b',
        primaryMaterialId: 'mat-slime-jelly',
        description: '슬라임과 고블린, 해골 파수병이 지키는 베라의 탑 입문 구역(1~40층)입니다.',
    },
    {
        themeId: 'tower-2-spirit',
        name: '정령의 회랑',
        floorStart: 41,
        floorEnd: 80,
        themeColor: '#10b981',
        primaryMaterialId: 'mat-forest-honey',
        description: '고대 정령과 고목 수호자가 배회하는 신비로운 숲 회랑(41~80층)입니다.',
    },
    {
        themeId: 'tower-3-obsidian',
        name: '흑요석 성채',
        floorStart: 81,
        floorEnd: 120,
        themeColor: '#6366f1',
        primaryMaterialId: 'mat-goblin-spice',
        description: '단단한 룬 골렘과 흑요석 암흑기사가 버티고 있는 중층 성채(81~120층)입니다.',
    },
    {
        themeId: 'tower-4-wyvern',
        name: '비룡의 첨탑',
        floorStart: 121,
        floorEnd: 160,
        themeColor: '#f97316',
        primaryMaterialId: 'mat-wyvern-jerky',
        description: '화염 마도사와 홍련의 와이번이 날아오르는 고층 첨탑(121~160층)입니다.',
    },
    {
        themeId: 'tower-5-abyss',
        name: '베라의 성소 심연',
        floorStart: 161,
        floorEnd: 200,
        themeColor: '#dc2626',
        primaryMaterialId: 'mat-dragon-powder',
        description: '고대 흑룡과 심연의 수호신 베라가 기다리는 최상층 결전 구역(161~200층)입니다.',
    },
];

interface TowerArchetypeTemplate {
    monsterId: string;
    name: string;
    emoji: string;
    role: AzitMonsterDef['role'];
    combatRole: CombatRole;
    range: number;
    moveSpeed: number;
    attackIntervalMs: number;
    mainSkill: CombatSkillSpec;
    subSkill: CombatSkillSpec;
}

const TOWER_ARCHETYPES: Record<AzitTowerThemeId, {
    guard: TowerArchetypeTemplate;
    ranged: TowerArchetypeTemplate;
    miniBoss: TowerArchetypeTemplate;
    majorBoss: TowerArchetypeTemplate;
    crops: AzitCropId[];
}> = {
    'tower-1-forgotten': {
        crops: ['crop-carrot', 'crop-pepper', 'crop-tomato'],
        guard: {
            monsterId: 'mon-slime',
            name: '탑 슬라임',
            emoji: '🟢',
            role: '탱커',
            combatRole: 'enemy-melee',
            range: 58,
            moveSpeed: 90,
            attackIntervalMs: 1250,
            mainSkill: createMonsterSkill('t1-slime-slam', '점액 압박', '🫧', 'main', 'damage', 'enemy_single', 7800, 130, 72, 0, '묵직한 점액으로 타격합니다.'),
            subSkill: createMonsterSkill('t1-slime-guard', '점액 방벽', '🟢', 'sub', 'shield', 'self', 6400, 100, 70, 0, '점액 보호막을 전개합니다.', { kind: 'shield', durationMs: 2800, value: 14 }),
        },
        ranged: {
            monsterId: 'mon-goblin',
            name: '탑 고블린 척후',
            emoji: '👺',
            role: '원거리',
            combatRole: 'enemy-ranged',
            range: 205,
            moveSpeed: 102,
            attackIntervalMs: 1180,
            mainSkill: createMonsterSkill('t1-gob-shot', '갈고리 화살', '🏹', 'main', 'damage', 'enemy_single', 7400, 140, 215, 0, '날카로운 화살을 발사합니다.'),
            subSkill: createMonsterSkill('t1-gob-aim', '약점 사격', '🎯', 'sub', 'damage', 'enemy_single', 5400, 120, 215, 0, '방어력을 낮추는 사격을 합니다.', { kind: 'defDown', durationMs: 2500, value: 10 }),
        },
        miniBoss: {
            monsterId: 'mon-goblin-chief',
            name: '고블린 문지기 대장',
            emoji: '🪓',
            role: '보스',
            combatRole: 'enemy-boss',
            range: 72,
            moveSpeed: 104,
            attackIntervalMs: 1080,
            mainSkill: createMonsterSkill('t1-mb-cleave', '철퇴 난무', '🪓', 'main', 'aoe_damage', 'enemy_aoe', 7200, 160, 105, 95, '주변 적을 강하게 후려칩니다.'),
            subSkill: createMonsterSkill('t1-mb-roar', '수문장의 포효', '📣', 'sub', 'buff', 'self', 5800, 100, 80, 0, '공격력을 높입니다.', { kind: 'atkUp', durationMs: 3000, value: 18 }),
        },
        majorBoss: {
            monsterId: 'mon-boss-legion',
            name: '거대 해골 군주 레기온',
            emoji: '💀',
            role: '보스',
            combatRole: 'enemy-boss',
            range: 92,
            moveSpeed: 108,
            attackIntervalMs: 1000,
            mainSkill: createMonsterSkill('t1-boss-doom', '망자의 대재앙 참격', '💀', 'main', 'aoe_damage', 'enemy_aoe', 5800, 205, 130, 125, '어둠의 대검기를 방출해 전장을 유린합니다.', { kind: 'defDown', durationMs: 3200, value: 18 }),
            subSkill: createMonsterSkill('t1-boss-bone', '불멸의 뼈 갑주', '🛡️', 'sub', 'shield', 'self', 5200, 100, 80, 0, '거대한 해골 보호막을 전개합니다.', { kind: 'shield', durationMs: 3400, value: 22 }),
        },
    },
    'tower-2-spirit': {
        crops: ['crop-lettuce', 'crop-potato', 'crop-strawberry'],
        guard: {
            monsterId: 'mon-treant',
            name: '고목 파수꾼',
            emoji: '🌳',
            role: '탱커',
            combatRole: 'enemy-melee',
            range: 66,
            moveSpeed: 88,
            attackIntervalMs: 1180,
            mainSkill: createMonsterSkill('t2-treant-bash', '나무뿌리 강타', '🌳', 'main', 'damage', 'enemy_single', 7400, 150, 82, 0, '단단한 뿌리로 가격합니다.', { kind: 'stun', durationMs: 800, value: 1 }),
            subSkill: createMonsterSkill('t2-treant-bark', '수피 장갑', '🛡️', 'sub', 'buff', 'self', 5800, 100, 75, 0, '방어력을 증가시킵니다.', { kind: 'defUp', durationMs: 3000, value: 20 }),
        },
        ranged: {
            monsterId: 'mon-spirit',
            name: '회랑 정령',
            emoji: '🧚',
            role: '원거리',
            combatRole: 'enemy-ranged',
            range: 220,
            moveSpeed: 112,
            attackIntervalMs: 1050,
            mainSkill: createMonsterSkill('t2-spirit-wave', '정령 파동', '✨', 'main', 'aoe_damage', 'enemy_aoe', 7200, 155, 225, 100, '빛나는 정령 구체를 터뜨립니다.'),
            subSkill: createMonsterSkill('t2-spirit-bolt', '마력 침식', '💫', 'sub', 'damage', 'enemy_single', 4800, 130, 220, 0, '마력탄을 발사합니다.', { kind: 'defDown', durationMs: 2800, value: 14 }),
        },
        miniBoss: {
            monsterId: 'mon-forest-queen',
            name: '회랑 정령 대장',
            emoji: '🌺',
            role: '보스',
            combatRole: 'enemy-boss',
            range: 200,
            moveSpeed: 108,
            attackIntervalMs: 1020,
            mainSkill: createMonsterSkill('t2-mb-storm', '만개한 영혼 폭풍', '🌺', 'main', 'aoe_damage', 'enemy_aoe', 7200, 175, 220, 120, '꽃잎의 폭풍을 일으킵니다.'),
            subSkill: createMonsterSkill('t2-mb-heal', '생명의 이슬', '💧', 'sub', 'heal_all', 'ally_all', 6200, 105, 240, 0, '아군 몬스터를 치유합니다.'),
        },
        majorBoss: {
            monsterId: 'mon-boss-sylphid',
            name: '거대 정령왕 실피드',
            emoji: '🌿',
            role: '보스',
            combatRole: 'enemy-boss',
            range: 215,
            moveSpeed: 114,
            attackIntervalMs: 960,
            mainSkill: createMonsterSkill('t2-boss-gale', '대자연의 격노 폭풍', '🌪️', 'main', 'aoe_damage', 'enemy_aoe', 5600, 220, 235, 145, '거대한 정령 폭풍으로 아군 진영을 휩씁니다.', { kind: 'defDown', durationMs: 3400, value: 20 }),
            subSkill: createMonsterSkill('t2-boss-bless', '고대 정령의 성역', '✨', 'sub', 'heal_all', 'ally_all', 5400, 125, 240, 0, '호위대와 자신을 회복하고 공격력을 높입니다.', { kind: 'atkUp', durationMs: 3200, value: 18 }),
        },
    },
    'tower-3-obsidian': {
        crops: ['crop-strawberry', 'crop-blueberry'],
        guard: {
            monsterId: 'mon-golem',
            name: '흑요석 골렘',
            emoji: '🗿',
            role: '탱커',
            combatRole: 'enemy-melee',
            range: 70,
            moveSpeed: 84,
            attackIntervalMs: 1160,
            mainSkill: createMonsterSkill('t3-golem-crush', '암석 강타', '🗿', 'main', 'damage', 'enemy_single', 7400, 160, 86, 0, '거대한 돌주먹으로 내려칩니다.', { kind: 'stun', durationMs: 900, value: 1 }),
            subSkill: createMonsterSkill('t3-golem-shield', '흑요석 경화', '🛡️', 'sub', 'shield', 'self', 5800, 100, 75, 0, '보호막을 두릅니다.', { kind: 'shield', durationMs: 3200, value: 20 }),
        },
        ranged: {
            monsterId: 'mon-dark-knight',
            name: '성채 암흑기사',
            emoji: '🛡️',
            role: '딜러',
            combatRole: 'enemy-melee',
            range: 74,
            moveSpeed: 108,
            attackIntervalMs: 1020,
            mainSkill: createMonsterSkill('t3-dk-cleave', '어둠의 참격', '⚔️', 'main', 'damage', 'enemy_single', 7000, 165, 90, 0, '방어력을 깎는 참격을 가합니다.', { kind: 'defDown', durationMs: 3000, value: 16 }),
            subSkill: createMonsterSkill('t3-dk-aura', '전투 결의', '💢', 'sub', 'buff', 'self', 5400, 100, 80, 0, '공격력을 강화합니다.', { kind: 'atkUp', durationMs: 3000, value: 18 }),
        },
        miniBoss: {
            monsterId: 'mon-golem',
            name: '룬 카르나 골렘',
            emoji: '💎',
            role: '보스',
            combatRole: 'enemy-boss',
            range: 92,
            moveSpeed: 88,
            attackIntervalMs: 1100,
            mainSkill: createMonsterSkill('t3-mb-quake', '지각 변동', '💥', 'main', 'aoe_damage', 'enemy_aoe', 7400, 185, 120, 120, '전장을 흔드는 충격파를 날립니다.', { kind: 'stun', durationMs: 1000, value: 1 }),
            subSkill: createMonsterSkill('t3-mb-fortify', '고대 룬 장벽', '🔮', 'sub', 'shield', 'self', 5800, 100, 80, 0, '단단한 룬 보호막을 생성합니다.', { kind: 'shield', durationMs: 3400, value: 22 }),
        },
        majorBoss: {
            monsterId: 'mon-boss-bark',
            name: '거대 흑요석 패왕 바르크',
            emoji: '⚔️',
            role: '보스',
            combatRole: 'enemy-boss',
            range: 102,
            moveSpeed: 114,
            attackIntervalMs: 950,
            mainSkill: createMonsterSkill('t3-boss-eclipse', '이클립스 파멸 브레이커', '🌑', 'main', 'aoe_damage', 'enemy_aoe', 5600, 230, 135, 145, '거대한 암흑 검풍을 일으켜 방어력을 무너뜨립니다.', { kind: 'defDown', durationMs: 3600, value: 22 }),
            subSkill: createMonsterSkill('t3-boss-wrath', '패왕의 광폭 진노', '💢', 'sub', 'buff', 'self', 5000, 100, 80, 0, '공격력을 폭발적으로 높입니다.', { kind: 'atkUp', durationMs: 3600, value: 24 }),
        },
    },
    'tower-4-wyvern': {
        crops: ['crop-pumpkin', 'crop-melon'],
        guard: {
            monsterId: 'mon-wyvern',
            name: '비룡 파수병',
            emoji: '🦅',
            role: '딜러',
            combatRole: 'enemy-melee',
            range: 90,
            moveSpeed: 116,
            attackIntervalMs: 1020,
            mainSkill: createMonsterSkill('t4-wyv-dive', '급강하 타격', '🦅', 'main', 'damage', 'enemy_single', 7200, 170, 110, 0, '창공에서 급강하하여 들이받습니다.'),
            subSkill: createMonsterSkill('t4-wyv-gust', '열풍 날개', '🌪️', 'sub', 'aoe_damage', 'enemy_aoe', 5400, 135, 110, 95, '열풍으로 방어력을 떨어뜨립니다.', { kind: 'defDown', durationMs: 2800, value: 16 }),
        },
        ranged: {
            monsterId: 'mon-flame-mage',
            name: '첨탑 화염술사',
            emoji: '🔥',
            role: '딜러',
            combatRole: 'enemy-ranged',
            range: 225,
            moveSpeed: 104,
            attackIntervalMs: 1000,
            mainSkill: createMonsterSkill('t4-fm-blast', '화염 폭발', '🔥', 'main', 'aoe_damage', 'enemy_aoe', 7200, 170, 230, 110, '불꽃 폭발로 화상을 입힙니다.', { kind: 'burn', durationMs: 3000, value: 32 }),
            subSkill: createMonsterSkill('t4-fm-bolt', '불꽃 화살', '💥', 'sub', 'damage', 'enemy_single', 4600, 145, 225, 0, '집중 화염탄을 발사합니다.'),
        },
        miniBoss: {
            monsterId: 'mon-wyvern',
            name: '홍련 와이번 친위대장',
            emoji: '🔥',
            role: '보스',
            combatRole: 'enemy-boss',
            range: 112,
            moveSpeed: 118,
            attackIntervalMs: 980,
            mainSkill: createMonsterSkill('t4-mb-breath', '화염 폭풍 브레스', '🔥', 'main', 'aoe_damage', 'enemy_aoe', 7000, 195, 180, 125, '뜨거운 불꽃 숨결을 내뿜습니다.', { kind: 'burn', durationMs: 3000, value: 38 }),
            subSkill: createMonsterSkill('t4-mb-roar', '비룡의 포효', '🦅', 'sub', 'buff', 'self', 5500, 100, 80, 0, '공격력을 끌어올립니다.', { kind: 'atkUp', durationMs: 3200, value: 22 }),
        },
        majorBoss: {
            monsterId: 'mon-boss-ignis',
            name: '거대 화염 비룡왕 이그니스',
            emoji: '🐉',
            role: '보스',
            combatRole: 'enemy-boss',
            range: 126,
            moveSpeed: 122,
            attackIntervalMs: 920,
            mainSkill: createMonsterSkill('t4-boss-inferno', '멸망의 인페르노 브레스', '☄️', 'main', 'aoe_damage', 'enemy_aoe', 5500, 245, 205, 150, '불타는 유성처럼 전장을 강타해 화상을 입힙니다.', { kind: 'burn', durationMs: 3600, value: 52 }),
            subSkill: createMonsterSkill('t4-boss-scale', '비룡왕의 홍련 장막', '🛡️', 'sub', 'shield', 'self', 5000, 100, 80, 0, '용염 보호막을 전개합니다.', { kind: 'shield', durationMs: 3600, value: 26 }),
        },
    },
    'tower-5-abyss': {
        crops: ['crop-ginseng', 'crop-truffle', 'crop-moonfruit'],
        guard: {
            monsterId: 'mon-dark-knight',
            name: '심연 수호기사',
            emoji: '🛡️',
            role: '탱커',
            combatRole: 'enemy-melee',
            range: 76,
            moveSpeed: 110,
            attackIntervalMs: 980,
            mainSkill: createMonsterSkill('t5-dk-void', '공허 일격', '⚔️', 'main', 'damage', 'enemy_single', 7000, 180, 92, 0, '방어력을 관통하는 일격을 가합니다.', { kind: 'defDown', durationMs: 3200, value: 20 }),
            subSkill: createMonsterSkill('t5-dk-shield', '심연의 방벽', '🛡️', 'sub', 'shield', 'self', 5500, 100, 80, 0, '강력한 보호막을 생성합니다.', { kind: 'shield', durationMs: 3500, value: 22 }),
        },
        ranged: {
            monsterId: 'mon-flame-mage',
            name: '심연의 주술사',
            emoji: '🔥',
            role: '딜러',
            combatRole: 'enemy-ranged',
            range: 235,
            moveSpeed: 106,
            attackIntervalMs: 980,
            mainSkill: createMonsterSkill('t5-fm-meteor', '심연 유성우', '☄️', 'main', 'aoe_damage', 'enemy_aoe', 7200, 185, 240, 120, '타오르는 흑염 유성을 떨어뜨립니다.', { kind: 'burn', durationMs: 3000, value: 42 }),
            subSkill: createMonsterSkill('t5-fm-flare', '흑염탄', '🔥', 'sub', 'damage', 'enemy_single', 4600, 150, 235, 0, '암흑 화염탄을 발사합니다.'),
        },
        miniBoss: {
            monsterId: 'mon-dragon',
            name: '고대 심연의 비룡',
            emoji: '🐉',
            role: '보스',
            combatRole: 'enemy-boss',
            range: 118,
            moveSpeed: 116,
            attackIntervalMs: 960,
            mainSkill: createMonsterSkill('t5-mb-flare', '흑염 브레스', '🐉', 'main', 'aoe_damage', 'enemy_aoe', 7000, 210, 200, 135, '검은 불꽃을 내뿜어 화상을 입힙니다.', { kind: 'burn', durationMs: 3200, value: 48 }),
            subSkill: createMonsterSkill('t5-mb-roar', '용의 포효', '💥', 'sub', 'aoe_damage', 'enemy_aoe', 5400, 160, 125, 115, '위압적인 포효로 기절시킵니다.', { kind: 'stun', durationMs: 900, value: 1 }),
        },
        majorBoss: {
            monsterId: 'mon-boss-vera',
            name: '거대 심연의 수호신 베라',
            emoji: '👁️',
            role: '보스',
            combatRole: 'enemy-boss',
            range: 132,
            moveSpeed: 122,
            attackIntervalMs: 900,
            mainSkill: createMonsterSkill('t5-boss-vera', '성소 멸망의 절대광', '👁️', 'main', 'aoe_damage', 'enemy_aoe', 5400, 260, 225, 160, '베라 성소의 절대 마력을 방출해 전장을 뒤흔듭니다.', { kind: 'burn', durationMs: 3600, value: 60 }),
            subSkill: createMonsterSkill('t5-boss-aegis', '절대자의 영원 권능', '👑', 'sub', 'buff', 'self', 5000, 100, 80, 0, '공격력을 폭발적으로 상승시킵니다.', { kind: 'atkUp', durationMs: 3600, value: 28 }),
        },
    },
};

function getTowerThemeByFloor(floor: number): AzitTowerThemeDef {
    for (const theme of AZIT_TOWER_THEMES) {
        if (floor >= theme.floorStart && floor <= theme.floorEnd) {
            return theme;
        }
    }
    return AZIT_TOWER_THEMES[0];
}

function buildTowerMonsterFromTemplate(
    tpl: TowerArchetypeTemplate,
    suffix: string,
    level: number,
    wave: number,
    maxHp: number,
    atk: number,
    def: number,
    isBoss: boolean
): AzitMonsterDef {
    return {
        monsterId: tpl.monsterId,
        name: `${tpl.name}${suffix}`,
        emoji: tpl.emoji,
        role: tpl.role,
        combatRole: tpl.combatRole,
        level: Math.max(1, Math.round(level)),
        wave,
        maxHp: Math.max(20, Math.round(maxHp)),
        atk: Math.max(5, Math.round(atk)),
        def: Math.max(1, Math.round(def)),
        moveSpeed: tpl.moveSpeed,
        attackIntervalMs: tpl.attackIntervalMs,
        range: tpl.range,
        isBoss,
        mainSkill: scaleMonsterSkillBurn(tpl.mainSkill, AZIT_DIFFICULTY_STAT_MULTIPLIER),
        subSkill: scaleMonsterSkillBurn(tpl.subSkill, AZIT_DIFFICULTY_STAT_MULTIPLIER),
    };
}

function generateTowerFloor(floor: number): AzitTowerFloorDef {
    const theme = getTowerThemeByFloor(floor);
    const arch = TOWER_ARCHETYPES[theme.themeId];
    const floorType: AzitTowerFloorType =
        floor % 10 === 0 ? 'major_boss' : floor % 5 === 0 ? 'mini_boss' : 'normal';
    const isBoss = floorType !== 'normal';

    const normalLv = Math.max(1, Math.round(1 + (floor - 1) * 0.45));
    const bossLv = floorType === 'major_boss' ? normalLv + 6 : floorType === 'mini_boss' ? normalLv + 3 : normalLv;

    // 1~200F 성급 성장률 기반 마일스톤 로그 선형 보간 (입문자 1~5F → 1★ 25F → 1★카인 50F → 3★ 100F → 5★ 150F → 7★+카인 200F)
    const towerAnchors: Array<{ f: number; hp: number; atk: number; def: number }> = [
        { f: 1, hp: 70, atk: 10, def: 3 },
        { f: 10, hp: 1450, atk: 145, def: 38 },
        { f: 25, hp: 24500, atk: 1180, def: 280 },
        { f: 50, hp: 52000, atk: 2050, def: 480 },
        { f: 100, hp: 130000, atk: 3800, def: 880 },
        { f: 150, hp: 270000, atk: 6000, def: 1280 },
        { f: 180, hp: 375000, atk: 7100, def: 1550 },
        { f: 200, hp: 455000, atk: 7800, def: 1750 },
    ];
    let lo = towerAnchors[0];
    let hi = towerAnchors[towerAnchors.length - 1];
    for (let i = 0; i < towerAnchors.length - 1; i += 1) {
        if (floor >= towerAnchors[i].f && floor <= towerAnchors[i + 1].f) {
            lo = towerAnchors[i];
            hi = towerAnchors[i + 1];
            break;
        }
    }
    const spanT = lo.f === hi.f ? 0 : (floor - lo.f) / (hi.f - lo.f);
    const baseHp = lo.hp * Math.pow(hi.hp / lo.hp, spanT) * AZIT_DIFFICULTY_STAT_MULTIPLIER;
    const baseAtk = lo.atk * Math.pow(hi.atk / lo.atk, spanT) * AZIT_DIFFICULTY_STAT_MULTIPLIER;
    const baseDef = lo.def * Math.pow(hi.def / lo.def, spanT) * AZIT_DIFFICULTY_STAT_MULTIPLIER;

    const wavePlan: Array<{ guardCount: number; rangedCount: number }> =
        floor <= 20
            ? [
                  { guardCount: 3, rangedCount: 2 },
                  { guardCount: 3, rangedCount: 2 },
              ]
            : floor <= 80
              ? [
                    { guardCount: 3, rangedCount: 3 },
                    { guardCount: 3, rangedCount: 3 },
                ]
              : floor <= 150
                ? [
                      { guardCount: 3, rangedCount: 2 },
                      { guardCount: 3, rangedCount: 2 },
                      { guardCount: 3, rangedCount: 2 },
                  ]
                : [
                      { guardCount: 3, rangedCount: 3 },
                      { guardCount: 3, rangedCount: 3 },
                      { guardCount: 3, rangedCount: 3 },
                  ];

    const totalMonsterCount = wavePlan.reduce((s, w) => s + w.guardCount + w.rangedCount, 0);
    const powerBase = Math.round(
        (80 + floor * 22 + Math.pow(floor, 1.6) * 1.2) *
            (floor <= 8 ? 1 : Math.pow(1.028, floor - 8)) *
            (totalMonsterCount / 10)
    );
    const recommendedPower = Math.round(
        powerBase *
            (floorType === 'major_boss' ? 1.65 : floorType === 'mini_boss' ? 1.18 : 1) *
            AZIT_DIFFICULTY_STAT_MULTIPLIER
    );

    const monsters: AzitMonsterDef[] = [];
    if (floorType === 'major_boss') {
        // 10층 단위 거대 보스 레이드: 1웨이브 초거대 보스 1체 + 정예 호위 2체
        const giantTitle = floor === 200 ? ' (최종 거대 보스)' : ` (${floor}F 거대 보스)`;
        const giantHpMult = totalMonsterCount * 0.72 + 4.5;
        monsters.push(
            buildTowerMonsterFromTemplate(
                arch.guard,
                ' (정예 호위)',
                normalLv,
                1,
                baseHp * 1.6,
                baseAtk * 1.15,
                baseDef * 1.15,
                false
            ),
            buildTowerMonsterFromTemplate(
                arch.ranged,
                ' (정예 호위)',
                normalLv,
                1,
                baseHp * 1.45,
                baseAtk * 1.2,
                baseDef * 1.1,
                false
            ),
            buildTowerMonsterFromTemplate(
                arch.majorBoss,
                giantTitle,
                bossLv,
                1,
                baseHp * giantHpMult,
                baseAtk * 1.65,
                baseDef * 1.45,
                true
            )
        );
    } else {
        const totalWaves = wavePlan.length;
        wavePlan.forEach((w, wIdx) => {
            const waveNum = wIdx + 1;
            const isLastWave = waveNum === totalWaves;
            const waveHpScale = 1 + wIdx * 0.1;
            const waveAtkScale = 1 + wIdx * 0.06;
            const replaceLastWithBoss = isLastWave && floorType !== 'normal';
            const effectiveGuards = replaceLastWithBoss ? w.guardCount - 1 : w.guardCount;

            for (let g = 0; g < effectiveGuards; g += 1) {
                monsters.push(
                    buildTowerMonsterFromTemplate(
                        arch.guard,
                        ` W${waveNum}-${g + 1}`,
                        normalLv,
                        waveNum,
                        baseHp * 1.04 * waveHpScale,
                        baseAtk * 0.96 * waveAtkScale,
                        baseDef * 1.06,
                        false
                    )
                );
            }
            for (let r = 0; r < w.rangedCount; r += 1) {
                monsters.push(
                    buildTowerMonsterFromTemplate(
                        arch.ranged,
                        ` W${waveNum}-${r + 1}`,
                        normalLv,
                        waveNum,
                        baseHp * 0.84 * waveHpScale,
                        baseAtk * 1.06 * waveAtkScale,
                        baseDef * 0.86,
                        false
                    )
                );
            }
            if (replaceLastWithBoss) {
                const bossTpl = arch.miniBoss;
                const bossTitle = ` (${floor}F)`;
                monsters.push(
                    buildTowerMonsterFromTemplate(
                        bossTpl,
                        bossTitle,
                        bossLv,
                        waveNum,
                        baseHp * 1.85,
                        baseAtk * 1.22,
                        baseDef * 1.12,
                        true
                    )
                );
            }
        });
    }

    const rewardTierScale = floor <= 20 ? 1 : 1 + ((floor - 20) / 180) * 1.5;
    const firstClearPoints = Math.round(
        (80 + floor * 14) *
            rewardTierScale *
            (floorType === 'major_boss' ? 3 : floorType === 'mini_boss' ? 2 : 1) *
            AZIT_DIFFICULTY_REWARD_MULTIPLIER
    );
    const firstClearMercXp = Math.round(
        (45 + floor * 8) *
            rewardTierScale *
            (floorType === 'major_boss' ? 2 : floorType === 'mini_boss' ? 1.5 : 1) *
            AZIT_DIFFICULTY_REWARD_MULTIPLIER
    );
    const firstClearAzitXp =
        (15 + Math.floor(floor / 2) + (floorType === 'major_boss' ? 30 : floorType === 'mini_boss' ? 12 : 0)) *
        AZIT_DIFFICULTY_REWARD_MULTIPLIER;

    const cropPick = arch.crops[(floor - 1) % arch.crops.length];
    const firstItems: Partial<Record<AzitItemId, number>> = {
        'item-skill-stone': floorType === 'major_boss' ? 2 : 1,
    };
    if (floorType === 'mini_boss') {
        firstItems['item-revival-herb'] = 1;
    } else if (floorType === 'major_boss') {
        firstItems['item-skill-tome'] = 1;
        if (floor % 20 === 0) {
            firstItems['item-phoenix-feather'] = 1;
        } else {
            firstItems['item-revival-herb'] = 2;
        }
    }

    const firstMaterials: Partial<Record<AzitMaterialId, number>> = {
        [theme.primaryMaterialId]:
            floorType === 'major_boss' ? 3 + Math.floor(floor / 40) : floorType === 'mini_boss' ? 2 : 1,
        'mat-merc-core':
            floorType === 'major_boss'
                ? 3 + Math.floor(floor / 50)
                : floorType === 'mini_boss'
                  ? 2
                  : 1,
    };
    if (floorType === 'major_boss') {
        firstMaterials['mat-tactical-crest'] = 2 + Math.floor(floor / 60);
    } else if (floorType === 'mini_boss' || (floor >= 6 && floor % 2 === 0)) {
        firstMaterials['mat-tactical-crest'] = 1;
    }
    if (floorType === 'major_boss' && floor >= 40) {
        firstMaterials['mat-vera-essence'] = 1 + Math.floor(floor / 60);
    } else if (floorType === 'mini_boss' && floor >= 60) {
        firstMaterials['mat-vera-essence'] = 1;
    }

    const firstClearReward: AzitTowerRewardBundle = {
        veraPoints: firstClearPoints,
        mercXp: firstClearMercXp,
        azitXp: firstClearAzitXp,
        materials: scaleRecordQuantities(firstMaterials, AZIT_DIFFICULTY_REWARD_MULTIPLIER),
        crops: {
            [cropPick]: (floorType === 'major_boss' ? 3 : 1) * AZIT_DIFFICULTY_REWARD_MULTIPLIER,
        },
        items: scaleRecordQuantities(firstItems, AZIT_DIFFICULTY_REWARD_MULTIPLIER),
    };

    const repeatMaterials: Partial<Record<AzitMaterialId, number>> = {
        [theme.primaryMaterialId]: 1,
    };
    if (floorType !== 'normal' || floor >= 15) {
        repeatMaterials['mat-merc-core'] = floorType === 'major_boss' ? 2 : 1;
    }
    if (floorType === 'major_boss') {
        repeatMaterials['mat-tactical-crest'] = 1;
        if (floor >= 60) {
            repeatMaterials['mat-vera-essence'] = 1;
        }
    }

    const repeatReward: AzitTowerRewardBundle = {
        veraPoints: Math.max(20, Math.round(firstClearPoints * 0.35)),
        mercXp: Math.max(15, Math.round(firstClearMercXp * 0.35)),
        azitXp: Math.max(5, Math.round(firstClearAzitXp * 0.35)),
        materials: scaleRecordQuantities(repeatMaterials, AZIT_DIFFICULTY_REWARD_MULTIPLIER),
        crops: {},
        items: scaleRecordQuantities(
            floorType === 'major_boss'
                ? { 'item-skill-stone': 1 }
                : floorType === 'mini_boss'
                  ? { 'item-revival-herb': 1 }
                  : {},
            AZIT_DIFFICULTY_REWARD_MULTIPLIER
        ),
    };

    const floorName =
        floorType === 'major_boss'
            ? `${floor}층 [거대 보스] ${arch.majorBoss.name}`
            : floorType === 'mini_boss'
              ? `${floor}층 [중간 보스] ${arch.miniBoss.name}`
              : `${floor}층 ${theme.name}`;

    return {
        floor,
        themeId: theme.themeId,
        themeName: theme.name,
        floorType,
        isBoss,
        name: floorName,
        recommendedPower,
        monsters,
        firstClearReward,
        repeatReward,
    };
}

export const AZIT_TOWER_FLOORS: AzitTowerFloorDef[] = Array.from(
    { length: MAX_TOWER_FLOOR },
    (_, idx) => generateTowerFloor(idx + 1)
);

export function getTowerFloorDef(floor: number): AzitTowerFloorDef | undefined {
    if (!Number.isInteger(floor) || floor < 1 || floor > MAX_TOWER_FLOOR) {
        return undefined;
    }
    return AZIT_TOWER_FLOORS[floor - 1];
}

export function getTowerFloorSummaries(from = 1, to = MAX_TOWER_FLOOR): AzitTowerFloorSummary[] {
    const start = Math.max(1, Math.min(MAX_TOWER_FLOOR, Math.floor(from)));
    const end = Math.max(start, Math.min(MAX_TOWER_FLOOR, Math.floor(to)));
    const summaries: AzitTowerFloorSummary[] = [];
    for (let f = start; f <= end; f += 1) {
        const def = AZIT_TOWER_FLOORS[f - 1];
        const leadMonster = def.monsters[def.monsters.length - 1];
        summaries.push({
            floor: def.floor,
            themeId: def.themeId,
            themeName: def.themeName,
            floorType: def.floorType,
            isBoss: def.isBoss,
            name: def.name,
            recommendedPower: def.recommendedPower,
            monsterLevel: leadMonster.level,
            bossEmoji: leadMonster.emoji,
            bossName: leadMonster.name,
            firstClearPoints: def.firstClearReward.veraPoints,
            firstClearMercXp: def.firstClearReward.mercXp,
            repeatPoints: def.repeatReward.veraPoints,
        });
    }
    return summaries;
}

export function buildTowerEnemyUnits(floorDef: AzitTowerFloorDef): CombatUnitInput[] {
    return floorDef.monsters.map((m, idx) => {
        const wave = Math.max(1, Math.round(m.wave ?? 1));
        return {
            unitId: `tower-${floorDef.floor}-w${wave}-${idx}-${m.monsterId}`,
            side: 'enemy',
            code: m.monsterId,
            name: m.name,
            emoji: m.emoji,
            combatRole: m.combatRole,
            level: Math.max(1, m.level),
            wave,
            maxHp: m.maxHp,
            atk: m.atk,
            def: m.def,
            moveSpeed: m.moveSpeed,
            attackIntervalMs: m.attackIntervalMs,
            range: m.range,
            critPct: m.isBoss ? 12 : 7,
            isBoss: m.isBoss,
            mainSkill: m.mainSkill,
            subSkill: m.subSkill,
            mainSkillLevel: Math.max(1, Math.min(MAX_SKILL_LEVEL, Math.ceil(floorDef.floor / 20))),
            subSkillLevel: Math.max(1, Math.min(MAX_SKILL_LEVEL, Math.ceil(floorDef.floor / 20))),
        };
    });
}
