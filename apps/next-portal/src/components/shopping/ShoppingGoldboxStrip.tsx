import React from 'react';
import type { ShoppingProductDTO } from '../../types/shopping.types';
import { ShoppingProductCard } from './ShoppingProductCard';
import { shouldShowGoldbox } from './shoppingUtils';

export interface ShoppingGoldboxStripProps {
  items: ShoppingProductDTO[];
}

export function ShoppingGoldboxStrip({ items }: ShoppingGoldboxStripProps) {
  if (!shouldShowGoldbox(items)) {
    return null;
  }

  const featured = items.slice(0, 8);

  return (
    <section
      aria-label="오늘의 골드박스 특가"
      className="rounded-3xl bg-gradient-to-r from-amber-50/90 via-white to-rose-50/80 border border-amber-200/80 p-4 sm:p-5 space-y-3.5 min-w-0 overflow-hidden"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
        <div className="flex items-center gap-2 min-w-0">
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500 text-white text-[10px] font-black tracking-wide shrink-0">
            <i className="fas fa-bolt" aria-hidden="true" />
            <span>GOLDBOX</span>
          </span>
          <h2 className="text-[15px] sm:text-lg font-black text-slate-900 tracking-tight truncate">
            오늘의 골드박스 한정 특가
          </h2>
        </div>
        <span className="text-[11px] font-bold text-amber-800 shrink-0">
          쿠팡 실시간 특가 {featured.length}선
        </span>
      </div>

      <div className="flex overflow-x-auto snap-x hide-scrollbar gap-3 pb-1 lg:grid lg:grid-cols-4 lg:gap-4 lg:overflow-visible">
        {featured.map((item) => (
          <div
            key={`goldbox-${item.productId}`}
            className="shrink-0 w-[165px] sm:w-[205px] lg:w-auto snap-start min-w-0"
          >
            <ShoppingProductCard product={item} compact />
          </div>
        ))}
      </div>
    </section>
  );
}
