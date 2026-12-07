import type {
    AzitChefCode,
    AzitCombatVfxEvent,
    AzitFarmerCode,
    AzitFarmerGrade,
    AzitFarmerRole,
    AzitItemId,
    AzitMaterialId,
    AzitMercCode,
    AzitTowerThemeId,
    AzitZoneThemeId,
} from '@/types/azit-game.types';

export interface AzitCharacterSpriteMeta {
    spriteUrl: string;
    spriteWidth: number;
    spriteHeight: number;
    spriteOffsetY: number;
    shadowRx: number;
    shadowRy: number;
    accentRingColor: string;
}

export interface AzitFarmerVisualMeta {
    farmerCode: AzitFarmerCode;
    emoji: string;
    hatColor: string;
    outfitColor: string;
    accentRingColor: string;
    shadowRx: number;
    shadowRy: number;
    spriteUrl?: string;
}

export interface AzitFarmerGradeBadgeMeta {
    grade: AzitFarmerGrade;
    label: string;
    emoji: string;
    bgClass: string;
    textClass: string;
    borderClass: string;
}

export interface AzitFarmerRoleBadgeMeta {
    role: AzitFarmerRole;
    label: string;
    emoji: string;
    bgClass: string;
    textClass: string;
}

export const AZIT_CHEF_SPRITES: Record<AzitChefCode, AzitCharacterSpriteMeta> = {
    'chef-momo': {
        spriteUrl: '/images/minihome/azit/chef-momo.png',
        spriteWidth: 86,
        spriteHeight: 86,
        spriteOffsetY: 10,
        shadowRx: 21,
        shadowRy: 9.5,
        accentRingColor: '#fb923c',
    },
    'chef-bulta': {
        spriteUrl: '/images/minihome/azit/chef-bulta.png',
        spriteWidth: 86,
        spriteHeight: 86,
        spriteOffsetY: 10,
        shadowRx: 21,
        shadowRy: 9.5,
        accentRingColor: '#ef4444',
    },
    'chef-claire': {
        spriteUrl: '/images/minihome/azit/chef-claire.png',
        spriteWidth: 86,
        spriteHeight: 86,
        spriteOffsetY: 10,
        shadowRx: 21,
        shadowRy: 9.5,
        accentRingColor: '#f472b6',
    },
    'chef-dragon': {
        spriteUrl: '/images/minihome/azit/chef-dragon.png',
        spriteWidth: 90,
        spriteHeight: 90,
        spriteOffsetY: 10,
        shadowRx: 22,
        shadowRy: 10,
        accentRingColor: '#eab308',
    },
};

export const AZIT_MERC_SPRITES: Record<AzitMercCode, AzitCharacterSpriteMeta> = {
    'merc-leo': {
        spriteUrl: '/images/minihome/azit/merc-leo.png',
        spriteWidth: 86,
        spriteHeight: 86,
        spriteOffsetY: 10,
        shadowRx: 21,
        shadowRy: 9.5,
        accentRingColor: '#3b82f6',
    },
    'merc-rina': {
        spriteUrl: '/images/minihome/azit/merc-rina.png',
        spriteWidth: 86,
        spriteHeight: 86,
        spriteOffsetY: 10,
        shadowRx: 21,
        shadowRy: 9.5,
        accentRingColor: '#22c55e',
    },
    'merc-kael': {
        spriteUrl: '/images/minihome/azit/merc-kael.png',
        spriteWidth: 86,
        spriteHeight: 86,
        spriteOffsetY: 10,
        shadowRx: 21,
        shadowRy: 9.5,
        accentRingColor: '#f97316',
    },
    'merc-serena': {
        spriteUrl: '/images/minihome/azit/merc-serena.png',
        spriteWidth: 86,
        spriteHeight: 86,
        spriteOffsetY: 10,
        shadowRx: 21,
        shadowRy: 9.5,
        accentRingColor: '#eab308',
    },
    'merc-garr': {
        spriteUrl: '/images/minihome/azit/merc-garr.png',
        spriteWidth: 88,
        spriteHeight: 88,
        spriteOffsetY: 10,
        shadowRx: 22,
        shadowRy: 10,
        accentRingColor: '#dc2626',
    },
    'merc-aria': {
        spriteUrl: '/images/minihome/azit/merc-aria.png',
        spriteWidth: 88,
        spriteHeight: 88,
        spriteOffsetY: 10,
        shadowRx: 22,
        shadowRy: 10,
        accentRingColor: '#6366f1',
    },
    'merc-kain': {
        spriteUrl: '/images/minihome/azit/merc-kain.png',
        spriteWidth: 94,
        spriteHeight: 94,
        spriteOffsetY: 10,
        shadowRx: 23,
        shadowRy: 10.5,
        accentRingColor: '#f59e0b',
    },
    'merc-jupiter': {
        spriteUrl: '/images/minihome/azit/merc-jupiter.png',
        spriteWidth: 94,
        spriteHeight: 94,
        spriteOffsetY: 10,
        shadowRx: 23,
        shadowRy: 10.5,
        accentRingColor: '#0ea5e9',
    },
};

/** 요리사 코드에 대응하는 3D 미니미 스프라이트 메타 정보를 반환합니다. */
export function getChefSpriteMeta(chefCode: AzitChefCode): AzitCharacterSpriteMeta {
    return AZIT_CHEF_SPRITES[chefCode];
}

/** 용병 코드에 대응하는 3D 미니미 스프라이트 메타 정보를 반환합니다. */
export function getMercSpriteMeta(mercCode: AzitMercCode): AzitCharacterSpriteMeta {
    return AZIT_MERC_SPRITES[mercCode];
}

export const AZIT_FARMER_VISUALS: Record<string, AzitFarmerVisualMeta> = {
    'farmer-bomi': {
        farmerCode: 'farmer-bomi',
        emoji: '👩‍🌾',
        hatColor: '#f59e0b',
        outfitColor: '#10b981',
        accentRingColor: '#34d399',
        shadowRx: 20,
        shadowRy: 9,
    },
    'farmer-dori': {
        farmerCode: 'farmer-dori',
        emoji: '🧑‍🌾',
        hatColor: '#d97706',
        outfitColor: '#0ea5e9',
        accentRingColor: '#38bdf8',
        shadowRx: 20,
        shadowRy: 9,
    },
    'farmer-eldin': {
        farmerCode: 'farmer-eldin',
        emoji: '🧙‍♂️',
        hatColor: '#6366f1',
        outfitColor: '#8b5cf6',
        accentRingColor: '#a78bfa',
        shadowRx: 21,
        shadowRy: 9.5,
    },
};

export const AZIT_FARMER_GRADE_BADGES: Record<AzitFarmerGrade, AzitFarmerGradeBadgeMeta> = {
    1: {
        grade: 1,
        label: '견습 농부',
        emoji: '🌱',
        bgClass: 'bg-emerald-50',
        textClass: 'text-emerald-700',
        borderClass: 'border-emerald-200',
    },
    2: {
        grade: 2,
        label: '숙련 농부',
        emoji: '🌾',
        bgClass: 'bg-sky-50',
        textClass: 'text-sky-700',
        borderClass: 'border-sky-200',
    },
    3: {
        grade: 3,
        label: '전문 농부',
        emoji: '🌻',
        bgClass: 'bg-amber-50',
        textClass: 'text-amber-700',
        borderClass: 'border-amber-200',
    },
    4: {
        grade: 4,
        label: '마스터 농부',
        emoji: '👑',
        bgClass: 'bg-violet-50',
        textClass: 'text-violet-700',
        borderClass: 'border-violet-200',
    },
};

