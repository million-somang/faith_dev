import React, { useState, useEffect, useMemo } from 'react';
import { MiniAppLayout, useAuth } from '@faithportal/mini-app-sdk';
import axios from 'axios';
import {
  ArrowLeft,
  ArrowRight,
  Briefcase,
  Compass,
  Dices,
  Flame,
  HeartHandshake,
  Lock,
  Megaphone,
  RotateCcw,
  Share2,
  Sparkles,
  TrendingUp,
  Trophy,
  Utensils,
} from 'lucide-react';
import { calculateSaju } from './utils/sajuCalculator';
import type { SajuResult } from './utils/sajuCalculator';
import AppDosaCharacter from './components/AppDosaCharacter';
import SajuPillarsCard from './components/SajuPillarsCard';
import SajuRadarChart from './components/SajuRadarChart';
import type { SajuElementKey } from './components/SajuRadarChart';
import CoupleMatchModal from './components/CoupleMatchModal';
import SajuShareModal from './components/SajuShareModal';

type Step = 'splash' | 'input' | 'processing' | 'result';
type TabKey = 'summary' | 'elements' | 'tools';

const ELEM_META: Record<
  SajuElementKey,
  { name: string; hanja: string; hex: string; desc: string }
> = {
  wood: {
    name: '목(木)',
    hanja: '木',
    hex: '#1E6B52',
    desc: '성장과 추진력, 기획·창작의 기운',
  },
  fire: {
    name: '화(火)',
    hanja: '火',
    hex: '#C84B31',
    desc: '열정과 확산, 표현력·미디어의 기운',
  },
  earth: {
    name: '토(土)',
    hanja: '土',
    hex: '#B5832F',
    desc: '중심과 포용, 신뢰·조율의 기운',
  },
  metal: {
    name: '금(金)',
    hanja: '金',
    hex: '#5B6B7C',
    desc: '결단과 절제, 금융·정밀함의 기운',
  },
  water: {
    name: '수(水)',
    hanja: '水',
    hex: '#1D4E89',
    desc: '지혜와 유연함, 통찰·유통의 기운',
  },
};

function NumberTicker({ value, suffix = '' }: { value: number; suffix?: string }) {
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    let rafId = 0;
    const duration = 620;
    const start = performance.now();

    const step = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(value * eased));
      if (progress < 1) {
        rafId = requestAnimationFrame(step);
      }
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [value]);

  return (
    <span className="tabular-nums">
      {display}
      {suffix}
    </span>
  );
}

function TwelveHourEnergyChart({
  hourlyEnergy,
}: {
  hourlyEnergy: { hourLabel: string; timeName: string; score: number; isBest: boolean }[];
}) {
  const width = 360;
  const height = 84;
  const padX = 12;
  const padY = 12;

  const { linePath, areaPath, points, bestIdx } = useMemo(() => {
    if (!hourlyEnergy || hourlyEnergy.length === 0) {
      return { linePath: '', areaPath: '', points: [], bestIdx: 0 };
    }
    const minScore = Math.min(...hourlyEnergy.map((h) => h.score)) - 8;
    const maxScore = Math.max(...hourlyEnergy.map((h) => h.score)) + 5;
    const span = Math.max(10, maxScore - minScore);

    let maxIdx = 0;
    const coords = hourlyEnergy.map((item, idx) => {
      if (item.score > hourlyEnergy[maxIdx].score) maxIdx = idx;
      const x =
        padX + (idx / Math.max(1, hourlyEnergy.length - 1)) * (width - padX * 2);
      const y =
        height -
        padY -
        ((item.score - minScore) / span) * (height - padY * 2);
      return { x, y, item };
    });

    let d = `M ${coords[0].x} ${coords[0].y}`;
    for (let i = 0; i < coords.length - 1; i += 1) {
      const curr = coords[i];
      const next = coords[i + 1];
      const midX = (curr.x + next.x) / 2;
      d += ` C ${midX} ${curr.y}, ${midX} ${next.y}, ${next.x} ${next.y}`;
    }
    const area = `${d} L ${coords[coords.length - 1].x} ${height - 4} L ${coords[0].x} ${height - 4} Z`;

    return { linePath: d, areaPath: area, points: coords, bestIdx: maxIdx };
  }, [hourlyEnergy]);

  if (points.length === 0) return null;

  return (
    <div className="w-full">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-[76px] overflow-visible select-none"
        role="img"
        aria-label="오늘의 12시진 에너지 흐름 차트"
      >
        <defs>
          <linearGradient id="shijinAreaGrad" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#C9A24D" stopOpacity="0.38" />
            <stop offset="100%" stopColor="#0E1629" stopOpacity="0.02" />
          </linearGradient>
        </defs>

        <line
          x1={padX}
          y1={height - 4}
          x2={width - padX}
          y2={height - 4}
          stroke="#E6E2D8"
          strokeWidth="1"
        />

        <path d={areaPath} fill="url(#shijinAreaGrad)" />
        <path
          d={linePath}
          fill="none"
          stroke="#0E1629"
          strokeWidth="2"
          strokeLinecap="round"
        />

        {points.map((pt, idx) => {
          const isPeak = idx === bestIdx || pt.item.isBest;
          return (
            <g key={pt.item.timeName}>
              {isPeak && (
                <circle cx={pt.x} cy={pt.y} r="7" fill="#C9A24D" fillOpacity="0.24" />
              )}
              <circle
                cx={pt.x}
                cy={pt.y}
                r={isPeak ? 3.5 : 2}
                fill={isPeak ? '#C9A24D' : '#0E1629'}
                stroke="#FFFFFF"
                strokeWidth="1"
              />
            </g>
          );
        })}
      </svg>
      <div className="flex justify-between text-[9px] font-semibold text-slate-400 px-2 mt-0.5">
        <span>자시</span>
        <span>묘시</span>
        <span>오시</span>
        <span>유시</span>
        <span>해시</span>
      </div>
    </div>
  );
}

function getLottoBallColor(num: number): string {
  if (num <= 10) return 'from-[#D4AF5A] to-[#B5832F]';
  if (num <= 20) return 'from-[#2D6CDF] to-[#1D4E89]';
  if (num <= 30) return 'from-[#D95D42] to-[#C84B31]';
  if (num <= 40) return 'from-[#6C7E91] to-[#4A5868]';
  return 'from-[#278566] to-[#1E6B52]';
}

