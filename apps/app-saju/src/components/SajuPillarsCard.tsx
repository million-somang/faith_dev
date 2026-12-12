import React, { useState } from 'react';
import { RefreshCw } from 'lucide-react';
import type { PillarData } from '../utils/sajuCalculator';

interface SajuPillarsCardProps {
  pillars: {
    year: PillarData;
    month: PillarData;
    day: PillarData;
    time: PillarData;
  };
}

type ElementKey = 'wood' | 'fire' | 'earth' | 'metal' | 'water';

const TRADITIONAL_ELEM_STYLE: Record<
  ElementKey,
  { hex: string; pillBg: string; label: string }
> = {
  wood: { hex: '#1E6B52', pillBg: '#EAF4EF', label: '목(木)' },
  fire: { hex: '#C84B31', pillBg: '#FBECE9', label: '화(火)' },
  earth: { hex: '#B5832F', pillBg: '#F9F2E2', label: '토(土)' },
  metal: { hex: '#5B6B7C', pillBg: '#EDF0F4', label: '금(金)' },
  water: { hex: '#1D4E89', pillBg: '#E9F0FA', label: '수(水)' },
};

function extractHanja(raw: string): string {
  const match = raw.match(/\(([^)]+)\)/);
  return match && match[1] ? match[1] : raw.slice(0, 1);
}

function extractHangul(raw: string): string {
  return raw.split('(')[0] || raw;
}