export const AZIT_FARMER_ROLE_BADGES: Record<AzitFarmerRole, AzitFarmerRoleBadgeMeta> = {
    water: {
        role: 'water',
        label: '물주기',
        emoji: '💧',
        bgClass: 'bg-sky-50',
        textClass: 'text-sky-700',
    },
    harvest: {
        role: 'harvest',
        label: '수확',
        emoji: '🧺',
        bgClass: 'bg-amber-50',
        textClass: 'text-amber-700',
    },
    plant: {
        role: 'plant',
        label: '심기',
        emoji: '🌱',
        bgClass: 'bg-emerald-50',
        textClass: 'text-emerald-700',
    },
    fertilize: {
        role: 'fertilize',
        label: '비료',
        emoji: '🧪',
        bgClass: 'bg-violet-50',
        textClass: 'text-violet-700',
    },
};

const DEFAULT_FARMER_VISUAL: AzitFarmerVisualMeta = {
    farmerCode: 'farmer-default',
    emoji: '🧑‍🌾',
    hatColor: '#eab308',
    outfitColor: '#22c55e',
    accentRingColor: '#4ade80',
    shadowRx: 20,
    shadowRy: 9,
};

/** 농부 코드와 등급에 맞는 아이소메트릭/UI 비주얼 메타 정보를 반환합니다. */
export function getFarmerVisualMeta(farmerCode: AzitFarmerCode, grade = 1): AzitFarmerVisualMeta {
    const base = AZIT_FARMER_VISUALS[farmerCode] ?? {
        ...DEFAULT_FARMER_VISUAL,
        farmerCode,
    };
    const gradeBadge = getFarmerGradeBadge(grade);
    if (gradeBadge.grade === 4) {
        return {
            ...base,
            accentRingColor: '#8b5cf6',
        };
    }
    return base;
}

/** 농부 등급(1~4)에 대응하는 배지 메타 정보를 반환합니다. */
export function getFarmerGradeBadge(grade: number): AzitFarmerGradeBadgeMeta {
    if (grade >= 4) return AZIT_FARMER_GRADE_BADGES[4];
    if (grade === 3) return AZIT_FARMER_GRADE_BADGES[3];
    if (grade === 2) return AZIT_FARMER_GRADE_BADGES[2];
    return AZIT_FARMER_GRADE_BADGES[1];
}

/** 농부 자동화 역할에 대응하는 배지 메타 정보를 반환합니다. */
export function getFarmerRoleBadge(role: AzitFarmerRole): AzitFarmerRoleBadgeMeta {
    return AZIT_FARMER_ROLE_BADGES[role];
}

export type AzitFiveCombatRole = 'tank' | 'dealer' | 'ranger' | 'mage' | 'healer';

export interface AzitMercRoleBadgeMeta {
    role: AzitFiveCombatRole;
    label: '탱커' | '딜러' | '원거리' | '마법' | '힐러';
    displayLabel?: string;
    emoji: string;
    accentHex: string;
    bgClass: string;
    textClass: string;
    borderClass: string;
    canvasBg: string;
    canvasText: string;
}

export const AZIT_MERC_ROLE_BADGES: Record<AzitFiveCombatRole, AzitMercRoleBadgeMeta> = {
    tank: {
        role: 'tank',
        label: '탱커',
        emoji: '🛡️',
        accentHex: '#3b82f6',
        bgClass: 'bg-blue-100',
        textClass: 'text-blue-700',
        borderClass: 'border-blue-300',
        canvasBg: 'rgba(37, 99, 235, 0.92)',
        canvasText: '#eff6ff',
    },
    dealer: {
        role: 'dealer',
        label: '딜러',
        emoji: '⚔️',
        accentHex: '#dc2626',
        bgClass: 'bg-rose-100',
        textClass: 'text-rose-700',
        borderClass: 'border-rose-300',
        canvasBg: 'rgba(220, 38, 38, 0.92)',
        canvasText: '#fff1f2',
    },
    ranger: {
        role: 'ranger',
        label: '원거리',
        emoji: '🏹',
        accentHex: '#16a34a',
        bgClass: 'bg-emerald-100',
        textClass: 'text-emerald-700',
        borderClass: 'border-emerald-300',
        canvasBg: 'rgba(22, 163, 74, 0.92)',
        canvasText: '#ecfdf5',
    },
    mage: {
        role: 'mage',
        label: '마법',
        emoji: '🔮',
        accentHex: '#f97316',
        bgClass: 'bg-orange-100',
        textClass: 'text-orange-700',
        borderClass: 'border-orange-300',
        canvasBg: 'rgba(234, 88, 12, 0.92)',
        canvasText: '#fff7ed',
    },
    healer: {
        role: 'healer',
        label: '힐러',
        emoji: '✨',
        accentHex: '#ca8a04',
        bgClass: 'bg-amber-100',
        textClass: 'text-amber-700',
        borderClass: 'border-amber-300',
        canvasBg: 'rgba(202, 138, 4, 0.92)',
        canvasText: '#fefce8',
    },
};

export function getMercRoleBadge(roleOrMercCode?: string | null): AzitMercRoleBadgeMeta {
    const normalized = (roleOrMercCode ?? '').trim().toLowerCase();
    switch (normalized) {
        case 'tank':
        case '탱커':
        case 'merc-leo':
            return AZIT_MERC_ROLE_BADGES.tank;
        case 'ranger':
        case '원거리':
        case '레인저':
        case 'merc-rina':
        case 'enemy-ranged':
            return AZIT_MERC_ROLE_BADGES.ranger;
        case 'mage':
        case '마법':
        case 'merc-kael':
            return AZIT_MERC_ROLE_BADGES.mage;
        case 'healer':
        case '힐러':
        case 'merc-serena':
            return AZIT_MERC_ROLE_BADGES.healer;
        case 'dealer':
        case '딜러':
        case 'berserker':
        case 'allrounder':
        case '올라운더':
        case 'merc-garr':
        case 'merc-aria':
        case 'merc-kain':
        case 'enemy-melee':
        case 'enemy-boss':
            return AZIT_MERC_ROLE_BADGES.dealer;
        case 'omni':
        case '만능':
        case 'merc-jupiter':
            return {
                role: 'dealer',
                label: '딜러',
                displayLabel: '만능',
                emoji: '🪐',
                accentHex: '#0ea5e9',
                bgClass: 'bg-cyan-100',
                textClass: 'text-cyan-800',
                borderClass: 'border-cyan-300',
                canvasBg: 'rgba(14, 165, 233, 0.92)',
                canvasText: '#ecfeff',
            };
        default:
            return AZIT_MERC_ROLE_BADGES.dealer;
    }
}

export type AzitWeaponVisualKind =
    | 'shield_sword'
    | 'bow'
    | 'staff'
    | 'scepter'
    | 'twin_axe'
    | 'valkyrie_blade'
    | 'solar_greatsword'
    | 'orichalcum_gun';

export interface AzitMercCombatVisualMeta {
    mercCode: AzitMercCode;
    combatRole?: AzitFiveCombatRole | 'omni';
    weaponType: AzitWeaponVisualKind;
    roleColor: string;
    projectileColor: string;
    mainSkillColor: string;
    subSkillColor: string;
    spriteMeta: AzitCharacterSpriteMeta;
}

export type AzitMonsterShape =
    | 'slime'
    | 'goblin'
    | 'skeleton'
    | 'spirit'
    | 'treant'
    | 'golem'
    | 'knight'
    | 'wyvern'
    | 'mage'
    | 'dragon';

export type AzitMonsterTier = 'normal' | 'elite' | 'boss' | 'abyss_boss';

export type AzitMonsterWeaponKind =
    | 'none'
    | 'club'
    | 'bow'
    | 'twin_axe'
    | 'rusty_blade'
    | 'greatsword_shield'
    | 'fire_staff'
    | 'nature_branch'
    | 'rune_fist'
    | 'abyss_orb';

export interface AzitMonsterPalette {
    primary: string;
    secondary: string;
    highlight: string;
    shadow: string;
    accent: string;
    glow: string;
    armor: string;
    weapon: string;
    aura: string;
    eyeColor: string;
}

