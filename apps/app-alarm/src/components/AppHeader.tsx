import { useState } from 'react';
import { AlarmClock, BookOpen, HelpCircle, Maximize2, Minimize2, Share2 } from 'lucide-react';

export type HeaderSectionTab = 'app' | 'howto' | 'faq';

interface AppHeaderProps {
  readonly activeSection: HeaderSectionTab;
  readonly isFullscreen: boolean;
  readonly onChangeSection: (section: HeaderSectionTab) => void;
  readonly onToggleFullscreen: () => void;
  readonly onShare: () => void;
}

export default function AppHeader({
  activeSection,
  isFullscreen,
  onChangeSection,
  onToggleFullscreen,
  onShare,
}: AppHeaderProps) {
  const [logoError, setLogoError] = useState<boolean>(false);

  return (
    <header className="sticky top-0 z-30 w-full bg-white/95 backdrop-blur-md rounded-2xl border border-[#EBE6DD] px-2.5 py-2 shadow-2xs shrink-0 mb-2">
      {/* 1열: 공식 VeraNex 홈 링크 + 우측 베라 알람 대표 아이콘 + 공유 */}
      <div className="flex items-center justify-between gap-2 mb-2">
        <a
          href="https://veranex.app"
          target="_top"
          rel="noopener noreferrer"
          className="flex items-center gap-2 hover:opacity-85 transition-opacity group shrink-0"
          title="VeraNex 포털 홈으로 이동"
        >
          {!logoError ? (
            <img
              src="https://veranex.app/logo-192.png"
              alt="VeraNex Logo"
              className="w-7 h-7 rounded-lg object-contain"
              onError={() => setLogoError(true)}
            />
          ) : (
            <span className="w-7 h-7 rounded-lg bg-indigo-600 text-white flex items-center justify-center font-black text-xs">
              V
            </span>
          )}
          <div className="flex flex-col text-left">
            <span className="font-black text-xs sm:text-sm tracking-wider text-[#2D2A26] leading-none group-hover:text-indigo-600 transition-colors">
              V<span className="text-indigo-600">ERANEX</span>
            </span>
            <span className="text-[8px] font-bold text-[#8E867B] leading-tight">
              PORTAL HOME
            </span>
          </div>
        </a>

        <div className="flex items-center gap-2 min-w-0">
          <div className="flex items-center gap-1.5 min-w-0">
            <div className="text-right hidden xs:block sm:block">
              <div className="text-[11px] font-black text-[#2D2A26] leading-tight">
                베라 알람
              </div>
              <div className="text-[9px] font-bold text-indigo-600 leading-none">
                스마트 시간 관리
              </div>
            </div>
            <div className="w-7 h-7 rounded-xl bg-gradient-to-tr from-indigo-600 to-blue-500 text-white flex items-center justify-center shadow-xs shrink-0">
              <AlarmClock className="w-3.5 h-3.5" />
            </div>
          </div>

          <button
            type="button"
            onClick={onToggleFullscreen}
            aria-label={isFullscreen ? '전체화면 종료' : '전체화면으로 보기'}
            className="h-7 px-2 rounded-lg bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-[11px] font-black text-indigo-700 flex items-center gap-1 cursor-pointer touch-manipulation shrink-0"
          >
            {isFullscreen ? (
              <Minimize2 className="w-3 h-3" />
            ) : (
              <Maximize2 className="w-3 h-3" />
            )}
            <span>{isFullscreen ? '창 복귀' : '전체화면'}</span>
          </button>

          <button
            type="button"
            onClick={onShare}
            aria-label="베라 알람 공유하기"
            className="h-7 px-2 rounded-lg bg-[#FAF8F5] hover:bg-indigo-50 border border-[#EBE6DD] text-[11px] font-bold text-[#2D2A26] flex items-center gap-1 cursor-pointer touch-manipulation shrink-0"
          >
            <Share2 className="w-3 h-3 text-indigo-600" />
            <span>공유</span>
          </button>
        </div>
      </div>

      {/* 2열: 표준 3단 알약 네비게이션 (베라 알람 / 사용방법 / FAQ) */}
      <nav aria-label="베라 알람 섹션" className="flex bg-[#F5F2EB] p-1 rounded-xl gap-1 text-[11px] font-black">
        <button
          type="button"
          onClick={() => onChangeSection('app')}
          className={`flex-1 py-1.5 px-1 rounded-lg text-center transition-all cursor-pointer flex items-center justify-center gap-1 ${
            activeSection === 'app'
              ? 'bg-white text-indigo-700 shadow-xs'
              : 'text-[#7A7369] hover:text-[#2D2A26]'
          }`}
        >
          <AlarmClock className="w-3.5 h-3.5" />
          <span>베라 알람</span>
        </button>
        <button
          type="button"
          onClick={() => onChangeSection('howto')}
          className={`flex-1 py-1.5 px-1 rounded-lg text-center transition-all cursor-pointer flex items-center justify-center gap-1 ${
            activeSection === 'howto'
              ? 'bg-white text-indigo-700 shadow-xs'
              : 'text-[#7A7369] hover:text-[#2D2A26]'
          }`}
        >
          <BookOpen className="w-3.5 h-3.5" />
          <span>사용방법</span>
        </button>
        <button
          type="button"
          onClick={() => onChangeSection('faq')}
          className={`flex-1 py-1.5 px-1 rounded-lg text-center transition-all cursor-pointer flex items-center justify-center gap-1 ${
            activeSection === 'faq'
              ? 'bg-white text-indigo-700 shadow-xs'
              : 'text-[#7A7369] hover:text-[#2D2A26]'
          }`}
        >
          <HelpCircle className="w-3.5 h-3.5" />
          <span>FAQ</span>
        </button>
      </nav>
    </header>
  );
}
