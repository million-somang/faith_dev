/// <reference types="vite/client" />
import type { ShuttleColor, VehicleType } from '../engine/types.js';

export type ShuttleAssetKey =
  | 'bg-plaza'
  | 'splash-hero'
  | 'prop-planter'
  | 'shuttle-cyan'
  | 'shuttle-purple'
  | 'shuttle-emerald'
  | 'shuttle-amber'
  | 'limo-cyan'
  | 'limo-purple'
  | 'limo-emerald'
  | 'limo-amber'
  | 'micro-cyan'
  | 'micro-purple'
  | 'micro-emerald'
  | 'micro-amber'
  | 'passenger-cyan'
  | 'passenger-purple'
  | 'passenger-emerald'
  | 'passenger-amber'
  | 'passenger-mystery';

export const ALL_SHUTTLE_ASSET_KEYS: readonly ShuttleAssetKey[] = [
  'bg-plaza',
  'splash-hero',
  'prop-planter',
  'shuttle-cyan',
  'shuttle-purple',
  'shuttle-emerald',
  'shuttle-amber',
  'limo-cyan',
  'limo-purple',
  'limo-emerald',
  'limo-amber',
  'micro-cyan',
  'micro-purple',
  'micro-emerald',
  'micro-amber',
  'passenger-cyan',
  'passenger-purple',
  'passenger-emerald',
  'passenger-amber',
  'passenger-mystery',
] as const;

const imageCache = new Map<ShuttleAssetKey, HTMLImageElement>();
let preloadPromise: Promise<void> | null = null;

export function resolveShuttleAssetUrl(key: ShuttleAssetKey): string {
  const base = (import.meta.env.BASE_URL || '/').replace(/\/+$/, '');
  return `${base}/assets/${key}.png`;
}

export function getShuttleAsset(key: ShuttleAssetKey): HTMLImageElement | null {
  if (typeof window === 'undefined') return null;

  let img = imageCache.get(key);
  if (!img) {
    img = new Image();
    img.decoding = 'async';
    img.src = resolveShuttleAssetUrl(key);
    imageCache.set(key, img);
  } else if (!img.getAttribute('src')) {
    img.src = resolveShuttleAssetUrl(key);
  }

  return img.complete && img.naturalWidth > 0 ? img : null;
}

export function preloadShuttleAssets(
  onProgress?: (loaded: number, total: number) => void
): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve();
  if (preloadPromise) return preloadPromise;

  const total = ALL_SHUTTLE_ASSET_KEYS.length;
  let completed = 0;

  preloadPromise = Promise.all(
    ALL_SHUTTLE_ASSET_KEYS.map(
      (key) =>
        new Promise<void>((resolve) => {
          const existing = imageCache.get(key);
          const img = existing ?? new Image();
          img.decoding = 'async';
          const hasSrc = Boolean(img.getAttribute('src'));

          if (hasSrc && img.complete) {
            imageCache.set(key, img);
            completed += 1;
            onProgress?.(completed, total);
            resolve();
            return;
          }

          const done = () => {
            completed += 1;
            onProgress?.(completed, total);
            resolve();
          };

          img.addEventListener('load', done, { once: true });
          img.addEventListener('error', done, { once: true });
          imageCache.set(key, img);
          if (!hasSrc) {
            img.src = resolveShuttleAssetUrl(key);
          }
        })
    )
  ).then(() => undefined);

  return preloadPromise;
}

export function getVehicleAssetKey(type: VehicleType, color: ShuttleColor): ShuttleAssetKey {
  if (type === 'limousine') return `limo-${color}`;
  if (type === 'micro') return `micro-${color}`;
  return `shuttle-${color}`;
}

export function getPassengerAssetKey(
  color: ShuttleColor,
  isHiddenMystery: boolean
): ShuttleAssetKey {
  if (isHiddenMystery) return 'passenger-mystery';
  return `passenger-${color}`;
}
