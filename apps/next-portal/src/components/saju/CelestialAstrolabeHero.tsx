'use client';

import React from 'react';

interface IconProps {
  className?: string;
}

const SparklesIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    className={className}
  >
    <path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z" />
    <path d="M5 17v3" />
    <path d="M3.5 18.5h3" />
    <path d="M18.5 3.5v2" />
    <path d="M17.5 4.5h2" />
  </svg>
);

const ArrowRightIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    className={className}
  >
    <path d="M5 12h14" />
    <path d="m12 5 7 7-7 7" />
  </svg>
);

const BellIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    className={className}
  >
    <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
    <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
  </svg>
);

const ShareIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    className={className}
  >
    <circle cx="18" cy="5" r="3" />
    <circle cx="6" cy="12" r="3" />
    <circle cx="18" cy="19" r="3" />
    <line x1="8.59" x2="15.42" y1="13.51" y2="17.49" />
    <line x1="15.41" x2="8.59" y1="6.51" y2="10.49" />
  </svg>
);

interface CelestialAstrolabeHeroProps {
  onStartSaju: () => void;
  onNudgeClick: () => void;
  onShare: () => void;
}

const EARTHLY_BRANCHES = [
  '子',
  '丑',
  '寅',
  '卯',
  '辰',
  '巳',
  '午',
  '未',
  '申',
  '酉',
  '戌',
  '亥',
] as const;

const FIVE_ELEMENT_NODES = [
  { label: '木', name: '송녹', color: '#1E6B52', angle: -90 },
  { label: '火', name: '주홍', color: '#C84B31', angle: -18 },
  { label: '土', name: '황토', color: '#B5832F', angle: 54 },
  { label: '金', name: '백은', color: '#94A3B8', angle: 126 },
  { label: '水', name: '현청', color: '#3B82F6', angle: 198 },
] as const;

const PREVIEW_PILLARS = [
  { key: '시주', gan: '戊', ji: '午', elemColor: '#C84B31', isSelf: false },
  { key: '일주', gan: '甲', ji: '子', elemColor: '#C9A24D', isSelf: true },
  { key: '월주', gan: '丙', ji: '申', elemColor: '#1E6B52', isSelf: false },
  { key: '년주', gan: '丙', ji: '子', elemColor: '#3B82F6', isSelf: false },
] as const;

const STAR_COORDS = [
  { cx: 28, cy: 42, r: 1.2, o: 0.45 },
  { cx: 274, cy: 36, r: 1.5, o: 0.55 },
  { cx: 46, cy: 258, r: 1.1, o: 0.4 },
  { cx: 262, cy: 254, r: 1.4, o: 0.5 },
  { cx: 152, cy: 14, r: 1.1, o: 0.35 },
  { cx: 18, cy: 150, r: 1.0, o: 0.3 },
] as const;

