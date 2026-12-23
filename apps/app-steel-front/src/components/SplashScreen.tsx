import { useEffect, useRef, useState } from 'react';
import { Shield, ShieldCheck } from 'lucide-react';
import {
  ALL_STEEL_FRONT_ASSET_KEYS,
  preloadSteelFrontAssets,
  resolveSteelFrontAssetUrl,
} from '../utils/steelFrontAssets';
import { BannerSlot } from './BannerSlot';

interface SplashScreenProps {
  readonly onFinish: () => void;
}

export function SplashScreen({ onFinish }: SplashScreenProps) {
  const [progress, setProgress] = useState<number>(1);
  const [loadedAssets, setLoadedAssets] = useState<number>(0);
  const [logoError, setLogoError] = useState<boolean>(false);
  const [heroError, setHeroError] = useState<boolean>(false);
  const onFinishRef = useRef<() => void>(onFinish);
  onFinishRef.current = onFinish;

  useEffect(() => {
    const params =
      typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
    const bypass =
      params?.get('nosplash') === 'true' || params?.get('quick') === '1';

    void preloadSteelFrontAssets((loaded) => {
      setLoadedAssets(loaded);
    });

    if (bypass) {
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
        }, 80);
      }
    }, 35);

    return () => {
      window.clearInterval(timer);
      if (finishTimer !== null) {
        window.clearTimeout(finishTimer);
      }
    };
  }, []);

  const heroBgSrc = resolveSteelFrontAssetUrl('bg-grassland');
  const heroUnitSrc = resolveSteelFrontAssetUrl('unit-mk4-sentinel');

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
          <span>전술 시뮬레이션 엔진</span>
        </div>
      </div>

      {/* 중앙 스틸 프론트 키 아트 & 1~100% 실시간 프로그레스 */}
      <div className="w-full max-w-sm flex flex-col items-center text-center my-auto shrink-0">
        <div className="relative mb-4 w-full max-w-[260px] animate-floatGentle">
          <div className="w-full aspect-[4/3] rounded-3xl bg-white border-2 border-[#EBE6DD] shadow-lg overflow-hidden relative flex items-center justify-center">
            {!heroError ? (
              <>
                <img
                  src={heroBgSrc}
                  alt="베라 디펜스: 스틸 프론트 주간 초원 전선"
                  className="w-full h-full object-cover"
                  onError={() => setHeroError(true)}
                />
                <img
                  src={heroUnitSrc}
                  alt="MK-4 센티넬 주력 포탑"
                  className="absolute w-24 h-24 object-contain drop-shadow-md"
                  onError={() => setHeroError(true)}
                />
              </>
            ) : (
              <div className="w-full h-full bg-[#EFEAE1] flex items-center justify-center">
                <Shield className="w-12 h-12 text-indigo-600" />
              </div>
            )}
          </div>
          <div className="absolute -bottom-2.5 right-3 px-3 py-0.5 rounded-xl bg-amber-100 text-amber-900 font-black text-[10px] shadow-sm border border-amber-300 flex items-center gap-1">
            <Shield className="w-3 h-3 text-amber-700" />
            <span>STEEL FRONT</span>
          </div>
        </div>

        <h1 className="text-2xl font-black text-[#2D2A26] tracking-tight mb-1">
          베라 디펜스: 스틸 프론트
        </h1>
        <p className="text-xs text-[#7A756D] font-semibold max-w-xs leading-relaxed mb-5">
          S-커브와 Y-분기 전선에 10종 부대와 화선 시너지를 편성해<br />
          크리살리스 침공군으로부터 최후 방벽을 수호하세요
        </p>

        {/* 1% -> 100% 실시간 프로그레스 바 (인라인 style 금지 규격: native <progress>) */}
        <div className="w-full bg-white p-3.5 rounded-2xl border border-[#EBE6DD] shadow-xs">
          <div className="flex items-center justify-between text-xs font-bold text-[#7A756D] mb-2 px-0.5">
            <span>
              전술 에셋 동기화 중 ({loadedAssets}/{ALL_STEEL_FRONT_ASSET_KEYS.length})
            </span>
            <span className="text-indigo-700 font-mono-num font-black" data-testid="splash-progress">
              {progress}%
            </span>
          </div>
          <progress
            className="steel-progress w-full h-3.5 rounded-full block"
            value={progress}
            max={100}
            aria-label="에셋 로딩 진행률"
          />
          <div className="flex justify-between items-center text-[10px] text-[#7A756D] mt-2 px-0.5 font-medium">
            <span>Daytime Cartoon Top-Down</span>
            <span>Web Audio &amp; Haptics Ready</span>
          </div>
        </div>
      </div>

      {/* 하단 고정 SPONSORED AD 슬롯 */}
      <div className="w-full max-w-sm pt-2 shrink-0">
        <BannerSlot fallbackVariant="splash" label="SPONSORED AD" />
      </div>
    </div>
  );
}
