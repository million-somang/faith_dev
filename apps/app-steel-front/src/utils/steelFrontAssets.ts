/// <reference types="vite/client" />
import type {
  AllyUnitId,
  BiomeTheme,
  EnemyId,
  SteelFrontAssetKey,
  SupportSkillId,
} from '../types/steelFront';

export const ALL_STEEL_FRONT_ASSET_KEYS: readonly SteelFrontAssetKey[] = [
  'bg-grassland',
  'bg-snowfield',
  'bg-riftland',
  'unit-alpha-squad',
  'unit-iron-fang',
  'unit-mk4-sentinel',
  'unit-pyro-breacher',
  'unit-vanguard-sniper',
  'unit-aegis-radar',
  'unit-rail-valkyrie',
  'unit-cryo-warden',
  'unit-siege-mortar',
  'unit-arc-plasma',
  'support-fx22-airstrike',
  'support-drop-pod',
  'support-ac90-loitering',
  'support-satellite-emp',
  'enemy-skitterling',
  'enemy-spitter',
  'enemy-carapace-brute',
  'enemy-burrower',
  'enemy-shield-weaver',
  'enemy-brood-carrier',
  'enemy-void-stalker',
  'enemy-avalanche-titan',
  'enemy-omega-spire',
] as const;

const imageCache = new Map<SteelFrontAssetKey, HTMLImageElement>();
const failedAssets = new Set<SteelFrontAssetKey>();
let preloadPromise: Promise<void> | null = null;

export function resolveSteelFrontAssetUrl(key: SteelFrontAssetKey): string {
  const base = (import.meta.env.BASE_URL || '/').replace(/\/+$/, '');
  return `${base}/assets/${key}.png`;
}

export function getSteelFrontAsset(key: SteelFrontAssetKey): HTMLImageElement | null {
  if (typeof window === 'undefined') return null;
  if (failedAssets.has(key)) return null;

  let img = imageCache.get(key);
  if (!img) {
    img = new Image();
    img.decoding = 'async';
    img.addEventListener(
      'error',
      () => {
        failedAssets.add(key);
      },
      { once: true }
    );
    img.src = resolveSteelFrontAssetUrl(key);
    imageCache.set(key, img);
  } else if (!img.getAttribute('src')) {
    img.src = resolveSteelFrontAssetUrl(key);
  }

  return img.complete && img.naturalWidth > 0 ? img : null;
}

export function preloadSteelFrontAssets(
  onProgress?: (loaded: number, total: number) => void
): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve();
  if (preloadPromise) return preloadPromise;

  const total = ALL_STEEL_FRONT_ASSET_KEYS.length;
  let completed = 0;

  preloadPromise = Promise.all(
    ALL_STEEL_FRONT_ASSET_KEYS.map(
      (key) =>
        new Promise<void>((resolve) => {
          const existing = imageCache.get(key);
          const img = existing ?? new Image();
          img.decoding = 'async';
          const hasSrc = Boolean(img.getAttribute('src'));

          if (hasSrc && img.complete) {
            if (img.naturalWidth === 0) {
              failedAssets.add(key);
            }
            imageCache.set(key, img);
            completed += 1;
            onProgress?.(completed, total);
            resolve();
            return;
          }

          const handleLoad = () => {
            if (img.naturalWidth === 0) {
              failedAssets.add(key);
            }
            completed += 1;
            onProgress?.(completed, total);
            resolve();
          };

          const handleError = () => {
            failedAssets.add(key);
            completed += 1;
            onProgress?.(completed, total);
            resolve();
          };

          img.addEventListener('load', handleLoad, { once: true });
          img.addEventListener('error', handleError, { once: true });
          imageCache.set(key, img);
          if (!hasSrc) {
            img.src = resolveSteelFrontAssetUrl(key);
          }
        })
    )
  ).then(() => undefined);

  return preloadPromise;
}

export function getAssetLoadStatus(): {
  readonly total: number;
  readonly loaded: number;
  readonly failed: number;
  readonly failedKeys: readonly SteelFrontAssetKey[];
} {
  let loaded = 0;
  for (const key of ALL_STEEL_FRONT_ASSET_KEYS) {
    const img = imageCache.get(key);
    if (img && img.complete && img.naturalWidth > 0) {
      loaded += 1;
    }
  }
  return {
    total: ALL_STEEL_FRONT_ASSET_KEYS.length,
    loaded,
    failed: failedAssets.size,
    failedKeys: Array.from(failedAssets),
  };
}

export function resetAssetCacheForTest(): void {
  imageCache.clear();
  failedAssets.clear();
  preloadPromise = null;
}

export function getBiomeAssetKey(biome: BiomeTheme): SteelFrontAssetKey {
  return `bg-${biome}`;
}

export function getUnitAssetKey(unitId: AllyUnitId): SteelFrontAssetKey {
  return `unit-${unitId}`;
}

export function getSupportAssetKey(supportId: SupportSkillId): SteelFrontAssetKey {
  return `support-${supportId}`;
}

export function getEnemyAssetKey(enemyId: EnemyId): SteelFrontAssetKey {
  return `enemy-${enemyId}`;
}
