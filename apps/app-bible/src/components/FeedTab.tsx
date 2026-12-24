import { useEffect, useState } from 'react';
import {
  Bookmark,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Download,
  Highlighter,
  Maximize2,
  Pause,
  Play,
  RefreshCw,
  Search,
  Sparkles,
  Square,
  Trash2,
  Volume2,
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
  BibleChapterData,
  BibleFontSize,
  BibleHighlightColor,
  BiblePaperTheme,
  BiblePersistedState,
  BibleReadingMode,
  BibleTranslationMode,
  BibleVerseEntry,
} from '../types/bible';
import VerseSlideContent from './VerseSlideContent';

export type InlineStudyPanel = 'context' | 'highlight-note' | null;

interface FeedTabProps {
  readonly state: BiblePersistedState;
  readonly currentBookMeta: BibleBookMeta | null;
  readonly currentChapterData: BibleChapterData | null;
  readonly currentChapterVerseCount: number;
  readonly currentVerseEntry: BibleVerseEntry | null;
  readonly prevVersePreview: AdjacentVersePreview | null;
  readonly nextVersePreview: AdjacentVersePreview | null;
  readonly canStepPrev: boolean;
  readonly canStepNext: boolean;
  readonly surroundingVerses: readonly SurroundingVerseItem[];
  readonly relatedTopicVerses: readonly RelatedTopicMatch[];
  readonly isLoading: boolean;
  readonly loadError: string | null;
  readonly onRetryLoad: () => void;
  readonly onBoundaryToast: (direction: 'start' | 'end') => void;
  readonly onOpenImmersive: () => void;
  readonly studyPanel: InlineStudyPanel;
  readonly onToggleStudyPanel: (panel: Exclude<InlineStudyPanel, null>) => void;
  readonly onOpenBrowseModal: () => void;
  readonly onQuickSearchSubmit: (query: string) => void;
  readonly onGoToVerse: (
    bookId: number,
    chapter: number,
    verse: number,
    modeOverride?: BibleReadingMode
  ) => void;
  readonly onStepVerse: (delta: -1 | 1) => void;
  readonly onStepChapter: (delta: -1 | 1) => void;
  readonly onChangeTranslation: (mode: BibleTranslationMode) => void;
  readonly onChangeReadingMode: (mode: BibleReadingMode) => void;
  readonly onCyclePaperTheme: (theme: BiblePaperTheme) => void;
  readonly onCycleFontSize: (fontSize: BibleFontSize) => void;
  readonly onToggleBookmark: () => void;
  readonly onSetHighlight: (color: BibleHighlightColor | null) => void;
  readonly onSaveNote: (text: string) => void;
  readonly onDeleteNote: () => void;
  readonly onToggleChapterRead: () => void;
  readonly onSharePng: () => void;
  readonly isGeneratingPng: boolean;
  readonly ttsStatus: TtsStatus;
  readonly ttsLang: 'ko-KR' | 'en-US';
  readonly onSpeakVerse: (langOverride?: 'ko-KR' | 'en-US') => void;
  readonly onTogglePauseTts: () => void;
  readonly onStopTts: () => void;
  readonly onOpenAiCommentary: () => void;
}

const HIGHLIGHT_COLORS: readonly BibleHighlightColor[] = [
  'amber',
  'emerald',
  'sky',
  'rose',
];

