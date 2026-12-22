import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { SvgProgressBar, SvgRingProgress } from './SvgProgressBar';

interface SplashScreenProps {
  readonly onFinish: () => void;
}

export default function SplashScreen({ onFinish }: SplashScreenProps) {
  const [progress, setProgress] = useState<number>(1);
  const [logoError, setLogoError] = useState<boolean>(false);
  const onFinishRef = useRef<() => void>(onFinish);
  onFinishRef.current = onFinish;

  useEffect(() => {
    const startTime = Date.now();
    const duration = 4000;
    let finishTimer: ReturnType<typeof setTimeout> | null = null;
    let finished = false;

    const complete = () => {
      if (finished) return;
      finished = true;
      clearInterval(timer);
      if (finishTimer) {
        clearTimeout(finishTimer);
        finishTimer = null;
      }
      clearTimeout(failsafeTimer);
      setProgress(100);
      onFinishRef.current();
    };

    const timer = setInterval(() => {
      const elapsed = Date.now() - startTime;
      const next = Math.min(100, Math.max(1, Math.floor((elapsed / duration) * 100)));
      setProgress(next);

      if (elapsed >= duration) {
        clearInterval(timer);
        finishTimer = setTimeout(complete, 100);
      }
    }, 40);

    const failsafeTimer = setTimeout(complete, 4300);

    return () => {
      finished = true;
      clearInterval(timer);
      if (finishTimer) clearTimeout(finishTimer);
      clearTimeout(failsafeTimer);
    };
  }, []);

  return (
    <div
      className="loading-screen fixed inset-0 z-50 bg-[#FAF8F5] paper-grid-bg text-[#2D2A26] flex flex-col justify-between items-center py-5 px-4 select-none overflow-hidden"
      aria-label="로딩 중"
      data-screenshot-target="splash"
    >
      {/* 상단: 공식 VERANEX 헤더 마크 */}
      <div className="w-full max-w-[450px] flex items-center justify-between border-b border-[#EBE6DD] pb-3 shrink-0">
        <a
          href="https://veranex.app"
          target="_top"
          rel="noopener noreferrer"
          className="flex items-center gap-2.5 hover:opacity-85 transition-opacity"
        >
          <div className="w-8 h-8 rounded-md border border-[#EBE6DD] bg-white flex items-center justify-center overflow-hidden">
            {!logoError ? (
              <img
                src="https://veranex.app/logo-192.png"
                alt="VeraNex 공식 로고"
                className="w-full h-full object-contain"
                onError={() => setLogoError(true)}
              />
            ) : (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <rect x="2.5" y="2.5" width="19" height="19" rx="3" stroke="#EBE6DD" strokeWidth="1.2" />
                <path d="M5 6L12 18L19 6" stroke="#4F46E5" strokeWidth="2.2" strokeLinecap="square" />
                <path d="M9.5 6L12 10.5L14.5 6" stroke="#2D2A26" strokeWidth="1.8" strokeLinecap="square" />
              </svg>
            )}
          </div>
          <div className="flex flex-col leading-none text-left">
            <span className="text-[15px] font-extrabold tracking-tight">
              <span className="text-[#2D2A26]">V</span>
              <span className="text-indigo-600">ERANEX</span>
            </span>
            <span className="text-[9px] font-semibold tracking-widest text-[#6C655B] mt-0.5">
              PORTAL HOME
            </span>
          </div>
        </a>
        <span className="px-2 py-0.5 rounded-md border border-indigo-200 bg-indigo-50 text-[10px] font-bold tracking-wider text-indigo-700">
          KRV · KJV 66
        </span>
      </div>

      {/* 중앙: 웜 페이퍼 성경 엠블럼 + 4초(1~100%) 로딩 게이지 */}
      <div className="w-full max-w-[380px] flex flex-col items-center text-center my-auto py-3 shrink-0 space-y-4">
        <div className="relative w-32 h-32 flex items-center justify-center">
          <span
            aria-hidden="true"
            className="absolute inset-2 rounded-full border border-indigo-300/70 animate-ripple pointer-events-none"
          />
          <SvgRingProgress
            percent={progress}
            sizeClass="w-32 h-32"
            strokeColor="#4F46E5"
            trackColor="#EBE6DD"
            showEmblemTicks={true}
          />
          <div className="absolute w-16 h-16 rounded-full bg-white border border-[#EBE6DD] flex items-center justify-center p-2.5 animate-float-slow shadow-xs">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"
                stroke="#2D2A26"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"
                stroke="#2D2A26"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path d="M12 7v7" stroke="#4F46E5" strokeWidth="2" strokeLinecap="round" />
              <path d="M9.5 9.8h5" stroke="#4F46E5" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </div>
        </div>

        <div className="space-y-1">
          <span className="inline-block px-2.5 py-0.5 rounded-md border border-indigo-200 bg-indigo-50 text-[10px] font-bold tracking-widest text-indigo-700 uppercase">
            66 BOOKS · 31,102 VERSES
          </span>
          <h2 className="text-[20px] font-extrabold tracking-tight text-[#2D2A26]">
            베라 바이블 (Vera Bible)
          </h2>
          <p className="text-[12px] font-medium text-[#6C655B]">
            개역한글·KJV 1절 스와이프 묵상 · AI 원어 해설 · 통독 플래너
          </p>
        </div>

        <div className="w-full swiss-card rounded-xl p-3.5 space-y-2">
          <div className="flex items-center justify-between text-[11px] font-bold">
            <span className="text-[#6C655B]">성경 66권 원문 및 묵상 카드 준비 중</span>
            <span className="text-indigo-600 tabular-nums font-extrabold">{progress}%</span>
          </div>
          <SvgProgressBar percent={progress} heightClass="h-2.5" label="베라 바이블 초기화 진행률" />
        </div>
      </div>

      {/* 하단: 850px 뷰포트 내 상시 노출 SPONSORED AD 배너 */}
      <aside
        aria-label="SPONSORED AD"
        className="w-full max-w-[450px] bg-white border border-[#EBE6DD] rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2 shrink-0"
      >
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-[9px] font-bold tracking-wider text-indigo-700 bg-indigo-50 border border-indigo-200 px-1.5 py-0.5 rounded shrink-0">
            SPONSORED AD
          </span>
          <span className="text-[11px] font-semibold text-[#2D2A26] truncate">
            VeraNex 생활도구 허브에서 알람·투두·계산기도 함께 이용해 보세요
          </span>
        </div>
        <ArrowUpRight className="w-3.5 h-3.5 text-[#6C655B] shrink-0" />
      </aside>
    </div>
  );
}
