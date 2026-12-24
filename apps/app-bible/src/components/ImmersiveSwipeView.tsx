import { useEffect, useState } from 'react';
import {
  BookOpen,
  Bookmark,
  ChevronDown,
  ChevronUp,
  Highlighter,
  Pause,
  Play,
  Sparkles,
  Square,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import {
  FONT_SIZE_ORDER,
  FONT_SIZES,
  HIGHLIGHT_STYLES,
  PAPER_THEME_ORDER,
  PAPER_THEMES,
} from '../constants/paperThemes';
import type {
  RelatedTopicMatch,
  SurroundingVerseItem,
  TtsStatus,
} from '../hooks/useBibleReader';
import { useVerticalSwipe } from '../hooks/useVerticalSwipe';
import type {
  AdjacentVersePreview,
  BibleBookMeta,
  BibleFontSize,
  BibleHighlightColor,
  BiblePaperTheme,
  BiblePersistedState,
  BibleTranslationMode,
  BibleVerseEntry,
} from '../types/bible';
import VerseSlideContent from './VerseSlideContent';

export type ImmersiveBottomSheet = 'context' | 'highlight-note' | null;

export interface ImmersiveSwipeViewProps {
  readonly open: boolean;
  readonly state: BiblePersistedState;
  readonly currentBookMeta: BibleBookMeta | null;
  readonly currentVerseEntry: BibleVerseEntry | null;
  readonly currentChapterVerseCount: number;
  readonly prevVersePreview: AdjacentVersePreview | null;
  readonly nextVersePreview: AdjacentVersePreview | null;
  readonly canStepPrev: boolean;
  readonly canStepNext: boolean;
  readonly surroundingVerses: readonly SurroundingVerseItem[];
  readonly relatedTopicVerses: readonly RelatedTopicMatch[];
  readonly isLoading: boolean;
  readonly activeSheet: ImmersiveBottomSheet;
  readonly onChangeSheet: (sheet: ImmersiveBottomSheet) => void;
  readonly toastMsg: string | null;
  readonly onBoundaryToast: (direction: 'start' | 'end') => void;
  readonly onOpenBrowseModal: () => void;
  readonly onGoToVerse: (bookId: number, chapter: number, verse: number) => void;
  readonly onStepVerse: (delta: -1 | 1) => void;
  readonly onChangeTranslation: (mode: BibleTranslationMode) => void;
  readonly onCyclePaperTheme: (theme: BiblePaperTheme) => void;
  readonly onCycleFontSize: (fontSize: BibleFontSize) => void;
  readonly onToggleBookmark: () => void;
  readonly onSetHighlight: (color: BibleHighlightColor | null) => void;
  readonly onSaveNote: (text: string) => void;
  readonly onDeleteNote: () => void;
  readonly ttsStatus: TtsStatus;
  readonly ttsLang: 'ko-KR' | 'en-US';
  readonly onSpeakVerse: (langOverride?: 'ko-KR' | 'en-US') => void;
  readonly onTogglePauseTts: () => void;
  readonly onStopTts: () => void;
  readonly onOpenAiCommentary: () => void;
  readonly onClose: () => void;
}

const HIGHLIGHT_COLORS: readonly BibleHighlightColor[] = [
  'amber',
  'emerald',
  'sky',
  'rose',
];

type ImmersiveContentProps = Omit<ImmersiveSwipeViewProps, 'open'>;

function ImmersiveSwipeContent({
  state,
  currentBookMeta,
  currentVerseEntry,
  currentChapterVerseCount,
  prevVersePreview,
  nextVersePreview,
  canStepPrev,
  canStepNext,
  surroundingVerses,
  relatedTopicVerses,
  isLoading,
  activeSheet,
  onChangeSheet,
  toastMsg,
  onBoundaryToast,
  onOpenBrowseModal,
  onGoToVerse,
  onStepVerse,
  onChangeTranslation,
  onCyclePaperTheme,
  onCycleFontSize,
  onToggleBookmark,
  onSetHighlight,
  onSaveNote,
  onDeleteNote,
  ttsStatus,
  ttsLang,
  onSpeakVerse,
  onTogglePauseTts,
  onStopTts,
  onOpenAiCommentary,
  onClose,
}: ImmersiveContentProps) {
  const pos = state.lastPosition;
  const paper = PAPER_THEMES[state.theme];
  const font = FONT_SIZES[state.fontSize];

  const [noteDraft, setNoteDraft] = useState<string>('');

  // Lock documentElement and body scroll/overscroll while immersive overlay is mounted.
  useEffect(() => {
    if (typeof document === 'undefined' || typeof window === 'undefined') return;
    const html = document.documentElement;
    const body = document.body;

    const prevHtmlOverflow = html.style.overflow;
    const prevHtmlOverscroll = html.style.overscrollBehaviorY;
    const prevHtmlHeight = html.style.height;

    const prevBodyOverflow = body.style.overflow;
    const prevBodyOverscroll = body.style.overscrollBehaviorY;
    const prevBodyHeight = body.style.height;

    const savedScrollY = window.scrollY;

    html.style.overflow = 'hidden';
    html.style.overscrollBehaviorY = 'none';
    html.style.height = '100%';

    body.style.overflow = 'hidden';
    body.style.overscrollBehaviorY = 'none';
    body.style.height = '100%';

    return () => {
      html.style.overflow = prevHtmlOverflow;
      html.style.overscrollBehaviorY = prevHtmlOverscroll;
      html.style.height = prevHtmlHeight;

      body.style.overflow = prevBodyOverflow;
      body.style.overscrollBehaviorY = prevBodyOverscroll;
      body.style.height = prevBodyHeight;

      window.scrollTo(0, savedScrollY);
    };
  }, []);

  const isBookmarked = state.bookmarks.some(
    (b) => b.bookId === pos.bookId && b.chapter === pos.chapter && b.verse === pos.verse
  );
  const activeHighlight = state.highlights.find(
    (h) => h.bookId === pos.bookId && h.chapter === pos.chapter && h.verse === pos.verse
  );
  const activeNote = state.notes.find(
    (n) => n.bookId === pos.bookId && n.chapter === pos.chapter && n.verse === pos.verse
  );

  useEffect(() => {
    setNoteDraft(activeNote?.text ?? '');
  }, [activeNote?.text, pos.bookId, pos.chapter, pos.verse]);

  const swipe = useVerticalSwipe({
    verseKey: `${pos.bookId}:${pos.chapter}:${pos.verse}`,
    enabled: activeSheet === null,
    canPrev: canStepPrev,
    canNext: canStepNext,
    enableWheel: true,
    enableMouseDrag: true,
    onStepVerse,
    onBoundaryHit: onBoundaryToast,
  });

  const krBookName = currentBookMeta?.krName ?? `${pos.bookId}권`;
  const enBookName = currentBookMeta?.enName ?? `Book ${pos.bookId}`;

  const currentSlideVerse = currentVerseEntry
    ? {
        bookId: pos.bookId,
        krName: krBookName,
        enName: enBookName,
        chapter: pos.chapter,
        verse: pos.verse,
        kr: currentVerseEntry.kr,
        en: currentVerseEntry.en,
      }
    : null;

  const prevHighlight = prevVersePreview
    ? state.highlights.find(
        (h) =>
          h.bookId === prevVersePreview.bookId &&
          h.chapter === prevVersePreview.chapter &&
          h.verse === prevVersePreview.verse
      )
    : undefined;
  const prevNote = prevVersePreview
    ? state.notes.find(
        (n) =>
          n.bookId === prevVersePreview.bookId &&
          n.chapter === prevVersePreview.chapter &&
          n.verse === prevVersePreview.verse
      )
    : undefined;

  const nextHighlight = nextVersePreview
    ? state.highlights.find(
        (h) =>
          h.bookId === nextVersePreview.bookId &&
          h.chapter === nextVersePreview.chapter &&
          h.verse === nextVersePreview.verse
      )
    : undefined;
  const nextNote = nextVersePreview
    ? state.notes.find(
        (n) =>
          n.bookId === nextVersePreview.bookId &&
          n.chapter === nextVersePreview.chapter &&
          n.verse === nextVersePreview.verse
      )
    : undefined;

  const handleNextPaper = () => {
    const idx = PAPER_THEME_ORDER.indexOf(state.theme);
    const next = PAPER_THEME_ORDER[(idx + 1) % PAPER_THEME_ORDER.length];
    onCyclePaperTheme(next);
  };

  const handleNextFont = () => {
    const idx = FONT_SIZE_ORDER.indexOf(state.fontSize);
    const next = FONT_SIZE_ORDER[(idx + 1) % FONT_SIZE_ORDER.length];
    onCycleFontSize(next);
  };

  const safeTotal = Math.max(1, currentChapterVerseCount);
  const clampedVerse = Math.max(1, Math.min(safeTotal, pos.verse));
  const progressHeight = Math.max(6, Math.round((clampedVerse / safeTotal) * 120));

  const dragHintText =
    swipe.isDragging && swipe.dragDirection
      ? swipe.dragDirection === 'next'
        ? !canStepNext
          ? '마지막 구절입니다'
          : '다음 절로 이동'
        : !canStepPrev
          ? '첫 구절입니다'
          : '이전 절로 이동'
      : null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="몰입 스와이프 성경 읽기"
      className={`fixed inset-0 z-40 h-dvh w-full overflow-hidden overscroll-none touch-none select-none flex flex-col ${paper.bgClass} text-[#2D2A26]`}
    >
      {/* 미니 상단바 */}
      <header className="shrink-0 border-b border-[#EBE6DD] bg-white/90 backdrop-blur-sm px-3 py-2 flex items-center justify-between gap-2 z-10">
        <button
          type="button"
          onClick={onOpenBrowseModal}
          className="flex items-center gap-1.5 min-w-0 cursor-pointer group text-left"
          title="책·장·절 점프"
        >
          <span className="px-2 py-0.5 rounded-md bg-indigo-600 text-white text-[10.5px] font-bold tabular-nums shrink-0">
            {krBookName} {pos.chapter}장 {pos.verse}절
          </span>
          <span className="text-[11px] font-semibold text-[#6C655B] tabular-nums shrink-0">
            {pos.verse}/{currentChapterVerseCount}절
          </span>
        </button>

        <div className="flex items-center gap-1 shrink-0">
          <div
            role="tablist"
            aria-label="번역본 선택"
            className="grid grid-cols-3 border border-[#EBE6DD] bg-white rounded-md overflow-clip divide-x divide-[#EBE6DD]"
          >
            {(
              [
                { key: 'kr', label: '한' },
                { key: 'en', label: '영' },
                { key: 'parallel', label: '대조' },
              ] as const
            ).map((item) => {
              const active = pos.translation === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => onChangeTranslation(item.key)}
                  className={`px-2 py-1 text-[10.5px] transition-colors cursor-pointer ${
                    active
                      ? 'bg-indigo-600 text-white font-bold'
                      : 'text-[#6C655B] hover:text-[#2D2A26] font-medium'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={handleNextFont}
            title={`글자 크기: ${font.label}`}
            className="px-2 py-1 rounded-md border border-[#EBE6DD] bg-white text-[10.5px] font-bold text-[#2D2A26] hover:text-indigo-600 cursor-pointer tabular-nums"
          >
            A±
          </button>

          <button
            type="button"
            onClick={handleNextPaper}
            title={`현재 페이퍼: ${paper.label}`}
            className="px-2 py-1 rounded-md border border-[#EBE6DD] bg-white text-[10.5px] font-medium text-[#6C655B] hover:text-[#2D2A26] cursor-pointer hidden sm:inline-flex"
          >
            {paper.label}
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="몰입 스와이프 닫기"
            className="p-1.5 rounded-md border border-[#EBE6DD] bg-white text-[#6C655B] hover:text-[#2D2A26] hover:bg-[#FAF8F5] cursor-pointer transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* 중앙 3슬롯 풀하이트 스와이프 스테이지 */}
      <div
        ref={swipe.viewportRef}
        className="flex-1 min-h-0 relative overflow-hidden"
      >
        {dragHintText && (
          <div className="pointer-events-none absolute inset-x-0 top-3 z-20 flex justify-center px-4">
            <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-white/95 border border-indigo-200 text-indigo-700 text-[11px] font-bold shadow-xs">
              {swipe.dragDirection === 'prev' ? (
                <ChevronUp className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
              <span>{dragHintText}</span>
            </span>
          </div>
        )}

        {/* 우측 슬림 SVG 장 진도바 */}
        <div className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 z-10 flex flex-col items-center gap-1">
          <svg
            viewBox="0 0 6 120"
            className="w-1.5 h-28 rounded-full overflow-hidden block"
            role="progressbar"
            aria-label="장 내 구절 진도"
            aria-valuenow={clampedVerse}
            aria-valuemin={1}
            aria-valuemax={safeTotal}
          >
            <rect x="0" y="0" width="6" height="120" rx="3" fill="#EBE6DD" />
            <rect
              x="0"
              y="0"
              width="6"
              height={progressHeight}
              rx="3"
              fill="#4F46E5"
              className="transition-all duration-200 ease-out"
            />
          </svg>
        </div>

        <div ref={swipe.trackRef} className="relative w-full h-full">
          {/* 이전 구절 슬롯 */}
          <div className="absolute inset-x-0 bottom-full h-full overflow-hidden pointer-events-none">
            {canStepPrev && (
              <VerseSlideContent
                variant="immersive"
                verse={prevVersePreview}
                translation={pos.translation}
                paperTheme={state.theme}
                fontSize={state.fontSize}
                highlightColor={prevHighlight?.color ?? null}
                noteText={prevNote?.text ?? null}
                isBookBoundary={prevVersePreview?.isBookBoundary ?? false}
                isChapterBoundary={prevVersePreview?.isChapterBoundary ?? false}
              />
            )}
          </div>

          {/* 현재 구절 슬롯 */}
          <div className="relative w-full h-full">
            <VerseSlideContent
              variant="immersive"
              verse={currentSlideVerse}
              translation={pos.translation}
              paperTheme={state.theme}
              fontSize={state.fontSize}
              highlightColor={activeHighlight?.color ?? null}
              noteText={activeNote?.text ?? null}
              isLoading={isLoading}
            />
          </div>

          {/* 다음 구절 슬롯 */}
          <div className="absolute inset-x-0 top-full h-full overflow-hidden pointer-events-none">
            {canStepNext && (
              <VerseSlideContent
                variant="immersive"
                verse={nextVersePreview}
                translation={pos.translation}
                paperTheme={state.theme}
                fontSize={state.fontSize}
                highlightColor={nextHighlight?.color ?? null}
                noteText={nextNote?.text ?? null}
                isBookBoundary={nextVersePreview?.isBookBoundary ?? false}
                isChapterBoundary={nextVersePreview?.isChapterBoundary ?? false}
              />
            )}
          </div>
        </div>
      </div>

      {/* 플로팅 토스트 & TTS 미니바 */}
      {(toastMsg || ttsStatus !== 'idle') && (
        <div className="shrink-0 px-3 pb-2 space-y-1.5 z-10 max-w-2xl w-full mx-auto">
          {toastMsg && (
            <div
              role="status"
              className="px-3 py-1.5 rounded-lg bg-white/95 border border-indigo-200 text-[#2D2A26] text-[11px] font-bold shadow-xs flex items-center justify-center gap-1.5"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-indigo-600 shrink-0" />
              <span>{toastMsg}</span>
            </div>
          )}

          {ttsStatus !== 'idle' && (
            <div className="px-3 py-1.5 rounded-xl bg-white/95 border border-emerald-200 flex items-center justify-between gap-2 shadow-xs">
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                <span className="text-[11px] font-bold text-[#2D2A26] truncate">
                  {ttsLang === 'ko-KR' ? '한국어(개역한글) 낭독 중' : '영어(KJV) 낭독 중'}
                </span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    onSpeakVerse(ttsLang === 'ko-KR' ? 'en-US' : 'ko-KR')
                  }
                  className="px-2 py-1 rounded-md border border-[#EBE6DD] bg-[#FAF8F5] text-[10px] font-bold text-[#2D2A26] hover:border-indigo-400 cursor-pointer"
                >
                  {ttsLang === 'ko-KR' ? '영어로 듣기' : '한국어로 듣기'}
                </button>
                <button
                  type="button"
                  onClick={onTogglePauseTts}
                  aria-label={ttsStatus === 'speaking' ? '일시정지' : '재개'}
                  className="p-1.5 rounded-md border border-[#EBE6DD] bg-white text-[#2D2A26] hover:text-indigo-600 cursor-pointer"
                >
                  {ttsStatus === 'speaking' ? (
                    <Pause className="w-3 h-3" />
                  ) : (
                    <Play className="w-3 h-3" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={onStopTts}
                  aria-label="정지"
                  className="p-1.5 rounded-md border border-[#EBE6DD] bg-white text-rose-600 hover:bg-rose-50 cursor-pointer"
                >
                  <Square className="w-3 h-3" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 하단 컴팩트 5종 액션 도크 */}
      <nav
        aria-label="몰입 읽기 도구 모음"
        className="shrink-0 border-t border-[#EBE6DD] bg-white/95 backdrop-blur-sm px-2 py-1.5 z-10"
      >
        <div className="grid grid-cols-5 max-w-2xl mx-auto">
          <button
            type="button"
            onClick={onToggleBookmark}
            aria-pressed={isBookmarked}
            className={`flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-lg transition-colors cursor-pointer ${
              isBookmarked
                ? 'text-indigo-600 bg-indigo-50/70'
                : 'text-[#6C655B] hover:text-indigo-600'
            }`}
          >
            <Bookmark
              className={`w-4 h-4 ${isBookmarked ? 'fill-indigo-600' : ''}`}
            />
            <span className="text-[10.5px] font-bold">
              {isBookmarked ? '저장됨' : '북마크'}
            </span>
          </button>

          <button
            type="button"
            onClick={() =>
              onChangeSheet(activeSheet === 'context' ? null : 'context')
            }
            aria-pressed={activeSheet === 'context'}
            className={`flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-lg transition-colors cursor-pointer ${
              activeSheet === 'context'
                ? 'text-indigo-600 bg-indigo-50/70'
                : 'text-[#6C655B] hover:text-indigo-600'
            }`}
          >
            <BookOpen className="w-4 h-4" />
            <span className="text-[10.5px] font-bold">문맥</span>
          </button>

          <button
            type="button"
            onClick={() =>
              onChangeSheet(
                activeSheet === 'highlight-note' ? null : 'highlight-note'
              )
            }
            aria-pressed={activeSheet === 'highlight-note'}
            className={`flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-lg transition-colors cursor-pointer ${
              activeSheet === 'highlight-note'
                ? 'text-indigo-600 bg-indigo-50/70'
                : 'text-[#6C655B] hover:text-indigo-600'
            }`}
          >
            <Highlighter className="w-4 h-4" />
            <span className="text-[10.5px] font-bold">형광펜·노트</span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (ttsStatus === 'idle') {
                onSpeakVerse();
              } else {
                onStopTts();
              }
            }}
            aria-pressed={ttsStatus !== 'idle'}
            className={`flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-lg transition-colors cursor-pointer ${
              ttsStatus !== 'idle'
                ? 'text-emerald-700 bg-emerald-50/80'
                : 'text-[#6C655B] hover:text-indigo-600'
            }`}
          >
            <Volume2 className="w-4 h-4" />
            <span className="text-[10.5px] font-bold">
              {ttsStatus === 'idle' ? 'TTS 낭독' : '낭독 중지'}
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenAiCommentary}
            className="flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-lg text-indigo-700 hover:bg-indigo-50/70 transition-colors cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            <span className="text-[10.5px] font-bold">AI 원어해설</span>
          </button>
        </div>
      </nav>

      {/* 바텀시트 (문맥 / 형광펜·노트) */}
      {activeSheet !== null && (
        <div
          data-swipe-ignore="true"
          onClick={() => onChangeSheet(null)}
          className="fixed inset-0 z-10 flex flex-col justify-end bg-[#2D2A26]/25 backdrop-blur-[1px]"
        >
          <section
            aria-label={
              activeSheet === 'context'
                ? '주변 문맥 바텀시트'
                : '형광펜 및 묵상 노트 바텀시트'
            }
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl mx-auto bg-white border-t border-[#EBE6DD] rounded-t-2xl shadow-xl max-h-[72dvh] flex flex-col"
          >
            <div className="shrink-0 px-4 py-3 border-b border-[#EBE6DD] bg-[#FAF8F5] rounded-t-2xl flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                {activeSheet === 'context' ? (
                  <BookOpen className="w-4 h-4 text-indigo-600 shrink-0" />
                ) : (
                  <Highlighter className="w-4 h-4 text-indigo-600 shrink-0" />
                )}
                <h3 className="text-xs font-bold text-[#2D2A26] truncate">
                  {activeSheet === 'context'
                    ? '주변 문맥 (±2절) · 한·영 대조'
                    : '4색 형광펜 & 묵상 노트'}
                </h3>
                <span className="text-[10.5px] font-semibold text-indigo-600 tabular-nums shrink-0">
                  {krBookName} {pos.chapter}:{pos.verse}
                </span>
              </div>
              <button
                type="button"
                onClick={() => onChangeSheet(null)}
                aria-label="바텀시트 닫기"
                className="p-1.5 rounded-lg hover:bg-white text-[#6C655B] hover:text-[#2D2A26] cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 min-h-0 touch-pan-y overflow-y-auto overscroll-contain p-4 space-y-3">
              {activeSheet === 'context' ? (
                <>
                  <div className="divide-y divide-[#EBE6DD] border border-[#EBE6DD] rounded-xl overflow-clip">
                    {surroundingVerses.map((sv) => (
                      <button
                        key={sv.v}
                        type="button"
                        onClick={() => onGoToVerse(pos.bookId, pos.chapter, sv.v)}
                        className={`w-full text-left px-3.5 py-2.5 transition-colors cursor-pointer ${
                          sv.isCurrent ? 'bg-indigo-50/75' : 'hover:bg-[#FAF8F5]'
                        }`}
                      >
                        <div className="flex items-start gap-2">
                          <span
                            className={`text-[11px] font-bold tabular-nums shrink-0 pt-0.5 ${
                              sv.isCurrent ? 'text-indigo-600' : 'text-[#6C655B]'
                            }`}
                          >
                            {sv.v}절
                          </span>
                          <div className="space-y-0.5 min-w-0">
                            <p
                              className={`text-xs leading-relaxed ${
                                sv.isCurrent
                                  ? 'font-bold text-[#2D2A26]'
                                  : 'font-normal text-[#2D2A26]'
                              }`}
                            >
                              {sv.kr}
                            </p>
                            {pos.translation !== 'kr' && (
                              <p className="text-[11px] text-[#6C655B] leading-relaxed">
                                {sv.en}
                              </p>
                            )}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>

                  {relatedTopicVerses.length > 0 && (
                    <div className="border border-[#EBE6DD] rounded-xl p-3 bg-[#FAF8F5]/60 space-y-2">
                      <div className="text-[11px] font-bold text-[#2D2A26]">
                        함께 읽으면 좋은 연관 말씀
                      </div>
                      <div className="grid grid-cols-1 gap-1.5">
                        {relatedTopicVerses.map((rel) => (
                          <button
                            key={`${rel.themeId}-${rel.verse.bookId}-${rel.verse.chapter}-${rel.verse.verse}`}
                            type="button"
                            onClick={() =>
                              onGoToVerse(
                                rel.verse.bookId,
                                rel.verse.chapter,
                                rel.verse.verse
                              )
                            }
                            className="p-2.5 rounded-lg bg-white border border-[#EBE6DD] hover:border-indigo-300 text-left transition-colors cursor-pointer"
                          >
                            <div className="flex items-center justify-between gap-2 mb-0.5">
                              <span className="text-[11px] font-bold text-indigo-600 tabular-nums">
                                {rel.krName} {rel.verse.chapter}장 {rel.verse.verse}절
                              </span>
                              <span className="px-1.5 py-0.5 rounded bg-[#FAF8F5] border border-[#EBE6DD] text-[9.5px] font-semibold text-[#6C655B]">
                                {rel.themeTitle}
                              </span>
                            </div>
                            <p className="text-[11px] text-[#6C655B] leading-snug line-clamp-2">
                              {rel.verse.note}
                            </p>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              ) : (
                <div className="space-y-3">
                  <div className="flex items-center gap-2">
                    {HIGHLIGHT_COLORS.map((colorKey) => {
                      const styleInfo = HIGHLIGHT_STYLES[colorKey];
                      const selected = activeHighlight?.color === colorKey;
                      return (
                        <button
                          key={colorKey}
                          type="button"
                          onClick={() => onSetHighlight(selected ? null : colorKey)}
                          aria-label={`${styleInfo.label} 형광펜`}
                          className={`flex-1 py-1.5 rounded-lg border text-[11px] font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                            selected
                              ? `${styleInfo.badgeClass} ring-2 ring-indigo-500/40`
                              : 'bg-[#FAF8F5] border-[#EBE6DD] text-[#2D2A26] hover:border-indigo-300'
                          }`}
                        >
                          <span
                            className={`w-2.5 h-2.5 rounded-full border ${styleInfo.swatchClass}`}
                          />
                          <span>{styleInfo.label}</span>
                        </button>
                      );
                    })}
                    {activeHighlight && (
                      <button
                        type="button"
                        onClick={() => onSetHighlight(null)}
                        className="px-2 py-1.5 rounded-lg border border-[#EBE6DD] text-[10.5px] font-semibold text-[#6C655B] hover:text-rose-600 cursor-pointer"
                      >
                        해제
                      </button>
                    )}
                  </div>

                  <div className="space-y-2 pt-1">
                    <textarea
                      value={noteDraft}
                      onChange={(e) => setNoteDraft(e.target.value)}
                      rows={4}
                      maxLength={2000}
                      placeholder="이 구절에서 받은 깨달음이나 기도 제목을 적어보세요..."
                      aria-label="묵상 노트 입력"
                      className="w-full p-2.5 rounded-lg border border-[#EBE6DD] bg-[#FAF8F5] focus:bg-white focus:border-indigo-500 focus:outline-none text-xs text-[#2D2A26] leading-relaxed resize-y"
                    />
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] text-[#6C655B] tabular-nums">
                        {noteDraft.trim().length} / 2000자
                      </span>
                      <div className="flex items-center gap-1.5">
                        {activeNote && (
                          <button
                            type="button"
                            onClick={onDeleteNote}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-200 bg-rose-50 text-rose-700 text-[11px] font-bold cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                            <span>삭제</span>
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={!noteDraft.trim()}
                          onClick={() => onSaveNote(noteDraft)}
                          className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-45 text-white text-[11px] font-bold cursor-pointer transition-colors"
                        >
                          노트 저장
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}

export default function ImmersiveSwipeView(props: ImmersiveSwipeViewProps) {
  if (!props.open) return null;
  const { open: _ignoredOpen, ...rest } = props;
  return <ImmersiveSwipeContent {...rest} />;
}
