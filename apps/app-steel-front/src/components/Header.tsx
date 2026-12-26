import { useCallback, useEffect, useState } from 'react';
import { Check, Maximize2, Minimize2, Share2, Shield } from 'lucide-react';
import { STEEL_FRONT_I18N, applyMiniAppLocaleHtml, resolveMiniAppLocale } from '../i18n';

interface HeaderProps {
  readonly modeLabel?: string;
}

/**
 * VeraNex 공식 헤더 규격 준수
 * - 좌측: logo-192.png + VERANEX + PORTAL HOME (https://veranex.app, target="_top")
 * - 우측: 베라 디펜스 배지 + 공유 버튼 + 전체화면 토글 버튼
 * - 상단 헤더 내 음소거(소리끄기) 및 도움말(i/?) 아이콘 영구 배제
 */
export function Header({ modeLabel }: HeaderProps) {
  const locale = resolveMiniAppLocale();
  const t = STEEL_FRONT_I18N[locale];
  const resolvedMode = modeLabel ?? t.modeDefault;
  const [logoError, setLogoError] = useState<boolean>(false);
  const [copied, setCopied] = useState<boolean>(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);

  useEffect(() => {
    applyMiniAppLocaleHtml(locale, t.pageTitle);
  }, [locale, t.pageTitle]);

  useEffect(() => {
    const handleFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFsChange);
    };
  }, []);

  const handleShare = useCallback(async () => {
    const shareUrl = 'https://veranex.app/game/steel-front';
    const shareData = {
      title: t.shareTitle,
      text: t.shareText,
      url: shareUrl,
    };

    try {
      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        await navigator.share(shareData);
        return;
      }
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(shareUrl);
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1800);
      }
    } catch {
      // User cancelled share or clipboard blocked
    }
  }, []);

  const handleToggleFullscreen = useCallback(async () => {
    if (typeof document === 'undefined') return;
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Fullscreen API unavailable in restricted iframe
    }
  }, []);

  return (
    <header className="w-full max-w-[450px] md:max-w-3xl lg:max-w-5xl mx-auto mb-1.5 shrink-0 select-none">
      <div className="flex items-center justify-between px-2 py-1.5 sm:px-3 sm:py-2 bg-white rounded-2xl border border-[#EBE6DD] shadow-2xs">
        <a
          href={t.portalUrl}
          target="_top"
          rel="noopener noreferrer"
          className="flex items-center gap-1.5 px-2 py-1 rounded-xl bg-[#F7F4EE] hover:bg-[#EFEAE1] border border-[#E5DDD0] transition-colors group"
          title="VERA"
        >
          {!logoError ? (
            <img
              src="https://veranex.app/logo-192.png"
              alt="VeraNex 공식 로고"
              className="w-5 h-5 sm:w-6 sm:h-6 rounded-md object-contain"
              onError={() => setLogoError(true)}
            />
          ) : (
            <span className="w-5 h-5 sm:w-6 sm:h-6 rounded-md bg-indigo-600 text-white text-xs font-black flex items-center justify-center">
              V
            </span>
          )}
          <div className="flex flex-col text-left">
            <span className="font-black text-[11px] sm:text-sm tracking-wider text-[#2D2A26] leading-none group-hover:text-indigo-600 transition-colors">
              V<span className="text-indigo-600">ERANEX</span>
            </span>
            <span className="text-[8px] font-bold text-[#7A756D] leading-tight">
              PORTAL HOME
            </span>
          </div>
        </a>

        <div className="flex items-center gap-1 sm:gap-1.5">
          <div className="flex items-center gap-1 px-2 py-1 rounded-xl bg-[#F7F4EE] border border-[#EBE6DD]">
            <Shield className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
            <span className="text-[11px] sm:text-xs font-black text-[#2D2A26] tracking-tight">
              {t.brandTitle}
            </span>
            <span className="hidden xs:inline-block sm:inline-block text-[10px] font-extrabold px-1.5 py-0.5 rounded-md bg-indigo-600 text-white">
              {resolvedMode}
            </span>
          </div>

          <button
            type="button"
            onClick={() => {
              void handleShare();
            }}
            aria-label={t.shareBtn}
            title={t.shareBtn}
            className="w-8 h-8 rounded-xl bg-[#F7F4EE] hover:bg-[#EFEAE1] border border-[#E5DDD0] flex items-center justify-center text-[#2D2A26] transition-colors cursor-pointer active:scale-95"
          >
            {copied ? (
              <Check className="w-3.5 h-3.5 text-emerald-600" />
            ) : (
              <Share2 className="w-3.5 h-3.5" />
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              void handleToggleFullscreen();
            }}
            aria-label={isFullscreen ? t.fullscreenExit : t.fullscreenEnter}
            title={isFullscreen ? t.fullscreenExit : t.fullscreenEnter}
            className="w-8 h-8 rounded-xl bg-[#F7F4EE] hover:bg-[#EFEAE1] border border-[#E5DDD0] flex items-center justify-center text-[#2D2A26] transition-colors cursor-pointer active:scale-95"
          >
            {isFullscreen ? (
              <Minimize2 className="w-3.5 h-3.5" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5" />
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