export interface AzitMonsterFeatureFlags {
    tier: AzitMonsterTier;
    weaponKind: AzitMonsterWeaponKind;
    hasWings: boolean;
    hasHorns: boolean;
    hasArmor: boolean;
    hasCrown: boolean;
    hasRunes: boolean;
    hasTail: boolean;
    isFloating: boolean;
    visualHeightPx: number;
}

export interface AzitMonsterVisualMeta {
    monsterCode: string;
    name: string;
    emoji: string;
    shape: AzitMonsterShape;
    primaryColor: string;
    secondaryColor: string;
    eyeColor: string;
    auraColor: string;
    scale: number;
    isBoss: boolean;
    palette: AzitMonsterPalette;
    features: AzitMonsterFeatureFlags;
}

export type AzitParticleKind = 'pollen' | 'sparks' | 'leaves' | 'dust' | 'embers' | 'void';

export interface AzitBattlefieldThemeMeta {
    themeId: AzitZoneThemeId;
    name: string;
    skyTop: string;
    skyBottom: string;
    horizonColor: string;
    groundTop: string;
    groundBottom: string;
    accentColor: string;
    particleKind: AzitParticleKind;
    decorProps: Array<'grass' | 'rock' | 'tree' | 'camp_tent' | 'crystal' | 'lava' | 'pillar'>;
}

export interface AzitTowerThemeMeta {
    themeId: AzitTowerThemeId;
    name: string;
    floorRange: [number, number];
    badgeColor: string;
    skyTop: string;
    skyBottom: string;
    floorColor: string;
    pillarColor: string;
    torchColor: string;
    particleKind: AzitParticleKind;
}

export interface AzitItemVisualMeta {
    itemId: AzitItemId;
    emoji: string;
    bgClass: string;
    textClass: string;
    borderClass: string;
    accentHex: string;
}

export const AZIT_MERC_COMBAT_VISUALS: Record<AzitMercCode, AzitMercCombatVisualMeta> = {
    'merc-leo': {
        mercCode: 'merc-leo',
        combatRole: 'tank',
        weaponType: 'shield_sword',
        roleColor: '#3b82f6',
        projectileColor: '#93c5fd',
        mainSkillColor: '#60a5fa',
        subSkillColor: '#2563eb',
        spriteMeta: AZIT_MERC_SPRITES['merc-leo'],
    },
    'merc-rina': {
        mercCode: 'merc-rina',
        combatRole: 'ranger',
        weaponType: 'bow',
        roleColor: '#22c55e',
        projectileColor: '#4ade80',
        mainSkillColor: '#10b981',
        subSkillColor: '#86efac',
        spriteMeta: AZIT_MERC_SPRITES['merc-rina'],
    },
    'merc-kael': {
        mercCode: 'merc-kael',
        combatRole: 'mage',
        weaponType: 'staff',
        roleColor: '#f97316',
        projectileColor: '#fb923c',
        mainSkillColor: '#ef4444',
        subSkillColor: '#f59e0b',
        spriteMeta: AZIT_MERC_SPRITES['merc-kael'],
    },
    'merc-serena': {
        mercCode: 'merc-serena',
        combatRole: 'healer',
        weaponType: 'scepter',
        roleColor: '#eab308',
        projectileColor: '#fde047',
        mainSkillColor: '#fef08a',
        subSkillColor: '#4ade80',
        spriteMeta: AZIT_MERC_SPRITES['merc-serena'],
    },
    'merc-garr': {
        mercCode: 'merc-garr',
        combatRole: 'dealer',
        weaponType: 'twin_axe',
        roleColor: '#dc2626',
        projectileColor: '#f87171',
        mainSkillColor: '#b91c1c',
        subSkillColor: '#fb7185',
        spriteMeta: AZIT_MERC_SPRITES['merc-garr'],
    },
    'merc-aria': {
        mercCode: 'merc-aria',
        combatRole: 'dealer',
        weaponType: 'valkyrie_blade',
        roleColor: '#6366f1',
        projectileColor: '#a5b4fc',
        mainSkillColor: '#818cf8',
        subSkillColor: '#38bdf8',
        spriteMeta: AZIT_MERC_SPRITES['merc-aria'],
    },
    'merc-kain': {
        mercCode: 'merc-kain',
        combatRole: 'dealer',
        weaponType: 'solar_greatsword',
        roleColor: '#f59e0b',
        projectileColor: '#fde047',
        mainSkillColor: '#f59e0b',
        subSkillColor: '#ef4444',
        spriteMeta: AZIT_MERC_SPRITES['merc-kain'],
    },
    'merc-jupiter': {
        mercCode: 'merc-jupiter',
        combatRole: 'omni',
        weaponType: 'orichalcum_gun',
        roleColor: '#0ea5e9',
        projectileColor: '#38bdf8',
        mainSkillColor: '#f59e0b',
        subSkillColor: '#6366f1',
        spriteMeta: AZIT_MERC_SPRITES['merc-jupiter'],
    },
};