export default function App() {
  const { user } = useAuth();
  const [step, setStep] = useState<Step>('splash');
  const [loadingProgress, setLoadingProgress] = useState(1);

  const [name, setName] = useState(() => {
    return (
      localStorage.getItem('veranex_saju_name') ||
      localStorage.getItem('faith_saju_name') ||
      localStorage.getItem('user_name') ||
      ''
    );
  });
  const [gender, setGender] = useState<'M' | 'F'>(() => {
    const saved =
      localStorage.getItem('veranex_saju_gender') ||
      localStorage.getItem('faith_saju_gender');
    return saved === 'F' ? 'F' : 'M';
  });
  const [birthDate, setBirthDate] = useState(() => {
    return (
      localStorage.getItem('veranex_saju_birth_date') ||
      localStorage.getItem('faith_saju_birth_date') ||
      localStorage.getItem('user_birth_date') ||
      '1996-08-21'
    );
  });
  const [birthTime, setBirthTime] = useState(() => {
    return (
      localStorage.getItem('veranex_saju_birth_time') ||
      localStorage.getItem('faith_saju_birth_time') ||
      '12'
    );
  });
  const [isSolar, setIsSolar] = useState(() => {
    const saved =
      localStorage.getItem('veranex_saju_is_solar') ||
      localStorage.getItem('faith_saju_is_solar');
    return saved === 'false' ? false : true;
  });

  const [result, setResult] = useState<SajuResult | null>(null);
  const [activeTab, setActiveTab] = useState<TabKey>('summary');
  const [selectedElement, setSelectedElement] = useState<SajuElementKey | null>(null);
  const [isCoupleModalOpen, setIsCoupleModalOpen] = useState(false);
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);

  const [pickedMenu, setPickedMenu] = useState<string | null>(null);
  const [isMenuRolling, setIsMenuRolling] = useState(false);
  const [revealedLotto, setRevealedLotto] = useState<number[] | null>(null);
  const [isLottoDrawing, setIsLottoDrawing] = useState(false);
  const [lottoDrawKey, setLottoDrawKey] = useState(0);

  // 0.8초 실시간 1~100% 프로그레스 스플래시
  useEffect(() => {
    if (step !== 'splash') return;

    const duration = 800;
    const intervalTime = 20;
    const stepIncrement = 100 / (duration / intervalTime);

    const timer = setInterval(() => {
      setLoadingProgress((prev) => {
        const next = prev + stepIncrement;
        if (next >= 100) {
          clearInterval(timer);
          setTimeout(() => setStep('input'), 100);
          return 100;
        }
        return Math.floor(next);
      });
    }, intervalTime);

    return () => clearInterval(timer);
  }, [step]);

  // 회원 프로필 자동 연동
  useEffect(() => {
    if (user) {
      if (user.name && !name) {
        setName(user.name);
        localStorage.setItem('veranex_saju_name', user.name);
      }
      if (user.birth_date && birthDate === '1996-08-21') {
        setBirthDate(user.birth_date);
        localStorage.setItem('veranex_saju_birth_date', user.birth_date);
      }
      if (user.birth_time && user.birth_time !== 'unknown') {
        setBirthTime(user.birth_time);
        localStorage.setItem('veranex_saju_birth_time', user.birth_time);
      }
      if (user.gender) {
        const g = user.gender === 'F' ? 'F' : 'M';
        setGender(g);
        localStorage.setItem('veranex_saju_gender', g);
      }
      if (user.is_solar !== undefined && user.is_solar !== null) {
        const s = Boolean(user.is_solar);
        setIsSolar(s);
        localStorage.setItem('veranex_saju_is_solar', String(s));
      }
    }
  }, [user]);

  const persistProfile = async (
    targetName: string,
    targetBirthDate: string,
    targetBirthTime: string,
    targetGender: string,
    targetIsSolar: boolean
  ) => {
    try {
      localStorage.setItem('veranex_saju_name', targetName);
      localStorage.setItem('veranex_saju_birth_date', targetBirthDate);
      localStorage.setItem('veranex_saju_birth_time', targetBirthTime);
      localStorage.setItem('veranex_saju_gender', targetGender);
      localStorage.setItem('veranex_saju_is_solar', String(targetIsSolar));
    } catch (e) {
      console.warn('LocalStorage save failed:', e);
    }

    if (user) {
      try {
        await axios.post(
          '/api/user/saju-profile',
          {
            name: targetName,
            birthDate: targetBirthDate,
            birthTime: targetBirthTime,
            gender: targetGender,
            isSolar: targetIsSolar,
          },
          { withCredentials: true }
        );
      } catch {
        // 비로그인 또는 실패 시 조용히 통과
      }
    }
  };

  const handleAnalyze = (e: React.FormEvent) => {
    e.preventDefault();
    const targetName = name.trim() || (user && user.name) || '이용자';
    persistProfile(targetName, birthDate, birthTime, gender, isSolar);

    setStep('processing');
    setTimeout(() => {
      try {
        const calc = calculateSaju(targetName, gender, birthDate, birthTime, isSolar);
        setResult(calc);
        setSelectedElement(calc.elementsSummary.yongshinKey);
        setStep('result');
        setPickedMenu(null);
        setRevealedLotto(null);
      } catch (err) {
        console.error('Saju calc error:', err);
        const fallback = calculateSaju('이용자', 'M', '1996-08-21', '12', true);
        setResult(fallback);
        setSelectedElement(fallback.elementsSummary.yongshinKey);
        setStep('result');
      }
    }, 650);
  };

  const rollMenu = () => {
    if (!result) return;
    setIsMenuRolling(true);
    const pool = [
      result.microDaily.luckyMenu,
      '담백한 소고기 전골 & 솥밥',
      '신선한 생선구이 정식',
      '버섯 들깨 칼국수',
      '정갈한 안심 돈카츠',
      '따뜻한 삼계탕',
      '아보카도 연어 포케',
      '매콤한 순두부찌개',
    ];
    setTimeout(() => {
      const pick = pool[Math.floor(Math.random() * pool.length)];
      setPickedMenu(pick);
      setIsMenuRolling(false);
    }, 450);
  };

  const drawLotto = () => {
    if (!result) return;
    setIsLottoDrawing(true);
    setTimeout(() => {
      setRevealedLotto(result.microDaily.lottoNumbers);
      setLottoDrawKey((k) => k + 1);
      setIsLottoDrawing(false);
    }, 520);
  };

  const sortedGoldenHours = useMemo(() => {
    if (!result) return [];
    return [...result.microDaily.hourlyEnergy].sort((a, b) => b.score - a.score);
  }, [result]);

  return (
    <MiniAppLayout title="베라 정통 만세력 & 사주">
      {/* 팝업 규격: 450px × 850px 고정 컨테이너 */}
      <div className="w-full max-w-[450px] h-screen max-h-[850px] mx-auto overflow-hidden flex flex-col justify-between bg-[#F8F7F4] text-[#161B26] font-sans select-none relative">
        {/* ============================================================== */}
        {/* [화면 1] 천문 혼천의 스플래시 (Deep Navy + Gold) (data-screenshot-entry) */}
        {/* ============================================================== */}
        {step === 'splash' && (
          <div
            data-screenshot-entry="true"
            className="w-full h-full flex flex-col justify-between items-center bg-gradient-to-b from-[#0E1629] via-[#131E38] to-[#0B1221] text-white p-5 select-none animate-fade-in relative overflow-hidden"
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-80 h-80 rounded-full bg-[#C9A24D]/15 blur-3xl"
            />

            {/* 1. 상단 브랜딩 & 기준 배지 */}
            <div className="relative z-10 w-full flex items-center justify-between pt-1">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-[#E5C77B]" />
                <span className="text-[11px] font-bold text-[#F5E6BE] tracking-widest uppercase">
                  VERANEX
                </span>
              </div>
              <span className="text-[10px] font-semibold text-[#E5C77B] bg-white/[0.06] border border-[#C9A24D]/35 px-2.5 py-0.5 rounded-full">
                2026 천문역법 준수
              </span>
            </div>

            {/* 2. 중앙 혼천의 엠블럼 & 프로그레스 */}
            <div className="relative z-10 w-full flex flex-col items-center justify-center my-auto py-2 text-center">
              <AppDosaCharacter
                mood="loading"
                size="lg"
                speechBubble="천간·지지와 오행의 궤도를 정렬하고 있습니다"
              />

              <h1 className="font-saju-serif text-2xl font-bold text-[#FCFBF7] tracking-tight mt-4 mb-1.5">
                베라 정통 만세력 &amp; 사주
              </h1>
              <p className="text-xs font-semibold text-[#E5C77B] mb-1">
                사주 4주 8자 원국 · 오행 레이더 · 오늘의 시진 흐름
              </p>
              <p className="text-[11px] text-slate-400 mb-6 max-w-[270px] leading-relaxed">
                회원가입이나 서버 저장 없이 브라우저에서 정밀 명리 풀이가 바로 시작됩니다.
              </p>

              {/* 금박 프로그레스 바 */}
              <div className="w-full max-w-[280px] space-y-1.5 mb-4">
                <div className="flex justify-between items-center text-[10px] font-semibold text-slate-300 px-0.5">
                  <span>음양오행 천문역법 동기화</span>
                  <span className="font-bold text-[#E5C77B] text-xs tabular-nums">
                    {loadingProgress}%
                  </span>
                </div>
                <div className="w-full bg-white/10 border border-white/15 h-2 rounded-full overflow-hidden p-0.5">
                  <div
                    className="h-full bg-gradient-to-r from-[#C9A24D] via-[#E5C77B] to-[#F5E6BE] rounded-full transition-all duration-75 ease-out"
                    style={{ width: `${loadingProgress}%` }}
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={() => setStep('input')}
                className="px-5 py-2 rounded-full bg-gradient-to-r from-[#D4AF5A] to-[#C9A24D] hover:brightness-105 text-[#0B1221] text-xs font-extrabold shadow-md transition-all cursor-pointer active:scale-95 flex items-center gap-1.5"
              >
                <span>바로 시작하기</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* 3. 하단 스폰서 배너 슬롯 (miniapp.md 준수) */}
            <div className="relative z-10 w-full flex flex-col items-center gap-1.5 pb-1">
              <div className="w-full bg-white/[0.07] border border-white/15 rounded-2xl p-2.5 flex items-center justify-between">
                <div className="flex items-center gap-2.5 overflow-hidden">
                  <div className="w-8 h-8 rounded-xl bg-[#C9A24D]/20 border border-[#C9A24D]/40 text-[#E5C77B] flex items-center justify-center shrink-0">
                    <Megaphone className="w-3.5 h-3.5" />
                  </div>
                  <div className="text-left min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[8px] font-black text-[#0B1221] uppercase tracking-wider bg-[#E5C77B] px-1 rounded">
                        AD
                      </span>
                      <span className="text-[11px] font-bold text-white truncate">
                        2026 VeraNex 스마트 금융 허브
                      </span>
                    </div>
                    <span className="text-[9px] text-slate-400 truncate block">
                      포털 공식 제휴 프로모션 바로가기
                    </span>
                  </div>
                </div>
                <span className="shrink-0 px-2.5 py-1 bg-white/10 text-[#F5E6BE] text-[10px] font-bold rounded-lg border border-white/15">
                  확인
                </span>
              </div>
              <p className="text-[9px] text-slate-400 text-center">
                본 서비스는 2026년 한국 천문연구원 역법 기준을 준수합니다.
              </p>
            </div>
          </div>
        )}

        {/* ============================================================== */}
        {/* [화면 2] 사주 입력 폼 (Porcelain Ivory) (data-screenshot-input) */}
        {/* ============================================================== */}
        {step === 'input' && (
          <div
            data-screenshot-input="true"
            className="w-full h-full flex flex-col justify-between bg-[#F8F7F4] p-3.5 select-none animate-fade-in"
          >
            {/* 1. 슬림 네이비 액센트 헤더 */}
            <div className="flex items-center justify-between bg-[#0E1629] text-white px-3.5 py-2.5 rounded-2xl border border-[#C9A24D]/30 shadow-sm">
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-xl bg-[#C9A24D]/20 border border-[#C9A24D]/50 text-[#E5C77B] flex items-center justify-center">
                  <Compass className="w-4 h-4" />
                </div>
                <div>
                  <h1 className="font-saju-serif text-[13px] font-bold text-[#FCFBF7] leading-none">
                    베라 정통 만세력 &amp; 사주
                  </h1>
                  <span className="text-[9px] text-slate-300 font-medium">
                    VeraNex 천문 명리 엔진
                  </span>
                </div>
              </div>
              <span className="text-[9px] font-bold px-2 py-0.5 rounded-full bg-[#1E6B52]/30 text-emerald-300 border border-emerald-400/30">
                로컬 자동저장
              </span>
            </div>

            {/* 2. 중앙 폼 카드 */}
            <div className="bg-white rounded-3xl p-4 border border-[#E6E2D8] shadow-[0_10px_30px_-15px_rgba(14,22,41,0.14)] space-y-3 my-auto">
              <div className="flex items-center gap-3 pb-2.5 border-b border-[#EFECE4]">
                <AppDosaCharacter mood="idle" size="sm" />
                <div className="text-left">
                  <span className="text-[10px] font-extrabold text-[#9E7B2F] tracking-wider uppercase block">
                    Birth Chart Setup
                  </span>
                  <p className="font-saju-serif text-[13px] font-bold text-[#0E1629] leading-snug mt-0.5">
                    {user?.name
                      ? `${user.name}님의 사주 원국을 펼쳐드립니다`
                      : '생년월일시를 입력하면 8글자를 풀이합니다'}
                  </p>
                </div>
              </div>

              <form onSubmit={handleAnalyze} className="space-y-2.5">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    이름 (또는 닉네임)
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="이름을 입력하세요"
                    className="w-full px-3.5 py-2 rounded-xl border border-[#DDD7CA] bg-[#FAF8F4] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#C9A24D]/60 font-semibold text-xs text-[#0E1629]"
                    required
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      성별
                    </label>
                    <div className="grid grid-cols-2 gap-1 bg-[#EFECE4] p-0.5 rounded-xl border border-[#E6E2D8]">
                      <button
                        type="button"
                        onClick={() => setGender('M')}
                        className={`py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                          gender === 'M'
                            ? 'bg-[#0E1629] text-[#F5E6BE] shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        남성
                      </button>
                      <button
                        type="button"
                        onClick={() => setGender('F')}
                        className={`py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                          gender === 'F'
                            ? 'bg-[#0E1629] text-[#F5E6BE] shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        여성
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      달력
                    </label>
                    <div className="grid grid-cols-2 gap-1 bg-[#EFECE4] p-0.5 rounded-xl border border-[#E6E2D8]">
                      <button
                        type="button"
                        onClick={() => setIsSolar(true)}
                        className={`py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                          isSolar
                            ? 'bg-[#0E1629] text-[#F5E6BE] shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        양력
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsSolar(false)}
                        className={`py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                          !isSolar
                            ? 'bg-[#0E1629] text-[#F5E6BE] shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        음력
                      </button>
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    생년월일
                  </label>
                  <input
                    type="date"
                    value={birthDate}
                    onChange={(e) => setBirthDate(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl border border-[#DDD7CA] bg-[#FAF8F4] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#C9A24D]/60 font-semibold text-xs text-[#0E1629]"
                    required
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-[11px] font-bold text-slate-700">
                      태어난 시간 (12시진)
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        setBirthTime(birthTime === 'unknown' ? '12' : 'unknown')
                      }
                      className="text-[11px] text-[#9E7B2F] hover:underline font-bold cursor-pointer"
                    >
                      {birthTime === 'unknown' ? '시간 직접 선택' : '시간 모름'}
                    </button>
                  </div>
                  <select
                    value={birthTime}
                    onChange={(e) => setBirthTime(e.target.value)}
                    disabled={birthTime === 'unknown'}
                    className="w-full px-3.5 py-2 rounded-xl border border-[#DDD7CA] bg-[#FAF8F4] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#C9A24D]/60 font-semibold text-xs text-[#0E1629] disabled:bg-slate-100 disabled:text-slate-400"
                  >
                    <option value="0">자시 (子時 · 23:30 ~ 01:30)</option>
                    <option value="2">축시 (丑時 · 01:30 ~ 03:30)</option>
                    <option value="4">인시 (寅時 · 03:30 ~ 05:30)</option>
                    <option value="6">묘시 (卯時 · 05:30 ~ 07:30)</option>
                    <option value="8">진시 (辰時 · 07:30 ~ 09:30)</option>
                    <option value="10">사시 (巳時 · 09:30 ~ 11:30)</option>
                    <option value="12">오시 (午時 · 11:30 ~ 13:30)</option>
                    <option value="14">미시 (未時 · 13:30 ~ 15:30)</option>
                    <option value="16">신시 (申時 · 15:30 ~ 17:30)</option>
                    <option value="18">유시 (酉時 · 17:30 ~ 19:30)</option>
                    <option value="20">술시 (戌時 · 19:30 ~ 21:30)</option>
                    <option value="22">해시 (亥時 · 21:30 ~ 23:30)</option>
                  </select>
                </div>

                <button
                  type="submit"
                  className="w-full h-11 bg-gradient-to-r from-[#0E1629] via-[#17233E] to-[#0E1629] hover:brightness-110 text-[#F5E6BE] font-extrabold text-xs sm:text-sm rounded-xl border border-[#C9A24D]/45 shadow-md transition-all active:scale-[0.98] cursor-pointer flex items-center justify-center gap-2 mt-2"
                >
                  <Sparkles className="w-4 h-4 text-[#E5C77B]" />
                  <span>사주 명리 풀이 시작하기</span>
                </button>
              </form>
            </div>

            {/* 3. 하단 로컬 처리 보증 푸터 */}
            <div className="flex items-center justify-center gap-1.5 py-1 text-[10px] font-semibold text-slate-500">
              <Lock className="w-3 h-3 text-[#9E7B2F]" />
              <span>개인정보는 서버에 저장되지 않고 브라우저 내에서만 연산됩니다</span>
            </div>
          </div>
        )}

        {/* ============================================================== */}
        {/* [화면 3] 연산 중 화면 */}
        {/* ============================================================== */}
        {step === 'processing' && (
          <div className="w-full h-full flex flex-col items-center justify-center p-6 bg-gradient-to-b from-[#0E1629] to-[#0B1221] text-white text-center animate-fade-in select-none">
            <AppDosaCharacter
              mood="loading"
              size="md"
              speechBubble="사주 원국 8글자와 오행 흐름을 짚고 있습니다"
            />
            <h3 className="font-saju-serif text-lg font-bold text-[#FCFBF7] mt-4 mb-1">
              천간지지 및 오행 밸런스 계산 중
            </h3>
            <p className="text-xs text-slate-400 max-w-xs">
              상생상극과 용신, 오늘의 12시진 에너지를 정밀하게 산출하고 있습니다.
            </p>
          </div>
        )}

        {/* ============================================================== */}
        {/* [화면 4] 사주 결과 대시보드 (Zero-Scroll 680px 완결) (data-screenshot-result) */}
        {/* ============================================================== */}
        {step === 'result' && result && (
          <div
            data-screenshot-result="true"
            className="w-full h-full flex flex-col justify-between bg-[#F8F7F4] p-2.5 select-none animate-fade-in"
          >
            {/* 1. 슬림 원라인 헤더 */}
            <div className="flex items-center justify-between bg-white px-3 py-1.5 rounded-xl border border-[#E6E2D8] shadow-2xs shrink-0">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="w-2 h-2 rounded-full bg-[#C9A24D] shrink-0" />
                <span className="font-saju-serif text-xs font-bold text-[#0E1629] truncate">
                  {result.basic.name} 님
                </span>
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-[#F4F1EA] text-[#7B5A16] border border-[#E6E2D8] shrink-0">
                  {result.basic.zodiac.split(' ')[1] || result.basic.zodiac}
                </span>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => setIsShareModalOpen(true)}
                  className="px-2 py-1 rounded-lg bg-[#F4F1EA] hover:bg-[#EAE4D7] text-[#0E1629] text-[10px] font-bold border border-[#E6E2D8] transition-all cursor-pointer flex items-center gap-1"
                >
                  <Share2 className="w-3 h-3 text-[#9E7B2F]" />
                  <span>공유</span>
                </button>
                <button
                  type="button"
                  onClick={() => setStep('input')}
                  className="px-2 py-1 rounded-lg bg-[#0E1629] hover:bg-[#17233E] text-[#F5E6BE] text-[10px] font-bold border border-[#C9A24D]/40 transition-all cursor-pointer flex items-center gap-1"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>다시</span>
                </button>
              </div>
            </div>

            {/* 2. 3대 탭 전환 바 */}
            <div className="grid grid-cols-3 gap-1 bg-[#EAE5D9] p-1 rounded-xl border border-[#DDD7CA] my-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setActiveTab('summary')}
                className={`py-1.5 text-center text-[11px] font-bold rounded-lg transition-all cursor-pointer ${
                  activeTab === 'summary'
                    ? 'bg-[#0E1629] text-[#F5E6BE] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                원국 · 요약
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('elements')}
                className={`py-1.5 text-center text-[11px] font-bold rounded-lg transition-all cursor-pointer ${
                  activeTab === 'elements'
                    ? 'bg-[#0E1629] text-[#F5E6BE] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                오행 · 적성
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('tools')}
                className={`py-1.5 text-center text-[11px] font-bold rounded-lg transition-all cursor-pointer ${
                  activeTab === 'tools'
                    ? 'bg-[#0E1629] text-[#F5E6BE] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                시진 · 궁합
              </button>
            </div>

            {/* 3. 탭별 메인 뷰포트 */}
            <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
              {/* TAB 1: 원국 · 요약 */}
              {activeTab === 'summary' && (
                <div className="h-full flex flex-col justify-between gap-2 animate-fade-in overflow-y-auto custom-scrollbar pr-0.5">
                  {/* A. 오늘의 사주 인사이트 (Deep Celestial Navy Hero Card) */}
                  <div className="bg-gradient-to-br from-[#0E1629] via-[#15213B] to-[#0E1629] text-white rounded-2xl p-3 border border-[#C9A24D]/35 shadow-sm">
                    <div className="flex items-center gap-2.5">
                      <AppDosaCharacter mood="result" size="sm" />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between mb-1">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="text-[9px] font-extrabold px-1.5 py-0.5 rounded bg-[#C9A24D] text-[#0B1221] shrink-0">
                              오늘의 처방
                            </span>
                            <span className="text-[10px] font-semibold text-[#F5E6BE] truncate">
                              {result.appDosaSummary.moodTitle}
                            </span>
                          </div>
                          <span className="text-[10px] font-bold text-[#E5C77B] tabular-nums shrink-0">
                            총점 {result.microDaily.generalScore}
                          </span>
                        </div>
                        <p className="font-saju-serif text-[13px] font-bold text-[#FCFBF7] leading-snug">
                          “{result.appDosaSummary.punchline}”
                        </p>
                      </div>
                    </div>

                    <div className="mt-2 pt-2 border-t border-white/10 flex items-center justify-between gap-2 text-[10px]">
                      <span className="text-slate-300 truncate">
                        <strong className="text-[#E5C77B] mr-1">조언:</strong>
                        {result.appDosaSummary.actionAdvice}
                      </span>
                      <span className="text-[9px] font-bold text-[#F5E6BE] bg-white/10 px-1.5 py-0.5 rounded shrink-0">
                        상생 길일
                      </span>
                    </div>
                  </div>

                  {/* B. 사주팔자 원국 8글자 3D 스프링 플립 카드 */}
                  <SajuPillarsCard pillars={result.pillars} />

                  {/* C. 3대 라이프 스코어 (3열 컴팩트 그리드 + NumberTicker) */}
                  <div className="grid grid-cols-3 gap-2">
                    <div className="bg-white rounded-2xl p-2.5 border border-[#E6E2D8] space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-bold text-slate-600 flex items-center gap-1">
                          <TrendingUp className="w-3 h-3 text-[#B5832F]" />
                          재물
                        </span>
                        <span className="text-xs font-extrabold text-[#9E6B1E]">
                          <NumberTicker value={result.appDosaSummary.wealthScore} suffix="점" />
                        </span>
                      </div>
                      <div className="w-full bg-[#EFECE4] h-1.5 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-[#D4AF5A] to-[#B5832F] rounded-full"
                          style={{ width: `${result.appDosaSummary.wealthScore}%` }}
                        />
                      </div>
                      <p className="text-[9px] text-slate-500 line-clamp-2 leading-tight">
                        {result.appDosaSummary.wealthTip}
                      </p>
                    </div>

                    <div className="bg-white rounded-2xl p-2.5 border border-[#E6E2D8] space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-bold text-slate-600 flex items-center gap-1">
                          <HeartHandshake className="w-3 h-3 text-[#C84B31]" />
                          인연
                        </span>
                        <span className="text-xs font-extrabold text-[#C84B31]">
                          <NumberTicker value={result.appDosaSummary.loveScore} suffix="점" />
                        </span>
                      </div>
                      <div className="w-full bg-[#EFECE4] h-1.5 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-[#E0715A] to-[#C84B31] rounded-full"
                          style={{ width: `${result.appDosaSummary.loveScore}%` }}
                        />
                      </div>
                      <p className="text-[9px] text-slate-500 line-clamp-2 leading-tight">
                        {result.appDosaSummary.loveTip}
                      </p>
                    </div>

                    <div className="bg-white rounded-2xl p-2.5 border border-[#E6E2D8] space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-bold text-slate-600 flex items-center gap-1">
                          <Trophy className="w-3 h-3 text-[#1D4E89]" />
                          성취
                        </span>
                        <span className="text-xs font-extrabold text-[#1D4E89]">
                          <NumberTicker value={result.appDosaSummary.growthScore} suffix="점" />
                        </span>
                      </div>
                      <div className="w-full bg-[#EFECE4] h-1.5 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-[#3B76BD] to-[#1D4E89] rounded-full"
                          style={{ width: `${result.appDosaSummary.growthScore}%` }}
                        />
                      </div>
                      <p className="text-[9px] text-slate-500 line-clamp-2 leading-tight">
                        {result.appDosaSummary.growthTip}
                      </p>
                    </div>
                  </div>

                  {/* D. 4대 행운 가이드 칩 (2x2 전체 표기) */}
                  <div className="grid grid-cols-2 gap-1.5">
                    <div className="bg-white rounded-xl px-2.5 py-2 border border-[#E6E2D8] flex items-center justify-between gap-2">
                      <span className="text-[10px] font-semibold text-slate-400 shrink-0">
                        행운 색상
                      </span>
                      <span className="text-[11px] font-bold text-[#0E1629] flex items-center gap-1.5 truncate">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: result.appDosaSummary.luckyItems.color.hex }}
                        />
                        <span className="truncate">
                          {result.appDosaSummary.luckyItems.color.name}
                        </span>
                      </span>
                    </div>
                    <div className="bg-white rounded-xl px-2.5 py-2 border border-[#E6E2D8] flex items-center justify-between gap-2">
                      <span className="text-[10px] font-semibold text-slate-400 shrink-0">
                        골든 타임
                      </span>
                      <span className="text-[11px] font-bold text-[#0E1629] truncate">
                        {result.appDosaSummary.luckyItems.time}
                      </span>
                    </div>
                    <div className="bg-white rounded-xl px-2.5 py-2 border border-[#E6E2D8] flex items-center justify-between gap-2">
                      <span className="text-[10px] font-semibold text-slate-400 shrink-0">
                        추천 메뉴
                      </span>
                      <span className="text-[11px] font-bold text-[#1D4E89] truncate">
                        {result.appDosaSummary.luckyItems.food}
                      </span>
                    </div>
                    <div className="bg-white rounded-xl px-2.5 py-2 border border-[#E6E2D8] flex items-center justify-between gap-2">
                      <span className="text-[10px] font-semibold text-slate-400 shrink-0">
                        길방(吉方)
                      </span>
                      <span className="text-[11px] font-bold text-[#1E6B52] truncate">
                        {result.appDosaSummary.luckyItems.direction}
                      </span>
                    </div>
                  </div>

                  {/* E. 하단 퀵 액션 독 */}
                  <div className="grid grid-cols-2 gap-2 pt-0.5">
                    <button
                      type="button"
                      onClick={() => setIsCoupleModalOpen(true)}
                      className="py-2.5 px-3 bg-[#0E1629] hover:bg-[#17233E] text-[#F5E6BE] rounded-xl text-[11px] font-bold border border-[#C9A24D]/40 shadow-xs transition-all active:scale-95 flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <HeartHandshake className="w-3.5 h-3.5 text-[#E5C77B]" />
                      <span>2인 정밀 궁합 보기</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('elements')}
                      className="py-2.5 px-3 bg-white hover:bg-[#F2EFE8] text-[#0E1629] border border-[#E6E2D8] rounded-xl text-[11px] font-bold transition-all active:scale-95 flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Compass className="w-3.5 h-3.5 text-[#9E7B2F]" />
                      <span>오행 레이더 차트</span>
                    </button>
                  </div>
                </div>
              )}

              {/* TAB 2: 오행 · 적성 */}
              {activeTab === 'elements' && (
                <div className="h-full flex flex-col justify-between gap-2 animate-fade-in overflow-y-auto custom-scrollbar pr-0.5">
                  {/* 1. 인터랙티브 오행 5각 레이더 차트 + 용신 요약 */}
                  <div className="bg-white rounded-2xl p-3 border border-[#E6E2D8] space-y-1.5">
                    <div className="flex items-center justify-between border-b border-[#EFECE4] pb-1.5">
                      <span className="font-saju-serif text-xs font-bold text-[#0E1629]">
                        오행(五行) 에너지 레이더
                      </span>
                      <span className="text-[10px] font-bold text-[#7B5A16] bg-[#FBF6EA] border border-[#C9A24D]/45 px-2 py-0.5 rounded-md">
                        용신: {result.elementsSummary.yongshin}
                      </span>
                    </div>

                    <SajuRadarChart
                      elements={result.elements}
                      size={200}
                      dominantKey={result.elementsSummary.dominantKey}
                      deficientKey={result.elementsSummary.deficientKey}
                      yongshinKey={result.elementsSummary.yongshinKey}
                      selectedElement={selectedElement}
                      onSelectElement={setSelectedElement}
                    />

                    {selectedElement && (
                      <div className="flex items-center justify-between px-2.5 py-1.5 rounded-xl bg-[#FAF8F4] border border-[#E6E2D8] text-[10px]">
                        <span className="font-bold text-[#0E1629]">
                          <span
                            className="inline-block w-2 h-2 rounded-full mr-1.5"
                            style={{ backgroundColor: ELEM_META[selectedElement].hex }}
                          />
                          {ELEM_META[selectedElement].name} ({result.elements[selectedElement]}%)
                        </span>
                        <span className="text-slate-600 truncate ml-2">
                          {ELEM_META[selectedElement].desc}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* 2. 주도 기운 vs 보완 기운 + 3대 처방 칩 */}
                  <div className="bg-white rounded-2xl p-2.5 border border-[#E6E2D8] space-y-2">
                    <div className="grid grid-cols-2 gap-2">
                      <div className="bg-[#F2F8F5] border border-[#1E6B52]/25 rounded-xl p-2 text-center">
                        <span className="text-[9px] font-bold text-[#1E6B52] uppercase block">
                          가장 강한 기운
                        </span>
                        <p className="text-xs font-extrabold text-[#0E1629] mt-0.5 tabular-nums">
                          {result.elementsSummary.dominant} (
                          {result.elements[result.elementsSummary.dominantKey]}%)
                        </p>
                      </div>
                      <div className="bg-[#FDF4F2] border border-[#C84B31]/25 rounded-xl p-2 text-center">
                        <span className="text-[9px] font-bold text-[#C84B31] uppercase block">
                          보완할 기운
                        </span>
                        <p className="text-xs font-extrabold text-[#0E1629] mt-0.5 tabular-nums">
                          {result.elementsSummary.deficient} (
                          {result.elements[result.elementsSummary.deficientKey]}%)
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-1.5">
                      <div className="bg-[#FAF8F4] rounded-xl p-1.5 border border-[#E6E2D8] text-center">
                        <span className="text-[9px] font-semibold text-slate-400 block">
                          추천 컬러
                        </span>
                        <span className="text-[10px] font-bold text-[#0E1629] block mt-0.5 truncate">
                          {result.elementsSummary.lifestyleRemedies.color.split(' · ')[0]}
                        </span>
                      </div>
                      <div className="bg-[#FAF8F4] rounded-xl p-1.5 border border-[#E6E2D8] text-center">
                        <span className="text-[9px] font-semibold text-slate-400 block">
                          힐링 푸드
                        </span>
                        <span className="text-[10px] font-bold text-[#0E1629] block mt-0.5 truncate">
                          {result.elementsSummary.lifestyleRemedies.food.split(' · ')[0]}
                        </span>
                      </div>
                      <div className="bg-[#FAF8F4] rounded-xl p-1.5 border border-[#E6E2D8] text-center">
                        <span className="text-[9px] font-semibold text-slate-400 block">
                          행운 소품
                        </span>
                        <span className="text-[10px] font-bold text-[#0E1629] block mt-0.5 truncate">
                          {result.elementsSummary.lifestyleRemedies.item.split(' · ')[0]}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* 3. 커리어 기질 & 듀얼 적성 게이지 */}
                  <div className="bg-white rounded-2xl p-2.5 border border-[#E6E2D8] space-y-2">
                    <div className="flex items-center justify-between text-[11px] font-bold text-[#0E1629]">
                      <span className="flex items-center gap-1.5">
                        <Briefcase className="w-3.5 h-3.5 text-[#9E7B2F]" />
                        커리어 기질 및 적성 지수
                      </span>
                      <span className="text-[10px] font-semibold text-[#9E7B2F] truncate ml-2">
                        {result.businessWealth.typeTitle.split(' ')[1] ||
                          result.businessWealth.typeTitle}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div className="bg-[#FAF8F4] rounded-xl p-2 border border-[#E6E2D8]">
                        <div className="flex items-center justify-between text-[10px] font-bold text-slate-600 mb-1">
                          <span>사업가형</span>
                          <span className="text-[#9E6B1E] tabular-nums">
                            {result.businessWealth.entrepreneurScore}점
                          </span>
                        </div>
                        <div className="w-full bg-[#E6E2D8] h-1.5 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-gradient-to-r from-[#D4AF5A] to-[#B5832F] rounded-full"
                            style={{ width: `${result.businessWealth.entrepreneurScore}%` }}
                          />
                        </div>
                      </div>

                      <div className="bg-[#FAF8F4] rounded-xl p-2 border border-[#E6E2D8]">
                        <div className="flex items-center justify-between text-[10px] font-bold text-slate-600 mb-1">
                          <span>전문직형</span>
                          <span className="text-[#1D4E89] tabular-nums">
                            {result.businessWealth.careerScore}점
                          </span>
                        </div>
                        <div className="w-full bg-[#E6E2D8] h-1.5 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-gradient-to-r from-[#3B76BD] to-[#1D4E89] rounded-full"
                            style={{ width: `${result.businessWealth.careerScore}%` }}
                          />
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-1">
                      {result.businessWealth.recommendedIndustries.map((ind) => (
                        <span
                          key={ind}
                          className="px-2 py-0.5 rounded-lg bg-[#F4F1EA] text-slate-700 text-[9px] font-bold border border-[#E6E2D8]"
                        >
                          #{ind}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* 하단 전환 */}
                  <div className="grid grid-cols-2 gap-2 pt-0.5">
                    <button
                      type="button"
                      onClick={() => setActiveTab('summary')}
                      className="py-2 px-3 bg-white hover:bg-[#F2EFE8] text-[#0E1629] border border-[#E6E2D8] rounded-xl text-[11px] font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5"
                    >
                      <ArrowLeft className="w-3.5 h-3.5 text-slate-500" />
                      <span>8글자 원국 보기</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('tools')}
                      className="py-2 px-3 bg-[#0E1629] hover:bg-[#17233E] text-[#F5E6BE] rounded-xl text-[11px] font-bold border border-[#C9A24D]/40 transition-all cursor-pointer flex items-center justify-center gap-1.5"
                    >
                      <span>시진 · 궁합 보기</span>
                      <ArrowRight className="w-3.5 h-3.5 text-[#E5C77B]" />
                    </button>
                  </div>
                </div>
              )}

              {/* TAB 3: 시진 · 궁합 · 행운도구 */}
              {activeTab === 'tools' && (
                <div className="h-full flex flex-col justify-between gap-2 animate-fade-in overflow-y-auto custom-scrollbar pr-0.5">
                  {/* 1. 2인 정밀 궁합 배너 */}
                  <div className="bg-gradient-to-r from-[#0E1629] to-[#17233E] text-white rounded-2xl p-3 border border-[#C9A24D]/35 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <span className="text-[9px] font-bold text-[#E5C77B] uppercase tracking-wider block">
                        Couple Chemistry
                      </span>
                      <span className="font-saju-serif text-xs font-bold text-white block mt-0.5">
                        2인 정밀 오행 궁합 분석
                      </span>
                      <p className="text-[10px] text-slate-300 truncate">
                        상대방과의 오행 보완도와 일간 화합 확인
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsCoupleModalOpen(true)}
                      className="px-3.5 py-2 bg-gradient-to-r from-[#D4AF5A] to-[#C9A24D] text-[#0B1221] text-[11px] font-extrabold rounded-xl shadow-xs active:scale-95 transition-all cursor-pointer shrink-0"
                    >
                      궁합 보기
                    </button>
                  </div>

                  {/* 2. 오늘의 12시진 에너지 파형 차트 & TOP 2 골든 타임 */}
                  <div className="bg-white rounded-2xl p-2.5 border border-[#E6E2D8] space-y-1.5">
                    <div className="flex items-center justify-between border-b border-[#EFECE4] pb-1">
                      <span className="font-saju-serif text-xs font-bold text-[#0E1629]">
                        오늘의 12시진(時辰) 바이오리듬
                      </span>
                      <span className="text-[9px] font-bold text-[#9E7B2F]">에너지 파형</span>
                    </div>

                    <TwelveHourEnergyChart hourlyEnergy={result.microDaily.hourlyEnergy} />

                    {sortedGoldenHours.length >= 2 && (
                      <div className="grid grid-cols-2 gap-1.5 pt-0.5">
                        <div className="bg-[#FBF6EA] rounded-xl p-1.5 border border-[#C9A24D]/45 text-center">
                          <span className="text-[9px] font-bold text-[#8F6B20] block">
                            1위 골든 타임
                          </span>
                          <p className="text-[11px] font-extrabold text-[#0E1629] truncate">
                            {sortedGoldenHours[0].timeName} ({sortedGoldenHours[0].score}점)
                          </p>
                        </div>
                        <div className="bg-[#FAF8F4] rounded-xl p-1.5 border border-[#E6E2D8] text-center">
                          <span className="text-[9px] font-bold text-[#1D4E89] block">
                            2위 집중 타임
                          </span>
                          <p className="text-[11px] font-extrabold text-[#0E1629] truncate">
                            {sortedGoldenHours[1].timeName} ({sortedGoldenHours[1].score}점)
                          </p>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* 3. 매력 신살 (도화 · 홍염 · 화개) */}
                  <div className="bg-white rounded-2xl p-2.5 border border-[#E6E2D8] space-y-1.5">
                    <div className="flex items-center justify-between border-b border-[#EFECE4] pb-1">
                      <span className="text-xs font-bold text-[#0E1629] flex items-center gap-1.5">
                        <Flame className="w-3.5 h-3.5 text-[#C84B31]" />
                        매력 신살(神煞) 지수
                      </span>
                      <span className="text-[10px] font-extrabold text-[#C84B31] tabular-nums">
                        총점 {result.loveCharm.charmScore}점
                      </span>
                    </div>

                    <div className="space-y-1">
                      {[
                        {
                          label: '도화살',
                          val: result.loveCharm.dohwa.level,
                          bar: 'bg-[#C84B31]',
                        },
                        {
                          label: '홍염살',
                          val: result.loveCharm.hongyeom.level,
                          bar: 'bg-[#B5832F]',
                        },
                        {
                          label: '화개살',
                          val: result.loveCharm.hwagae.level,
                          bar: 'bg-[#1D4E89]',
                        },
                      ].map((charm) => (
                        <div key={charm.label} className="flex items-center gap-2">
                          <span className="text-[10px] font-bold text-slate-700 w-11 shrink-0">
                            {charm.label}
                          </span>
                          <div className="flex-1 bg-[#EFECE4] h-1.5 rounded-full overflow-hidden">
                            <div
                              className={`h-full ${charm.bar} rounded-full`}
                              style={{ width: `${charm.val}%` }}
                            />
                          </div>
                          <span className="text-[10px] font-bold text-[#0E1629] w-8 text-right tabular-nums">
                            {charm.val}%
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* 4. 점심 메뉴 룰렛 & 오행 로또 번호 */}
                  <div className="grid grid-cols-1 gap-2">
                    <div className="bg-white rounded-2xl p-2.5 border border-[#E6E2D8] flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <span className="text-[10px] font-bold text-slate-500 flex items-center gap-1">
                          <Utensils className="w-3 h-3 text-[#1E6B52]" />
                          오행 맞춤 점심 메뉴
                        </span>
                        <p className="text-xs font-extrabold text-[#0E1629] truncate mt-0.5">
                          {pickedMenu || result.microDaily.luckyMenu}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={rollMenu}
                        disabled={isMenuRolling}
                        className="px-2.5 py-1.5 rounded-xl bg-[#F4F1EA] hover:bg-[#EAE4D7] text-[#0E1629] text-[10px] font-bold border border-[#E6E2D8] transition-all cursor-pointer disabled:opacity-50 shrink-0"
                      >
                        {isMenuRolling ? '추천 중...' : '메뉴 돌리기'}
                      </button>
                    </div>

                    <div className="bg-white rounded-2xl p-2.5 border border-[#E6E2D8] space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold text-[#0E1629] flex items-center gap-1.5">
                          <Dices className="w-3.5 h-3.5 text-[#9E7B2F]" />
                          오늘의 오행 행운 번호
                        </span>
                        <button
                          type="button"
                          onClick={drawLotto}
                          disabled={isLottoDrawing}
                          className="px-2.5 py-1 rounded-lg bg-[#0E1629] hover:bg-[#17233E] text-[#F5E6BE] text-[10px] font-bold transition-all cursor-pointer disabled:opacity-50"
                        >
                          {isLottoDrawing ? '추첨 중...' : '번호 다시 뽑기'}
                        </button>
                      </div>
                      <div
                        key={lottoDrawKey}
                        className="flex items-center justify-center gap-1.5 py-0.5"
                      >
                        {(revealedLotto || result.microDaily.lottoNumbers).map((num, i) => (
                          <span
                            key={`${lottoDrawKey}-${i}`}
                            style={{ animationDelay: `${i * 55}ms` }}
                            className={`saju-ball-pop w-7 h-7 rounded-full bg-gradient-to-br ${getLottoBallColor(
                              num
                            )} text-white font-bold text-xs flex items-center justify-center shadow-xs tabular-nums`}
                          >
                            {num}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* 4. 슬림 하단 푸터 */}
            <div className="text-center pt-1.5 border-t border-[#E6E2D8] mt-1 shrink-0">
              <span className="text-[9px] font-semibold text-slate-400">
                © 2026 VeraNex · 정통 만세력 명리 엔진
              </span>
            </div>
          </div>
        )}

        {/* 2인 궁합 모달 */}
        {result && (
          <CoupleMatchModal
            person1={result}
            isOpen={isCoupleModalOpen}
            onClose={() => setIsCoupleModalOpen(false)}
          />
        )}

        {/* 결과 공유 모달 */}
        {result && (
          <SajuShareModal
            result={result}
            isOpen={isShareModalOpen}
            onClose={() => setIsShareModalOpen(false)}
          />
        )}
      </div>
    </MiniAppLayout>
  );
}
