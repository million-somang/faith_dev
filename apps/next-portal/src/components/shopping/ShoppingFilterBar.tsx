import React from 'react';
import type {
  ShoppingCategoryItem,
  ShoppingSortOption,
} from '../../types/shopping.types';
import { SHOPPING_SORT_OPTIONS } from './shoppingUtils';

function normalizeFaIconClass(icon: string | null | undefined): string | null {
  if (typeof icon !== 'string') {
    return null;
  }
  const trimmed = icon.trim().replace(/\s+/g, ' ');
  if (!trimmed) {
    return null;
  }
  if (/^(?:fas|far|fab|fal|fat|fad|fa-solid|fa-regular|fa-brands)\s+/.test(trimmed)) {
    return trimmed;
  }
  return `fas ${trimmed}`;
}

export interface ShoppingFilterBarProps {
  categories: ShoppingCategoryItem[];
  selectedCategory: string;
  sort: ShoppingSortOption;
  rocketOnly: boolean;
  activeKeyword: string;
  totalCount: number;
  onSelectCategory: (categoryId: string) => void;
  onSelectSort: (sort: ShoppingSortOption) => void;
  onToggleRocket: () => void;
  onClearKeyword: () => void;
}

export function ShoppingFilterBar({
  categories,
  selectedCategory,
  sort,
  rocketOnly,
  activeKeyword,
  totalCount,
  onSelectCategory,
  onSelectSort,
  onToggleRocket,
  onClearKeyword,
}: ShoppingFilterBarProps) {
  return (
    <section
      aria-label="쇼핑 카테고리 및 정렬 필터"
      className="bg-white rounded-2xl border border-slate-200/90 p-3 sm:p-4 shadow-xs space-y-3 min-w-0"
    >
      <div className="flex items-center gap-1.5 overflow-x-auto hide-scrollbar pb-0.5">
        <button
          type="button"
          onClick={() => onSelectCategory('all')}
          className={`shrink-0 whitespace-nowrap px-3 py-1.5 rounded-full text-[11px] sm:text-xs font-extrabold transition-colors cursor-pointer ${
            selectedCategory === 'all'
              ? 'bg-slate-900 text-white shadow-xs'
              : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
          }`}
        >
          전체
        </button>

        {categories
          .filter((cat) => cat.id !== 'all')
          .map((cat) => {
            const isSelected = selectedCategory === cat.id;
            const iconClass = normalizeFaIconClass(cat.icon);
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => onSelectCategory(cat.id)}
                className={`shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] sm:text-xs font-bold transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-rose-600 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-700 hover:bg-rose-50 hover:text-rose-700'
                }`}
              >
                {iconClass && (
                  <i className={`${iconClass} text-[10px]`} aria-hidden="true" />
                )}
                <span>{cat.name}</span>
              </button>
            );
          })}
      </div>

      <div className="pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 min-w-0">
        <div className="flex items-center flex-wrap gap-2 min-w-0">
          <span className="text-[11px] sm:text-xs font-bold text-slate-600">
            총 <strong className="text-slate-900 font-black">{totalCount.toLocaleString('ko-KR')}</strong>개 상품
          </span>

          {activeKeyword && (
            <button
              type="button"
              onClick={onClearKeyword}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-50 border border-rose-200 text-rose-700 text-[11px] font-bold hover:bg-rose-100 transition-colors cursor-pointer"
            >
              <span className="truncate max-w-[140px]">&ldquo;{activeKeyword}&rdquo;</span>
              <i className="fas fa-xmark text-[10px]" aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            aria-pressed={rocketOnly}
            onClick={onToggleRocket}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] sm:text-xs font-extrabold border transition-colors cursor-pointer whitespace-nowrap ${
              rocketOnly
                ? 'bg-blue-600 border-blue-600 text-white shadow-xs'
                : 'bg-white border-slate-200 text-slate-600 hover:border-blue-300 hover:text-blue-700'
            }`}
          >
            <i className="fas fa-rocket text-[10px]" aria-hidden="true" />
            <span>로켓배송만</span>
          </button>

          <select
            aria-label="상품 정렬 기준"
            value={sort}
            onChange={(e) => onSelectSort(e.target.value as ShoppingSortOption)}
            className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] sm:text-xs font-bold text-slate-700 focus:outline-none focus:border-rose-400 cursor-pointer"
          >
            {SHOPPING_SORT_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </div>
    </section>
  );
}
