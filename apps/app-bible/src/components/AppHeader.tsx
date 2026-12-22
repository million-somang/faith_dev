import { useState } from 'react';
import {
  BookOpen,
  Bookmark,
  Compass,
  FileQuestion,
  HelpCircle,
  Maximize2,
  Minimize2,
  Share2,
} from 'lucide-react';
import type { BibleMainTab } from '../types/bible';

interface AppHeaderProps {
  readonly activeTab: BibleMainTab;
  readonly isFullscreen: boolean;
  readonly onChangeTab: (tab: BibleMainTab) => void;
  readonly onToggleFullscreen: () => void;
  readonly onShare: () => void;
}

const NAV_TABS: ReadonlyArray<{
  readonly key: BibleMainTab;
  readonly label: string;
  readonly icon: typeof BookOpen;
}> = [
  { key: 'feed', label: '성경 피드', icon: BookOpen },
  { key: 'discover', label: '탐색', icon: Compass },
  { key: 'archive', label: '내 보관함', icon: Bookmark },
  { key: 'howto', label: '사용방법', icon: FileQuestion },
  { key: 'faq', label: 'FAQ', icon: HelpCircle },
];

export default function AppHeader({
  activeTab,
  isFullscreen,
  onChangeTab,
  onToggleFullscreen,
  onShare,
}: AppHeaderProps) {
  const [logoError, setLogoError] = useState<boolean>(false);

  return (
    <header className="sticky top-0 z-30 w-full bg-white/95 backdrop-blur-md border-b border-[#EBE6DD] px-3 pt-2.5 pb-2 rounded-t-xl shrink-0 mb-2">
      {/* 1열: 공식 VERANEX 엠블럼 + PORTAL HOME / 우측 베라 바이블 배지 + 공유 + 전체화면 */}
      <div className="flex items-center justify-between gap-2 mb-2">
        <a
          href="https://veranex.app"
          target="_top"
          rel="noopener noreferrer"
          className="flex items-center gap-2 min-w-0 hover:opacity-85 transition-opacity group shrink-0"
          title="VeraNex 포털 홈으로 이동"
        >
          <div className="w-7 h-7 rounded-md border border-[#EBE6DD] bg-[#FAF8F5] flex items-center justify-center shrink-0 overflow-hidden">
            {!logoError ? (
              <img
                src="https://veranex.app/logo-192.png"
                alt="VeraNex Logo"
                className="w-full h-full object-contain"
                onError={() => setLogoError(true)}
              />
            ) : (
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <rect x="2.5" y="2.5" width="19" height="19" rx="3" stroke="#EBE6DD" strokeWidth="1.2" />
                <path d="M5 6L12 18L19 6" stroke="#4F46E5" strokeWidth="2.2" strokeLinecap="square" />
                <path d="M9.5 6L12 10.5L14.5 6" stroke="#2D2A26" strokeWidth="1.8" strokeLinecap="square" />
              </svg>
            )}
          </div>
          <div className="flex flex-col leading-none text-left">
            <span className="text-[13px] font-extrabold tracking-tight group-hover:text-indigo-600 transition-colors">
              <span className="text-[#2D2A26]">V</span>
              <span className="text-indigo-600">ERANEX</span>
            </span>
            <span className="text-[8.5px] font-semibold tracking-widest text-[#6C655B] mt-0.5">
              PORTAL HOME
            </span>
          </div>
        </a>

        <div className="flex items-center gap-1.5 shrink-0">
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-[#EBE6DD] bg-[#FAF8F5]">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"
                stroke="#2D2A26"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
              <path
                d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"
                stroke="#2D2A26"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
              <path d="M12 7v6" stroke="#4F46E5" strokeWidth="1.8" strokeLinecap="round" />
              <path d="M9.5 9.5h5" stroke="#4F46E5" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
            <span className="text-[12px] font-bold text-[#2D2A26] tracking-tight">베라 바이블</span>
          </div>

          <button
            type="button"
            onClick={onShare}
            aria-label="베라 바이블 공유하기"
            className="flex items-center gap-1 px-2.5 py-1 rounded-md border border-[#EBE6DD] bg-white text-[11px] font-semibold text-[#6C655B] hover:border-indigo-600 hover:text-indigo-600 transition-colors cursor-pointer touch-manipulation"
          >
            <Share2 className="w-3 h-3" />
            <span>공유</span>
          </button>

          <button
            type="button"
            onClick={onToggleFullscreen}
            aria-label={isFullscreen ? '창 모드로 복귀' : '전체화면으로 보기'}
            title={isFullscreen ? '창 모드로 복귀' : '전체화면으로 보기'}
            className="flex items-center justify-center w-7 h-7 rounded-md border border-[#EBE6DD] bg-white text-[#6C655B] hover:border-indigo-600 hover:text-indigo-600 transition-colors cursor-pointer touch-manipulation shrink-0"
          >
            {isFullscreen ? (
              <Minimize2 className="w-3.5 h-3.5" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5" />
            )}
          </button>
        </div>
      </div>

      {/* 2열: 5단 컴팩트 알약 네비게이션 (성경 피드 / 탐색 / 내 보관함 / 사용방법 / FAQ) */}
      <nav
        aria-label="베라 바이블 메뉴"
        className="grid grid-cols-5 gap-1 p-0.5 rounded-lg bg-[#FAF8F5] border border-[#EBE6DD]"
      >
        {NAV_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => onChangeTab(tab.key)}
              aria-current={active ? 'page' : undefined}
              className={`py-1 px-1 rounded-md text-[11px] flex items-center justify-center gap-1 transition-all cursor-pointer touch-manipulation whitespace-nowrap ${
                active
                  ? 'bg-white border border-[#EBE6DD] font-bold text-indigo-600 shadow-2xs'
                  : 'font-medium text-[#6C655B] hover:text-[#2D2A26] border border-transparent'
              }`}
            >
              <Icon className="w-3 h-3 shrink-0 hidden sm:inline" />
              <span className="truncate">{tab.label}</span>
            </button>
          );
        })}
      </nav>
    </header>
  );
}
