import React from 'react';
import Link from 'next/link';

interface SecondaryServiceItem {
  label: string;
  desc: string;
  href: string;
  icon: string;
  accentBg: string;
  accentText: string;
}

const SECONDARY_SERVICES: SecondaryServiceItem[] = [
  {
    label: '정통 사주 · 만세력',
    desc: '오행 분석 & 오늘의 운세',
    href: '/entertainment/saju',
    icon: 'fa-yin-yang',
    accentBg: 'bg-violet-50 border-violet-100',
    accentText: 'text-violet-600',
  },
  {
    label: '배당 · DSR 금융',
    desc: '대출한도 & 배당 시뮬레이터',
    href: '/finance/util',
    icon: 'fa-chart-pie',
    accentBg: 'bg-emerald-50 border-emerald-100',
    accentText: 'text-emerald-600',
  },
  {
    label: '심층 지식 가이드',
    desc: '금융·생활·게임 전략 아티클',
    href: '/guides',
    icon: 'fa-book-open-reader',
    accentBg: 'bg-teal-50 border-teal-100',
    accentText: 'text-teal-600',
  },
  {
    label: '편집 · 팩트체크 정책',
    desc: '콘텐츠 제작 및 검수 기준',
    href: '/editorial-policy',
    icon: 'fa-shield-check',
    accentBg: 'bg-sky-50 border-sky-100',
    accentText: 'text-sky-600',
  },
];

export const SecondaryServicesStrip: React.FC = () => {
  return (
    <section
      aria-label="VERA 부가 서비스 바로가기"
      className="bg-white rounded-3xl p-4 sm:p-5 border border-slate-200/90 shadow-sm"
    >
      <div className="flex items-center justify-between mb-3 px-1">
        <h2 className="text-sm font-black text-slate-900 flex items-center gap-2">
          <i className="fas fa-compass text-indigo-500"></i>
          <span>함께 이용하는 VERA 서비스</span>
        </h2>
        <span className="text-[11px] font-semibold text-slate-400">사주 · 금융 · 지식가이드 · 편집정책</span>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        {SECONDARY_SERVICES.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="group flex items-center gap-2.5 p-3 rounded-2xl border border-slate-200/80 hover:border-indigo-300 hover:bg-slate-50/80 transition-all min-w-0"
          >
            <span
              className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${item.accentBg} ${item.accentText}`}
            >
              <i className={`fas ${item.icon} text-sm`}></i>
            </span>
            <div className="min-w-0">
              <h3 className="text-xs sm:text-[13px] font-extrabold text-slate-900 group-hover:text-indigo-700 truncate">
                {item.label}
              </h3>
              <p className="text-[11px] text-slate-500 truncate">{item.desc}</p>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
};

export default SecondaryServicesStrip;
