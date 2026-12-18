import { useState } from 'react';
import { AlarmClock } from 'lucide-react';

export default function AppHeader() {
  const [logoError, setLogoError] = useState<boolean>(false);

  return (
    <header className="w-full shrink-0 mb-2.5">
      <div className="flex items-center justify-between px-3 py-2 bg-white rounded-2xl border border-[#EBE6DD] shadow-2xs">
        <a
          href="https://veranex.app"
          target="_top"
          rel="noopener noreferrer"
          className="flex items-center gap-2 hover:opacity-85 transition-opacity group"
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

        <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-[#FAF8F5] border border-[#EBE6DD]">
          <AlarmClock className="w-3.5 h-3.5 text-indigo-600" />
          <span className="text-[11px] font-black text-[#2D2A26]">베라 알람</span>
        </div>
      </div>
    </header>
  );
}