export const SajuPillarsCard: React.FC<SajuPillarsCardProps> = ({ pillars }) => {
  const [flipped, setFlipped] = useState<Record<string, boolean>>({
    time: false,
    day: false,
    month: false,
    year: false,
  });

  const toggleFlip = (key: string) => {
    setFlipped((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const flipAll = () => {
    const anyFlipped = Object.values(flipped).some(Boolean);
    setFlipped({
      time: !anyFlipped,
      day: !anyFlipped,
      month: !anyFlipped,
      year: !anyFlipped,
    });
  };

  const pillarList: {
    key: 'time' | 'day' | 'month' | 'year';
    label: string;
    sub: string;
    isSelf?: boolean;
  }[] = [
    { key: 'time', label: '시주', sub: '미래' },
    { key: 'day', label: '일주', sub: '본원', isSelf: true },
    { key: 'month', label: '월주', sub: '사회' },
    { key: 'year', label: '년주', sub: '근본' },
  ];

  return (
    <div className="w-full bg-white rounded-2xl p-3 border border-[#E6E2D8] shadow-[0_4px_16px_-8px_rgba(14,22,41,0.1)] select-none">
      {/* 카드 헤더 */}
      <div className="flex items-center justify-between mb-2.5 px-0.5">
        <div className="flex items-center gap-1.5">
          <span className="w-1.5 h-1.5 rounded-full bg-[#C9A24D]" />
          <span className="font-saju-serif text-[13px] font-bold text-[#0E1629]">
            사주팔자 원국 (四柱八字)
          </span>
        </div>
        <button
          type="button"
          onClick={flipAll}
          className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#F4F1EA] hover:bg-[#EAE4D7] text-[#0E1629] text-[10px] font-bold border border-[#E6E2D8] transition-all cursor-pointer active:scale-95"
        >
          <RefreshCw className="w-2.5 h-2.5 text-[#9E7B2F]" />
          <span>오행 반전</span>
        </button>
      </div>

      {/* 4주 8자 3D 스프링 플립 그리드 */}
      <div className="grid grid-cols-4 gap-2">
        {pillarList.map(({ key, label, sub, isSelf }) => {
          const p = pillars[key];
          const isFlipped = flipped[key];
          const ganStyle = TRADITIONAL_ELEM_STYLE[p.ganElem] || TRADITIONAL_ELEM_STYLE.wood;
          const jiStyle = TRADITIONAL_ELEM_STYLE[p.jiElem] || TRADITIONAL_ELEM_STYLE.wood;

          return (
            <button
              key={key}
              type="button"
              onClick={() => toggleFlip(key)}
              aria-label={`${label} 카드 뒤집기`}
              className={`text-left cursor-pointer perspective-1000 transition-transform duration-200 hover:-translate-y-0.5 rounded-xl focus:outline-none ${
                isSelf ? 'saju-border-beam' : ''
              }`}
            >
              <div
                className={`relative w-full h-[146px] preserve-3d saju-flip-inner rounded-xl ${
                  isFlipped ? 'rotate-y-180' : ''
                }`}
              >
                {/* 1. 앞면 (Porcelain & Element Ink) */}
                <div
                  className={`absolute inset-0 backface-hidden rounded-xl p-1.5 flex flex-col justify-between items-center text-center border ${
                    isSelf
                      ? 'bg-[#FDF9EF] border-[#C9A24D]/80'
                      : 'bg-[#FAF8F4] border-[#E6E2D8]'
                  }`}
                >
                  <div className="w-full flex items-center justify-between px-1">
                    <span
                      className={`text-[10px] font-extrabold ${
                        isSelf ? 'text-[#8F6B20]' : 'text-[#0E1629]'
                      }`}
                    >
                      {label}
                    </span>
                    <span className="text-[9px] text-slate-400 font-semibold">{sub}</span>
                  </div>

                  {/* 천간 (Gan) */}
                  <div className="w-full bg-white rounded-lg py-1 px-1 border border-[#ECE8DE] flex flex-col items-center">
                    <span className="text-[9px] font-bold text-slate-400 leading-none">
                      {p.ganTenGod}
                    </span>
                    <div className="flex items-baseline gap-0.5 mt-0.5">
                      <span
                        className="font-saju-serif text-[17px] font-bold leading-none"
                        style={{ color: ganStyle.hex }}
                      >
                        {extractHanja(p.gan)}
                      </span>
                      <span className="text-[11px] font-bold text-slate-700 leading-none">
                        {extractHangul(p.gan)}
                      </span>
                    </div>
                  </div>

                  {/* 지지 (Ji) */}
                  <div className="w-full bg-white rounded-lg py-1 px-1 border border-[#ECE8DE] flex flex-col items-center">
                    <span className="text-[9px] font-bold text-slate-400 leading-none">
                      {p.jiTenGod}
                    </span>
                    <div className="flex items-baseline gap-0.5 mt-0.5">
                      <span
                        className="font-saju-serif text-[17px] font-bold leading-none"
                        style={{ color: jiStyle.hex }}
                      >
                        {extractHanja(p.ji)}
                      </span>
                      <span className="text-[11px] font-bold text-slate-700 leading-none">
                        {extractHangul(p.ji)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* 2. 뒷면 (Deep Celestial Navy + 지장간) */}
                <div className="absolute inset-0 backface-hidden rotate-y-180 bg-gradient-to-b from-[#0E1629] via-[#141F3A] to-[#0B1221] text-white rounded-xl p-1.5 flex flex-col justify-between items-center text-center border border-[#C9A24D]/55">
                  <span className="text-[9px] font-bold text-[#F5E6BE] tracking-wide">
                    {label} · 오행
                  </span>

                  <div className="w-full bg-white/[0.08] rounded-lg py-1 px-1 border border-white/10">
                    <span
                      className="text-[9px] font-bold block"
                      style={{ color: '#E5C77B' }}
                    >
                      천간 {ganStyle.label}
                    </span>
                    <span className="font-saju-serif text-xs font-bold text-white">
                      {p.gan}
                    </span>
                  </div>

                  <div className="w-full bg-white/[0.08] rounded-lg py-1 px-1 border border-white/10">
                    <span
                      className="text-[9px] font-bold block"
                      style={{ color: '#93C5FD' }}
                    >
                      지지 {jiStyle.label}
                    </span>
                    <span className="text-[8px] text-slate-300 truncate block mt-0.5">
                      {p.jijanggan.replace(/,/g, ' ')}
                    </span>
                  </div>
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};

export default SajuPillarsCard;
