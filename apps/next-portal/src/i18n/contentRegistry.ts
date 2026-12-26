import { stripLocalePrefix } from './config';

export type ContentRegion = 'kr-only' | 'global';

export const GLOBAL_TOOL_SLUGS: readonly string[] = [
  'todo-list',
  'qr-generator',
  'image-resizer',
  'ocr',
  'json-formatter',
  'base64-converter',
  'svg-converter',
  'calculator',
  'dday-calc',
  'text-checker',
];

export const KR_ONLY_TOOL_SLUGS: readonly string[] = [
  'severance-calc',
  'age-calc',
  'pyeong-calc',
  'interest-calc',
  'customs-calc',
  'finance-dsr',
];

export const GLOBAL_GAME_SLUGS: readonly string[] = [
  'steel-front',
  'sudoku',
  '2048',
  'minesweeper',
  'freecell',
  'omok',
  'billiards',
  'flight',
  'vera-pop',
  'submarine',
  'shuttle',
  'baseball',
];

export const KR_ONLY_GAME_SLUGS: readonly string[] = ['janggi'];

export const GLOBAL_APP_IDS: readonly string[] = ['alarm', 'bible'];

export const GLOBAL_GUIDE_SLUGS: readonly string[] = [
  'magic-of-compound-interest-and-dollar-cost-averaging',
  'sp500-index-fund-dollar-investing-principles',
  'd-day-time-management-and-goal-setting-guide',
  'eisenhower-matrix-and-time-blocking-todo-system',
  'json-formatting-and-syntax-validation-guide',
  'base64-encoding-principles-and-web-optimization',
  'svg-vector-graphics-optimization-and-clean-code',
  'webp-image-optimization-and-resizing-performance-guide',
  'sudoku-advanced-solving-techniques-naked-single-to-x-wing',
  '2048-tile-puzzle-strategy-corner-method',
];

const GLOBAL_TOOL_SET = new Set<string>(GLOBAL_TOOL_SLUGS);
const GLOBAL_GAME_SET = new Set<string>(GLOBAL_GAME_SLUGS);
const GLOBAL_GUIDE_SET = new Set<string>(GLOBAL_GUIDE_SLUGS);

const GLOBAL_STATIC_PATHS = new Set<string>([
  '/',
  '/apps',
  '/apps/alarm',
  '/apps/bible',
  '/lifestyle',
  '/game',
  '/guides',
  '/about',
  '/editorial-policy',
  '/privacy',
  '/terms',
  '/contact',
]);

export function isGlobalToolSlug(slug: string): boolean {
  return GLOBAL_TOOL_SET.has(slug);
}

export function isGlobalGameSlug(slug: string): boolean {
  return GLOBAL_GAME_SET.has(slug);
}

export function isGlobalGuideSlug(slug: string): boolean {
  return GLOBAL_GUIDE_SET.has(slug);
}

export function getToolRegion(slug: string): ContentRegion {
  return GLOBAL_TOOL_SET.has(slug) ? 'global' : 'kr-only';
}

export function getGameRegion(slug: string): ContentRegion {
  return GLOBAL_GAME_SET.has(slug) ? 'global' : 'kr-only';
}

export function getGuideRegion(slug: string): ContentRegion {
  return GLOBAL_GUIDE_SET.has(slug) ? 'global' : 'kr-only';
}

export function isGlobalCleanPath(pathname: string): boolean {
  const clean = stripLocalePrefix(pathname).replace(/\/+$/, '') || '/';
  if (GLOBAL_STATIC_PATHS.has(clean)) return true;

  const toolMatch = clean.match(/^\/tools\/([^/]+)$/);
  if (toolMatch) return isGlobalToolSlug(toolMatch[1]);

  const gameMatch = clean.match(/^\/game\/([^/]+)$/);
  if (gameMatch) return isGlobalGameSlug(gameMatch[1]);

  const guideMatch = clean.match(/^\/guides\/([^/]+)$/);
  if (guideMatch) return isGlobalGuideSlug(guideMatch[1]);

  return false;
}