export const AZIT_MONSTER_VISUALS: Record<string, AzitMonsterVisualMeta> = {
    'mon-slime': {
        monsterCode: 'mon-slime',
        name: '초원 슬라임',
        emoji: '🟢',
        shape: 'slime',
        primaryColor: '#4ade80',
        secondaryColor: '#16a34a',
        eyeColor: '#0f172a',
        auraColor: '#86efac',
        scale: 0.9,
        isBoss: false,
        palette: {
            primary: '#4ade80',
            secondary: '#16a34a',
            highlight: '#bbf7d0',
            shadow: '#14532d',
            accent: '#86efac',
            glow: '#4ade80',
            armor: '#22c55e',
            weapon: '#86efac',
            aura: '#86efac',
            eyeColor: '#0f172a',
        },
        features: {
            tier: 'normal',
            weaponKind: 'none',
            hasWings: false,
            hasHorns: false,
            hasArmor: false,
            hasCrown: false,
            hasRunes: false,
            hasTail: false,
            isFloating: false,
            visualHeightPx: 48,
        },
    },
    'mon-king-slime': {
        monsterCode: 'mon-king-slime',
        name: '킹 초원 슬라임',
        emoji: '👑',
        shape: 'slime',
        primaryColor: '#22c55e',
        secondaryColor: '#15803d',
        eyeColor: '#fef08a',
        auraColor: '#facc15',
        scale: 1.25,
        isBoss: true,
        palette: {
            primary: '#22c55e',
            secondary: '#15803d',
            highlight: '#dcfce7',
            shadow: '#052e16',
            accent: '#facc15',
            glow: '#fde047',
            armor: '#eab308',
            weapon: '#ef4444',
            aura: '#facc15',
            eyeColor: '#fef08a',
        },
        features: {
            tier: 'boss',
            weaponKind: 'none',
            hasWings: false,
            hasHorns: false,
            hasArmor: false,
            hasCrown: true,
            hasRunes: true,
            hasTail: false,
            isFloating: false,
            visualHeightPx: 76,
        },
    },
    'mon-goblin': {
        monsterCode: 'mon-goblin',
        name: '고블린 척후병',
        emoji: '👺',
        shape: 'goblin',
        primaryColor: '#84cc16',
        secondaryColor: '#4d7c0f',
        eyeColor: '#ef4444',
        auraColor: '#bef264',
        scale: 0.95,
        isBoss: false,
        palette: {
            primary: '#84cc16',
            secondary: '#4d7c0f',
            highlight: '#d9f99d',
            shadow: '#365314',
            accent: '#b45309',
            glow: '#f97316',
            armor: '#78350f',
            weapon: '#cbd5e1',
            aura: '#bef264',
            eyeColor: '#ef4444',
        },
        features: {
            tier: 'normal',
            weaponKind: 'bow',
            hasWings: false,
            hasHorns: false,
            hasArmor: true,
            hasCrown: false,
            hasRunes: false,
            hasTail: false,
            isFloating: false,
            visualHeightPx: 62,
        },
    },
    'mon-goblin-chief': {
        monsterCode: 'mon-goblin-chief',
        name: '고블린 약탈대장',
        emoji: '🪓',
        shape: 'goblin',
        primaryColor: '#65a30d',
        secondaryColor: '#3f6212',
        eyeColor: '#f97316',
        auraColor: '#fca5a5',
        scale: 1.2,
        isBoss: true,
        palette: {
            primary: '#65a30d',
            secondary: '#3f6212',
            highlight: '#bef264',
            shadow: '#1a2e05',
            accent: '#dc2626',
            glow: '#fb923c',
            armor: '#475569',
            weapon: '#e2e8f0',
            aura: '#fca5a5',
            eyeColor: '#f97316',
        },
        features: {
            tier: 'boss',
            weaponKind: 'twin_axe',
            hasWings: false,
            hasHorns: true,
            hasArmor: true,
            hasCrown: true,
            hasRunes: false,
            hasTail: false,
            isFloating: false,
            visualHeightPx: 86,
        },
    },
    'mon-skeleton': {
        monsterCode: 'mon-skeleton',
        name: '해골 파수병',
        emoji: '💀',
        shape: 'skeleton',
        primaryColor: '#e2e8f0',
        secondaryColor: '#94a3b8',
        eyeColor: '#38bdf8',
        auraColor: '#cbd5e1',
        scale: 1.0,
        isBoss: false,
        palette: {
            primary: '#e2e8f0',
            secondary: '#94a3b8',
            highlight: '#f8fafc',
            shadow: '#334155',
            accent: '#b91c1c',
            glow: '#38bdf8',
            armor: '#475569',
            weapon: '#cbd5e1',
            aura: '#cbd5e1',
            eyeColor: '#38bdf8',
        },
        features: {
            tier: 'elite',
            weaponKind: 'rusty_blade',
            hasWings: false,
            hasHorns: false,
            hasArmor: true,
            hasCrown: false,
            hasRunes: false,
            hasTail: false,
            isFloating: false,
            visualHeightPx: 68,
        },
    },
    'mon-spirit': {
        monsterCode: 'mon-spirit',
        name: '안개 정령',
        emoji: '🧚',
        shape: 'spirit',
        primaryColor: '#2dd4bf',
        secondaryColor: '#0f766e',
        eyeColor: '#f0fdfa',
        auraColor: '#5eead4',
        scale: 1.0,
        isBoss: false,
        palette: {
            primary: '#2dd4bf',
            secondary: '#0f766e',
            highlight: '#ccfbf1',
            shadow: '#134e4a',
            accent: '#99f6e4',
            glow: '#5eead4',
            armor: '#14b8a6',
            weapon: '#a7f3d0',
            aura: '#5eead4',
            eyeColor: '#f0fdfa',
        },
        features: {
            tier: 'normal',
            weaponKind: 'none',
            hasWings: false,
            hasHorns: false,
            hasArmor: false,
            hasCrown: false,
            hasRunes: false,
            hasTail: true,
            isFloating: true,
            visualHeightPx: 68,
        },
    },
    'mon-forest-queen': {
        monsterCode: 'mon-forest-queen',
        name: '안개 숲의 여왕 정령',
        emoji: '🌺',
        shape: 'spirit',
        primaryColor: '#10b981',
        secondaryColor: '#047857',
        eyeColor: '#fde047',
        auraColor: '#a7f3d0',
        scale: 1.25,
        isBoss: true,
        palette: {
            primary: '#10b981',
            secondary: '#047857',
            highlight: '#d1fae5',
            shadow: '#064e3b',
            accent: '#f472b6',
            glow: '#fde047',
            armor: '#34d399',
            weapon: '#facc15',
            aura: '#a7f3d0',
            eyeColor: '#fde047',
        },
        features: {
            tier: 'boss',
            weaponKind: 'nature_branch',
            hasWings: true,
            hasHorns: true,
            hasArmor: false,
            hasCrown: true,
            hasRunes: true,
            hasTail: true,
            isFloating: true,
            visualHeightPx: 88,
        },
    },
    'mon-treant': {
        monsterCode: 'mon-treant',
        name: '고목 수호자',
        emoji: '🌳',
        shape: 'treant',
        primaryColor: '#78350f',
        secondaryColor: '#166534',
        eyeColor: '#facc15',
        auraColor: '#4ade80',
        scale: 1.15,
        isBoss: false,
        palette: {
            primary: '#78350f',
            secondary: '#166534',
            highlight: '#b45309',
            shadow: '#451a03',
            accent: '#4ade80',
            glow: '#facc15',
            armor: '#92400e',
            weapon: '#57534e',
            aura: '#4ade80',
            eyeColor: '#facc15',
        },
        features: {
            tier: 'elite',
            weaponKind: 'nature_branch',
            hasWings: false,
            hasHorns: true,
            hasArmor: true,
            hasCrown: false,
            hasRunes: true,
            hasTail: false,
            isFloating: false,
            visualHeightPx: 84,
        },
    },
    'mon-golem': {
        monsterCode: 'mon-golem',
        name: '룬 스톤 가디언',
        emoji: '🗿',
        shape: 'golem',
        primaryColor: '#64748b',
        secondaryColor: '#334155',
        eyeColor: '#38bdf8',
        auraColor: '#818cf8',
        scale: 1.25,
        isBoss: true,
        palette: {
            primary: '#64748b',
            secondary: '#334155',
            highlight: '#cbd5e1',
            shadow: '#0f172a',
            accent: '#38bdf8',
            glow: '#60a5fa',
            armor: '#475569',
            weapon: '#38bdf8',
            aura: '#818cf8',
            eyeColor: '#38bdf8',
        },
        features: {
            tier: 'boss',
            weaponKind: 'rune_fist',
            hasWings: false,
            hasHorns: false,
            hasArmor: true,
            hasCrown: false,
            hasRunes: true,
            hasTail: false,
            isFloating: false,
            visualHeightPx: 92,
        },
    },
    'mon-dark-knight': {
        monsterCode: 'mon-dark-knight',
        name: '흑요석 암흑기사',
        emoji: '🛡️',
        shape: 'knight',
        primaryColor: '#4338ca',
        secondaryColor: '#1e1b4b',
        eyeColor: '#f43f5e',
        auraColor: '#818cf8',
        scale: 1.15,
        isBoss: false,
        palette: {
            primary: '#4338ca',
            secondary: '#1e1b4b',
            highlight: '#818cf8',
            shadow: '#090d16',
            accent: '#f43f5e',
            glow: '#fb7185',
            armor: '#312e81',
            weapon: '#e2e8f0',
            aura: '#818cf8',
            eyeColor: '#f43f5e',
        },
        features: {
            tier: 'elite',
            weaponKind: 'greatsword_shield',
            hasWings: false,
            hasHorns: true,
            hasArmor: true,
            hasCrown: false,
            hasRunes: true,
            hasTail: false,
            isFloating: false,
            visualHeightPx: 80,
        },
    },
    'mon-wyvern': {
        monsterCode: 'mon-wyvern',
        name: '홍련의 와이번 로드',
        emoji: '🦅',
        shape: 'wyvern',
        primaryColor: '#ea580c',
        secondaryColor: '#9a3412',
        eyeColor: '#fef08a',
        auraColor: '#fb923c',
        scale: 1.3,
        isBoss: true,
        palette: {
            primary: '#ea580c',
            secondary: '#9a3412',
            highlight: '#fdba74',
            shadow: '#431407',
            accent: '#facc15',
            glow: '#fb923c',
            armor: '#7c2d12',
            weapon: '#fef08a',
            aura: '#fb923c',
            eyeColor: '#fef08a',
        },
        features: {
            tier: 'boss',
            weaponKind: 'none',
            hasWings: true,
            hasHorns: true,
            hasArmor: false,
            hasCrown: false,
            hasRunes: false,
            hasTail: true,
            isFloating: true,
            visualHeightPx: 86,
        },
    },
    'mon-flame-mage': {
        monsterCode: 'mon-flame-mage',
        name: '화염 마도사',
        emoji: '🔥',
        shape: 'mage',
        primaryColor: '#dc2626',
        secondaryColor: '#7f1d1d',
        eyeColor: '#fde047',
        auraColor: '#f97316',
        scale: 1.05,
        isBoss: false,
        palette: {
            primary: '#dc2626',
            secondary: '#7f1d1d',
            highlight: '#fca5a5',
            shadow: '#450a0a',
            accent: '#f59e0b',
            glow: '#fde047',
            armor: '#991b1b',
            weapon: '#fbbf24',
            aura: '#f97316',
            eyeColor: '#fde047',
        },
        features: {
            tier: 'elite',
            weaponKind: 'fire_staff',
            hasWings: false,
            hasHorns: true,
            hasArmor: false,
            hasCrown: false,
            hasRunes: true,
            hasTail: false,
            isFloating: true,
            visualHeightPx: 72,
        },
    },
    'mon-dragon': {
        monsterCode: 'mon-dragon',
        name: '심연의 흑룡 바하무트',
        emoji: '🐉',
        shape: 'dragon',
        primaryColor: '#991b1b',
        secondaryColor: '#1f2937',
        eyeColor: '#facc15',
        auraColor: '#ef4444',
        scale: 1.45,
        isBoss: true,
        palette: {
            primary: '#991b1b',
            secondary: '#1f2937',
            highlight: '#ef4444',
            shadow: '#090d16',
            accent: '#f97316',
            glow: '#facc15',
            armor: '#374151',
            weapon: '#fb923c',
            aura: '#ef4444',
            eyeColor: '#facc15',
        },
        features: {
            tier: 'boss',
            weaponKind: 'none',
            hasWings: true,
            hasHorns: true,
            hasArmor: true,
            hasCrown: true,
            hasRunes: true,
            hasTail: true,
            isFloating: false,
            visualHeightPx: 96,
        },
    },
    'mon-abyss-vera': {
        monsterCode: 'mon-abyss-vera',
        name: '심연의 수호신 베라',
        emoji: '👁️',
        shape: 'dragon',
        primaryColor: '#7c3aed',
        secondaryColor: '#1e1b4b',
        eyeColor: '#f43f5e',
        auraColor: '#c084fc',
        scale: 1.5,
        isBoss: true,
        palette: {
            primary: '#7c3aed',
            secondary: '#1e1b4b',
            highlight: '#c084fc',
            shadow: '#090d16',
            accent: '#facc15',
            glow: '#f43f5e',
            armor: '#312e81',
            weapon: '#e879f9',
            aura: '#c084fc',
            eyeColor: '#f43f5e',
        },
        features: {
            tier: 'abyss_boss',
            weaponKind: 'abyss_orb',
            hasWings: true,
            hasHorns: true,
            hasArmor: true,
            hasCrown: true,
            hasRunes: true,
            hasTail: false,
            isFloating: true,
            visualHeightPx: 96,
        },
    },
    'mon-boss-legion': {
        monsterCode: 'mon-boss-legion',
        name: '거대 해골 군주 레기온',
        emoji: '💀',
        shape: 'skeleton',
        primaryColor: '#f1f5f9',
        secondaryColor: '#475569',
        eyeColor: '#ef4444',
        auraColor: '#dc2626',
        scale: 1.85,
        isBoss: true,
        palette: {
            primary: '#f1f5f9',
            secondary: '#475569',
            highlight: '#ffffff',
            shadow: '#0f172a',
            accent: '#ef4444',
            glow: '#f43f5e',
            armor: '#1e293b',
            weapon: '#fca5a5',
            aura: '#dc2626',
            eyeColor: '#ef4444',
        },
        features: {
            tier: 'abyss_boss',
            weaponKind: 'greatsword_shield',
            hasWings: false,
            hasHorns: true,
            hasArmor: true,
            hasCrown: true,
            hasRunes: true,
            hasTail: false,
            isFloating: false,
            visualHeightPx: 96,
        },
    },
    'mon-boss-sylphid': {
        monsterCode: 'mon-boss-sylphid',
        name: '거대 정령왕 실피드',
        emoji: '🌿',
        shape: 'spirit',
        primaryColor: '#10b981',
        secondaryColor: '#065f46',
        eyeColor: '#fef08a',
        auraColor: '#10b981',
        scale: 1.85,
        isBoss: true,
        palette: {
            primary: '#10b981',
            secondary: '#065f46',
            highlight: '#a7f3d0',
            shadow: '#022c22',
            accent: '#fbbf24',
            glow: '#34d399',
            armor: '#047857',
            weapon: '#fde047',
            aura: '#10b981',
            eyeColor: '#fef08a',
        },
        features: {
            tier: 'abyss_boss',
            weaponKind: 'nature_branch',
            hasWings: true,
            hasHorns: false,
            hasArmor: false,
            hasCrown: true,
            hasRunes: true,
            hasTail: false,
            isFloating: true,
            visualHeightPx: 96,
        },
    },
    'mon-boss-bark': {
        monsterCode: 'mon-boss-bark',
        name: '거대 흑요석 패왕 바르크',
        emoji: '⚔️',
        shape: 'knight',
        primaryColor: '#4338ca',
        secondaryColor: '#1e1b4b',
        eyeColor: '#f43f5e',
        auraColor: '#6366f1',
        scale: 1.9,
        isBoss: true,
        palette: {
            primary: '#4338ca',
            secondary: '#1e1b4b',
            highlight: '#a5b4fc',
            shadow: '#090d16',
            accent: '#f59e0b',
            glow: '#818cf8',
            armor: '#312e81',
            weapon: '#c4b5fd',
            aura: '#6366f1',
            eyeColor: '#f43f5e',
        },
        features: {
            tier: 'abyss_boss',
            weaponKind: 'greatsword_shield',
            hasWings: false,
            hasHorns: true,
            hasArmor: true,
            hasCrown: true,
            hasRunes: true,
            hasTail: false,
            isFloating: false,
            visualHeightPx: 96,
        },
    },
    'mon-boss-ignis': {
        monsterCode: 'mon-boss-ignis',
        name: '거대 화염 비룡왕 이그니스',
        emoji: '🔥',
        shape: 'dragon',
        primaryColor: '#ea580c',
        secondaryColor: '#7c2d12',
        eyeColor: '#fef08a',
        auraColor: '#f97316',
        scale: 1.95,
        isBoss: true,
        palette: {
            primary: '#ea580c',
            secondary: '#7c2d12',
            highlight: '#fed7aa',
            shadow: '#1c0a04',
            accent: '#facc15',
            glow: '#fb923c',
            armor: '#9a3412',
            weapon: '#fde047',
            aura: '#f97316',
            eyeColor: '#fef08a',
        },
        features: {
            tier: 'abyss_boss',
            weaponKind: 'none',
            hasWings: true,
            hasHorns: true,
            hasArmor: true,
            hasCrown: true,
            hasRunes: true,
            hasTail: true,
            isFloating: false,
            visualHeightPx: 96,
        },
    },
    'mon-boss-vera': {
        monsterCode: 'mon-boss-vera',
        name: '거대 심연의 수호신 베라',
        emoji: '👁️',
        shape: 'dragon',
        primaryColor: '#7c3aed',
        secondaryColor: '#1e1b4b',
        eyeColor: '#fb7185',
        auraColor: '#e11d48',
        scale: 2.0,
        isBoss: true,
        palette: {
            primary: '#7c3aed',
            secondary: '#1e1b4b',
            highlight: '#e879f9',
            shadow: '#090d16',
            accent: '#facc15',
            glow: '#f43f5e',
            armor: '#3b0764',
            weapon: '#f43f5e',
            aura: '#e11d48',
            eyeColor: '#fb7185',
        },
        features: {
            tier: 'abyss_boss',
            weaponKind: 'abyss_orb',
            hasWings: true,
            hasHorns: true,
            hasArmor: true,
            hasCrown: true,
            hasRunes: true,
            hasTail: true,
            isFloating: true,
            visualHeightPx: 96,
        },
    },
};

