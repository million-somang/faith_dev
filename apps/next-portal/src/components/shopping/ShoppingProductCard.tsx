import React from 'react';
import type { ShoppingProductDTO } from '../../types/shopping.types';
import {
  fireShoppingClick,
  formatDiscountBadge,
  formatKrwPrice,
  formatRating,
  formatReviewCount,
  normalizeSafeImageUrl,
  normalizeSafeProductUrl,
} from './shoppingUtils';

export interface ShoppingProductCardProps {
  product: ShoppingProductDTO;
  compact?: boolean;
}

export function ShoppingProductCard({
  product,
  compact = false,
}: ShoppingProductCardProps) {
  const safeUrl = normalizeSafeProductUrl(product.productUrl);
  const safeImageUrl = normalizeSafeImageUrl(product.productImage);
  const discountLabel = formatDiscountBadge(product.discountRate);
  const priceLabel = formatKrwPrice(product.productPrice);
  const originalPriceLabel =
    product.originalPrice !== null &&
    product.originalPrice > product.productPrice
      ? formatKrwPrice(product.originalPrice)
      : '';
  const reviewCountLabel = formatReviewCount(product.reviewCount);
  const ratingLabel = formatRating(product.rating);

  const cardInner = (
    <>
      <div className="relative aspect-square w-full overflow-hidden bg-slate-50 border-b border-slate-100">
        {safeImageUrl ? (
          <>
            <img
              src={safeImageUrl}
              alt={product.productName}
              loading="lazy"
              className="w-full h-full object-contain p-2 sm:p-3 group-hover:scale-[1.03] transition-transform duration-300"
              onError={(e) => {
                e.currentTarget.style.display = 'none';
                const fallbackEl = e.currentTarget.nextElementSibling;
                if (fallbackEl) {
                  fallbackEl.classList.remove('hidden');
                  fallbackEl.classList.add('flex');
                }
              }}
            />
            <div className="hidden w-full h-full items-center justify-center flex-col gap-1.5 text-slate-300 bg-slate-50">
              <i className="fas fa-bag-shopping text-2xl" aria-hidden="true" />
              <span className="text-[10px] font-bold text-slate-400">이미지 준비 중</span>
            </div>
          </>
        ) : (
          <div className="flex w-full h-full items-center justify-center flex-col gap-1.5 text-slate-300 bg-slate-50">
            <i className="fas fa-bag-shopping text-2xl" aria-hidden="true" />
            <span className="text-[10px] font-bold text-slate-400">이미지 준비 중</span>
          </div>
        )}

        {discountLabel && (
          <span className="absolute top-2 left-2 px-1.5 py-0.5 rounded-md bg-rose-600 text-white text-[10px] font-black shadow-xs leading-tight">
            {discountLabel}
          </span>
        )}

        {product.badgeTag && (
          <span className="absolute top-2 right-2 max-w-[58%] truncate px-1.5 py-0.5 rounded-md bg-slate-900/85 text-white text-[10px] font-bold shadow-xs leading-tight">
            {product.badgeTag}
          </span>
        )}

        {product.isRocket && (
          <span className="absolute bottom-2 left-2 inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-blue-600 text-white text-[10px] font-black shadow-xs leading-tight">
            <i className="fas fa-rocket text-[9px]" aria-hidden="true" />
            <span>로켓배송</span>
          </span>
        )}
      </div>

      <div
        className={`flex-1 flex flex-col justify-between gap-2 min-w-0 ${
          compact ? 'p-2.5' : 'p-2.5 sm:p-3.5'
        }`}
      >
        <div className="space-y-1.5 min-w-0">
          {product.curationPoint && (
            <p className="text-[10px] font-bold text-indigo-700 bg-indigo-50/90 px-2 py-0.5 rounded-md truncate">
              {product.curationPoint}
            </p>
          )}

          {(product.categoryName || product.isFreeShipping) && (
            <div className="flex items-center gap-1 flex-wrap min-w-0">
              {product.categoryName && (
                <span className="text-[10px] font-semibold text-slate-500 truncate max-w-full">
                  {product.categoryName}
                </span>
              )}
              {product.isFreeShipping && (
                <span className="shrink-0 text-[10px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded">
                  무료배송
                </span>
              )}
            </div>
          )}

          <h3 className="text-[13px] sm:text-sm font-bold text-slate-900 line-clamp-2 leading-snug group-hover:text-rose-600 transition-colors min-w-0">
            {product.productName}
          </h3>
        </div>

        <div className="space-y-1.5 min-w-0">
          <div className="flex items-baseline flex-wrap gap-x-1.5 gap-y-0.5 min-w-0">
            <span className="text-[15px] sm:text-base font-black text-rose-600 font-mono tracking-tight">
              {priceLabel || '가격 확인'}
            </span>
            {originalPriceLabel && (
              <span className="text-[10px] sm:text-xs text-slate-400 line-through font-mono">
                {originalPriceLabel}
              </span>
            )}
          </div>

          {ratingLabel && (
            <div className="flex items-center gap-1 text-[10px] sm:text-[11px] font-semibold text-slate-500 min-w-0">
              <i className="fas fa-star text-amber-400 text-[10px]" aria-hidden="true" />
              <span className="text-slate-700 font-bold">{ratingLabel}</span>
              {reviewCountLabel && <span className="truncate">({reviewCountLabel})</span>}
            </div>
          )}

          <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-1 text-[11px] font-extrabold text-slate-700 group-hover:text-rose-600 transition-colors min-w-0">
            <span className="truncate">{safeUrl ? '쿠팡에서 보기' : '상품 링크 준비 중'}</span>
            {safeUrl && (
              <i
                className="fas fa-arrow-up-right-from-square text-[10px] shrink-0"
                aria-hidden="true"
              />
            )}
          </div>
        </div>
      </div>
    </>
  );

  const sharedClassName =
    'group flex flex-col justify-between h-full min-w-0 overflow-hidden bg-white rounded-2xl border border-slate-200/90 shadow-xs hover:shadow-md hover:border-rose-200 transition-all duration-200';

  if (!safeUrl) {
    return (
      <div aria-disabled="true" className={`${sharedClassName} opacity-80`}>
        {cardInner}
      </div>
    );
  }

  return (
    <a
      href={safeUrl}
      target="_blank"
      rel="noopener noreferrer"
      referrerPolicy="unsafe-url"
      onClick={() =>
        fireShoppingClick({
          id: product.id,
          productId: product.productId,
        })
      }
      className={sharedClassName}
    >
      {cardInner}
    </a>
  );
}