export default function FeedTab({
  state,
  currentBookMeta,
  currentChapterData,
  currentChapterVerseCount,
  currentVerseEntry,
  prevVersePreview,
  nextVersePreview,
  canStepPrev,
  canStepNext,
  surroundingVerses,
  relatedTopicVerses,
  isLoading,
  loadError,
  onRetryLoad,
  onBoundaryToast,
  onOpenImmersive,
  studyPanel,
  onToggleStudyPanel,
  onOpenBrowseModal,
  onQuickSearchSubmit,
  onGoToVerse,
  onStepVerse,
  onStepChapter,
  onChangeTranslation,
  onChangeReadingMode,
  onCyclePaperTheme,
  onCycleFontSize,
  onToggleBookmark,
  onSetHighlight,
  onSaveNote,
  onDeleteNote,
  onToggleChapterRead,
  onSharePng,
  isGeneratingPng,
  ttsStatus,
  ttsLang,
  onSpeakVerse,
  onTogglePauseTts,
  onStopTts,
  onOpenAiCommentary,
}: FeedTabProps) {
  const pos = state.lastPosition;
  const paper = PAPER_THEMES[state.theme];
  const font = FONT_SIZES[state.fontSize];

  const [quickInput, setQuickInput] = useState<string>('');
  const [noteDraft, setNoteDraft] = useState<string>('');

  const swipe = useVerticalSwipe({
    verseKey: `${pos.bookId}:${pos.chapter}:${pos.verse}`,
    enabled: pos.mode === 'feed' && !isLoading,
    canPrev: canStepPrev,
    canNext: canStepNext,
    enableWheel: false,
    enableMouseDrag: false,
    onStepVerse,
    onBoundaryHit: onBoundaryToast,
  });

  const isBookmarked = state.bookmarks.some(
    (b) => b.bookId === pos.bookId && b.chapter === pos.chapter && b.verse === pos.verse
  );
  const activeHighlight = state.highlights.find(
    (h) => h.bookId === pos.bookId && h.chapter === pos.chapter && h.verse === pos.verse
  );
  const activeNote = state.notes.find(
    (n) => n.bookId === pos.bookId && n.chapter === pos.chapter && n.verse === pos.verse
  );
  const isChapterRead = state.readChapters.includes(`${pos.bookId}:${pos.chapter}`);

  useEffect(() => {
    setNoteDraft(activeNote?.text ?? '');
  }, [activeNote?.text, pos.bookId, pos.chapter, pos.verse]);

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

  const krBookName = currentBookMeta?.krName ?? `${pos.bookId}권`;
  const enBookName = currentBookMeta?.enName ?? `Book ${pos.bookId}`;
  const verseBadge = `${String(pos.chapter).padStart(2, '0')}:${String(pos.verse).padStart(2, '0')}`;

  const showKr = pos.translation === 'kr' || pos.translation === 'parallel';
  const showEn = pos.translation === 'en' || pos.translation === 'parallel';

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
    <div className="space-y-2.5">
      {/* 1. 인라인 퀵 검색 & 66권 점프 바 (모달 미개방 기본 피드 화면 상시 노출) */}
      <div className="grid grid-cols-[1fr_auto] border border-[#EBE6DD] bg-white rounded-lg overflow-clip">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onQuickSearchSubmit(quickInput);
          }}
          className="flex items-center gap-1.5 pl-3 pr-1.5 py-1.5 min-w-0"
        >
          <Search className="w-3.5 h-3.5 text-[#6C655B] shrink-0" />
          <input
            type="text"
            value={quickInput}
            onChange={(e) => setQuickInput(e.target.value)}
            data-screenshot-input="태초에"
            aria-label="성경 구절 점프 또는 키워드 검색"
            placeholder="창세기 1:1 또는 키워드(예: 태초에) 입력"
            className="w-full min-w-0 bg-transparent text-[12px] font-medium text-[#2D2A26] placeholder:text-[#6C655B] focus:outline-none tabular-nums"
          />
          <button
            type="submit"
            data-screenshot-click="action"
            className="px-2.5 py-1 rounded-md bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-[11px] font-bold shrink-0 cursor-pointer transition-colors"
          >
            검색
          </button>
        </form>
        <button
          type="button"
          onClick={onOpenBrowseModal}
          className="px-3 py-1.5 border-l border-[#EBE6DD] bg-[#F7F4EE] hover:bg-indigo-50 text-[11px] font-bold text-[#2D2A26] hover:text-indigo-700 transition-colors cursor-pointer whitespace-nowrap tabular-nums"
        >
          66권 점프
        </button>
      </div>

      {/* 2. 1줄 컨트롤 바: [개역한글 / KJV / 한·영 대조] + [장 통독 / 페이퍼 / A±] */}
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <div
          role="tablist"
          aria-label="번역본 선택"
          className="grid grid-cols-3 border border-[#EBE6DD] bg-white rounded-lg overflow-clip divide-x divide-[#EBE6DD]"
        >
          {(
            [
              { key: 'kr', label: '개역한글' },
              { key: 'en', label: 'KJV' },
              { key: 'parallel', label: '한·영 대조' },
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
                className={`px-2.5 py-1.5 text-[11px] transition-colors cursor-pointer whitespace-nowrap ${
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

        <div className="flex items-center border border-[#EBE6DD] bg-white rounded-lg overflow-clip divide-x divide-[#EBE6DD]">
          <button
            type="button"
            onClick={onOpenImmersive}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-bold text-indigo-700 bg-indigo-50 hover:bg-indigo-100/80 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Maximize2 className="w-3 h-3" />
            <span>몰입 스와이프</span>
          </button>
          <button
            type="button"
            onClick={() =>
              onChangeReadingMode(pos.mode === 'feed' ? 'chapter' : 'feed')
            }
            aria-pressed={pos.mode === 'chapter'}
            className={`px-2.5 py-1.5 text-[11px] transition-colors cursor-pointer whitespace-nowrap ${
              pos.mode === 'chapter'
                ? 'bg-indigo-50 text-indigo-700 font-bold'
                : 'text-[#2D2A26] hover:text-indigo-600 font-semibold'
            }`}
          >
            {pos.mode === 'chapter' ? '1절 스와이프' : '장 통독'}
          </button>
          <button
            type="button"
            onClick={handleNextPaper}
            title={`현재 페이퍼: ${paper.label}`}
            className="px-2 py-1.5 text-[11px] font-medium text-[#6C655B] hover:text-[#2D2A26] cursor-pointer whitespace-nowrap transition-colors"
          >
            {paper.label}
          </button>
          <button
            type="button"
            onClick={handleNextFont}
            title={`글자 크기: ${font.label}`}
            className="px-2 py-1.5 text-[11px] font-bold text-[#2D2A26] hover:text-indigo-600 cursor-pointer tabular-nums transition-colors"
          >
            A±
          </button>
        </div>
      </div>

      {/* 3. 로딩 / 에러 상태 */}
      {loadError && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-center space-y-2">
          <p className="text-xs font-bold text-[#2D2A26]">
            성경 본문 데이터를 불러오지 못했습니다
          </p>
          <p className="text-[11px] text-[#6C655B]">{loadError}</p>
          <button
            type="button"
            onClick={onRetryLoad}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-bold cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>다시 불러오기</span>
          </button>
        </div>
      )}

      {/* 4. 메인 반응형 스테이지 (모바일 1열 / 태블릿·PC 2열 대등 확장) */}
      {!loadError && (
        <div
          data-screenshot-point="result"
          className="flex flex-col gap-2.5 md:grid md:grid-cols-12 md:gap-4 md:items-start"
        >
          {/* 좌측 메인 말씀 카드 또는 장 통독 뷰 */}
          <div className="md:col-span-7 space-y-2.5">
            {pos.mode === 'feed' ? (
              <>
                <article
                  aria-label="1절 묵상 스와이프 카드"
                  className={`${paper.cardBgClass} border border-[#EBE6DD] rounded-xl overflow-clip shadow-2xs`}
                >
                  {/* 카드 상단 메타 스트립 */}
                  <div
                    className={`flex items-center justify-between px-4 py-2.5 border-b border-[#EBE6DD] ${paper.subtleBgClass}`}
                  >
                    <button
                      type="button"
                      onClick={onOpenBrowseModal}
                      className="flex items-center gap-2 min-w-0 cursor-pointer group text-left"
                      title="책·장·절 변경하기"
                    >
                      <span className="px-1.5 py-0.5 rounded bg-indigo-600 text-white text-[10px] font-bold tracking-wider tabular-nums shrink-0">
                        {verseBadge}
                      </span>
                      <span className="text-[12.5px] font-bold text-[#2D2A26] group-hover:text-indigo-600 transition-colors tabular-nums truncate">
                        {krBookName} {pos.chapter}장 {pos.verse}절
                      </span>
                      <span className="text-[10.5px] font-semibold text-[#6C655B] uppercase tabular-nums hidden sm:inline">
                        {enBookName} {pos.chapter}:{pos.verse}
                      </span>
                    </button>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => swipe.triggerAnimatedStep(-1)}
                        aria-label="이전 절"
                        className="w-7 h-7 rounded border border-[#EBE6DD] bg-white flex items-center justify-center text-[#6C655B] hover:text-indigo-600 hover:border-indigo-300 transition-colors cursor-pointer"
                      >
                        <ChevronUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => swipe.triggerAnimatedStep(1)}
                        aria-label="다음 절"
                        className="w-7 h-7 rounded border border-[#EBE6DD] bg-white flex items-center justify-center text-[#6C655B] hover:text-indigo-600 hover:border-indigo-300 transition-colors cursor-pointer"
                      >
                        <ChevronDown className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* 말씀 본문 3슬롯 스와이프 뷰포트 */}
                  <div
                    ref={swipe.viewportRef}
                    className="touch-pan-x overscroll-y-contain select-none relative overflow-hidden min-h-[240px] flex flex-col"
                  >
                    {dragHintText && (
                      <div className="pointer-events-none absolute inset-x-0 top-2.5 z-20 flex justify-center px-3">
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/95 border border-indigo-200 text-indigo-700 text-[10.5px] font-bold shadow-xs">
                          {swipe.dragDirection === 'prev' ? (
                            <ChevronUp className="w-3 h-3" />
                          ) : (
                            <ChevronDown className="w-3 h-3" />
                          )}
                          <span>{dragHintText}</span>
                        </span>
                      </div>
                    )}

                    <div ref={swipe.trackRef} className="relative w-full flex-1">
                      <div className="absolute inset-x-0 bottom-full h-full overflow-hidden pointer-events-none">
                        {canStepPrev && (
                          <VerseSlideContent
                            variant="card"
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

                      <div className="relative w-full h-full">
                        <VerseSlideContent
                          variant="card"
                          verse={currentSlideVerse}
                          translation={pos.translation}
                          paperTheme={state.theme}
                          fontSize={state.fontSize}
                          highlightColor={activeHighlight?.color ?? null}
                          noteText={activeNote?.text ?? null}
                          isLoading={isLoading}
                        />
                      </div>

                      <div className="absolute inset-x-0 top-full h-full overflow-hidden pointer-events-none">
                        {canStepNext && (
                          <VerseSlideContent
                            variant="card"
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

                  {/* 카드 하단 유틸 스트립 */}
                  <div className="flex items-center justify-between px-4 py-2.5 bg-white border-t border-[#EBE6DD]">
                    <span className="text-[11px] font-medium text-[#6C655B] tabular-nums">
                      위로 올려 다음 절 · 아래로 내려 이전 절
                    </span>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        disabled={isGeneratingPng || !currentVerseEntry}
                        onClick={onSharePng}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#6C655B] hover:text-indigo-600 disabled:opacity-50 cursor-pointer transition-colors"
                      >
                        <Download className="w-3 h-3" />
                        <span>{isGeneratingPng ? '생성 중...' : '공유 PNG'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={onToggleBookmark}
                        className={`inline-flex items-center gap-1 text-[11px] font-bold cursor-pointer transition-colors ${
                          isBookmarked
                            ? 'text-indigo-600'
                            : 'text-[#6C655B] hover:text-indigo-600'
                        }`}
                      >
                        <Bookmark
                          className={`w-3 h-3 ${isBookmarked ? 'fill-indigo-600' : ''}`}
                        />
                        <span>{isBookmarked ? '저장됨' : '북마크'}</span>
                      </button>
                    </div>
                  </div>
                </article>

                {/* 4-Action Study Dock */}
                <section
                  aria-label="성경 연구 4대 액션"
                  className="grid grid-cols-4 border border-[#EBE6DD] bg-white rounded-xl overflow-clip divide-x divide-[#EBE6DD]"
                >
                  <button
                    type="button"
                    data-screenshot-click="result"
                    onClick={() => onToggleStudyPanel('context')}
                    aria-pressed={studyPanel === 'context'}
                    className={`flex flex-col items-center justify-center gap-1 py-2.5 transition-colors cursor-pointer ${
                      studyPanel === 'context'
                        ? 'bg-indigo-50 text-indigo-600'
                        : 'text-[#6C655B] hover:text-indigo-600 hover:bg-[#FAF8F5]'
                    }`}
                  >
                    <BookOpen className="w-4 h-4" />
                    <span className="text-[11px] font-bold text-[#2D2A26]">문맥</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onToggleStudyPanel('highlight-note')}
                    aria-pressed={studyPanel === 'highlight-note'}
                    className={`flex flex-col items-center justify-center gap-1 py-2.5 transition-colors cursor-pointer ${
                      studyPanel === 'highlight-note'
                        ? 'bg-indigo-50 text-indigo-600'
                        : 'text-[#6C655B] hover:text-indigo-600 hover:bg-[#FAF8F5]'
                    }`}
                  >
                    <Highlighter className="w-4 h-4" />
                    <span className="text-[11px] font-bold text-[#2D2A26]">
                      형광펜·노트
                    </span>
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
                    className={`flex flex-col items-center justify-center gap-1 py-2.5 transition-colors cursor-pointer ${
                      ttsStatus !== 'idle'
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'text-[#6C655B] hover:text-indigo-600 hover:bg-[#FAF8F5]'
                    }`}
                  >
                    <Volume2 className="w-4 h-4" />
                    <span className="text-[11px] font-bold text-[#2D2A26]">
                      {ttsStatus === 'idle' ? 'TTS 낭독' : '낭독 중지'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={onOpenAiCommentary}
                    className="flex flex-col items-center justify-center gap-1 py-2.5 bg-indigo-50 text-indigo-700 hover:bg-indigo-100/80 transition-colors cursor-pointer"
                  >
                    <Sparkles className="w-4 h-4" />
                    <span className="text-[11px] font-bold">AI 원어해설</span>
                  </button>
                </section>

                {/* TTS 재생 컨트롤 스트립 (재생 중일 때만 노출) */}
                {ttsStatus !== 'idle' && (
                  <div className="px-3.5 py-2 rounded-xl bg-white border border-emerald-200 flex items-center justify-between gap-2 animate-fade-in">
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
              </>
            ) : (
              /* 장(Chapter) 통독 모드 — 중첩 세로 스크롤 금지, 네이티브 단일 스크롤 */
              <section
                aria-label="장 통독 모드"
                className={`${paper.cardBgClass} border border-[#EBE6DD] rounded-xl overflow-clip`}
              >
                <div
                  className={`px-4 py-3 border-b border-[#EBE6DD] ${paper.subtleBgClass} flex flex-wrap items-center justify-between gap-2`}
                >
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onStepChapter(-1)}
                      aria-label="이전 장"
                      className="w-7 h-7 rounded-md border border-[#EBE6DD] bg-white flex items-center justify-center text-[#6C655B] hover:text-indigo-600 cursor-pointer"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={onOpenBrowseModal}
                      className="text-left cursor-pointer group"
                    >
                      <h2 className="text-sm font-bold text-[#2D2A26] group-hover:text-indigo-600 tabular-nums">
                        {krBookName} {pos.chapter}장
                      </h2>
                      <p className="text-[10.5px] font-medium text-[#6C655B] tabular-nums">
                        {enBookName} Chapter {pos.chapter} ·{' '}
                        {currentChapterData?.verses.length ?? currentChapterVerseCount}절
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => onStepChapter(1)}
                      aria-label="다음 장"
                      className="w-7 h-7 rounded-md border border-[#EBE6DD] bg-white flex items-center justify-center text-[#6C655B] hover:text-indigo-600 cursor-pointer"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={onToggleChapterRead}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-[11px] font-bold cursor-pointer transition-colors ${
                      isChapterRead
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                        : 'bg-white border-[#EBE6DD] text-[#2D2A26] hover:border-indigo-500 hover:text-indigo-600'
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{isChapterRead ? '통독 완료됨' : '이 장 통독 완료'}</span>
                  </button>
                </div>

                <div className="divide-y divide-[#EBE6DD]">
                  {isLoading || !currentChapterData ? (
                    <div className="p-4 space-y-3 animate-pulse">
                      {[1, 2, 3, 4, 5].map((idx) => (
                        <div key={idx} className="h-10 bg-[#F7F4EE] rounded" />
                      ))}
                    </div>
                  ) : (
                    currentChapterData.verses.map((vItem) => {
                      const isCurrent = vItem.v === pos.verse;
                      const hl = state.highlights.find(
                        (h) =>
                          h.bookId === pos.bookId &&
                          h.chapter === pos.chapter &&
                          h.verse === vItem.v
                      );
                      const rowBg = hl
                        ? HIGHLIGHT_STYLES[hl.color].bgClass
                        : isCurrent
                          ? 'bg-indigo-50/45'
                          : '';
                      return (
                        <div
                          key={vItem.v}
                          onClick={() => onGoToVerse(pos.bookId, pos.chapter, vItem.v)}
                          className={`px-4 py-3 cursor-pointer hover:bg-[#FAF8F5] transition-colors ${rowBg}`}
                        >
                          <div className="flex items-start gap-2.5">
                            <span
                              className={`text-[11px] font-bold tabular-nums pt-0.5 shrink-0 ${
                                isCurrent ? 'text-indigo-600' : 'text-[#6C655B]'
                              }`}
                            >
                              {vItem.v}
                            </span>
                            <div className="flex-1 space-y-1 min-w-0">
                              {showKr && (
                                <p
                                  className={`${font.chapterKrClass} font-medium text-[#2D2A26]`}
                                >
                                  {vItem.kr}
                                </p>
                              )}
                              {showEn && (
                                <p className={`${font.chapterEnClass} text-[#6C655B]`}>
                                  {vItem.en}
                                </p>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </section>
            )}
          </div>

          {/* 우측 연구 패널 (모바일에서는 선택 패널 노출, 데스크톱에서는 항상 보조 패널 가동) */}
          <aside className="md:col-span-5 space-y-2.5">
            {/* 형광펜·노트 패널 */}
            {studyPanel === 'highlight-note' && (
              <section className="swiss-card rounded-xl p-4 space-y-3 animate-fade-in">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold text-[#2D2A26] flex items-center gap-1.5">
                    <Highlighter className="w-3.5 h-3.5 text-indigo-600" />
                    <span>4색 형광펜 &amp; 묵상 노트</span>
                  </h3>
                  <span className="text-[10.5px] font-semibold text-[#6C655B] tabular-nums">
                    {krBookName} {pos.chapter}:{pos.verse}
                  </span>
                </div>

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
                    rows={3}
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
              </section>
            )}

            {/* 주변 문맥 (±2절) & 연관 주제 구절 패널 */}
            {(studyPanel === 'context' || studyPanel === null) && (
              <section
                className={`swiss-card rounded-xl overflow-clip ${
                  studyPanel === null ? 'hidden md:block' : 'animate-fade-in'
                }`}
              >
                <div className="px-4 py-2.5 border-b border-[#EBE6DD] bg-[#FAF8F5]/70 flex items-center justify-between">
                  <h3 className="text-xs font-bold text-[#2D2A26] flex items-center gap-1.5">
                    <BookOpen className="w-3.5 h-3.5 text-indigo-600" />
                    <span>주변 문맥 (±2절) · 한·영 대조</span>
                  </h3>
                  <span className="text-[10.5px] font-semibold text-indigo-600 tabular-nums">
                    {krBookName} {pos.chapter}장
                  </span>
                </div>

                <div className="divide-y divide-[#EBE6DD]">
                  {surroundingVerses.map((sv) => (
                    <button
                      key={sv.v}
                      type="button"
                      onClick={() => onGoToVerse(pos.bookId, pos.chapter, sv.v, 'feed')}
                      className={`w-full text-left px-4 py-2.5 transition-colors cursor-pointer ${
                        sv.isCurrent ? 'bg-indigo-50/70' : 'hover:bg-[#FAF8F5]'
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
                  <div className="border-t border-[#EBE6DD] p-3.5 bg-[#FAF8F5]/55 space-y-2">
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
                              rel.verse.verse,
                              'feed'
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
              </section>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}
