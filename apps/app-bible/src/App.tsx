import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PAPER_THEMES } from './constants/paperThemes';
import { useBibleReader } from './hooks/useBibleReader';
import { useBibleSync } from './hooks/useBibleSync';
import { useFullscreen } from './hooks/useFullscreen';
import { useKeyboardRelay } from './hooks/useKeyboardRelay';
import { useViewMode } from './hooks/useViewMode';
import type { BibleMainTab } from './types/bible';
import { parseVerseReference } from './utils/dataLoader';
import { shareOrDownloadVersePng } from './utils/verseImageCard';
import AiCommentaryModal from './components/AiCommentaryModal';
import AppHeader from './components/AppHeader';
import ArchiveTab from './components/ArchiveTab';
import BannerSlot from './components/BannerSlot';
import BookSearchModal from './components/BookSearchModal';
import DiscoverTab from './components/DiscoverTab';
import ErrorBoundary from './components/ErrorBoundary';
import FeedTab, { type InlineStudyPanel } from './components/FeedTab';
import GuideFaqTab from './components/GuideFaqTab';
import ImmersiveSwipeView, {
  type ImmersiveBottomSheet,
} from './components/ImmersiveSwipeView';
import LegalModal, { type LegalDocType } from './components/LegalModal';
import SplashScreen from './components/SplashScreen';

