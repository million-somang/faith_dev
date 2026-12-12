import React from 'react';

export type AppDosaMood = 'idle' | 'loading' | 'result' | 'winking' | 'sparkle';

interface AppDosaCharacterProps {
  mood?: AppDosaMood;
  size?: 'sm' | 'md' | 'lg';
  speechBubble?: string;
  onClick?: () => void;
  className?: string;
}

const ELEMENT_DOTS = [
  { color: '#1E6B52', angle: -90 },
  { color: '#C84B31', angle: -18 },
  { color: '#B5832F', angle: 54 },
  { color: '#94A3B8', angle: 126 },
  { color: '#3B82F6', angle: 198 },
] as const;

const DEGREE_TICKS = Array.from({ length: 12 }, (_, idx) => idx * 30);

export const AppDosaCharacter: React.FC<AppDosaCharacterProps> = ({
  mood = 'idle',
  size = 'md',
  speechBubble,
  onClick,
  className = '',
}) => {
  const dim = size === 'sm' ? 54 : size === 'lg' ? 128 : 96;
  const outerDur = mood === 'loading' ? '14s' : '48s';
  const innerDur = mood === 'loading' ? '9s' : '32s';

  return (
    <div
      onClick={onClick}
      className={`relative inline-flex flex-col items-center select-none shrink-0 ${
        onClick ? 'cursor-pointer' : ''
      } ${className}`}
    >
      {speechBubble && (
        <div className="relative mb-2.5 px-3.5 py-1.5 bg-[#15213B]/95 border border-[#C9A24D]/45 rounded-full shadow-lg text-[#F5E6BE] text-[11px] font-semibold leading-snug max-w-[270px] text-center animate-bounce-subtle z-10">
          {speechBubble}
        </div>
      )}

      <div className="relative rounded-full transition-transform duration-300 hover:scale-105 active:scale-95">
        <svg
          width={dim}
          height={dim}
          viewBox="0 0 120 120"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="relative z-10 block rounded-full overflow-hidden"
          role="img"
          aria-label="베라 천문 혼천의 음양 엠블럼"
        >
          <defs>
            <linearGradient id="emblemGold" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#F5E6BE" />
              <stop offset="50%" stopColor="#C9A24D" />
              <stop offset="100%" stopColor="#8E6C27" />
            </linearGradient>
            <radialGradient id="emblemBg" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#1B2949" />
              <stop offset="100%" stopColor="#0B1221" />
            </radialGradient>
          </defs>

          <circle
            cx="60"
            cy="60"
            r="56"
            fill="url(#emblemBg)"
            stroke="url(#emblemGold)"
            strokeWidth="1.5"
            strokeOpacity="0.6"
          />

          {/* 외곽 12시진 눈금 회전 링 */}
          <g>
            <animateTransform
              attributeName="transform"
              type="rotate"
              from="0 60 60"
              to="360 60 60"
              dur={outerDur}
              repeatCount="indefinite"
            />
            <circle
              cx="60"
              cy="60"
              r="49"
              fill="none"
              stroke="#C9A24D"
              strokeWidth="0.8"
              strokeDasharray="2 3"
              strokeOpacity="0.45"
            />
            {DEGREE_TICKS.map((deg) => {
              const rad = (deg * Math.PI) / 180;
              const x1 = 60 + 46 * Math.cos(rad);
              const y1 = 60 + 46 * Math.sin(rad);
              const x2 = 60 + 52 * Math.cos(rad);
              const y2 = 60 + 52 * Math.sin(rad);
              return (
                <line
                  key={deg}
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  stroke="#E5C77B"
                  strokeWidth="1.1"
                  strokeOpacity="0.65"
                />
              );
            })}
          </g>

          {/* 중간 오행 5원색 궤도 링 */}
          <g>
            <animateTransform
              attributeName="transform"
              type="rotate"
              from="360 60 60"
              to="0 60 60"
              dur={innerDur}
              repeatCount="indefinite"
            />
            <circle
              cx="60"
              cy="60"
              r="36"
              fill="none"
              stroke="#E5C77B"
              strokeWidth="0.9"
              strokeOpacity="0.35"
            />
            {ELEMENT_DOTS.map((dot, idx) => {
              const rad = (dot.angle * Math.PI) / 180;
              const x = 60 + 36 * Math.cos(rad);
              const y = 60 + 36 * Math.sin(rad);
              return (
                <circle
                  key={idx}
                  cx={x}
                  cy={y}
                  r="4"
                  fill={dot.color}
                  stroke="#0E1629"
                  strokeWidth="1.4"
                />
              );
            })}
          </g>

          {/* 중앙 금박 음양 인장 */}
          <circle
            cx="60"
            cy="60"
            r="22"
            fill="#0E1629"
            stroke="url(#emblemGold)"
            strokeWidth="1.6"
          />
          <path
            d="M60 42 A18 18 0 0 1 60 78 A9 9 0 0 1 60 60 A9 9 0 0 0 60 42 Z"
            fill="url(#emblemGold)"
          />
          <circle cx="60" cy="51" r="2.3" fill="#0E1629" />
          <circle cx="60" cy="69" r="2.3" fill="#F5E6BE" />
        </svg>
      </div>
    </div>
  );
};

export default AppDosaCharacter;
