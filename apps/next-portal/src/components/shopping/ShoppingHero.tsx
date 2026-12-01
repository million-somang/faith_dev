import React from 'react';
import { SHOPPING_QUICK_KEYWORDS } from './shoppingUtils';

export interface ShoppingHeroProps {
  searchInput: string;
  activeKeyword: string;
  onSearchInputChange: (value: string) => void;
  onSubmitSearch: (keyword: string) => void;
  onClearSearch: () => void;
  quickKeywords?: readonly string[];
}

export function ShoppingHero({
  searchInput,
  activeKeyword,
  onSearchInputChange,
  onSubmitSearch,
  onClearSearch,
  quickKeywords = SHOPPING_QUICK_KEYWORDS,
}: ShoppingHeroProps) {
  const handleFormSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    onSubmitSearch(searchInput.trim());
  };

  return (
    <section
      aria-label="VERA 쇼핑 검색 및 특가 안내"
      className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-950 via-slate-900 to-rose-950 text-white p-5 sm:p-8 shadow-xl border border-white/10"
    >
      <div
        className="pointer-events-none absolute -top-20 -right-16 w-64 h-64 rounded-full bg-rose-500/20 blur-3xl"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -bottom-24 -left-12 w-56 h-56 rounded-full bg-blue-500/15 blur-3xl"
        aria-hidden="true"
      />

      <div className="relative z-10 flex flex-col lg:flex-row lg:items-end justify-between gap-5 min-w-0">
        <div className="space-y-2.5 max-w-2xl min-w-0">
          <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-white/10 border border-white/15 text-[11px] font-black tracking-wide text-rose-200">
            <i className="fas fa-bag-shopping text-rose-400" aria-hidden="true" />
            <span>VERA SHOPPING · 쿠팡 특가 큐레이션</span>
          </div>
          <h1 className="text-xl sm:text-3xl font-black tracking-tight leading-snug text-white">
            오늘의 쿠팡 특가 &amp; 로켓배송 인기 상품
          </h1>
          <p className="text-[12px] sm:text-sm text-slate-300 leading-relaxed">
            실시간 골드박스 특가와 카테고리별 베스트 상품을 한곳에서 비교하고, 클릭 한 번으로 쿠팡 상품 페이지로 바로 이동하세요.
          </p>
        </div>

        <div className="w-full lg:w-[400px] shrink-0 space-y-2.5 min-w-0">
          <form onSubmit={handleFormSubmit} className="relative flex items-center min-w-0">
            <label htmlFor="shopping-search-input" className="sr-only">
              쿠팡 상품 검색
            </label>
            <input
              id="shopping-search-input"
              type="search"
              value={searchInput}
              onChange={(e) => onSearchInputChange(e.target.value)}
              placeholder="찾으시는 상품명 또는 브랜드 검색"
              className="w-full rounded-2xl bg-white text-slate-900 placeholder:text-slate-400 pl-4 pr-20 py-3 text-[13px] sm:text-sm font-semibold shadow-lg border-2 border-transparent focus:border-rose-400 focus:outline-none min-w-0"
            />
            {(searchInput || activeKeyword) && (
              <button
                type="button"
                onClick={onClearSearch}
                aria-label="검색어 지우기"
                className="absolute right-14 w-7 h-7 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 flex items-center justify-center transition-colors cursor-pointer"
              >
                <i className="fas fa-xmark text-xs" aria-hidden="true" />
              </button>
            )}
            <button
              type="submit"
              aria-label="상품 검색"
              className="absolute right-1.5 px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-[12px] font-extrabold transition-colors cursor-pointer shadow-xs"
            >
              검색
            </button>
          </form>

          <div className="flex items-center gap-1.5 overflow-x-auto hide-scrollbar pb-0.5">
            <span className="text-[10px] font-bold text-slate-400 shrink-0">인기 검색</span>
            {quickKeywords.map((kw) => {
              const isSelected = activeKeyword === kw;
              return (
                <button
                  key={kw}
                  type="button"
                  onClick={() => onSubmitSearch(kw)}
                  className={`shrink-0 px-2.5 py-1 rounded-full text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap border ${
                    isSelected
                      ? 'bg-rose-500 text-white border-rose-400'
                      : 'bg-white/10 text-slate-200 border-white/15 hover:bg-white/20'
                  }`}
                >
                  #{kw}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
