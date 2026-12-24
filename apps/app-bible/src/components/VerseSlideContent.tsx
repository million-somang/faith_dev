import { HIGHLIGHT_STYLES, PAPER_THEMES, FONT_SIZES } from '../constants/paperThemes';
import type {
  BibleFontSize,
  BibleHighlightColor,
  BiblePaperTheme,
  BibleTranslationMode,
} from '../types/bible';

export interface VerseSlideContentProps {
  readonly variant: 'card' | 'immersive';
  readonly verse: {
    readonly bookId: number;
    readonly krName: string;
    readonly enName: string;
    readonly chapter: number;
    readonly verse: number;
    readonly kr: string;
    readonly en: string;
  } | null;
  readonly translation: BibleTranslationMode;
  readonly paperTheme: BiblePaperTheme;
  readonly fontSize: BibleFontSize;
  readonly highlightColor?: BibleHighlightColor | null;
  readonly noteText?: string | null;
  readonly isBookBoundary?: boolean;
  readonly isChapterBoundary?: boolean;
  readonly isLoading?: boolean;
}

export default function VerseSlideContent({
  variant,
  verse,
  translation,
  paperTheme,
  fontSize,
  highlightColor = null,
  noteText = null,
  isBookBoundary = false,
  isChapterBoundary = false,
  isLoading = false,
}: VerseSlideContentProps) {
  const paper = PAPER_THEMES[paperTheme];
  const font = FONT_SIZES[fontSize];
  const isImmersive = variant === 'immersive';

  if (isLoading || !verse) {
    return (
      <div
        className={`w-full h-full flex flex-col justify-center ${
          isImmersive ? 'px-6 py-8 max-w-2xl mx-auto' : 'p-5'
        }`}
      >
        <div className="space-y-3 animate-pulse">
          <div className="h-4 w-24 bg-[#EBE6DD] rounded" />
          <div className="h-5 w-full bg-[#F7F4EE] rounded" />
          <div className="h-5 w-5/6 bg-[#F7F4EE] rounded" />
          <div className="h-4 w-3/4 bg-[#F7F4EE] rounded mt-4" />
        </div>
      </div>
    );
  }

  const showKr = translation === 'kr' || translation === 'parallel';
  const showEn = translation === 'en' || translation === 'parallel';
  const highlightStyle = highlightColor ? HIGHLIGHT_STYLES[highlightColor] : null;
  const trimmedNote = noteText?.trim() ?? '';

  return (
    <div
      data-verse-scroll="true"
      className={`w-full touch-pan-y overflow-y-auto overscroll-contain ${
        isImmersive ? 'h-full max-h-full flex flex-col justify-center' : 'max-h-[360px]'
      }`}
    >
      <div
        className={
          isImmersive
            ? 'w-full max-w-2xl mx-auto px-5 py-6 sm:px-8 my-auto space-y-3'
            : ''
        }
      >
        {(isBookBoundary || isChapterBoundary) && (
          <div
            className={
              isImmersive
                ? 'flex items-center gap-2 px-1'
                : 'px-4 pt-3 pb-1 flex items-center gap-2'
            }
          >
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-indigo-50 border border-indigo-200 text-indigo-700 text-[10.5px] font-bold tabular-nums">
              {isBookBoundary
                ? `${verse.krName} ${verse.chapter}장 ${verse.verse}절 · 새 책`
                : `${verse.krName} ${verse.chapter}장 ${verse.verse}절`}
            </span>
          </div>
        )}

        {isImmersive ? (
          <div
            className={`${paper.cardBgClass} border border-[#EBE6DD] rounded-2xl overflow-clip shadow-2xs`}
          >
            {showKr && (
              <div
                className={`px-5 py-6 sm:px-6 ${
                  showEn || trimmedNote ? 'border-b border-[#EBE6DD]' : ''
                } ${highlightStyle ? highlightStyle.bgClass : ''}`}
              >
                <div className="flex items-center justify-between gap-2 mb-2.5">
                  <span className="text-[10px] font-bold tracking-wider text-indigo-600 uppercase">
                    개역한글 · KRV
                  </span>
                  <div className="flex items-center gap-1.5">
                    {highlightColor && (
                      <span
                        className={`px-1.5 py-0.5 rounded border text-[9.5px] font-bold ${
                          HIGHLIGHT_STYLES[highlightColor].badgeClass
                        }`}
                      >
                        {HIGHLIGHT_STYLES[highlightColor].label}
                      </span>
                    )}
                    <span className="text-[10.5px] font-semibold text-[#6C655B] tabular-nums">
                      {verse.krName} {verse.chapter}:{verse.verse}
                    </span>
                  </div>
                </div>
                <p
                  className={`${font.krClass} font-semibold text-[#2D2A26] tracking-tight text-pretty`}
                >
                  {verse.kr}
                </p>
              </div>
            )}

            {showEn && (
              <div
                className={`px-5 py-5 sm:px-6 ${
                  trimmedNote ? 'border-b border-[#EBE6DD]' : ''
                } ${
                  highlightStyle && !showKr
                    ? highlightStyle.bgClass
                    : paper.subtleBgClass
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="text-[10px] font-bold tracking-wider text-[#6C655B] uppercase">
                    KING JAMES VERSION · KJV
                  </span>
                  <span className="text-[10px] font-medium text-[#6C655B] tabular-nums">
                    {verse.enName} {verse.chapter}:{verse.verse}
                  </span>
                </div>
                <p className={`${font.enClass} font-normal text-[#6C655B] text-pretty`}>
                  {verse.en}
                </p>
              </div>
            )}

            {trimmedNote && (
              <div className="px-5 py-3 sm:px-6 bg-indigo-50/40 flex items-start gap-2">
                <span className="text-[10px] font-bold text-indigo-700 bg-white border border-indigo-200 px-1.5 py-0.5 rounded shrink-0 mt-0.5">
                  묵상 노트
                </span>
                <p className="text-xs text-[#2D2A26] leading-relaxed">{trimmedNote}</p>
              </div>
            )}
          </div>
        ) : (
          <>
            {showKr && (
              <div
                className={`px-4 py-5 ${
                  showEn ? 'border-b border-[#EBE6DD]' : ''
                } ${highlightStyle ? highlightStyle.bgClass : ''}`}
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[10px] font-bold tracking-wider text-indigo-600 uppercase">
                    개역한글 · KRV
                  </span>
                  <div className="flex items-center gap-1.5">
                    {highlightColor && (
                      <span
                        className={`px-1.5 py-0.5 rounded border text-[9.5px] font-bold ${
                          HIGHLIGHT_STYLES[highlightColor].badgeClass
                        }`}
                      >
                        {HIGHLIGHT_STYLES[highlightColor].label}
                      </span>
                    )}
                    <span className="text-[10px] font-semibold text-[#6C655B] tabular-nums">
                      절 #{verse.verse}
                    </span>
                  </div>
                </div>
                <p
                  className={`${font.krClass} font-semibold text-[#2D2A26] tracking-tight text-pretty`}
                >
                  {verse.kr}
                </p>
              </div>
            )}

            {showEn && (
              <div
                className={`px-4 py-4 border-b border-[#EBE6DD] ${
                  highlightStyle && !showKr
                    ? highlightStyle.bgClass
                    : paper.subtleBgClass
                }`}
              >
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-[10px] font-bold tracking-wider text-[#6C655B] uppercase">
                    KING JAMES VERSION · KJV
                  </span>
                  <span className="text-[10px] font-medium text-[#6C655B] tabular-nums">
                    {verse.enName} {verse.chapter}:{verse.verse}
                  </span>
                </div>
                <p className={`${font.enClass} font-normal text-[#6C655B] text-pretty`}>
                  {verse.en}
                </p>
              </div>
            )}

            {trimmedNote && (
              <div className="px-4 py-2.5 border-b border-[#EBE6DD] bg-indigo-50/40 flex items-start gap-2">
                <span className="text-[10px] font-bold text-indigo-700 bg-white border border-indigo-200 px-1.5 py-0.5 rounded shrink-0 mt-0.5">
                  묵상 노트
                </span>
                <p className="text-xs text-[#2D2A26] leading-relaxed">{trimmedNote}</p>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
