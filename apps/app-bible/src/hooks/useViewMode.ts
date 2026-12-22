import { useMemo } from 'react';
import type {
  BibleMainTab,
  BiblePaperTheme,
  BibleReadingMode,
  BibleTranslationMode,
  DiscoverThemeId,
  ReadingPlanId,
} from '../types/bible';

export interface ViewModeState {
  readonly isEmbed: boolean;
  readonly isPopup: boolean;
  readonly isStandalone: boolean;
  readonly shouldBypassSplash: boolean;
  readonly initialFullscreen: boolean;
  readonly initialTab: BibleMainTab;
  readonly initialMode: BibleReadingMode | null;
  readonly initialTranslation: BibleTranslationMode | null;
  readonly initialBookId: number | null;
  readonly initialChapter: number | null;
  readonly initialVerse: number | null;
  readonly initialDiscoverTheme: DiscoverThemeId | null;
  readonly initialPlanId: ReadingPlanId | null;
  readonly initialPaper: BiblePaperTheme | null;
}

const VALID_TABS = new Set<BibleMainTab>(['feed', 'discover', 'archive', 'howto', 'faq']);
const VALID_TRANSLATIONS = new Set<BibleTranslationMode>(['kr', 'en', 'parallel']);
const VALID_DISCOVER_THEMES = new Set<DiscoverThemeId>([
  'anxiety',
  'comfort',
  'gratitude',
  'wisdom',
  'love',
  'hope',
  'prayer',
  'work',
]);
const VALID_PLANS = new Set<ReadingPlanId>(['7-day', '30-day', '90-day']);
const VALID_PAPERS = new Set<BiblePaperTheme>(['warm-beige', 'cream-paper', 'clean-white']);

function parsePositiveInt(raw: string | null, min: number, max: number): number | null {
  if (!raw) return null;
  const num = Number(raw);
  if (!Number.isInteger(num) || num < min || num > max) return null;
  return num;
}

function detectViewState(): ViewModeState {
  if (typeof window === 'undefined') {
    return {
      isEmbed: false,
      isPopup: false,
      isStandalone: true,
      shouldBypassSplash: false,
      initialFullscreen: false,
      initialTab: 'feed',
      initialMode: null,
      initialTranslation: null,
      initialBookId: null,
      initialChapter: null,
      initialVerse: null,
      initialDiscoverTheme: null,
      initialPlanId: null,
      initialPaper: null,
    };
  }

  const params = new URLSearchParams(window.location.search);
  const isIframe = window.self !== window.top;
  const isPopupWindow =
    Boolean(window.opener && window.opener !== window) ||
    window.location.pathname.includes('/popup');
  const isEmbed = isIframe || isPopupWindow || params.get('embed') === 'true';
  const initialFullscreen = params.get('view') === 'fullscreen';

  const rawTab = params.get('tab');
  const initialTab: BibleMainTab =
    rawTab && VALID_TABS.has(rawTab as BibleMainTab) ? (rawTab as BibleMainTab) : 'feed';

  const rawMode = params.get('mode');
  const initialMode: BibleReadingMode | null =
    rawMode === 'chapter' ? 'chapter' : rawMode === 'swipe' || rawMode === 'feed' ? 'feed' : null;

  const rawTranslation = params.get('translation');
  const initialTranslation: BibleTranslationMode | null =
    rawTranslation && VALID_TRANSLATIONS.has(rawTranslation as BibleTranslationMode)
      ? (rawTranslation as BibleTranslationMode)
      : null;

  const initialBookId = parsePositiveInt(params.get('book'), 1, 66);
  const initialChapter = parsePositiveInt(params.get('chapter'), 1, 150);
  const initialVerse = parsePositiveInt(params.get('verse'), 1, 176);

  const rawTheme = params.get('discoverTheme');
  const initialDiscoverTheme: DiscoverThemeId | null =
    rawTheme && VALID_DISCOVER_THEMES.has(rawTheme as DiscoverThemeId)
      ? (rawTheme as DiscoverThemeId)
      : null;

  const rawPlan = params.get('plan');
  const initialPlanId: ReadingPlanId | null =
    rawPlan && VALID_PLANS.has(rawPlan as ReadingPlanId) ? (rawPlan as ReadingPlanId) : null;

  const rawPaper = params.get('paper');
  const initialPaper: BiblePaperTheme | null =
    rawPaper && VALID_PAPERS.has(rawPaper as BiblePaperTheme)
      ? (rawPaper as BiblePaperTheme)
      : null;

  const shouldBypassSplash = Boolean(
    params.get('quick') === '1' ||
      initialFullscreen ||
      initialBookId !== null ||
      rawTab !== null ||
      initialDiscoverTheme !== null ||
      initialPlanId !== null
  );

  return {
    isEmbed,
    isPopup: isPopupWindow,
    isStandalone: !isEmbed,
    shouldBypassSplash,
    initialFullscreen,
    initialTab,
    initialMode,
    initialTranslation,
    initialBookId,
    initialChapter,
    initialVerse,
    initialDiscoverTheme,
    initialPlanId,
    initialPaper,
  };
}

export function useViewMode(): ViewModeState {
  return useMemo(() => detectViewState(), []);
}
