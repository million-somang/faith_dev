import { getUtilityVisualMeta } from '@/utils/utilityAssets';

export type GlobalGameSlug =
  | 'steel-front'
  | 'sudoku'
  | '2048'
  | 'minesweeper'
  | 'freecell'
  | 'omok'
  | 'billiards'
  | 'flight'
  | 'vera-pop'
  | 'submarine'
  | 'shuttle'
  | 'baseball';

export const GAME_HERO_BANNER = '/images/game/game_hero_banner.png';
export const UTILITY_HERO_BANNER = '/images/utility/utility_hero_banner.png';

export const GLOBAL_GAME_CARD_IMAGES: Record<GlobalGameSlug, string> = {
  'steel-front': '/images/game/cards/card-steel-front.webp',
  sudoku: '/images/game/cards/card-sudoku.webp',
  '2048': '/images/game/cards/card-2048.webp',
  minesweeper: '/images/game/cards/card-minesweeper.webp',
  freecell: '/images/game/cards/card-freecell.webp',
  omok: '/images/game/cards/card-omok.webp',
  billiards: '/images/game/cards/card-billiards.webp',
  flight: '/images/game/cards/card-flight.webp',
  'vera-pop': '/images/game/cards/card-vera-pop.webp',
  submarine: '/images/game/cards/card-submarine.webp',
  shuttle: '/images/game/cards/card-shuttle.webp',
  baseball: '/images/game/cards/card-baseball.webp',
};

export function getGlobalGameCardImage(slug: string): string {
  if (Object.prototype.hasOwnProperty.call(GLOBAL_GAME_CARD_IMAGES, slug)) {
    return GLOBAL_GAME_CARD_IMAGES[slug as GlobalGameSlug];
  }
  return GAME_HERO_BANNER;
}

export interface LocalizedToolVisual {
  readonly image: string;
  readonly visualBg: string;
  readonly borderHover: string;
  readonly buttonStyle: string;
}

/**
 * Extracts only language-neutral image paths and Tailwind style tokens from utilityAssets.ts
 * so Korean copy (categoryLabel, badge, shortDesc, highlights) never leaks into /en or /ja routes.
 */
export function getGlobalToolVisual(slug: string): LocalizedToolVisual {
  const meta = getUtilityVisualMeta(slug);
  return {
    image: meta.image,
    visualBg: meta.visualBg,
    borderHover: meta.borderHover,
    buttonStyle: meta.buttonStyle,
  };
}
