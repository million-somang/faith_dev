import { useEffect, useRef, useState } from 'react';
import { ShieldCheck, Sparkles } from 'lucide-react';
import { preloadShuttleAssets, resolveShuttleAssetUrl } from '../utils/shuttleAssets';
import { BannerSlot } from './BannerSlot';

interface SplashScreenProps {
  readonly onFinish: () => void;
}

export function SplashScreen({ onFinish }: SplashScreenProps) {
  const [progress, setProgress] = useState<number>(1);
  const [logoError, setLogoError] = useState<boolean>(false);
  const [heroError, setHeroError] = useState<boolean>(false);
  const onFinishRef = useRef<() => void>(onFinish);
  onFinishRef.current = onFinish;

  useEffect(() => {
    void preloadShuttleAssets();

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

  const heroSrc = resolveShuttleAssetUrl('splash-hero');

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

      {/* 중앙 베라 셔틀 일러스트 키 아트 & 1~100% 실시간 프로그레스 */}
      <div className="w-full max-w-sm flex flex-col items-center text-center my-auto shrink-0">
        <div className="relative mb-4 w-full max-w-[260px] animate-float-gentle">
          <div className="w-full aspect-[4/3] rounded-3xl bg-white border-2 border-[#EBE6DD] shadow-lg overflow-hidden relative">
            {!heroError ? (
              <img
                src={heroSrc}
                alt="베라 셔틀 자율주행 터미널 일러스트"
                className="w-full h-full object-cover"
                onError={() => setHeroError(true)}
              />
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-[#FAF8F5] via-white to-[#EFEAE1] flex items-center justify-center">
                <Sparkles className="w-10 h-10 text-cyan-600" />
              </div>
            )}
            <div className="absolute inset-0 ring-1 ring-inset ring-black/5 rounded-3xl pointer-events-none" />
          </div>
          <div className="absolute -bottom-2.5 right-3 px-3 py-0.5 rounded-xl bg-amber-100 text-amber-900 font-black text-[10px] shadow-sm border border-amber-300 flex items-center gap-1">
            <Sparkles className="w-3 h-3 text-amber-700" />
            <span>VERA SHUTTLE</span>
          </div>
        </div>

        <h1 className="text-2xl font-black text-[#2D2A26] tracking-tight mb-1">
          베라 셔틀
        </h1>
        <p className="text-xs text-[#7A756D] font-semibold max-w-xs leading-relaxed mb-5">
          4.0 슬롯 정류장에 자율주행 포드를 전략 배차하고<br />
          리무진 · 마이크로 카 · 미스터리 승객을 완주하세요
        </p>

        {/* 1% -> 100% 실시간 프로그레스 바 */}
        <div className="w-full bg-white p-3.5 rounded-2xl border border-[#EBE6DD] shadow-xs">
          <div className="flex items-center justify-between text-xs font-bold text-[#7A756D] mb-2 px-0.5">
            <span>2D 탑뷰 에셋 &amp; 배차 엔진 동기화 중...</span>
            <span className="text-indigo-700 font-mono font-black" data-testid="splash-progress">
              {progress}%
            </span>
          </div>
          <div className="w-full h-3.5 bg-[#EFEAE1] rounded-full overflow-hidden p-0.5 relative">
            <div
              className="h-full bg-gradient-to-r from-cyan-600 via-indigo-600 to-violet-600 rounded-full transition-all duration-75 relative overflow-hidden"
              style={{ width: `${progress}%` }}
            >
              <div className="absolute inset-y-0 w-16 bg-white/30 blur-[2px] animate-shimmer" />
            </div>
          </div>
          <div className="flex justify-between items-center text-[10px] text-[#8A847A] mt-2 px-0.5 font-medium">
            <span>Illustrated HTML5 Canvas</span>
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
