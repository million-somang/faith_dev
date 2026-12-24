export type BibleTestament = 'OT' | 'NT';

export interface BibleBookMeta {
  readonly id: number;
  readonly slug: string;
  readonly testament: BibleTestament;
  readonly category: string;
  readonly krName: string;
  readonly krAbbr: string;
  readonly enName: string;
  readonly enAbbr: string;
  readonly chapters: number;
  readonly verses: number;
  readonly chapterVerseCounts: readonly number[];
}

export interface BibleVerseEntry {
  readonly v: number;
  readonly kr: string;
  readonly en: string;
}

export interface BibleChapterData {
  readonly chapter: number;
  readonly verses: readonly BibleVerseEntry[];
}

export interface BibleBookData {
  readonly bookId: number;
  readonly krName: string;
  readonly enName: string;
  readonly chapters: readonly BibleChapterData[];
}

export interface DiscoverThemeVerse {
  readonly bookId: number;
  readonly chapter: number;
  readonly verse: number;
  readonly note: string;
}

export type DiscoverThemeId =
  | 'anxiety'
  | 'comfort'
  | 'gratitude'
  | 'wisdom'
  | 'love'
  | 'hope'
  | 'prayer'
  | 'work';

export interface DiscoverTheme {
  readonly id: DiscoverThemeId;
  readonly title: string;
  readonly subtitle: string;
  readonly accentTone: string;
  readonly verses: readonly DiscoverThemeVerse[];
}

export interface ReadingPlanPassage {
  readonly bookId: number;
  readonly startChapter: number;
  readonly endChapter: number;
}

export interface ReadingPlanDay {
  readonly day: number;
  readonly title: string;
  readonly passages: readonly ReadingPlanPassage[];
}

export type ReadingPlanId = '7-day' | '30-day' | '90-day';

export interface ReadingPlan {
  readonly id: ReadingPlanId;
  readonly title: string;
  readonly subtitle: string;
  readonly totalDays: number;
  readonly totalChapters: number;
  readonly days: readonly ReadingPlanDay[];
}

export type BibleMainTab = 'feed' | 'discover' | 'archive' | 'howto' | 'faq';
export type BibleArchiveSubTab = 'bookmarks' | 'highlights' | 'notes' | 'plans' | 'stats';
export type BibleReadingMode = 'feed' | 'chapter';
export type BibleTranslationMode = 'kr' | 'en' | 'parallel';
export type BiblePaperTheme = 'warm-beige' | 'cream-paper' | 'clean-white';
export type BibleFontSize = 'sm' | 'md' | 'lg' | 'xl';
export type BibleHighlightColor = 'amber' | 'emerald' | 'sky' | 'rose';

export interface BibleLastPosition {
  readonly bookId: number;
  readonly chapter: number;
  readonly verse: number;
  readonly mode: BibleReadingMode;
  readonly translation: BibleTranslationMode;
}

export interface BibleBookmarkItem {
  readonly id: string;
  readonly bookId: number;
  readonly chapter: number;
  readonly verse: number;
  readonly createdAt: string;
}

export interface BibleHighlightItem {
  readonly id: string;
  readonly bookId: number;
  readonly chapter: number;
  readonly verse: number;
  readonly color: BibleHighlightColor;
  readonly updatedAt: string;
}

export interface BibleNoteItem {
  readonly id: string;
  readonly bookId: number;
  readonly chapter: number;
  readonly verse: number;
  readonly text: string;
  readonly updatedAt: string;
}

export interface BiblePlanProgressItem {
  readonly planId: string;
  readonly completedDays: readonly number[];
  readonly startedAt: string;
  readonly updatedAt: string;
}

export interface BibleStreakInfo {
  readonly current: number;
  readonly longest: number;
  readonly lastReadDate: string | null;
}

export interface BiblePersistedState {
  readonly version: 1;
  readonly lastPosition: BibleLastPosition;
  readonly theme: BiblePaperTheme;
  readonly fontSize: BibleFontSize;
  readonly bookmarks: readonly BibleBookmarkItem[];
  readonly highlights: readonly BibleHighlightItem[];
  readonly notes: readonly BibleNoteItem[];
  readonly planProgress: readonly BiblePlanProgressItem[];
  readonly readChapters: readonly string[];
  readonly streak: BibleStreakInfo;
  readonly updatedAt: string;
}

export interface BibleCommentaryData {
  readonly bookId: number;
  readonly chapter: number;
  readonly verse: number;
  readonly model: string;
  readonly cached: boolean;
  readonly easyExplanation: string;
  readonly historicalBackground: string;
  readonly originalMeaning: string;
  readonly application: string;
  readonly updatedAt: string;
}

export interface BibleSearchHit {
  readonly bookId: number;
  readonly krName: string;
  readonly enName: string;
  readonly chapter: number;
  readonly verse: number;
  readonly kr: string;
  readonly en: string;
}

export interface VerseReferenceTarget {
  readonly bookId: number;
  readonly chapter: number;
  readonly verse: number;
}

export interface AdjacentVersePreview {
  readonly bookId: number;
  readonly krName: string;
  readonly enName: string;
  readonly chapter: number;
  readonly verse: number;
  readonly kr: string;
  readonly en: string;
  readonly isBookBoundary: boolean;
  readonly isChapterBoundary: boolean;
}
