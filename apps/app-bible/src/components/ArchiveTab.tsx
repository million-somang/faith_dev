import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bookmark,
  CalendarCheck,
  Check,
  Flame,
  Highlighter,
  PenLine,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { HIGHLIGHT_STYLES } from '../constants/paperThemes';
import type { SyncStatus } from '../hooks/useBibleSync';
import type {
  BibleArchiveSubTab,
  BibleBookMeta,
  BiblePersistedState,
  ReadingPlan,
  ReadingPlanId,
} from '../types/bible';
import { SvgProgressBar } from './SvgProgressBar';

interface ArchiveTabProps {
  readonly state: BiblePersistedState;
  readonly booksMeta: readonly BibleBookMeta[];
  readonly readingPlans: readonly ReadingPlan[];
  readonly initialPlanId: ReadingPlanId | null;
  readonly isLoggedIn: boolean;
  readonly userName: string | null;
  readonly syncStatus: SyncStatus;
  readonly onSelectVerse: (bookId: number, chapter: number, verse: number) => void;
  readonly onTogglePlanDay: (planId: string, day: number) => void;
  readonly onRemoveBookmark: (bookId: number, chapter: number, verse: number) => void;
  readonly onRemoveHighlight: (bookId: number, chapter: number, verse: number) => void;
  readonly onRemoveNote: (bookId: number, chapter: number, verse: number) => void;
  readonly onResetAll: () => Promise<boolean>;
}

const SUB_TABS: ReadonlyArray<{
  readonly key: BibleArchiveSubTab;
  readonly label: string;
}> = [
  { key: 'plans', label: '통독 플랜' },
  { key: 'bookmarks', label: '북마크' },
  { key: 'highlights', label: '하이라이트' },
  { key: 'notes', label: '묵상 노트' },
  { key: 'stats', label: '완독 통계' },
];