export const AZIT_ZONE_THEMES: Record<AzitZoneThemeId, AzitBattlefieldThemeMeta> = {
    'theme-slime-marsh': {
        themeId: 'theme-slime-marsh',
        name: '슬라임 습지대',
        skyTop: '#bae6fd',
        skyBottom: '#e0f2fe',
        horizonColor: '#86efac',
        groundTop: '#4ade80',
        groundBottom: '#16a34a',
        accentColor: '#22c55e',
        particleKind: 'pollen',
        decorProps: ['grass', 'rock'],
    },
    'theme-goblin-camp': {
        themeId: 'theme-goblin-camp',
        name: '고블린 약탈 캠프',
        skyTop: '#fed7aa',
        skyBottom: '#ffedd5',
        horizonColor: '#d97706',
        groundTop: '#b45309',
        groundBottom: '#78350f',
        accentColor: '#f97316',
        particleKind: 'sparks',
        decorProps: ['camp_tent', 'rock'],
    },
    'theme-ancient-forest': {
        themeId: 'theme-ancient-forest',
        name: '고대 정령의 숲',
        skyTop: '#a7f3d0',
        skyBottom: '#d1fae5',
        horizonColor: '#34d399',
        groundTop: '#059669',
        groundBottom: '#064e3b',
        accentColor: '#10b981',
        particleKind: 'leaves',
        decorProps: ['tree', 'crystal'],
    },
    'theme-obsidian-canyon': {
        themeId: 'theme-obsidian-canyon',
        name: '흑요석 골렘 협곡',
        skyTop: '#c7d2fe',
        skyBottom: '#e0e7ff',
        horizonColor: '#6366f1',
        groundTop: '#475569',
        groundBottom: '#1e293b',
        accentColor: '#818cf8',
        particleKind: 'dust',
        decorProps: ['crystal', 'rock', 'pillar'],
    },
    'theme-wyvern-peak': {
        themeId: 'theme-wyvern-peak',
        name: '창공 와이번 둥지',
        skyTop: '#fecaca',
        skyBottom: '#fed7aa',
        horizonColor: '#ea580c',
        groundTop: '#7c2d12',
        groundBottom: '#431407',
        accentColor: '#f97316',
        particleKind: 'embers',
        decorProps: ['lava', 'rock'],
    },
    'theme-dragon-abyss': {
        themeId: 'theme-dragon-abyss',
        name: '적염 고대 용의 심연',
        skyTop: '#450a0a',
        skyBottom: '#7f1d1d',
        horizonColor: '#dc2626',
        groundTop: '#292524',
        groundBottom: '#0c0a09',
        accentColor: '#ef4444',
        particleKind: 'embers',
        decorProps: ['lava', 'pillar', 'crystal'],
    },
};

