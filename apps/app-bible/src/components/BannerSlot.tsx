interface BannerSlotProps {
  readonly slotKey: string;
  readonly label?: string;
}

export default function BannerSlot({ slotKey, label = 'SPONSORED AD' }: BannerSlotProps) {
  return (
    <aside
      aria-label={label}
      data-ad-slot={slotKey}
      className="bg-[#F7F4EE] border border-[#EBE6DD] rounded-xl p-3 flex items-center justify-between gap-2.5 min-h-[60px] shrink-0"
    >
      <div className="flex items-center gap-2 min-w-0">
        <span className="text-[9px] font-bold tracking-wider text-indigo-700 bg-white border border-indigo-200 px-1.5 py-0.5 rounded shrink-0">
          {label}
        </span>
        <span className="text-[11px] font-semibold text-[#2D2A26] truncate">
          VeraNex 유용한 앱 허브에서 알람·투두·금융도구도 함께 이용해 보세요
        </span>
      </div>
      <a
        href="https://veranex.app/lifestyle"
        target="_top"
        rel="noopener noreferrer"
        className="text-[10px] font-bold text-indigo-700 bg-white hover:bg-indigo-50 border border-indigo-200 px-2.5 py-1 rounded-lg shrink-0 transition-colors"
      >
        더보기 →
      </a>
    </aside>
  );
}