export default function ArchiveTab({
  state,
  booksMeta,
  readingPlans,
  initialPlanId,
  isLoggedIn,
  userName,
  syncStatus,
  onSelectVerse,
  onTogglePlanDay,
  onRemoveBookmark,
  onRemoveHighlight,
  onRemoveNote,
  onResetAll,
}: ArchiveTabProps) {
  const [subTab, setSubTab] = useState<BibleArchiveSubTab>(
    initialPlanId ? 'plans' : 'bookmarks'
  );
  const [activePlanId, setActivePlanId] = useState<string>(
    initialPlanId ?? readingPlans[0]?.id ?? '7-day'
  );
  const [confirmResetOpen, setConfirmResetOpen] = useState<boolean>(false);
  const [isResetting, setIsResetting] = useState<boolean>(false);

  useEffect(() => {
    if (initialPlanId) {
      setSubTab('plans');
      setActivePlanId(initialPlanId);
    }
  }, [initialPlanId]);

  useEffect(() => {
    if (
      readingPlans.length > 0 &&
      !readingPlans.some((p) => p.id === activePlanId)
    ) {
      setActivePlanId(readingPlans[0].id);
    }
  }, [activePlanId, readingPlans]);

  const activePlan =
    readingPlans.find((p) => p.id === activePlanId) ?? readingPlans[0] ?? null;

  const activePlanProgress = useMemo(
    () => state.planProgress.find((p) => p.planId === activePlan?.id) ?? null,
    [activePlan?.id, state.planProgress]
  );

  const totalChaptersRead = state.readChapters.length;
  const overallBiblePct = Math.round((totalChaptersRead / 1189) * 100);

  const getBookName = (bookId: number) =>
    booksMeta.find((b) => b.id === bookId)?.krName ?? `${bookId}권`;

  const syncLabel = !isLoggedIn
    ? '게스트 로컬 저장'
    : syncStatus === 'syncing'
      ? '계정 동기화 중...'
      : syncStatus === 'error'
        ? '동기화 일시 지연 (로컬 안전 보관)'
        : `${userName ?? '회원'} 계정 동기화됨`;

  const handleConfirmReset = async () => {
    setIsResetting(true);
    await onResetAll();
    setIsResetting(false);
    setConfirmResetOpen(false);
  };

  return (
    <div className="space-y-3">
      {/* 상단 동기화·스트릭 요약 바 */}
      <section className="swiss-card rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-amber-800">
            <Flame className="w-3.5 h-3.5" />
            <span className="text-[11px] font-bold tabular-nums">
              연속 {state.streak.current}일
            </span>
          </div>
          <div className="text-[11px] font-semibold text-[#6C655B] tabular-nums">
            완독 <strong className="text-[#2D2A26]">{totalChaptersRead}</strong> / 1,189장 (
            {overallBiblePct}%)
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="px-2 py-0.5 rounded-md bg-[#FAF8F5] border border-[#EBE6DD] text-[10.5px] font-semibold text-[#6C655B]">
            {syncLabel}
          </span>
          <button
            type="button"
            onClick={() => setConfirmResetOpen(true)}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-[#EBE6DD] bg-white hover:border-rose-300 hover:text-rose-600 text-[10.5px] font-semibold text-[#6C655B] cursor-pointer transition-colors"
          >
            <RotateCcw className="w-3 h-3" />
            <span>초기화</span>
          </button>
        </div>
      </section>

      {/* 서브 필터 알약 칩 바 (가로 스크롤만 허용 예외) */}
      <div
        role="tablist"
        aria-label="보관함 분류"
        className="flex items-center gap-1.5 overflow-x-auto hide-scrollbar pb-0.5"
      >
        {SUB_TABS.map((item) => {
          const active = subTab === item.key;
          const count =
            item.key === 'bookmarks'
              ? state.bookmarks.length
              : item.key === 'highlights'
                ? state.highlights.length
                : item.key === 'notes'
                  ? state.notes.length
                  : null;
          return (
            <button
              key={item.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setSubTab(item.key)}
              className={`px-3 py-1.5 rounded-full border text-[11.5px] font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors tabular-nums ${
                active
                  ? 'bg-indigo-600 border-indigo-600 text-white'
                  : 'bg-white border-[#EBE6DD] text-[#6C655B] hover:text-[#2D2A26]'
              }`}
            >
              {item.label}
              {count !== null ? ` (${count})` : ''}
            </button>
          );
        })}
      </div>

      {/* 1. 북마크 목록 */}
      {subTab === 'bookmarks' && (
        <section className="swiss-card rounded-xl overflow-clip">
          {state.bookmarks.length === 0 ? (
            <div className="p-8 text-center space-y-1.5">
              <Bookmark className="w-6 h-6 text-[#6C655B] mx-auto" />
              <p className="text-xs font-bold text-[#2D2A26]">
                아직 북마크한 말씀이 없습니다
              </p>
              <p className="text-[11px] text-[#6C655B]">
                성경 피드 카드 하단의 &lsquo;북마크&rsquo;를 눌러 마음에 남는 말씀을 저장해 보세요.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#EBE6DD]">
              {state.bookmarks.map((bm) => (
                <div
                  key={bm.id}
                  className="px-4 py-3 flex items-center justify-between gap-2 hover:bg-[#FAF8F5] transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => onSelectVerse(bm.bookId, bm.chapter, bm.verse)}
                    className="flex-1 text-left cursor-pointer"
                  >
                    <div className="text-xs font-bold text-indigo-600 tabular-nums">
                      {getBookName(bm.bookId)} {bm.chapter}장 {bm.verse}절
                    </div>
                    <div className="text-[10.5px] text-[#6C655B] tabular-nums">
                      저장일 {bm.createdAt.slice(0, 10)}
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemoveBookmark(bm.bookId, bm.chapter, bm.verse)}
                    aria-label="북마크 삭제"
                    className="p-1.5 rounded-md text-[#6C655B] hover:text-rose-600 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* 2. 하이라이트 목록 */}
      {subTab === 'highlights' && (
        <section className="swiss-card rounded-xl overflow-clip">
          {state.highlights.length === 0 ? (
            <div className="p-8 text-center space-y-1.5">
              <Highlighter className="w-6 h-6 text-[#6C655B] mx-auto" />
              <p className="text-xs font-bold text-[#2D2A26]">
                아직 형광펜으로 표시한 말씀이 없습니다
              </p>
              <p className="text-[11px] text-[#6C655B]">
                구절 연구 바의 &lsquo;형광펜·노트&rsquo;에서 4가지 파스텔 색상으로 말씀을 표시할 수 있습니다.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#EBE6DD]">
              {state.highlights.map((hl) => {
                const styleInfo = HIGHLIGHT_STYLES[hl.color];
                return (
                  <div
                    key={hl.id}
                    className="px-4 py-3 flex items-center justify-between gap-2 hover:bg-[#FAF8F5]"
                  >
                    <button
                      type="button"
                      onClick={() => onSelectVerse(hl.bookId, hl.chapter, hl.verse)}
                      className="flex items-center gap-2.5 flex-1 text-left cursor-pointer"
                    >
                      <span
                        className={`w-3 h-3 rounded-full border shrink-0 ${styleInfo.swatchClass}`}
                      />
                      <div>
                        <div className="text-xs font-bold text-[#2D2A26] tabular-nums">
                          {getBookName(hl.bookId)} {hl.chapter}장 {hl.verse}절
                        </div>
                        <div className="text-[10.5px] text-[#6C655B]">
                          {styleInfo.label} 형광펜 · {hl.updatedAt.slice(0, 10)}
                        </div>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => onRemoveHighlight(hl.bookId, hl.chapter, hl.verse)}
                      aria-label="하이라이트 삭제"
                      className="p-1.5 rounded-md text-[#6C655B] hover:text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* 3. 묵상 노트 목록 */}
      {subTab === 'notes' && (
        <section className="swiss-card rounded-xl overflow-clip">
          {state.notes.length === 0 ? (
            <div className="p-8 text-center space-y-1.5">
              <PenLine className="w-6 h-6 text-[#6C655B] mx-auto" />
              <p className="text-xs font-bold text-[#2D2A26]">
                작성한 묵상 노트가 아직 없습니다
              </p>
              <p className="text-[11px] text-[#6C655B]">
                구절을 읽으며 떠오른 기도와 깨달음을 묵상 노트로 기록해 보세요.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#EBE6DD]">
              {state.notes.map((note) => (
                <div key={note.id} className="p-3.5 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onSelectVerse(note.bookId, note.chapter, note.verse)}
                      className="text-xs font-bold text-indigo-600 hover:underline cursor-pointer tabular-nums"
                    >
                      {getBookName(note.bookId)} {note.chapter}장 {note.verse}절 →
                    </button>
                    <button
                      type="button"
                      onClick={() => onRemoveNote(note.bookId, note.chapter, note.verse)}
                      aria-label="노트 삭제"
                      className="p-1 rounded text-[#6C655B] hover:text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <p className="text-xs text-[#2D2A26] leading-relaxed whitespace-pre-line">
                    {note.text}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* 4. 7·30·90일 통독 플랜 */}
      {subTab === 'plans' && (
        <div className="space-y-3">
          <div className="grid grid-cols-3 gap-1.5">
            {readingPlans.map((plan) => {
              const selected = activePlan?.id === plan.id;
              return (
                <button
                  key={plan.id}
                  type="button"
                  onClick={() => setActivePlanId(plan.id)}
                  className={`py-2 px-2 rounded-xl border text-center cursor-pointer transition-colors ${
                    selected
                      ? 'bg-indigo-600 border-indigo-600 text-white'
                      : 'bg-white border-[#EBE6DD] text-[#2D2A26] hover:border-indigo-300'
                  }`}
                >
                  <div className="text-xs font-bold tabular-nums">
                    {plan.totalDays}일 플랜
                  </div>
                  <div
                    className={`text-[10px] tabular-nums ${
                      selected ? 'text-indigo-100' : 'text-[#6C655B]'
                    }`}
                  >
                    총 {plan.totalChapters}장
                  </div>
                </button>
              );
            })}
          </div>

          {activePlan && (
            <section className="swiss-card rounded-xl overflow-clip">
              <div className="p-4 border-b border-[#EBE6DD] bg-[#FAF8F5]/70 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-[#2D2A26]">
                      {activePlan.title}
                    </h3>
                    <p className="text-[11px] text-[#6C655B]">{activePlan.subtitle}</p>
                  </div>
                  <span className="px-2 py-0.5 rounded-md bg-indigo-50 border border-indigo-200 text-indigo-700 text-[10.5px] font-bold tabular-nums shrink-0">
                    {activePlanProgress?.completedDays.length ?? 0} / {activePlan.totalDays}일
                  </span>
                </div>
                <SvgProgressBar
                  percent={Math.round(
                    ((activePlanProgress?.completedDays.length ?? 0) /
                      Math.max(1, activePlan.totalDays)) *
                      100
                  )}
                  heightClass="h-2"
                  label={`${activePlan.title} 진행률`}
                />
              </div>

              <div className="divide-y divide-[#EBE6DD]">
                {activePlan.days.map((dayItem) => {
                  const done = activePlanProgress?.completedDays.includes(dayItem.day) ?? false;
                  const firstPassage = dayItem.passages[0];
                  return (
                    <div
                      key={dayItem.day}
                      className={`px-4 py-3 flex items-center justify-between gap-3 ${
                        done ? 'bg-emerald-50/40' : 'bg-white'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <button
                          type="button"
                          onClick={() => onTogglePlanDay(activePlan.id, dayItem.day)}
                          aria-label={`${dayItem.day}일차 완료 체크`}
                          aria-pressed={done}
                          className={`w-6 h-6 rounded-md border flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
                            done
                              ? 'bg-emerald-600 border-emerald-600 text-white'
                              : 'bg-white border-[#EBE6DD] text-transparent hover:border-indigo-400'
                          }`}
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                        <div className="min-w-0">
                          <div className="text-[11px] font-bold text-indigo-600 tabular-nums">
                            Day {dayItem.day}
                          </div>
                          <div
                            className={`text-xs font-semibold truncate ${
                              done ? 'line-through text-[#6C655B]' : 'text-[#2D2A26]'
                            }`}
                          >
                            {dayItem.title}
                          </div>
                        </div>
                      </div>

                      {firstPassage && (
                        <button
                          type="button"
                          onClick={() =>
                            onSelectVerse(
                              firstPassage.bookId,
                              firstPassage.startChapter,
                              1
                            )
                          }
                          className="px-2.5 py-1 rounded-md border border-[#EBE6DD] bg-[#FAF8F5] hover:border-indigo-400 hover:text-indigo-600 text-[11px] font-bold text-[#2D2A26] shrink-0 cursor-pointer"
                        >
                          읽기
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      )}

      {/* 5. 66권 완독 통계 */}
      {subTab === 'stats' && (
        <div className="space-y-3">
          <section className="swiss-card rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold text-[#2D2A26] flex items-center gap-1.5">
                <CalendarCheck className="w-4 h-4 text-indigo-600" />
                <span>성경 66권 전체 완독률</span>
              </h3>
              <span className="text-xs font-bold text-indigo-600 tabular-nums">
                {totalChaptersRead} / 1,189장 ({overallBiblePct}%)
              </span>
            </div>
            <SvgProgressBar
              percent={overallBiblePct}
              heightClass="h-2.5"
              label="성경 66권 완독률"
            />
            <div className="grid grid-cols-3 gap-2 pt-1">
              <div className="p-2.5 rounded-lg bg-[#FAF8F5] border border-[#EBE6DD] text-center">
                <div className="text-[10px] font-semibold text-[#6C655B]">현재 스트릭</div>
                <div className="text-sm font-bold text-[#2D2A26] tabular-nums">
                  {state.streak.current}일
                </div>
              </div>
              <div className="p-2.5 rounded-lg bg-[#FAF8F5] border border-[#EBE6DD] text-center">
                <div className="text-[10px] font-semibold text-[#6C655B]">최장 스트릭</div>
                <div className="text-sm font-bold text-[#2D2A26] tabular-nums">
                  {state.streak.longest}일
                </div>
              </div>
              <div className="p-2.5 rounded-lg bg-[#FAF8F5] border border-[#EBE6DD] text-center">
                <div className="text-[10px] font-semibold text-[#6C655B]">묵상 기록</div>
                <div className="text-sm font-bold text-[#2D2A26] tabular-nums">
                  {state.bookmarks.length + state.notes.length}건
                </div>
              </div>
            </div>
          </section>

          <section className="swiss-card rounded-xl p-4 space-y-2.5">
            <h3 className="text-xs font-bold text-[#2D2A26]">권별 통독 진도 (66권)</h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {booksMeta.map((book) => {
                const readCount = state.readChapters.filter((key) =>
                  key.startsWith(`${book.id}:`)
                ).length;
                const pct = Math.round((readCount / Math.max(1, book.chapters)) * 100);
                return (
                  <button
                    key={book.id}
                    type="button"
                    onClick={() => onSelectVerse(book.id, 1, 1)}
                    className="p-2.5 rounded-lg border border-[#EBE6DD] bg-white hover:border-indigo-300 text-left space-y-1.5 cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[11px] font-bold text-[#2D2A26] truncate">
                        {book.krName}
                      </span>
                      <span className="text-[10px] font-semibold text-[#6C655B] tabular-nums shrink-0">
                        {readCount}/{book.chapters}
                      </span>
                    </div>
                    <SvgProgressBar percent={pct} heightClass="h-1.5" />
                  </button>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* 데이터 초기화 확인 모달 */}
      {confirmResetOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#2D2A26]/35 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="보관함 데이터 초기화 확인"
        >
          <div className="w-full max-w-sm bg-white rounded-2xl border border-[#EBE6DD] shadow-xl p-5 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-600 shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h3 className="text-sm font-bold text-[#2D2A26]">
                  모든 묵상 기록을 초기화할까요?
                </h3>
                <p className="text-xs text-[#6C655B] leading-relaxed">
                  북마크, 하이라이트, 묵상 노트, 통독 플랜 체크 및 완독 장 기록이 초기화됩니다.
                  {isLoggedIn
                    ? ' 로그인 계정 동기화 데이터도 함께 초기화됩니다.'
                    : ''}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={isResetting}
                onClick={() => setConfirmResetOpen(false)}
                className="px-3.5 py-2 rounded-lg border border-[#EBE6DD] bg-white text-xs font-bold text-[#2D2A26] cursor-pointer"
              >
                취소
              </button>
              <button
                type="button"
                disabled={isResetting}
                onClick={() => void handleConfirmReset()}
                className="px-3.5 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
              >
                {isResetting ? '초기화 중...' : '확인 및 초기화'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