export const AZIT_TOWER_THEMES: Record<AzitTowerThemeId, AzitTowerThemeMeta> = {
    'tower-1-forgotten': {
        themeId: 'tower-1-forgotten',
        name: '잊혀진 탑 하층',
        floorRange: [1, 40],
        badgeColor: '#64748b',
        skyTop: '#1e293b',
        skyBottom: '#334155',
        floorColor: '#475569',
        pillarColor: '#64748b',
        torchColor: '#fbbf24',
        particleKind: 'dust',
    },
    'tower-2-spirit': {
        themeId: 'tower-2-spirit',
        name: '정령의 회랑',
        floorRange: [41, 80],
        badgeColor: '#10b981',
        skyTop: '#064e3b',
        skyBottom: '#065f46',
        floorColor: '#047857',
        pillarColor: '#34d399',
        torchColor: '#5eead4',
        particleKind: 'leaves',
    },
    'tower-3-obsidian': {
        themeId: 'tower-3-obsidian',
        name: '흑요석 성채',
        floorRange: [81, 120],
        badgeColor: '#6366f1',
        skyTop: '#1e1b4b',
        skyBottom: '#312e81',
        floorColor: '#3730a3',
        pillarColor: '#6366f1',
        torchColor: '#a5b4fc',
        particleKind: 'sparks',
    },
    'tower-4-wyvern': {
        themeId: 'tower-4-wyvern',
        name: '비룡의 첨탑',
        floorRange: [121, 160],
        badgeColor: '#f97316',
        skyTop: '#431407',
        skyBottom: '#7c2d12',
        floorColor: '#9a3412',
        pillarColor: '#ea580c',
        torchColor: '#fdba74',
        particleKind: 'embers',
    },
    'tower-5-abyss': {
        themeId: 'tower-5-abyss',
        name: '베라의 성소 심연',
        floorRange: [161, 200],
        badgeColor: '#dc2626',
        skyTop: '#18181b',
        skyBottom: '#4c0519',
        floorColor: '#881337',
        pillarColor: '#be123c',
        torchColor: '#fda4af',
        particleKind: 'void',
    },
};

export const AZIT_ITEM_VISUALS: Record<AzitItemId, AzitItemVisualMeta> = {
    'item-revival-herb': {
        itemId: 'item-revival-herb',
        emoji: '🌿',
        bgClass: 'bg-emerald-50',
        textClass: 'text-emerald-700',
        borderClass: 'border-emerald-200',
        accentHex: '#10b981',
    },
    'item-phoenix-feather': {
        itemId: 'item-phoenix-feather',
        emoji: '🪶',
        bgClass: 'bg-amber-50',
        textClass: 'text-amber-700',
        borderClass: 'border-amber-200',
        accentHex: '#f59e0b',
    },
    'item-skill-stone': {
        itemId: 'item-skill-stone',
        emoji: '💎',
        bgClass: 'bg-sky-50',
        textClass: 'text-sky-700',
        borderClass: 'border-sky-200',
        accentHex: '#0ea5e9',
    },
    'item-skill-tome': {
        itemId: 'item-skill-tome',
        emoji: '📘',
        bgClass: 'bg-indigo-50',
        textClass: 'text-indigo-700',
        borderClass: 'border-indigo-200',
        accentHex: '#6366f1',
    },
    'item-battle-elixir': {
        itemId: 'item-battle-elixir',
        emoji: '⚗️',
        bgClass: 'bg-rose-50',
        textClass: 'text-rose-700',
        borderClass: 'border-rose-200',
        accentHex: '#f43f5e',
    },
};

const DEFAULT_MONSTER_VISUAL: AzitMonsterVisualMeta = {
    monsterCode: 'mon-slime',
    name: '수호 몬스터',
    emoji: '👾',
    shape: 'slime',
    primaryColor: '#64748b',
    secondaryColor: '#334155',
    eyeColor: '#facc15',
    auraColor: '#94a3b8',
    scale: 1.0,
    isBoss: false,
    palette: {
        primary: '#64748b',
        secondary: '#334155',
        highlight: '#cbd5e1',
        shadow: '#0f172a',
        accent: '#94a3b8',
        glow: '#facc15',
        armor: '#475569',
        weapon: '#94a3b8',
        aura: '#94a3b8',
        eyeColor: '#facc15',
    },
    features: {
        tier: 'normal',
        weaponKind: 'none',
        hasWings: false,
        hasHorns: false,
        hasArmor: false,
        hasCrown: false,
        hasRunes: false,
        hasTail: false,
        isFloating: false,
        visualHeightPx: 56,
    },
};

export function getMercCombatVisual(mercCode: AzitMercCode): AzitMercCombatVisualMeta {
    return AZIT_MERC_COMBAT_VISUALS[mercCode];
}

export function getMonsterVisual(monsterCode: string): AzitMonsterVisualMeta {
    if (AZIT_MONSTER_VISUALS[monsterCode]) {
        return AZIT_MONSTER_VISUALS[monsterCode];
    }
    if (monsterCode === 'mon-forest' || monsterCode.startsWith('mon-forest-')) {
        return AZIT_MONSTER_VISUALS['mon-forest-queen'];
    }
    const baseKey = Object.keys(AZIT_MONSTER_VISUALS)
        .sort((a, b) => b.length - a.length)
        .find((k) => monsterCode.startsWith(k));
    if (baseKey) {
        return AZIT_MONSTER_VISUALS[baseKey];
    }
    return {
        ...DEFAULT_MONSTER_VISUAL,
        monsterCode,
    };
}

