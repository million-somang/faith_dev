import React, { useEffect, useState } from 'react';

interface BannerSlotProps {
  className?: string;
}

interface MiniappBanner {
  id: number;
  title: string;
  image_url: string;
  link_url?: string | null;
  open_new_tab?: number;
  ad_code?: string | null;
}

export const BannerSlot: React.FC<BannerSlotProps> = ({ className = '' }) => {
  const [banner, setBanner] = useState<MiniappBanner | null>(null);

  useEffect(() => {
    const controller = new AbortController();

    fetch('/api/banners/miniapp_game_bottom', { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (controller.signal.aborted) return;
        if (data?.success && Array.isArray(data.banners) && data.banners.length > 0) {
          setBanner(data.banners[0]);
        }
      })
      .catch(() => {
        // Ignore network/abort failures and hide slot cleanly
      });

    return () => {
      controller.abort();
    };
  }, []);

  if (!banner) return null;

  return (
    <aside
      aria-label="ADVERTISEMENT"
      className={`w-full min-h-[52px] bg-[#F7F4EE] border border-[#EBE6DD] rounded-xl flex flex-col items-center justify-center px-3 py-1.5 overflow-hidden select-none ${className}`}
    >
      <span className="text-[9px] uppercase font-bold tracking-widest text-[#8A847A] mb-1">
        ADVERTISEMENT
      </span>
      {banner.ad_code ? (
        <div
          className="w-full flex justify-center overflow-hidden"
          dangerouslySetInnerHTML={{ __html: banner.ad_code }}
        />
      ) : banner.link_url ? (
        <a
          href={banner.link_url}
          target={banner.open_new_tab ? '_blank' : undefined}
          rel="noopener noreferrer"
          className="block max-w-full"
        >
          <img
            src={banner.image_url}
            alt={banner.title}
            className="max-w-full h-auto rounded-lg"
          />
        </a>
      ) : (
        <img
          src={banner.image_url}
          alt={banner.title}
          className="max-w-full h-auto rounded-lg"
        />
      )}
    </aside>
  );
};
