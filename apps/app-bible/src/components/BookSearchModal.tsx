import { useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, ChevronLeft, Loader2, Search, X } from 'lucide-react';
import type { BibleBookMeta, BibleSearchHit } from '../types/bible';
import { parseVerseReference, searchAllBibleBooks } from '../utils/dataLoader';

interface BookSearchModalProps {
  readonly open: boolean;
  readonly initialTab?: 'browse' | 'search';
  readonly initialQuery?: string;
  readonly currentBookId: number;
  readonly currentChapter: number;
  readonly booksMeta: readonly BibleBookMeta[];
  readonly onSelectVerse: (bookId: number, chapter: number, verse: number) => void;
  readonly onClose: () => void;
}

const PAGE_SIZE = 50;

export default function BookSearchModal({
  open,
  initialTab = 'browse',
  initialQuery = '',
  currentBookId,
  currentChapter,
  booksMeta,
  onSelectVerse,
  onClose,
}: BookSearchModalProps) {
  const [modalTab, setModalTab] = useState<'browse' | 'search'>(initialTab);
  const [testamentFilter, setTestamentFilter] = useState<'ALL' | 'OT' | 'NT'>('ALL');
  const [selectedBookId, setSelectedBookId] = useState<number | null>(null);
  const [selectedChapter, setSelectedChapter] = useState<number | null>(null);

  const [query, setQuery] = useState<string>(initialQuery);
  const [isSearching, setIsSearching] = useState<boolean>(false);
  const [scannedCount, setScannedCount] = useState<number>(0);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [hits, setHits] = useState<readonly BibleSearchHit[]>([]);
  const [visibleCount, setVisibleCount] = useState<number>(PAGE_SIZE);
  const [hasSearched, setHasSearched] = useState<boolean>(false);

  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!open) {
      abortRef.current?.abort();
      abortRef.current = null;
      return;
    }
    setModalTab(initialTab);
    setSelectedBookId(null);
    setSelectedChapter(null);
    if (initialQuery.trim()) {
      setQuery(initialQuery);
    }
  }, [initialQuery, initialTab, open]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const filteredBooks = useMemo(() => {
    if (testamentFilter === 'ALL') return booksMeta;
    return booksMeta.filter((b) => b.testament === testamentFilter);
  }, [booksMeta, testamentFilter]);

  const activeBookMeta = useMemo(
    () => booksMeta.find((b) => b.id === selectedBookId) ?? null,
    [booksMeta, selectedBookId]
  );

  const directRefMatch = useMemo(
    () => parseVerseReference(query, booksMeta),
    [booksMeta, query]
  );

  const runSearch = async (overrideQuery?: string) => {
    const q = (overrideQuery ?? query).trim();
    if (!q) {
      setHits([]);
      setHasSearched(false);
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setIsSearching(true);
    setSearchError(null);
    setScannedCount(0);
    setVisibleCount(PAGE_SIZE);
    setHasSearched(true);

    try {
      const results = await searchAllBibleBooks(q, booksMeta, {
        signal: controller.signal,
        maxConcurrency: 6,
        maxHits: 500,
        onProgress: (scanned, _total, partialHits) => {
          if (controller.signal.aborted) return;
          setScannedCount(scanned);
          setHits(partialHits);
        },
      });
      if (!controller.signal.aborted) {
        setHits(results);
        setIsSearching(false);
      }
    } catch (err: unknown) {
      if (controller.signal.aborted) return;
      setSearchError(
        err instanceof Error ? err.message : '성경 검색 중 일시적인 오류가 발생했습니다.'
      );
      setIsSearching(false);
    }
  };

  useEffect(() => {
    if (open && initialTab === 'search' && initialQuery.trim()) {
      void runSearch(initialQuery);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialTab, initialQuery]);

  if (!open) return null;

  const visibleHits = hits.slice(0, visibleCount);
  const directBookMeta = directRefMatch
    ? booksMeta.find((b) => b.id === directRefMatch.bookId) ?? null
    : null;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#2D2A26]/35 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="성경 66권 책 선택 및 전체 검색"
    >
      <div className="w-full max-w-lg bg-white rounded-2xl border border-[#EBE6DD] shadow-xl overflow-hidden flex flex-col max-h-[86vh]">
        {/* 모달 상단 헤더 */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-[#EBE6DD] bg-[#FAF8F5] shrink-0">
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-indigo-600" />
            <h3 className="text-sm font-bold text-[#2D2A26]">66권 목차 점프 · 전체 검색</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="닫기"
            className="p-1.5 rounded-lg hover:bg-white text-[#6C655B] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 모달 탭 전환 */}
        <div className="grid grid-cols-2 border-b border-[#EBE6DD] bg-white divide-x divide-[#EBE6DD] shrink-0">
          <button
            type="button"
            onClick={() => setModalTab('browse')}
            className={`py-2 text-xs font-bold transition-colors cursor-pointer ${
              modalTab === 'browse'
                ? 'bg-indigo-50 text-indigo-600'
                : 'text-[#6C655B] hover:text-[#2D2A26]'
            }`}
          >
            66권 책·장·절 선택
          </button>
          <button
            type="button"
            onClick={() => setModalTab('search')}
            className={`py-2 text-xs font-bold transition-colors cursor-pointer ${
              modalTab === 'search'
                ? 'bg-indigo-50 text-indigo-600'
                : 'text-[#6C655B] hover:text-[#2D2A26]'
            }`}
          >
            66권 키워드 검색
          </button>
        </div>

        {/* 모달 바디 (Dialog 내부만 스크롤 허용) */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {modalTab === 'browse' ? (
            <>
              {!activeBookMeta && (
                <>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        { key: 'ALL', label: `전체 (${booksMeta.length}권)` },
                        { key: 'OT', label: '구약 (39권)' },
                        { key: 'NT', label: '신약 (27권)' },
                      ] as const
                    ).map((item) => (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => setTestamentFilter(item.key)}
                        className={`py-1.5 px-2 rounded-lg border text-[11px] font-bold transition-colors cursor-pointer ${
                          testamentFilter === item.key
                            ? 'bg-indigo-600 border-indigo-600 text-white'
                            : 'bg-[#FAF8F5] border-[#EBE6DD] text-[#6C655B] hover:text-[#2D2A26]'
                        }`}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                    {filteredBooks.map((book) => {
                      const isCurrent = book.id === currentBookId;
                      return (
                        <button
                          key={book.id}
                          type="button"
                          onClick={() => {
                            setSelectedBookId(book.id);
                            setSelectedChapter(null);
                          }}
                          className={`p-2 rounded-lg border text-left transition-colors cursor-pointer ${
                            isCurrent
                              ? 'bg-indigo-50 border-indigo-300 text-indigo-700'
                              : 'bg-white border-[#EBE6DD] hover:border-indigo-300 hover:bg-[#FAF8F5]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-xs font-bold text-[#2D2A26] truncate">
                              {book.krName}
                            </span>
                            <span className="text-[10px] font-semibold text-[#6C655B] tabular-nums shrink-0">
                              {book.chapters}장
                            </span>
                          </div>
                          <div className="text-[10px] text-[#6C655B] truncate mt-0.5">
                            {book.enName}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </>
              )}

              {activeBookMeta && selectedChapter === null && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => setSelectedBookId(null)}
                      className="inline-flex items-center gap-1 text-xs font-bold text-indigo-600 hover:underline cursor-pointer"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                      <span>66권 목록으로</span>
                    </button>
                    <span className="text-xs font-bold text-[#2D2A26]">
                      {activeBookMeta.krName} ({activeBookMeta.chapters}장)
                    </span>
                  </div>

                  <div className="grid grid-cols-5 sm:grid-cols-6 gap-1.5">
                    {Array.from({ length: activeBookMeta.chapters }, (_, i) => i + 1).map(
                      (ch) => {
                        const isCurrent =
                          activeBookMeta.id === currentBookId && ch === currentChapter;
                        return (
                          <button
                            key={ch}
                            type="button"
                            onClick={() => setSelectedChapter(ch)}
                            className={`py-2 rounded-lg border text-xs font-bold tabular-nums transition-colors cursor-pointer ${
                              isCurrent
                                ? 'bg-indigo-600 border-indigo-600 text-white'
                                : 'bg-[#FAF8F5] border-[#EBE6DD] text-[#2D2A26] hover:border-indigo-400 hover:bg-indigo-50'
                            }`}
                          >
                            {ch}장
                          </button>
                        );
                      }
                    )}
                  </div>
                </div>
              )}

              {activeBookMeta && selectedChapter !== null && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => setSelectedChapter(null)}
                      className="inline-flex items-center gap-1 text-xs font-bold text-indigo-600 hover:underline cursor-pointer"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                      <span>{activeBookMeta.krName} 장 선택</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onSelectVerse(activeBookMeta.id, selectedChapter, 1);
                        onClose();
                      }}
                      className="px-2.5 py-1 rounded-md bg-indigo-600 text-white text-[11px] font-bold hover:bg-indigo-700 cursor-pointer"
                    >
                      {selectedChapter}장 1절부터 읽기
                    </button>
                  </div>

                  <div className="grid grid-cols-5 sm:grid-cols-6 gap-1.5">
                    {Array.from(
                      {
                        length:
                          activeBookMeta.chapterVerseCounts[selectedChapter - 1] ?? 1,
                      },
                      (_, i) => i + 1
                    ).map((v) => (
                      <button
                        key={v}
                        type="button"
                        onClick={() => {
                          onSelectVerse(activeBookMeta.id, selectedChapter, v);
                          onClose();
                        }}
                        className="py-2 rounded-lg border border-[#EBE6DD] bg-white hover:border-indigo-400 hover:bg-indigo-50 text-xs font-bold text-[#2D2A26] tabular-nums transition-colors cursor-pointer"
                      >
                        {v}절
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="space-y-3">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void runSearch();
                }}
                className="flex items-center gap-1.5"
              >
                <div className="flex-1 flex items-center gap-2 px-3 py-2 rounded-lg border border-[#EBE6DD] bg-[#FAF8F5] focus-within:border-indigo-500 focus-within:bg-white transition-colors">
                  <Search className="w-3.5 h-3.5 text-[#6C655B] shrink-0" />
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="단어(태초에, 사랑) 또는 장절(요 3:16) 입력"
                    aria-label="성경 66권 키워드 검색"
                    className="w-full bg-transparent text-xs font-medium text-[#2D2A26] placeholder:text-[#6C655B] focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  className="px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shrink-0 cursor-pointer transition-colors"
                >
                  검색
                </button>
              </form>

              {directRefMatch && directBookMeta && (
                <button
                  type="button"
                  onClick={() => {
                    onSelectVerse(
                      directRefMatch.bookId,
                      directRefMatch.chapter,
                      directRefMatch.verse
                    );
                    onClose();
                  }}
                  className="w-full px-3 py-2 rounded-lg bg-indigo-50 border border-indigo-200 text-left flex items-center justify-between text-xs font-bold text-indigo-700 hover:bg-indigo-100 transition-colors cursor-pointer"
                >
                  <span>
                    바로 이동: {directBookMeta.krName} {directRefMatch.chapter}장{' '}
                    {directRefMatch.verse}절 ({directBookMeta.enName})
                  </span>
                  <span>열기 →</span>
                </button>
              )}

              {isSearching && (
                <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-[#FAF8F5] border border-[#EBE6DD] text-[11px] font-semibold text-[#6C655B]">
                  <span className="flex items-center gap-1.5">
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-indigo-600" />
                    <span>66권 원문을 차례로 스캔하고 있습니다...</span>
                  </span>
                  <span className="tabular-nums text-indigo-600 font-bold">
                    {scannedCount} / {booksMeta.length}권
                  </span>
                </div>
              )}

              {searchError && (
                <div className="px-3 py-2 rounded-lg bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700">
                  {searchError}
                </div>
              )}

              {!isSearching && hasSearched && hits.length === 0 && !searchError && (
                <div className="py-8 text-center space-y-1 bg-[#FAF8F5] rounded-xl border border-[#EBE6DD]">
                  <p className="text-xs font-bold text-[#2D2A26]">
                    일치하는 성경 구절을 찾지 못했습니다
                  </p>
                  <p className="text-[11px] text-[#6C655B]">
                    개역한글 표현(예: 사랑, 믿음, 태초에, 평안)이나 영문 KJV 단어로 다시 검색해 보세요.
                  </p>
                </div>
              )}

              {!hasSearched && !directRefMatch && (
                <div className="py-6 px-4 text-center space-y-2 bg-[#FAF8F5] rounded-xl border border-[#EBE6DD]">
                  <p className="text-xs font-bold text-[#2D2A26]">
                    성경 66권 31,102절 전체 검색
                  </p>
                  <p className="text-[11px] text-[#6C655B] leading-relaxed">
                    검색어를 입력하고 검색을 누르면 필요한 권만 순차적으로 불러와 빠르게 구절을 찾습니다.
                  </p>
                  <div className="flex flex-wrap justify-center gap-1.5 pt-1">
                    {['태초에', '여호와는 나의 목자', '사랑은 오래 참고', 'peace'].map(
                      (sample) => (
                        <button
                          key={sample}
                          type="button"
                          onClick={() => {
                            setQuery(sample);
                            void runSearch(sample);
                          }}
                          className="px-2.5 py-1 rounded-full bg-white border border-[#EBE6DD] text-[11px] font-semibold text-[#2D2A26] hover:border-indigo-400 hover:text-indigo-600 cursor-pointer"
                        >
                          {sample}
                        </button>
                      )
                    )}
                  </div>
                </div>
              )}

              {visibleHits.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-[11px] font-semibold text-[#6C655B]">
                    <span>
                      검색 결과 <strong className="text-[#2D2A26] tabular-nums">{hits.length}</strong>건
                      {hits.length >= 500 ? ' (상위 500건)' : ''}
                    </span>
                    <span className="tabular-nums">
                      표시 {visibleHits.length} / {hits.length}
                    </span>
                  </div>

                  <div className="divide-y divide-[#EBE6DD] border border-[#EBE6DD] rounded-xl overflow-hidden bg-white">
                    {visibleHits.map((hit) => (
                      <button
                        key={`${hit.bookId}-${hit.chapter}-${hit.verse}`}
                        type="button"
                        onClick={() => {
                          onSelectVerse(hit.bookId, hit.chapter, hit.verse);
                          onClose();
                        }}
                        className="w-full text-left p-3 hover:bg-[#FAF8F5] transition-colors cursor-pointer space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-bold text-indigo-600 tabular-nums">
                            {hit.krName} {hit.chapter}장 {hit.verse}절
                          </span>
                          <span className="text-[10px] font-medium text-[#6C655B] tabular-nums">
                            {hit.enName} {hit.chapter}:{hit.verse}
                          </span>
                        </div>
                        <p className="text-xs text-[#2D2A26] leading-relaxed line-clamp-2">
                          {hit.kr}
                        </p>
                      </button>
                    ))}
                  </div>

                  {visibleCount < hits.length && (
                    <button
                      type="button"
                      onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
                      className="w-full py-2 rounded-lg border border-[#EBE6DD] bg-[#FAF8F5] hover:bg-indigo-50 hover:border-indigo-300 text-xs font-bold text-indigo-600 cursor-pointer transition-colors"
                    >
                      결과 50건 더 보기 ({hits.length - visibleCount}건 남음)
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
