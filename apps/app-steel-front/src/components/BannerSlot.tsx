import { useEffect, useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { sanitizeHref, sanitizeText } from '../utils/security';

interface MiniappBanner {
  readonly id: number;
  readonly title: string;
  readonly image_url: string;
  readonly link_url?: string | null;
  readonly open_new_tab?: number;
}

interface BannerSlotProps {
  readonly fallbackVariant?: 'splash' | 'inline';
  readonly className?: string;
  readonly label?: string;
}

export function BannerSlot({
  fallbackVariant = 'inline',
  className = '',
  label = 'SPONSORED AD',
}: BannerSlotProps) {
  const [banner, setBanner] = useState<MiniappBanner | null>(null);

  useEffect(() => {
    const controller = new AbortController();

    fetch('/api/banners/miniapp_game_bottom', { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { success?: boolean; banners?: unknown[] } | null) => {
        if (controller.signal.aborted) return;
        if (data?.success && Array.isArray(data.banners) && data.banners.length > 0) {
          const candidate = data.banners[0] as Record<string, unknown>;
          const safeImg = sanitizeHref(candidate.image_url);
          if (safeImg) {
            setBanner({
              id: Number(candidate.id) || 1,
              title: sanitizeText(String(candidate.title ?? 'VeraNex 스폰서 배너'), 80),
              image_url: safeImg,
              link_url: sanitizeHref(candidate.link_url),
              open_new_tab: Number(candidate.open_new_tab) ? 1 : 0,
            });
          }
        }
      })
      .catch(() => {
        // Ignore network/abort errors cleanly
      });

    return () => {
      controller.abort();
    };
  }, []);

  if (!banner) {
    if (fallbackVariant === 'splash') {
      return (
        <aside
          aria-label={label}
          className={`w-full min-h-[54px] bg-[#F2EDE4] border border-[#E5DDD0] rounded-2xl px-3 py-2 flex items-center justify-between gap-2.5 shadow-2xs select-none ${className}`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-[9px] font-black tracking-wider uppercase px-1.5 py-0.5 rounded bg-white text-indigo-700 border border-indigo-200 shrink-0">
              {label}
            </span>
            <span className="text-[11px] font-bold text-[#2D2A26] truncate">
              VeraNex 게임센터에서 무설치 전략 디펜스와 퍼즐을 무료로 즐겨보세요
            </span>
          </div>
          <a
            href="https://veranex.app/game"
            target="_top"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-0.5 text-[10px] font-black text-indigo-700 bg-white hover:bg-indigo-50 border border-indigo-200 px-2 py-1 rounded-lg shrink-0 transition-colors"
          >
            <span>둘러보기</span>
            <ArrowUpRight className="w-3 h-3" />
          </a>
        </aside>
      );
    }
    return null;
  }

  const safeLink = sanitizeHref(banner.link_url);
  const safeImage = sanitizeHref(banner.image_url);
  if (!safeImage) return null;

  return (
    <aside
      aria-label={label}
      className={`w-full min-h-[54px] bg-[#F7F4EE] border border-[#EBE6DD] rounded-2xl flex flex-col items-center justify-center px-3 py-1.5 overflow-clip select-none ${className}`}
    >
      <span className="text-[9px] uppercase font-bold tracking-widest text-[#7A756D] mb-1">
        {label}
      </span>
      {safeLink ? (
        <a
          href={safeLink}
          target={banner.open_new_tab ? '_blank' : '_top'}
          rel="noopener noreferrer"
          className="block max-w-full"
        >
          <img
            src={safeImage}
            alt={banner.title}
            className="max-w-full h-auto max-h-14 object-contain rounded-lg"
          />
        </a>
      ) : (
        <img
          src={safeImage}
          alt={banner.title}
          className="max-w-full h-auto max-h-14 object-contain rounded-lg"
        />
      )}
    </aside>
  );
}
