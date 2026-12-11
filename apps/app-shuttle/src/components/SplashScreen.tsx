import { useEffect, useRef, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { BannerSlot } from './BannerSlot';

interface SplashScreenProps {
  readonly onFinish: () => void;
}

export function SplashScreen({ onFinish }: SplashScreenProps) {
  const [progress, setProgress] = useState<number>(1);
  const [logoError, setLogoError] = useState<boolean>(false);
  const onFinishRef = useRef<() => void>(onFinish);
  onFinishRef.current = onFinish;

  useEffect(() => {
    if (
      typeof window !== 'undefined' &&
      new URLSearchParams(window.location.search).get('nosplash') === 'true'
    ) {
      onFinishRef.current();
      return;
    }

    const durationMs = 4000;
    const startTime = performance.now();
    let finishTimer: number | null = null;

    const timer = window.setInterval(() => {
      const elapsed = performance.now() - startTime;
      const pct = Math.min(100, Math.max(1, Math.floor((elapsed / durationMs) * 100)));
      setProgress(pct);

      if (elapsed >= durationMs) {
        window.clearInterval(timer);
        setProgress(100);
        finishTimer = window.setTimeout(() => {
          onFinishRef.current();
        }, 100);
      }
    }, 35);

    return () => {
      window.clearInterval(timer);
      if (finishTimer !== null) {
        window.clearTimeout(finishTimer);
      }
    };
  }, []);

  return (
    <div
      role="status"
      aria-label="로딩 화면"
      data-testid="splash-screen"
      className="loading-screen fixed inset-0 z-50 bg-[#FAF8F5] text-[#2D2A26] flex flex-col justify-between items-center p-4 sm:p-6 select-none overflow-hidden"
    >
      {/* 상단 VeraNex 공식 브랜드 바 */}
      <div className="w-full max-w-sm flex items-center justify-between pt-1 shrink-0">
        <div className="flex items-center gap-2">
          {!logoError ? (
            <img
              src="https://veranex.app/logo-192.png"
              alt="VeraNex 공식 로고"
              className="w-6 h-6 rounded-lg object-contain shadow-2xs"
              onError={() => setLogoError(true)}
            />
          ) : (
            <span className="w-6 h-6 rounded-lg bg-indigo-600 text-white text-xs font-black flex items-center justify-center">
              V
            </span>
          )}
          <span className="text-xs font-black text-[#2D2A26] tracking-wide">
            V<span className="text-indigo-600">ERANEX</span>
          </span>
        </div>
        <div className="flex items-center gap-1 text-[10px] text-[#7A756D] font-bold bg-[#F7F4EE] px-2.5 py-0.5 rounded-full border border-[#EBE6DD]">
          <ShieldCheck className="w-3 h-3 text-emerald-600" />
          <span>솔버 무결성 검증 엔진</span>
        </div>
      </div>

      {/* 중앙 베라 셔틀 오리지널 포드 엠블럼 & 1~100% 실시간 프로그레스 */}
      <div className="w-full max-w-sm flex flex-col items-center text-center my-auto shrink-0">
        <div className="relative mb-5">
          <div className="w-28 h-28 rounded-3xl bg-white border-2 border-[#EBE6DD] shadow-md flex items-center justify-center p-3 relative overflow-hidden">
            <div className="absolute inset-0 bg-gradient-to-br from-[#FAF8F5] via-white to-[#F2EDE4] pointer-events-none" />
            <svg
              viewBox="0 0 96 96"
              className="w-20 h-20 relative z-10 animate-soft-pulse"
              aria-hidden="true"
            >
              {/* 웜 베이지 셔틀 광장 타일 */}
              <rect x="8" y="10" width="80" height="76" rx="16" fill="#EAE4D8" stroke="#D9D1C3" strokeWidth="2" />
              <line x1="8" y1="48" x2="88" y2="48" stroke="#FAF8F5" strokeWidth="2" strokeDasharray="5 4" />
              {/* 스카이 시안 자율주행 셔틀 포드 */}
              <rect x="16" y="18" width="38" height="24" rx="8" fill="#0891B2" stroke="#0E7490" strokeWidth="2" />
              <rect x="44" y="21" width="7" height="18" rx="3" fill="#CFFAFE" />
              <circle cx="29" cy="30" r="4.5" fill="#FFFFFF" />
              {/* 로열 퍼플 미니 포드 */}
              <rect x="52" y="54" width="26" height="22" rx="7" fill="#7C3AED" stroke="#5B21B6" strokeWidth="2" />
              <polygon points="65,59 71,65 65,71 59,65" fill="#FFFFFF" />
              {/* 에코 에메랄드 배차 화살표 */}
              <path d="M22 65h18m0 0-5-5m5 5-5 5" stroke="#059669" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" fill="none" />
            </svg>
          </div>
          <div className="absolute -bottom-2 -right-2 px-2.5 py-0.5 rounded-lg bg-amber-100 text-amber-900 font-black text-[10px] shadow-xs border border-amber-300">
            VERA SHUTTLE
          </div>
        </div>

        <h1 className="text-2xl font-black text-[#2D2A26] tracking-tight mb-1.5">
          베라 셔틀
        </h1>
        <p className="text-xs text-[#7A756D] font-semibold max-w-xs leading-relaxed mb-6">
          4.0 슬롯 정류장에 자율주행 포드를 전략 배차하고<br />
          리무진 · 마이크로 카 · 미스터리 승객을 완주하세요
        </p>

        {/* 1% -> 100% 실시간 프로그레스 바 */}
        <div className="w-full bg-white p-3.5 rounded-2xl border border-[#EBE6DD] shadow-xs">
          <div className="flex items-center justify-between text-xs font-bold text-[#7A756D] mb-2 px-0.5">
            <span>배차 광장 &amp; 퍼즐 엔진 동기화 중...</span>
            <span className="text-indigo-700 font-mono font-black" data-testid="splash-progress">
              {progress}%
            </span>
          </div>
          <div className="w-full h-3 bg-[#EFEAE1] rounded-full overflow-hidden p-0.5">
            <div
              className="h-full bg-gradient-to-r from-cyan-600 via-indigo-600 to-violet-600 rounded-full transition-all duration-75"
              style={{ width: `${progress}%` }}
            />
          </div>
          <div className="flex justify-between items-center text-[10px] text-[#8A847A] mt-2 px-0.5 font-medium">
            <span>2D Top-Down HTML5 Canvas</span>
            <span>Web Audio Ready</span>
          </div>
        </div>
      </div>

      {/* 하단 고정 SPONSORED AD 슬롯 (850px 뷰포트 내 완전 노출) */}
      <div className="w-full max-w-sm pt-2 shrink-0">
        <BannerSlot fallbackVariant="splash" label="SPONSORED AD" />
      </div>
    </div>
  );
}
