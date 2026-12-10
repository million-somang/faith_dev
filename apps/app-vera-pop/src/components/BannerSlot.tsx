import { useEffect, useState } from 'react';

interface BannerSlotProps {
    slotKey?: string;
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

export default function BannerSlot({ className = '' }: BannerSlotProps) {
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
            className={`w-full min-h-[52px] bg-white border border-slate-200 rounded-xl flex flex-col items-center justify-center px-3 py-1.5 overflow-hidden ${className}`}
        >
            <span className="text-[9px] font-bold uppercase tracking-widest text-slate-400 mb-1">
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
}
