import { useState } from 'react';
import { Maximize2, Minimize2, Share2 } from 'lucide-react';
import { ALARM_I18N, type AppLocale } from '../i18n';

export type HeaderSectionTab = 'app' | 'howto' | 'faq';

interface AppHeaderProps {
  readonly activeSection: HeaderSectionTab;
  readonly isFullscreen: boolean;
  readonly onChangeSection: (section: HeaderSectionTab) => void;
  readonly onToggleFullscreen: () => void;
  readonly onShare: () => void;
  readonly locale?: AppLocale;
}

export default function AppHeader({
  activeSection,
  isFullscreen,
  onChangeSection,
  onToggleFullscreen,
  onShare,
  locale = 'ko',
}: AppHeaderProps) {
  const t = ALARM_I18N[locale];
  const [logoError, setLogoError] = useState<boolean>(false);

  return (
    <header className="sticky top-0 z-30 w-full bg-white/95 backdrop-blur-md border-b border-[#EBE6DD] px-3 pt-2.5 pb-2 rounded-t-xl shrink-0 mb-2">
      {/* 1열: 공식 VERANEX 엠블럼 + PORTAL HOME / 우측 베라 알람 크로노 배지 + 공유 */}
      <div className="flex items-center justify-between gap-2 mb-2">
        <a
          href={t.portalLink}
          target="_top"
          rel="noopener noreferrer"
          className="flex items-center gap-2 min-w-0 hover:opacity-85 transition-opacity group shrink-0"
          title="VERA"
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
              <circle cx="12" cy="12" r="9" stroke="#2D2A26" strokeWidth="1.8" />
              <circle cx="12" cy="12" r="6" stroke="#EBE6DD" strokeWidth="1" />
              <path d="M12 7V12L15.5 14" stroke="#4F46E5" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
            <span className="text-[12px] font-bold text-[#2D2A26] tracking-tight">{t.appName}</span>
          </div>

          <button
            type="button"
            onClick={onShare}
            aria-label={t.share}
            className="flex items-center gap-1 px-2.5 py-1 rounded-md border border-[#EBE6DD] bg-white text-[11px] font-semibold text-[#6C655B] hover:border-indigo-600 hover:text-indigo-600 transition-colors cursor-pointer touch-manipulation"
          >
            <Share2 className="w-3 h-3" />
            <span>{t.share}</span>
          </button>

          <button
            type="button"
            onClick={onToggleFullscreen}
            aria-label={isFullscreen ? t.fullscreenExit : t.fullscreenEnter}
            title={isFullscreen ? t.fullscreenExit : t.fullscreenEnter}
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

      {/* 2열: 정밀 3단 알약 네비게이션 (베라 알람 / 사용방법 / FAQ) */}
      <nav
        aria-label="베라 알람 섹션"
        className="grid grid-cols-3 gap-1 p-0.5 rounded-lg bg-[#FAF8F5] border border-[#EBE6DD]"
      >
        <button
          type="button"
          onClick={() => onChangeSection('app')}
          className={`py-1 rounded-md text-[11.5px] transition-all cursor-pointer ${
            activeSection === 'app'
              ? 'bg-white border border-[#EBE6DD] font-bold text-indigo-600 shadow-2xs'
              : 'font-medium text-[#6C655B] hover:text-[#2D2A26] border border-transparent'
          }`}
        >
          {t.navApp}
        </button>
        <button
          type="button"
          onClick={() => onChangeSection('howto')}
          className={`py-1 rounded-md text-[11.5px] transition-all cursor-pointer ${
            activeSection === 'howto'
              ? 'bg-white border border-[#EBE6DD] font-bold text-indigo-600 shadow-2xs'
              : 'font-medium text-[#6C655B] hover:text-[#2D2A26] border border-transparent'
          }`}
        >
          {t.navHowto}
        </button>
        <button
          type="button"
          onClick={() => onChangeSection('faq')}
          className={`py-1 rounded-md text-[11.5px] transition-all cursor-pointer ${
            activeSection === 'faq'
              ? 'bg-white border border-[#EBE6DD] font-bold text-indigo-600 shadow-2xs'
              : 'font-medium text-[#6C655B] hover:text-[#2D2A26] border border-transparent'
          }`}
        >
          {t.navFaq}
        </button>
      </nav>
    </header>
  );
}
