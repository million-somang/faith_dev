import { useState } from 'react';

interface HeaderProps {
  readonly modeLabel?: string;
}

/**
 * VeraNex 공식 헤더 규격 준수
 * - 좌측: 공식 logo-192.png + VERANEX + PORTAL HOME (https://veranex.app, target="_top")
 * - 우측: 베라 셔틀 배지
 * - 상단 헤더 내 음소거(소리끄기) 및 도움말(i/?) 아이콘 영구 배제 (miniapp.md Golden Rule 12)
 */
export function Header({ modeLabel = '배차 퍼즐' }: HeaderProps) {
  const [logoError, setLogoError] = useState<boolean>(false);

  return (
    <header className="w-full max-w-[450px] md:max-w-3xl lg:max-w-5xl mx-auto mb-2 shrink-0 select-none">
      <div className="flex items-center justify-between px-2.5 py-2 sm:px-3 sm:py-2.5 bg-white rounded-2xl border border-[#EBE6DD] shadow-2xs">
        <a
          href="https://veranex.app"
          target="_top"
          rel="noopener noreferrer"
          className="flex items-center gap-2 px-2 py-1 rounded-xl bg-[#F7F4EE] hover:bg-[#EFEAE1] border border-[#E5DDD0] transition-colors group"
          title="VeraNex 포털 홈으로 이동"
        >
          {!logoError ? (
            <img
              src="https://veranex.app/logo-192.png"
              alt="VeraNex 공식 로고"
              className="w-6 h-6 rounded-md object-contain"
              onError={() => setLogoError(true)}
            />
          ) : (
            <span className="w-6 h-6 rounded-md bg-indigo-600 text-white text-xs font-black flex items-center justify-center">
              V
            </span>
          )}
          <div className="flex flex-col text-left">
            <span className="font-black text-xs sm:text-sm tracking-wider text-[#2D2A26] leading-none group-hover:text-indigo-600 transition-colors">
              V<span className="text-indigo-600">ERANEX</span>
            </span>
            <span className="text-[8px] font-bold text-[#7A756D] leading-tight">
              PORTAL HOME
            </span>
          </div>
        </a>

        <div className="flex items-center gap-1.5">
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-[#F7F4EE] border border-[#EBE6DD]">
            <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" aria-hidden="true">
              <rect x="2" y="5" width="20" height="14" rx="5" fill="#0891B2" />
              <rect x="14" y="7" width="5" height="10" rx="2" fill="#CFFAFE" />
              <circle cx="8.5" cy="12" r="2.2" fill="#FFFFFF" />
            </svg>
            <span className="text-xs sm:text-sm font-black text-[#2D2A26] tracking-tight">
              베라 셔틀
            </span>
            <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded-md bg-cyan-700 text-white">
              {modeLabel}
            </span>
          </div>
        </div>
      </div>
    </header>
  );
}
