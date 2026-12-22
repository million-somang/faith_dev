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

export interface BibleAuthoritativeVerse {
  readonly bookId: number;
  readonly chapter: number;
  readonly verse: number;
  readonly krName: string;
  readonly enName: string;
  readonly kr: string;
  readonly en: string;
}

export interface BibleCommentaryRequest {
  readonly bookId: number;
  readonly chapter: number;
  readonly verse: number;
}

export interface BibleCommentarySections {
  readonly easyExplanation: string;
  readonly historicalBackground: string;
  readonly originalMeaning: string;
  readonly application: string;
}

export interface BibleCommentaryResponseData extends BibleCommentarySections {
  readonly bookId: number;
  readonly chapter: number;
  readonly verse: number;
  readonly model: string;
  readonly cached: boolean;
  readonly updatedAt: string;
}

export interface BibleCommentaryRow {
  readonly id: number;
  readonly book_id: number;
  readonly chapter: number;
  readonly verse: number;
  readonly model: string;
  readonly kr_text: string;
  readonly en_text: string;
  readonly easy_explanation: string;
  readonly historical_background: string;
  readonly original_meaning: string;
  readonly application: string;
  readonly is_deleted: number;
  readonly updated_at: string;
}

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

export interface BibleUserStateRow {
  readonly id: number;
  readonly user_id: number;
  readonly state_json: string;
  readonly version: number;
  readonly is_deleted: number;
  readonly updated_at: string;
}

export interface BibleStateGetResponseData {
  readonly state: BiblePersistedState | null;
  readonly version: number;
  readonly updatedAt: string | null;
}

export interface BibleStatePutRequest {
  readonly state: BiblePersistedState;
}

export interface BibleStatePutResponseData {
  readonly version: number;
  readonly updatedAt: string;
}

export interface BibleStateResetResponseData {
  readonly reset: boolean;
}

export type BibleApiResponse<T> =
  | { readonly success: true; readonly data: T }
  | { readonly success: false; readonly error: { readonly code: number; readonly message: string } };