export function getZoneThemeMeta(themeId: AzitZoneThemeId | undefined): AzitBattlefieldThemeMeta {
    if (themeId && AZIT_ZONE_THEMES[themeId]) {
        return AZIT_ZONE_THEMES[themeId];
    }
    return AZIT_ZONE_THEMES['theme-slime-marsh'];
}

export function getTowerThemeMeta(themeId: AzitTowerThemeId | undefined): AzitTowerThemeMeta {
    if (themeId && AZIT_TOWER_THEMES[themeId]) {
        return AZIT_TOWER_THEMES[themeId];
    }
    return AZIT_TOWER_THEMES['tower-1-forgotten'];
}

export function getItemVisualMeta(itemId: AzitItemId): AzitItemVisualMeta {
    return AZIT_ITEM_VISUALS[itemId];
}

export interface AzitMaterialVisualMeta {
    materialId: AzitMaterialId;
    name: string;
    shortName: string;
    emoji: string;
    category: 'cook' | 'upgrade';
    bgClass: string;
    textClass: string;
    borderClass: string;
    accentHex: string;
}

export const AZIT_MATERIAL_VISUALS: Record<AzitMaterialId, AzitMaterialVisualMeta> = {
    'mat-slime-jelly': {
        materialId: 'mat-slime-jelly',
        name: '슬라임 젤리',
        shortName: '젤리',
        emoji: '🫧',
        category: 'cook',
        bgClass: 'bg-emerald-50',
        textClass: 'text-emerald-700',
        borderClass: 'border-emerald-200',
        accentHex: '#10b981',
    },
    'mat-goblin-spice': {
        materialId: 'mat-goblin-spice',
        name: '고블린 향신료',
        shortName: '향신료',
        emoji: '🌶️',
        category: 'cook',
        bgClass: 'bg-orange-50',
        textClass: 'text-orange-700',
        borderClass: 'border-orange-200',
        accentHex: '#f97316',
    },
    'mat-forest-honey': {
        materialId: 'mat-forest-honey',
        name: '정령의 꿀',
        shortName: '정령꿀',
        emoji: '🍯',
        category: 'cook',
        bgClass: 'bg-amber-50',
        textClass: 'text-amber-700',
        borderClass: 'border-amber-200',
        accentHex: '#f59e0b',
    },
    'mat-wyvern-jerky': {
        materialId: 'mat-wyvern-jerky',
        name: '와이번 육포',
        shortName: '육포',
        emoji: '🍖',
        category: 'cook',
        bgClass: 'bg-rose-50',
        textClass: 'text-rose-700',
        borderClass: 'border-rose-200',
        accentHex: '#e11d48',
    },
    'mat-dragon-powder': {
        materialId: 'mat-dragon-powder',
        name: '드래곤 비늘 가루',
        shortName: '비늘가루',
        emoji: '✨',
        category: 'cook',
        bgClass: 'bg-violet-50',
        textClass: 'text-violet-700',
        borderClass: 'border-violet-200',
        accentHex: '#8b5cf6',
    },
    'mat-merc-core': {
        materialId: 'mat-merc-core',
        name: '전장의 투혼석',
        shortName: '투혼석',
        emoji: '💠',
        category: 'upgrade',
        bgClass: 'bg-cyan-50',
        textClass: 'text-cyan-800',
        borderClass: 'border-cyan-200',
        accentHex: '#06b6d4',
    },
    'mat-tactical-crest': {
        materialId: 'mat-tactical-crest',
        name: '고대 전술 문장',
        shortName: '전술문장',
        emoji: '🎖️',
        category: 'upgrade',
        bgClass: 'bg-indigo-50',
        textClass: 'text-indigo-800',
        borderClass: 'border-indigo-200',
        accentHex: '#6366f1',
    },
    'mat-vera-essence': {
        materialId: 'mat-vera-essence',
        name: '베라의 정화 정수',
        shortName: '정화정수',
        emoji: '🔮',
        category: 'upgrade',
        bgClass: 'bg-purple-50',
        textClass: 'text-purple-800',
        borderClass: 'border-purple-200',
        accentHex: '#a855f7',
    },
};

export function getMaterialVisualMeta(materialId: AzitMaterialId | string): AzitMaterialVisualMeta {
    if (materialId in AZIT_MATERIAL_VISUALS) {
        return AZIT_MATERIAL_VISUALS[materialId as AzitMaterialId];
    }
    return {
        materialId: materialId as AzitMaterialId,
        name: materialId,
        shortName: materialId,
        emoji: '🧪',
        category: 'upgrade',
        bgClass: 'bg-slate-50',
        textClass: 'text-slate-700',
        borderClass: 'border-slate-200',
        accentHex: '#64748b',
    };
}

export type AzitSkillVfxAssetKey =
    | 'solar_wave'
    | 'solar_explosion'
    | 'infinite_swords'
    | 'chess_summon'
    | 'inferno_meteor'
    | 'arrow_rain'
    | 'sanctuary_heal'
    | 'aegis_shield'
    | 'whirlwind_slash'
    | 'valkyrie_strike';

export interface AzitSkillVfxSpriteMeta {
    url: string;
    baseSize: number;
    heightRatio: number;
    offsetY: number;
    rotateSpeedRad: number;
    additiveGlow: boolean;
    scaleStart: number;
    scalePeak: number;
    scaleEnd: number;
}

export const AZIT_SKILL_VFX_SPRITES: Record<AzitSkillVfxAssetKey, AzitSkillVfxSpriteMeta> = {
    solar_wave: {
        url: '/images/minihome/azit/vfx/vfx-solar-wave.png',
        baseSize: 220,
        heightRatio: 0.72,
        offsetY: -12,
        rotateSpeedRad: 0.65,
        additiveGlow: true,
        scaleStart: 0.48,
        scalePeak: 1.15,
        scaleEnd: 1.32,
    },
    solar_explosion: {
        url: '/images/minihome/azit/vfx/vfx-solar-explosion.png',
        baseSize: 164,
        heightRatio: 1,
        offsetY: -28,
        rotateSpeedRad: 0.45,
        additiveGlow: true,
        scaleStart: 0.42,
        scalePeak: 1.12,
        scaleEnd: 1.26,
    },
    infinite_swords: {
        url: '/images/minihome/azit/vfx/vfx-infinite-swords.png',
        baseSize: 226,
        heightRatio: 0.92,
        offsetY: -28,
        rotateSpeedRad: 0,
        additiveGlow: true,
        scaleStart: 0.65,
        scalePeak: 1.08,
        scaleEnd: 1.16,
    },
    chess_summon: {
        url: '/images/minihome/azit/vfx/vfx-chess-summon.png',
        baseSize: 112,
        heightRatio: 0.88,
        offsetY: -18,
        rotateSpeedRad: 0.5,
        additiveGlow: true,
        scaleStart: 0.52,
        scalePeak: 1.06,
        scaleEnd: 1.18,
    },
    inferno_meteor: {
        url: '/images/minihome/azit/vfx/vfx-inferno-meteor.png',
        baseSize: 158,
        heightRatio: 1,
        offsetY: -26,
        rotateSpeedRad: 0.2,
        additiveGlow: true,
        scaleStart: 0.55,
        scalePeak: 1.12,
        scaleEnd: 1.24,
    },
    arrow_rain: {
        url: '/images/minihome/azit/vfx/vfx-arrow-rain.png',
        baseSize: 150,
        heightRatio: 1,
        offsetY: -26,
        rotateSpeedRad: 0,
        additiveGlow: true,
        scaleStart: 0.62,
        scalePeak: 1.08,
        scaleEnd: 1.18,
    },
    sanctuary_heal: {
        url: '/images/minihome/azit/vfx/vfx-sanctuary-heal.png',
        baseSize: 120,
        heightRatio: 1.05,
        offsetY: -30,
        rotateSpeedRad: 0.25,
        additiveGlow: true,
        scaleStart: 0.58,
        scalePeak: 1.06,
        scaleEnd: 1.14,
    },
    aegis_shield: {
        url: '/images/minihome/azit/vfx/vfx-aegis-shield.png',
        baseSize: 108,
        heightRatio: 1,
        offsetY: -26,
        rotateSpeedRad: 0.35,
        additiveGlow: true,
        scaleStart: 0.54,
        scalePeak: 1.08,
        scaleEnd: 1.16,
    },
    whirlwind_slash: {
        url: '/images/minihome/azit/vfx/vfx-whirlwind-slash.png',
        baseSize: 158,
        heightRatio: 0.9,
        offsetY: -20,
        rotateSpeedRad: 2.8,
        additiveGlow: true,
        scaleStart: 0.52,
        scalePeak: 1.12,
        scaleEnd: 1.22,
    },
    valkyrie_strike: {
        url: '/images/minihome/azit/vfx/vfx-valkyrie-strike.png',
        baseSize: 150,
        heightRatio: 1,
        offsetY: -24,
        rotateSpeedRad: 0.18,
        additiveGlow: true,
        scaleStart: 0.56,
        scalePeak: 1.1,
        scaleEnd: 1.2,
    },
};

