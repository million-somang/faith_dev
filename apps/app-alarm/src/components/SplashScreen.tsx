import { useEffect, useRef, useState } from 'react';
import { AlarmClock, ArrowUpRight } from 'lucide-react';
import { SvgProgressBar } from './SvgProgressBar';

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
      className="loading-screen fixed inset-0 z-50 bg-[#FAF8F5] text-[#2D2A26] flex flex-col justify-between items-center py-4 px-4 select-none overflow-hidden"
      aria-label="로딩 중"
      data-screenshot-target="splash"
    >
      <div className="w-full max-w-md flex items-center justify-between pt-1 shrink-0">
        <a
          href="https://veranex.app"
          target="_top"
          rel="noopener noreferrer"
          className="flex items-center gap-2 hover:opacity-80 transition-opacity"
        >
          <span className="w-2.5 h-2.5 rounded-full bg-indigo-600 animate-pulse" />
          <span className="text-xs font-black tracking-wider text-[#2D2A26] uppercase">
            V<span className="text-indigo-600">ERANEX</span>
          </span>
        </a>
        <span className="text-[10px] font-extrabold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
          WEB ALARM READY
        </span>
      </div>

      <div className="w-full max-w-sm flex flex-col items-center text-center my-auto py-2 shrink-0">
        <div className="relative mb-4 flex items-center justify-center">
          <span
            aria-hidden="true"
            className="absolute w-24 h-24 rounded-3xl border-2 border-indigo-200/80 animate-ripple pointer-events-none"
          />
          <div className="relative w-20 h-20 rounded-3xl bg-white border border-[#EBE6DD] shadow-sm flex items-center justify-center p-3 animate-float-slow">
            {!logoError ? (
              <img
                src="https://veranex.app/logo-192.png"
                alt="VeraNex 공식 로고"
                className="w-full h-full object-contain"
                onError={() => setLogoError(true)}
              />
            ) : (
              <AlarmClock className="w-10 h-10 text-indigo-600" />
            )}
          </div>
          <div className="absolute -bottom-1.5 -right-1.5 w-8 h-8 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-md border-2 border-white">
            <AlarmClock className="w-4 h-4" />
          </div>
        </div>

        <div className="flex items-center gap-1.5 mb-1">
          <span className="text-lg font-black tracking-tight text-[#2D2A26]">
            V<span className="text-indigo-600">ERANEX</span>
          </span>
          <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
            유용한 앱
          </span>
        </div>

        <h2 className="text-base font-black text-[#2D2A26] mb-1 tracking-tight">
          베라 알람 (Vera Alarm)
        </h2>
        <p className="text-xs text-[#6C655B] mb-4 font-medium leading-relaxed">
          무설치·무가입 올인원 웹 알람 · 멀티 타이머 · 뽀모도로 · 탁상시계
        </p>

        <div className="w-full bg-white rounded-2xl p-3.5 border border-[#EBE6DD] shadow-sm space-y-2">
          <div className="flex items-center justify-between text-[11px] font-bold">
            <span className="text-[#6C655B]">Web Worker 타이머 및 오디오 엔진 준비</span>
            <span className="text-indigo-700 tabular-nums font-black">{progress}%</span>
          </div>
          <SvgProgressBar percent={progress} label="베라 알람 초기화 진행률" />
        </div>
      </div>

      <aside
        aria-label="SPONSORED AD"
        className="w-full max-w-md bg-[#EFECE6] border border-[#DFD9CE] rounded-2xl px-3.5 py-2.5 flex items-center justify-between gap-2 shrink-0"
      >
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-[9px] font-black text-indigo-700 bg-white border border-indigo-200 px-1.5 py-0.5 rounded shrink-0">
            SPONSORED AD
          </span>
          <span className="text-[11px] font-bold text-[#2D2A26] truncate">
            VeraNex 유용한 앱 허브에서 계산기·투두·생활도구를 바로 만나보세요
          </span>
        </div>
        <ArrowUpRight className="w-3.5 h-3.5 text-[#6C655B] shrink-0" />
      </aside>
    </div>
  );
}
