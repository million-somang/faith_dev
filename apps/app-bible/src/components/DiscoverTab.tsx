import { useEffect, useState } from 'react';
import { ArrowRight, Compass, Shuffle } from 'lucide-react';
import type {
  BibleBookMeta,
  DiscoverTheme,
  DiscoverThemeId,
} from '../types/bible';

interface DiscoverTabProps {
  readonly themes: readonly DiscoverTheme[];
  readonly booksMeta: readonly BibleBookMeta[];
  readonly initialThemeId: DiscoverThemeId | null;
  readonly isLoading: boolean;
  readonly onSelectVerse: (bookId: number, chapter: number, verse: number) => void;
  readonly onPickRandomVerse: () => void;
}

const TONE_BADGE_MAP: Record<string, string> = {
  sky: 'bg-sky-50 border-sky-200 text-sky-700',
  rose: 'bg-rose-50 border-rose-200 text-rose-700',
  amber: 'bg-amber-50 border-amber-200 text-amber-800',
  indigo: 'bg-indigo-50 border-indigo-200 text-indigo-700',
  emerald: 'bg-emerald-50 border-emerald-200 text-emerald-700',
};

export default function DiscoverTab({
  themes,
  booksMeta,
  initialThemeId,
  isLoading,
  onSelectVerse,
  onPickRandomVerse,
}: DiscoverTabProps) {
  const [selectedThemeId, setSelectedThemeId] = useState<string>(
    initialThemeId ?? themes[0]?.id ?? 'anxiety'
  );

  useEffect(() => {
    if (initialThemeId) {
      setSelectedThemeId(initialThemeId);
    } else if (themes.length > 0 && !themes.some((t) => t.id === selectedThemeId)) {
      setSelectedThemeId(themes[0].id);
    }
  }, [initialThemeId, selectedThemeId, themes]);

  const activeTheme = themes.find((t) => t.id === selectedThemeId) ?? themes[0] ?? null;

  return (
    <div className="space-y-3">
      {/* 상단: 랜덤 말씀 묵상 CTA */}
      <section className="swiss-card rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-0.5">
          <div className="flex items-center gap-1.5 text-[11px] font-bold text-indigo-600">
            <Compass className="w-3.5 h-3.5" />
            <span>66권 31,102절 랜덤 말씀 묵상</span>
          </div>
          <h2 className="text-sm font-bold text-[#2D2A26]">
            오늘 내 마음에 다가오는 한 구절 만나기
          </h2>
          <p className="text-[11.5px] text-[#6C655B]">
            구약과 신약 66권 전체 정본에서 한 구절을 무작위로 펼쳐 피드 카드로 열어드립니다.
          </p>
        </div>
        <button
          type="button"
          disabled={booksMeta.length === 0}
          onClick={onPickRandomVerse}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-bold shrink-0 cursor-pointer transition-colors"
        >
          <Shuffle className="w-3.5 h-3.5" />
          <span>랜덤 말씀 뽑기</span>
        </button>
      </section>

      {/* 8개 감정·상황 테마 반응형 2열 */}
      <div className="flex flex-col gap-3 md:grid md:grid-cols-12 md:gap-4 md:items-start">
        <section
          aria-label="8가지 감정·상황 테마"
          className="md:col-span-5 grid grid-cols-2 gap-2"
        >
          {isLoading && themes.length === 0
            ? [1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                <div
                  key={n}
                  className="h-20 rounded-xl bg-white border border-[#EBE6DD] animate-pulse"
                />
              ))
            : themes.map((theme) => {
                const isSelected = activeTheme?.id === theme.id;
                const badgeClass =
                  TONE_BADGE_MAP[theme.accentTone] ??
                  'bg-[#FAF8F5] border-[#EBE6DD] text-[#2D2A26]';
                return (
                  <button
                    key={theme.id}
                    type="button"
                    onClick={() => setSelectedThemeId(theme.id)}
                    aria-pressed={isSelected}
                    className={`p-3 rounded-xl border text-left transition-all cursor-pointer space-y-1.5 ${
                      isSelected
                        ? 'bg-white border-indigo-500 ring-1 ring-indigo-500/30 shadow-2xs'
                        : 'bg-white border-[#EBE6DD] hover:border-indigo-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span
                        className={`px-2 py-0.5 rounded-md border text-[10px] font-bold ${badgeClass}`}
                      >
                        {theme.verses.length}구절
                      </span>
                    </div>
                    <div className="text-xs font-bold text-[#2D2A26]">{theme.title}</div>
                  </button>
                );
              })}
        </section>

        <section
          aria-label="선택한 테마 수록 구절"
          className="md:col-span-7 swiss-card rounded-xl overflow-clip"
        >
          {activeTheme ? (
            <>
              <div className="px-4 py-3 border-b border-[#EBE6DD] bg-[#FAF8F5]/70 space-y-0.5">
                <h3 className="text-sm font-bold text-[#2D2A26]">{activeTheme.title}</h3>
                <p className="text-[11.5px] text-[#6C655B]">{activeTheme.subtitle}</p>
              </div>
              <div className="divide-y divide-[#EBE6DD]">
                {activeTheme.verses.map((item) => {
                  const bookMeta = booksMeta.find((b) => b.id === item.bookId);
                  return (
                    <button
                      key={`${item.bookId}-${item.chapter}-${item.verse}`}
                      type="button"
                      onClick={() =>
                        onSelectVerse(item.bookId, item.chapter, item.verse)
                      }
                      className="w-full text-left p-3.5 hover:bg-[#FAF8F5] transition-colors cursor-pointer flex items-center justify-between gap-3"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-indigo-600 tabular-nums">
                            {bookMeta?.krName ?? `${item.bookId}권`} {item.chapter}장{' '}
                            {item.verse}절
                          </span>
                          <span className="text-[10.5px] font-medium text-[#6C655B] tabular-nums">
                            {bookMeta?.enName ?? ''} {item.chapter}:{item.verse}
                          </span>
                        </div>
                        <p className="text-xs text-[#2D2A26] leading-relaxed">
                          {item.note}
                        </p>
                      </div>
                      <ArrowRight className="w-4 h-4 text-[#6C655B] shrink-0" />
                    </button>
                  );
                })}
              </div>
            </>
          ) : (
            <div className="p-6 text-center text-xs text-[#6C655B]">
              테마를 선택하면 엄선된 말씀 구절이 표시됩니다.
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