/** 전투 VFX 이벤트 종류와 라벨 여부에 대응하는 나노바나나 VFX 스프라이트 키를 반환합니다. */
export function resolveSkillVfxAssetKey(
    kind: AzitCombatVfxEvent['kind'],
    hasLabel: boolean
): AzitSkillVfxAssetKey | null {
    switch (kind) {
        case 'solar_wave':
            return 'solar_wave';
        case 'solar_explosion':
            return 'solar_explosion';
        case 'infinite_swords':
            return 'infinite_swords';
        case 'summon_chess':
            return 'chess_summon';
        case 'meteor':
            return 'inferno_meteor';
        case 'heal':
            return 'sanctuary_heal';
        case 'shield':
        case 'mars_intercept':
            return 'aegis_shield';
        case 'whirlwind':
            return 'whirlwind_slash';
        case 'dash':
            return 'valkyrie_strike';
        case 'arrow':
            return hasLabel ? 'arrow_rain' : null;
        case 'fireball':
            return hasLabel ? 'inferno_meteor' : null;
        case 'slash':
            return hasLabel ? 'valkyrie_strike' : null;
        default:
            return null;
    }
}

let cachedSkillVfxImages: Map<AzitSkillVfxAssetKey, HTMLImageElement> | null = null;

/** 10종 나노바나나 스킬 VFX 이미지를 싱글톤으로 프리로드합니다. */
export function preloadAzitSkillVfxImages(): Map<AzitSkillVfxAssetKey, HTMLImageElement> {
    if (cachedSkillVfxImages) {
        return cachedSkillVfxImages;
    }
    const map = new Map<AzitSkillVfxAssetKey, HTMLImageElement>();
    if (typeof window === 'undefined' || typeof Image === 'undefined') {
        return map;
    }
    const entries = Object.entries(AZIT_SKILL_VFX_SPRITES) as Array<
        [AzitSkillVfxAssetKey, AzitSkillVfxSpriteMeta]
    >;
    for (const [key, meta] of entries) {
        const img = new Image();
        img.src = meta.url;
        map.set(key, img);
    }
    cachedSkillVfxImages = map;
    return map;
}

/** 10층 단위 거대 보스 몬스터 코드 여부를 판별합니다. */
export function isGiantBossCode(code: string): boolean {
    return code.startsWith('mon-boss-');
}

export interface AzitAnimSheetSlotMeta {
    code: string;
    sheetUrl: string;
    columns: number;
    rows: number;
    enabled: boolean;
}

/** 선택적 용병 스프라이트 시트 슬롯 (추후 나노바나나 시트 PNG 추가 시 enabled: true로 자동 활성화) */
export const AZIT_MERC_ANIM_SHEET_SLOTS: Record<AzitMercCode, AzitAnimSheetSlotMeta> = {
    'merc-leo': { code: 'merc-leo', sheetUrl: '/images/minihome/azit/anim/merc-leo-sheet.png', columns: 4, rows: 4, enabled: false },
    'merc-rina': { code: 'merc-rina', sheetUrl: '/images/minihome/azit/anim/merc-rina-sheet.png', columns: 4, rows: 4, enabled: false },
    'merc-kael': { code: 'merc-kael', sheetUrl: '/images/minihome/azit/anim/merc-kael-sheet.png', columns: 4, rows: 4, enabled: false },
    'merc-serena': { code: 'merc-serena', sheetUrl: '/images/minihome/azit/anim/merc-serena-sheet.png', columns: 4, rows: 4, enabled: false },
    'merc-garr': { code: 'merc-garr', sheetUrl: '/images/minihome/azit/anim/merc-garr-sheet.png', columns: 4, rows: 4, enabled: false },
    'merc-aria': { code: 'merc-aria', sheetUrl: '/images/minihome/azit/anim/merc-aria-sheet.png', columns: 4, rows: 4, enabled: false },
    'merc-kain': { code: 'merc-kain', sheetUrl: '/images/minihome/azit/anim/merc-kain-sheet.png', columns: 4, rows: 4, enabled: false },
    'merc-jupiter': { code: 'merc-jupiter', sheetUrl: '/images/minihome/azit/anim/merc-jupiter-sheet.png', columns: 4, rows: 4, enabled: false },
};

/** 선택적 거대 보스/몬스터 스프라이트 시트 슬롯 */
export const AZIT_MONSTER_ANIM_SHEET_SLOTS: Record<string, AzitAnimSheetSlotMeta> = {
    'mon-boss-legion': { code: 'mon-boss-legion', sheetUrl: '/images/minihome/azit/anim/mon-boss-legion-sheet.png', columns: 4, rows: 4, enabled: false },
    'mon-boss-sylphid': { code: 'mon-boss-sylphid', sheetUrl: '/images/minihome/azit/anim/mon-boss-sylphid-sheet.png', columns: 4, rows: 4, enabled: false },
    'mon-boss-bark': { code: 'mon-boss-bark', sheetUrl: '/images/minihome/azit/anim/mon-boss-bark-sheet.png', columns: 4, rows: 4, enabled: false },
    'mon-boss-ignis': { code: 'mon-boss-ignis', sheetUrl: '/images/minihome/azit/anim/mon-boss-ignis-sheet.png', columns: 4, rows: 4, enabled: false },
    'mon-boss-vera': { code: 'mon-boss-vera', sheetUrl: '/images/minihome/azit/anim/mon-boss-vera-sheet.png', columns: 4, rows: 4, enabled: false },
};

let cachedOptionalAnimSheets: Map<string, HTMLImageElement> | null = null;

/** enabled=true 인 선택적 애니메이션 시트만 프리로드하여 미생성 파일로 인한 404 콘솔 오류를 방지합니다. */
export function preloadOptionalAnimSheets(): Map<string, HTMLImageElement> {
    if (cachedOptionalAnimSheets) {
        return cachedOptionalAnimSheets;
    }
    const map = new Map<string, HTMLImageElement>();
    if (typeof window === 'undefined' || typeof Image === 'undefined') {
        return map;
    }
    const slots = [
        ...Object.values(AZIT_MERC_ANIM_SHEET_SLOTS),
        ...Object.values(AZIT_MONSTER_ANIM_SHEET_SLOTS),
    ];
    for (const slot of slots) {
        if (!slot.enabled) continue;
        const img = new Image();
        img.src = slot.sheetUrl;
        map.set(slot.code, img);
    }
    cachedOptionalAnimSheets = map;
    return map;
}
