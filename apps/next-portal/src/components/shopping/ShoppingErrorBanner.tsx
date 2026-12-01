import React from 'react';

export interface ShoppingErrorBannerProps {
  message?: string;
  isRetrying: boolean;
  onRetry: () => void;
}

export function ShoppingErrorBanner({
  message,
  isRetrying,
  onRetry,
}: ShoppingErrorBannerProps) {
  return (
    <div
      role="alert"
      className="rounded-2xl border border-amber-200 bg-amber-50/90 px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
    >
      <div className="flex items-start gap-2.5 min-w-0">
        <i
          className="fas fa-circle-exclamation text-amber-600 text-base mt-0.5 shrink-0"
          aria-hidden="true"
        />
        <div className="min-w-0">
          <p className="text-[13px] sm:text-sm font-extrabold text-amber-950">
            상품 정보를 불러오지 못했습니다. 잠시 후 다시 시도해주세요.
          </p>
          <p className="text-[11px] sm:text-xs text-amber-800 mt-0.5 break-words">
            {message ||
              '쿠팡 파트너스 API 응답이 지연되었거나 연결 상태를 확인하는 중입니다.'}
          </p>
        </div>
      </div>

      <button
        type="button"
        onClick={onRetry}
        disabled={isRetrying}
        className="shrink-0 inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:bg-amber-400 text-white text-[12px] font-extrabold transition-colors cursor-pointer disabled:cursor-not-allowed"
      >
        <i
          className={`fas ${isRetrying ? 'fa-spinner fa-spin' : 'fa-rotate-right'}`}
          aria-hidden="true"
        />
        <span>{isRetrying ? '불러오는 중...' : '다시 불러오기'}</span>
      </button>
    </div>
  );
}
