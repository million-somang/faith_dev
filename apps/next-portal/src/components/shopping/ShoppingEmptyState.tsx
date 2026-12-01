import React from 'react';

export interface ShoppingEmptyStateProps {
  activeKeyword?: string;
  hasActiveFilters?: boolean;
  onReset: () => void;
}

export function ShoppingEmptyState({
  activeKeyword,
  hasActiveFilters = false,
  onReset,
}: ShoppingEmptyStateProps) {
  return (
    <div className="text-center py-14 px-4 bg-white rounded-2xl border border-dashed border-slate-300 text-slate-500 space-y-3">
      <div className="w-12 h-12 mx-auto rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center">
        <i className="fas fa-bag-shopping text-xl" aria-hidden="true" />
      </div>
      <div className="space-y-1">
        <p className="text-[14px] sm:text-base font-extrabold text-slate-800">
          {activeKeyword
            ? `"${activeKeyword}"에 해당하는 상품을 찾지 못했습니다.`
            : hasActiveFilters
              ? '선택한 조건에 맞는 상품이 없습니다.'
              : '현재 표시할 상품이 없습니다.'}
        </p>
        <p className="text-[11px] sm:text-xs text-slate-400">
          {activeKeyword || hasActiveFilters
            ? '다른 검색어를 입력하거나 필터를 초기화해 전체 상품을 확인해 보세요.'
            : '등록된 추천 상품이나 실시간 쿠팡 API 결과가 준비되면 자동으로 표시됩니다.'}
        </p>
      </div>
      <button
        type="button"
        onClick={onReset}
        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-[12px] font-extrabold transition-colors cursor-pointer"
      >
        <i className="fas fa-rotate-left text-[11px]" aria-hidden="true" />
        <span>전체 상품 보기</span>
      </button>
    </div>
  );
}
