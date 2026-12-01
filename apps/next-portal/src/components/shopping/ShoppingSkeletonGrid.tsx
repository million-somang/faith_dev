import React from 'react';

export interface ShoppingSkeletonGridProps {
  count?: number;
}

export function ShoppingSkeletonGrid({ count = 8 }: ShoppingSkeletonGridProps) {
  const placeholders = Array.from({ length: count }, (_, idx) => idx);

  return (
    <div
      role="status"
      aria-label="상품 목록을 불러오는 중"
      className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-4"
    >
      {placeholders.map((idx) => (
        <div
          key={`shopping-skeleton-${idx}`}
          className="animate-pulse bg-white rounded-2xl border border-slate-200/80 overflow-hidden flex flex-col"
        >
          <div className="aspect-square w-full bg-slate-100" />
          <div className="p-2.5 sm:p-3.5 space-y-2.5">
            <div className="h-3 w-1/3 bg-slate-200 rounded" />
            <div className="space-y-1.5">
              <div className="h-3.5 w-full bg-slate-200 rounded" />
              <div className="h-3.5 w-4/5 bg-slate-200 rounded" />
            </div>
            <div className="h-5 w-1/2 bg-slate-200 rounded" />
            <div className="pt-2 border-t border-slate-100 h-4 w-2/3 bg-slate-100 rounded" />
          </div>
        </div>
      ))}
    </div>
  );
}