export default function App() {
  const viewMode = useViewMode();
  const [showSplash, setShowSplash] = useState<boolean>(() => !viewMode.shouldBypassSplash);
  const [activeTab, setActiveTab] = useState<BibleMainTab>(viewMode.initialTab);
  const [studyPanel, setStudyPanel] = useState<InlineStudyPanel>(null);
  const [searchModalOpen, setSearchModalOpen] = useState<boolean>(false);
  const [searchModalTab, setSearchModalTab] = useState<'browse' | 'search'>('browse');
  const [searchInitialQuery, setSearchInitialQuery] = useState<string>('');
  const [aiModalOpen, setAiModalOpen] = useState<boolean>(false);
  const [legalDoc, setLegalDoc] = useState<LegalDocType>(null);
  const [immersiveOpen, setImmersiveOpen] = useState<boolean>(false);
  const [immersiveSheet, setImmersiveSheet] = useState<ImmersiveBottomSheet>(null);
  const [isGeneratingPng, setIsGeneratingPng] = useState<boolean>(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((message: string) => {
    setToastMsg(message);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setToastMsg(null);
      toastTimerRef.current = null;
    }, 2400);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  const deepLinkOverrides = useMemo(
    () => ({
      bookId: viewMode.initialBookId,
      chapter: viewMode.initialChapter,
      verse: viewMode.initialVerse,
      mode: viewMode.initialMode,
      translation: viewMode.initialTranslation,
      paper: viewMode.initialPaper,
    }),
    [
      viewMode.initialBookId,
      viewMode.initialChapter,
      viewMode.initialMode,
      viewMode.initialPaper,
      viewMode.initialTranslation,
      viewMode.initialVerse,
    ]
  );

  const sync = useBibleSync(deepLinkOverrides);
  const reader = useBibleReader(sync.state, sync.updateState, showToast);
  const fullscreen = useFullscreen({
    initialExpanded: viewMode.initialFullscreen,
    blockEscape:
      searchModalOpen || aiModalOpen || legalDoc !== null || immersiveOpen,
  });

  const handleCloseAllModals = useCallback(() => {
    setSearchModalOpen(false);
    setAiModalOpen(false);
    setLegalDoc(null);
  }, []);

  const handleBoundaryToast = useCallback(
    (direction: 'start' | 'end') => {
      showToast(
        direction === 'start'
          ? '성경의 첫 구절(창세기 1장 1절)입니다.'
          : '성경의 마지막 구절(요한계시록 22장 21절)입니다.'
      );
    },
    [showToast]
  );

  const handleOpenImmersive = useCallback(() => {
    if (sync.state.lastPosition.mode !== 'feed') {
      reader.setReadingMode('feed');
    }
    setImmersiveOpen(true);
  }, [reader, sync.state.lastPosition.mode]);

  useEffect(() => {
    if (activeTab !== 'feed' || sync.state.lastPosition.mode === 'chapter') {
      setImmersiveOpen(false);
      setImmersiveSheet(null);
    }
  }, [activeTab, sync.state.lastPosition.mode]);

  const handleEscapePriority = useCallback(() => {
    if (searchModalOpen || aiModalOpen || legalDoc !== null) {
      handleCloseAllModals();
      return;
    }
    if (immersiveOpen && immersiveSheet !== null) {
      setImmersiveSheet(null);
      return;
    }
    if (immersiveOpen) {
      setImmersiveOpen(false);
    }
  }, [
    aiModalOpen,
    handleCloseAllModals,
    immersiveOpen,
    immersiveSheet,
    legalDoc,
    searchModalOpen,
  ]);

  useKeyboardRelay({
    enabled:
      activeTab === 'feed' &&
      sync.state.lastPosition.mode === 'feed' &&
      !searchModalOpen &&
      !aiModalOpen &&
      legalDoc === null &&
      immersiveSheet === null,
    onPrevVerse: () => reader.stepVerse(-1),
    onNextVerse: () => reader.stepVerse(1),
    onEscape: handleEscapePriority,
  });

  const handleChangeTab = (tab: BibleMainTab) => {
    if (tab !== 'feed') {
      reader.stopTts();
    }
    setActiveTab(tab);
  };

  const handleToggleStudyPanel = (panel: Exclude<InlineStudyPanel, null>) => {
    if (searchModalOpen) {
      setSearchModalOpen(false);
      setStudyPanel(panel);
      return;
    }
    setStudyPanel((prev) => (prev === panel ? null : panel));
  };

  const handleQuickSearchSubmit = (rawQuery: string) => {
    const trimmed = rawQuery.trim();
    if (!trimmed) {
      setSearchModalTab('browse');
      setSearchInitialQuery('');
      setSearchModalOpen(true);
      return;
    }

    const refTarget = parseVerseReference(trimmed, reader.booksMeta);
    if (refTarget) {
      reader.goToVerse(refTarget.bookId, refTarget.chapter, refTarget.verse, 'feed');
      const meta = reader.booksMeta.find((b) => b.id === refTarget.bookId);
      showToast(
        `${meta?.krName ?? `${refTarget.bookId}권`} ${refTarget.chapter}장 ${refTarget.verse}절로 이동했습니다.`
      );
      return;
    }

    setSearchModalTab('search');
    setSearchInitialQuery(trimmed);
    setSearchModalOpen(true);
  };

  const handleOpenBrowseModal = () => {
    setSearchModalTab('browse');
    setSearchInitialQuery('');
    setSearchModalOpen(true);
  };

  const handleOpenAiCommentary = () => {
    setAiModalOpen(true);
    void reader.fetchCommentary();
  };

  const handleShareApp = async () => {
    const pos = sync.state.lastPosition;
    const krName = reader.currentBookMeta?.krName ?? `${pos.bookId}권`;
    const shareUrl = `https://veranex.app/apps/bible?book=${pos.bookId}&chapter=${pos.chapter}&verse=${pos.verse}`;
    const shareText = reader.currentVerseEntry
      ? `${krName} ${pos.chapter}장 ${pos.verse}절 — ${reader.currentVerseEntry.kr}`
      : '베라 바이블 (Vera Bible) — 개역한글·KJV 66권 스와이프 묵상';

    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: `베라 바이블 · ${krName} ${pos.chapter}:${pos.verse}`,
          text: shareText,
          url: shareUrl,
        });
        return;
      } catch {
        // user cancelled
      }
    }
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      await navigator.clipboard.writeText(shareUrl).catch(() => {});
      showToast('현재 구절 공유 링크를 복사했습니다.');
    }
  };

  const handleSharePng = async () => {
    if (!reader.currentVerseEntry || isGeneratingPng) return;
    const pos = sync.state.lastPosition;
    setIsGeneratingPng(true);
    try {
      const outcome = await shareOrDownloadVersePng({
        krName: reader.currentBookMeta?.krName ?? `${pos.bookId}권`,
        enName: reader.currentBookMeta?.enName ?? `Book ${pos.bookId}`,
        chapter: pos.chapter,
        verse: pos.verse,
        krText: reader.currentVerseEntry.kr,
        enText: reader.currentVerseEntry.en,
        translation: pos.translation,
        theme: sync.state.theme,
      });
      showToast(
        outcome === 'shared'
          ? '말씀 카드 이미지를 공유했습니다.'
          : '말씀 카드 PNG 이미지를 저장했습니다.'
      );
    } catch {
      showToast('말씀 카드 PNG 생성 중 오류가 발생했습니다.');
    } finally {
      setIsGeneratingPng(false);
    }
  };

  const handlePickRandomVerse = () => {
    const picked = reader.pickRandomVerse();
    if (!picked) {
      showToast('성경 목록을 불러오는 중입니다. 잠시 후 다시 시도해 주세요.');
      return;
    }
    reader.goToVerse(picked.bookId, picked.chapter, picked.verse, 'feed');
    setActiveTab('feed');
    const meta = reader.booksMeta.find((b) => b.id === picked.bookId);
    showToast(
      `랜덤 묵상: ${meta?.krName ?? `${picked.bookId}권`} ${picked.chapter}장 ${picked.verse}절`
    );
  };

  const handleSelectVerseFromOtherTab = (
    bookId: number,
    chapter: number,
    verse: number
  ) => {
    reader.goToVerse(bookId, chapter, verse, 'feed');
    setActiveTab('feed');
  };

  const paper = PAPER_THEMES[sync.state.theme];
  const pos = sync.state.lastPosition;
  const krBookName = reader.currentBookMeta?.krName ?? `${pos.bookId}권`;
  const enBookName = reader.currentBookMeta?.enName ?? `Book ${pos.bookId}`;

  return (
    <ErrorBoundary>
      {showSplash && <SplashScreen onFinish={() => setShowSplash(false)} />}

      <div
        className={`w-full min-h-screen ${paper.bgClass} text-[#2D2A26] flex flex-col justify-between transition-colors ${
          viewMode.isStandalone ? 'py-2 sm:py-5 px-2.5 sm:px-6' : 'py-1.5 px-2.5 sm:px-4'
        }`}
      >
        <div className="w-full max-w-[450px] md:max-w-3xl lg:max-w-5xl mx-auto flex-1 flex flex-col overflow-clip">
          <AppHeader
            activeTab={activeTab}
            isFullscreen={fullscreen.isActive}
            onChangeTab={handleChangeTab}
            onToggleFullscreen={() => void fullscreen.toggleFullscreen()}
            onShare={() => void handleShareApp()}
          />

          {toastMsg && (
            <div
              role="status"
              className="mb-2 px-3 py-2 rounded-lg bg-white border border-indigo-200 text-[#2D2A26] text-xs font-bold shadow-2xs shrink-0 animate-fade-in flex items-center gap-2"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-indigo-600 shrink-0" />
              <span>{toastMsg}</span>
            </div>
          )}

          {/* 메인 워크스페이스 (단일 네이티브 페이지 스크롤) */}
          <main className="flex-1 animate-fade-in">
            {activeTab === 'feed' && (
              <FeedTab
                state={sync.state}
                currentBookMeta={reader.currentBookMeta}
                currentChapterData={reader.currentChapterData}
                currentChapterVerseCount={reader.currentChapterVerseCount}
                currentVerseEntry={reader.currentVerseEntry}
                prevVersePreview={reader.prevVersePreview}
                nextVersePreview={reader.nextVersePreview}
                canStepPrev={reader.canStepPrev}
                canStepNext={reader.canStepNext}
                surroundingVerses={reader.surroundingVerses}
                relatedTopicVerses={reader.relatedTopicVerses}
                isLoading={reader.isLoadingMeta || reader.isLoadingBook}
                loadError={reader.loadError}
                onRetryLoad={reader.retryLoad}
                onBoundaryToast={handleBoundaryToast}
                onOpenImmersive={handleOpenImmersive}
                studyPanel={studyPanel}
                onToggleStudyPanel={handleToggleStudyPanel}
                onOpenBrowseModal={handleOpenBrowseModal}
                onQuickSearchSubmit={handleQuickSearchSubmit}
                onGoToVerse={reader.goToVerse}
                onStepVerse={reader.stepVerse}
                onStepChapter={reader.stepChapter}
                onChangeTranslation={reader.setTranslation}
                onChangeReadingMode={reader.setReadingMode}
                onCyclePaperTheme={reader.setPaperTheme}
                onCycleFontSize={reader.setFontSize}
                onToggleBookmark={() => reader.toggleBookmark()}
                onSetHighlight={(color) => reader.setHighlight(color)}
                onSaveNote={(text) => reader.saveNote(text)}
                onDeleteNote={() => reader.deleteNote()}
                onToggleChapterRead={() => reader.toggleChapterRead()}
                onSharePng={() => void handleSharePng()}
                isGeneratingPng={isGeneratingPng}
                ttsStatus={reader.ttsStatus}
                ttsLang={reader.ttsLang}
                onSpeakVerse={reader.speakVerse}
                onTogglePauseTts={reader.togglePauseTts}
                onStopTts={reader.stopTts}
                onOpenAiCommentary={handleOpenAiCommentary}
              />
            )}

            {activeTab === 'discover' && (
              <DiscoverTab
                themes={reader.discoverThemes}
                booksMeta={reader.booksMeta}
                initialThemeId={viewMode.initialDiscoverTheme}
                isLoading={reader.isLoadingMeta}
                onSelectVerse={handleSelectVerseFromOtherTab}
                onPickRandomVerse={handlePickRandomVerse}
              />
            )}

            {activeTab === 'archive' && (
              <ArchiveTab
                state={sync.state}
                booksMeta={reader.booksMeta}
                readingPlans={reader.readingPlans}
                initialPlanId={viewMode.initialPlanId}
                isLoggedIn={sync.isLoggedIn}
                userName={sync.userName}
                syncStatus={sync.syncStatus}
                onSelectVerse={handleSelectVerseFromOtherTab}
                onTogglePlanDay={reader.togglePlanDay}
                onRemoveBookmark={(bookId, chapter, verse) =>
                  reader.toggleBookmark(bookId, chapter, verse)
                }
                onRemoveHighlight={(bookId, chapter, verse) =>
                  reader.setHighlight(null, bookId, chapter, verse)
                }
                onRemoveNote={(bookId, chapter, verse) =>
                  reader.deleteNote(bookId, chapter, verse)
                }
                onResetAll={async () => {
                  const ok = await sync.resetAllData();
                  showToast(
                    ok
                      ? '보관함 데이터를 초기화했습니다.'
                      : '로컬 초기화는 완료되었으나 서버 동기화에 실패했습니다.'
                  );
                  return ok;
                }}
              />
            )}

            {(activeTab === 'howto' || activeTab === 'faq') && (
              <GuideFaqTab mode={activeTab} />
            )}
          </main>

          <div className="mt-4 shrink-0">
            <BannerSlot slotKey="bible_bottom_banner" />
          </div>

          {/* 하단 도킹 푸터 & E-E-A-T 법적 링크 */}
          <footer className="mt-3 pt-3 border-t border-[#EBE6DD] flex flex-col sm:flex-row items-center justify-between gap-2 text-[10.5px] font-medium text-[#6C655B] shrink-0">
            <p>© 2026 VeraNex. All rights reserved. · Vera Bible</p>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setLegalDoc('about')}
                className="hover:text-[#2D2A26] cursor-pointer"
              >
                소개
              </button>
              <button
                type="button"
                onClick={() => setLegalDoc('privacy')}
                className="hover:text-[#2D2A26] cursor-pointer"
              >
                개인정보처리방침
              </button>
              <button
                type="button"
                onClick={() => setLegalDoc('terms')}
                className="hover:text-[#2D2A26] cursor-pointer"
              >
                이용약관
              </button>
              <button
                type="button"
                onClick={() => setLegalDoc('contact')}
                className="hover:text-[#2D2A26] cursor-pointer"
              >
                문의
              </button>
            </div>
          </footer>
        </div>
      </div>

      <ImmersiveSwipeView
        open={immersiveOpen}
        state={sync.state}
        currentBookMeta={reader.currentBookMeta}
        currentVerseEntry={reader.currentVerseEntry}
        currentChapterVerseCount={reader.currentChapterVerseCount}
        prevVersePreview={reader.prevVersePreview}
        nextVersePreview={reader.nextVersePreview}
        canStepPrev={reader.canStepPrev}
        canStepNext={reader.canStepNext}
        surroundingVerses={reader.surroundingVerses}
        relatedTopicVerses={reader.relatedTopicVerses}
        isLoading={reader.isLoadingMeta || reader.isLoadingBook}
        activeSheet={immersiveSheet}
        onChangeSheet={setImmersiveSheet}
        toastMsg={toastMsg}
        onBoundaryToast={handleBoundaryToast}
        onOpenBrowseModal={handleOpenBrowseModal}
        onGoToVerse={(bookId, chapter, verse) =>
          reader.goToVerse(bookId, chapter, verse, 'feed')
        }
        onStepVerse={reader.stepVerse}
        onChangeTranslation={reader.setTranslation}
        onCyclePaperTheme={reader.setPaperTheme}
        onCycleFontSize={reader.setFontSize}
        onToggleBookmark={() => reader.toggleBookmark()}
        onSetHighlight={(color) => reader.setHighlight(color)}
        onSaveNote={(text) => reader.saveNote(text)}
        onDeleteNote={() => reader.deleteNote()}
        ttsStatus={reader.ttsStatus}
        ttsLang={reader.ttsLang}
        onSpeakVerse={reader.speakVerse}
        onTogglePauseTts={reader.togglePauseTts}
        onStopTts={reader.stopTts}
        onOpenAiCommentary={handleOpenAiCommentary}
        onClose={() => {
          setImmersiveSheet(null);
          setImmersiveOpen(false);
        }}
      />

      <BookSearchModal
        open={searchModalOpen}
        initialTab={searchModalTab}
        initialQuery={searchInitialQuery}
        currentBookId={pos.bookId}
        currentChapter={pos.chapter}
        booksMeta={reader.booksMeta}
        onSelectVerse={(bookId, chapter, verse) => {
          reader.goToVerse(bookId, chapter, verse, 'feed');
          setActiveTab('feed');
        }}
        onClose={() => setSearchModalOpen(false)}
      />

      <AiCommentaryModal
        open={aiModalOpen}
        krRef={`${krBookName} ${pos.chapter}장 ${pos.verse}절`}
        enRef={`${enBookName} ${pos.chapter}:${pos.verse}`}
        krText={reader.currentVerseEntry?.kr ?? ''}
        loading={reader.commentaryLoading}
        error={reader.commentaryError}
        data={reader.commentaryData}
        onRetry={() => void reader.fetchCommentary()}
        onClose={() => setAiModalOpen(false)}
      />

      <LegalModal docType={legalDoc} onClose={() => setLegalDoc(null)} />
    </ErrorBoundary>
  );
}