export const CelestialAstrolabeHero: React.FC<CelestialAstrolabeHeroProps> = ({
  onStartSaju,
  onNudgeClick,
  onShare,
}) => {
  return (
    <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#0E1629] via-[#131D36] to-[#0B1221] text-white border border-[#C9A24D]/30 shadow-[0_24px_60px_-20px_rgba(14,22,41,0.55)] px-6 py-9 sm:px-12 sm:py-12 lg:py-14">
      {/* Aceternity-inspired radial spotlight & subtle celestial haze */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-28 -left-24 h-80 w-80 rounded-full bg-[#C9A24D]/15 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-32 right-8 h-96 w-96 rounded-full bg-indigo-500/15 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#C9A24D]/60 to-transparent"
      />

      <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-6 items-center">
        {/* 좌측: 에디토리얼 타이틀 & CTA */}
        <div className="lg:col-span-7 space-y-6">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/[0.06] border border-[#C9A24D]/35 backdrop-blur-sm">
            <SparklesIcon className="w-3.5 h-3.5 text-[#E5C77B]" />
            <span className="text-xs font-semibold tracking-wide text-[#F3E5BF]">
              24절기 천문역법 · 정통 만세력 엔진
            </span>
          </div>

          <h1 className="font-[var(--font-gowun-batang)] text-3xl sm:text-4xl lg:text-[42px] font-bold leading-[1.24] tracking-tight text-[#FCFBF7]">
            생년월일에 새겨진 오행의 지도,
            <br />
            <span className="bg-gradient-to-r from-[#F5E6BE] via-[#D8B566] to-[#F3DFAA] bg-clip-text text-transparent">
              나를 읽는 정통 만세력 사주
            </span>
          </h1>

          <p className="text-slate-300/90 text-sm sm:text-base leading-relaxed max-w-xl">
            사주팔자는 정해진 운명을 단정 짓는 것이 아니라, 타고난 기질과 에너지의 균형을 읽는
            고전 지혜입니다. 사주 원국 8글자의 조화와 오늘의 시진 흐름을 한눈에 짚어드립니다.
          </p>

          <div className="pt-1 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onStartSaju}
              className="group px-7 py-3.5 rounded-xl bg-gradient-to-r from-[#D4AF5A] via-[#C9A24D] to-[#B88D36] hover:brightness-110 text-[#0B1221] text-sm sm:text-base font-extrabold shadow-[0_10px_28px_-8px_rgba(201,162,77,0.55)] transition-all duration-200 flex items-center gap-2.5 active:scale-[0.98] cursor-pointer"
            >
              <span>만세력 · 사주 풀이 시작하기</span>
              <ArrowRightIcon className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5" />
            </button>

            <button
              type="button"
              onClick={onNudgeClick}
              className="px-5 py-3.5 rounded-xl bg-white/[0.07] hover:bg-white/[0.12] text-[#F4EFE4] text-sm font-semibold border border-white/15 hover:border-[#C9A24D]/45 transition-all flex items-center gap-2 cursor-pointer"
            >
              <BellIcon className="w-4 h-4 text-[#E5C77B]" />
              <span>매일 운세 알림</span>
            </button>

            <button
              type="button"
              onClick={onShare}
              aria-label="사주 페이지 공유하기"
              className="px-4 py-3.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] text-slate-300 hover:text-white text-sm font-medium border border-white/10 transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <ShareIcon className="w-4 h-4 text-slate-300" />
              <span>공유</span>
            </button>
          </div>

          {/* 3대 핵심 신뢰 지표 스트립 */}
          <div className="pt-2 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-slate-400">
            <span className="flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-[#1E6B52]" />
              회원가입 없이 100% 무료
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-[#C9A24D]" />
              개인정보 브라우저 로컬 연산
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-sky-400" />
              원국 8자 · 오행 레이더 · 2인 궁합
            </span>
          </div>
        </div>

        {/* 우측: 혼천의(渾天儀) 회전 아스트롤라베 + 4주 원국 프리뷰 */}
        <div className="lg:col-span-5 flex flex-col items-center justify-center">
          <div className="relative w-full max-w-[330px] rounded-2xl bg-white/[0.04] border border-[#C9A24D]/25 p-5 backdrop-blur-md shadow-inner">
            {/* 회전하는 천문 혼천의 SVG */}
            <div className="relative mx-auto w-[230px] h-[230px] sm:w-[250px] sm:h-[250px] flex items-center justify-center">
              <svg
                viewBox="0 0 300 300"
                className="w-full h-full overflow-visible select-none"
                role="img"
                aria-label="12지지 및 오행 천문 혼천의 다이어그램"
              >
                <defs>
                  <radialGradient id="honcheoniGlow" cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor="#C9A24D" stopOpacity="0.22" />
                    <stop offset="65%" stopColor="#4F46E5" stopOpacity="0.06" />
                    <stop offset="100%" stopColor="#0E1629" stopOpacity="0" />
                  </radialGradient>
                  <linearGradient id="goldRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#F5E6BE" />
                    <stop offset="50%" stopColor="#C9A24D" />
                    <stop offset="100%" stopColor="#8A6B29" />
                  </linearGradient>
                </defs>

                <circle cx="150" cy="150" r="142" fill="url(#honcheoniGlow)" />

                {/* 정적 별빛 점 */}
                {STAR_COORDS.map((star, idx) => (
                  <circle
                    key={idx}
                    cx={star.cx}
                    cy={star.cy}
                    r={star.r}
                    fill="#F5E6BE"
                    opacity={star.o}
                  />
                ))}

                {/* 외곽 눈금 및 12지지(子~亥) 회전 링 */}
                <g>
                  <animateTransform
                    attributeName="transform"
                    type="rotate"
                    from="0 150 150"
                    to="360 150 150"
                    dur="72s"
                    repeatCount="indefinite"
                  />
                  <circle
                    cx="150"
                    cy="150"
                    r="134"
                    fill="none"
                    stroke="url(#goldRingGrad)"
                    strokeWidth="1.2"
                    strokeOpacity="0.45"
                  />
                  <circle
                    cx="150"
                    cy="150"
                    r="112"
                    fill="none"
                    stroke="#C9A24D"
                    strokeWidth="0.7"
                    strokeDasharray="3 4"
                    strokeOpacity="0.35"
                  />
                  {EARTHLY_BRANCHES.map((branch, idx) => {
                    const deg = idx * 30 - 90;
                    const rad = (deg * Math.PI) / 180;
                    const x = Number((150 + 123 * Math.cos(rad)).toFixed(2));
                    const y = Number((150 + 123 * Math.sin(rad)).toFixed(2));
                    return (
                      <text
                        key={branch}
                        x={x}
                        y={y}
                        textAnchor="middle"
                        dominantBaseline="central"
                        fill="#E8D8AE"
                        fontSize="12"
                        fontWeight="700"
                        style={{ fontFamily: 'var(--font-gowun-batang), serif' }}
                      >
                        {branch}
                      </text>
                    );
                  })}
                </g>

                {/* 중간 오행(木火土金水) 역방향 회전 링 */}
                <g>
                  <animateTransform
                    attributeName="transform"
                    type="rotate"
                    from="360 150 150"
                    to="0 150 150"
                    dur="48s"
                    repeatCount="indefinite"
                  />
                  <circle
                    cx="150"
                    cy="150"
                    r="86"
                    fill="none"
                    stroke="#94A3B8"
                    strokeWidth="0.9"
                    strokeOpacity="0.28"
                  />
                  <polygon
                    points={FIVE_ELEMENT_NODES.map((node) => {
                      const rad = (node.angle * Math.PI) / 180;
                    const px = Number((150 + 86 * Math.cos(rad)).toFixed(2));
                      const py = Number((150 + 86 * Math.sin(rad)).toFixed(2));
                      return `${px},${py}`;
                    }).join(' ')}
                    fill="none"
                    stroke="#C9A24D"
                    strokeWidth="0.8"
                    strokeOpacity="0.35"
                  />
                  {FIVE_ELEMENT_NODES.map((node) => {
                    const rad = (node.angle * Math.PI) / 180;
                    const x = Number((150 + 86 * Math.cos(rad)).toFixed(2));
                    const y = Number((150 + 86 * Math.sin(rad)).toFixed(2));
                    return (
                      <g key={node.label}>
                        <circle
                          cx={x}
                          cy={y}
                          r="14"
                          fill="#0E1629"
                          stroke={node.color}
                          strokeWidth="1.6"
                        />
                        <text
                          x={x}
                          y={y}
                          textAnchor="middle"
                          dominantBaseline="central"
                          fill="#FCFBF7"
                          fontSize="11"
                          fontWeight="700"
                          style={{ fontFamily: 'var(--font-gowun-batang), serif' }}
                        >
                          {node.label}
                        </text>
                      </g>
                    );
                  })}
                </g>

                {/* 중앙 금박 음양(太極) 인장 */}
                <circle
                  cx="150"
                  cy="150"
                  r="40"
                  fill="#0B1221"
                  stroke="url(#goldRingGrad)"
                  strokeWidth="1.8"
                />
                <circle
                  cx="150"
                  cy="150"
                  r="33"
                  fill="none"
                  stroke="#C9A24D"
                  strokeWidth="0.7"
                  strokeOpacity="0.4"
                />
                <path
                  d="M150 124 A26 26 0 0 1 150 176 A13 13 0 0 1 150 150 A13 13 0 0 0 150 124 Z"
                  fill="url(#goldRingGrad)"
                  opacity="0.92"
                />
                <circle cx="150" cy="137" r="3.4" fill="#0B1221" />
                <circle cx="150" cy="163" r="3.4" fill="#E5C77B" />
              </svg>
            </div>

            {/* 하단 4주 원국 샘플 프리뷰 */}
            <div className="mt-3 pt-3 border-t border-white/10">
              <div className="flex items-center justify-between text-[10px] text-slate-400 mb-2 px-0.5">
                <span className="font-semibold text-[#E5C77B] tracking-wider uppercase">
                  Four Pillars Preview
                </span>
                <span>사주 4주 8자 원국표</span>
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {PREVIEW_PILLARS.map((p) => (
                  <button
                    key={p.key}
                    type="button"
                    onClick={onStartSaju}
                    className={`rounded-xl py-2 px-1 text-center transition-all cursor-pointer ${
                      p.isSelf
                        ? 'bg-[#C9A24D]/15 border border-[#C9A24D]/70 shadow-[0_0_16px_-4px_rgba(201,162,77,0.45)]'
                        : 'bg-white/[0.04] hover:bg-white/[0.08] border border-white/10'
                    }`}
                  >
                    <span
                      className={`block text-[10px] font-bold ${
                        p.isSelf ? 'text-[#F5E6BE]' : 'text-slate-400'
                      }`}
                    >
                      {p.key}
                    </span>
                    <span className="font-[var(--font-gowun-batang)] block text-base font-bold text-white leading-tight mt-0.5">
                      {p.gan}
                    </span>
                    <span
                      className="font-[var(--font-gowun-batang)] block text-base font-bold leading-tight"
                      style={{ color: p.isSelf ? '#F5E6BE' : p.elemColor }}
                    >
                      {p.ji}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default CelestialAstrolabeHero;
