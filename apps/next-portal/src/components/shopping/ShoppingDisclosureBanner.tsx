import React from 'react';
import { COUPANG_PARTNERS_DISCLOSURE } from './shoppingUtils';

export interface ShoppingDisclosureBannerProps {
  variant?: 'top' | 'bottom';
  className?: string;
}

export function ShoppingDisclosureBanner({
  variant = 'top',
  className = '',
}: ShoppingDisclosureBannerProps) {
  const isBottom = variant === 'bottom';

  return (
    <aside
      role="note"
      aria-label="쿠팡 파트너스 활동 안내"
      className={`rounded-2xl border px-3.5 py-2.5 sm:px-4 sm:py-3 flex items-start sm:items-center gap-2.5 min-w-0 ${
        isBottom
          ? 'bg-slate-100/90 border-slate-200 text-slate-600'
          : 'bg-amber-50/80 border-amber-200/80 text-amber-950'
      } ${className}`}
    >
      <span
        className={`shrink-0 inline-flex items-center justify-center w-5 h-5 rounded-full text-[10px] font-black mt-0.5 sm:mt-0 ${
          isBottom
            ? 'bg-slate-200 text-slate-700'
            : 'bg-amber-200/80 text-amber-900'
        }`}
        aria-hidden="true"
      >
        i
      </span>
      <p className="text-[11px] sm:text-xs font-medium leading-relaxed min-w-0 break-words">
        {COUPANG_PARTNERS_DISCLOSURE}
      </p>
    </aside>
  );
}
