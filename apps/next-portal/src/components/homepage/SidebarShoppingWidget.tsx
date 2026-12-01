'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Card } from '@faithportal/ui';
import type {
  ShoppingListApiResponse,
  ShoppingProductDTO,
} from '../../types/shopping.types';
import {
  fireShoppingClick,
  formatDiscountBadge,
  formatKrwPrice,
  normalizeSafeImageUrl,
  normalizeSafeProductUrl,
} from '../shopping/shoppingUtils';

export const SidebarShoppingWidget: React.FC = () => {
  const [items, setItems] = useState<ShoppingProductDTO[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [hasError, setHasError] = useState<boolean>(false);
  const mountedRef = useRef<boolean>(true);
  const abortControllerRef = useRef<AbortController | null>(null);

  const loadViralItems = useCallback(async () => {
    setLoading(true);
    setHasError(false);

    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;
    const timeoutId = setTimeout(() => controller.abort(), 8000);

    try {
      const res = await fetch('/api/shopping/viral', {
        cache: 'no-store',
        signal: controller.signal,
      });
      if (!res.ok) {
        if (mountedRef.current) {
          setItems([]);
          setHasError(true);
        }
        return;
      }

      const json = (await res.json()) as ShoppingListApiResponse;
      if (!mountedRef.current) return;

      if (json?.success !== false && Array.isArray(json?.data)) {
        setItems(json.data.slice(0, 3));
        setHasError(false);
      } else {
        setItems([]);
        setHasError(true);
      }
    } catch {
      if (mountedRef.current) {
        setItems([]);
        setHasError(true);
      }
    } finally {
      clearTimeout(timeoutId);
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }
      if (mountedRef.current) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    void loadViralItems();
    return () => {
      mountedRef.current = false;
      abortControllerRef.current?.abort();
    };
  }, [loadViralItems]);

  return (
    <Card className="p-5 bg-white border border-slate-200/90 shadow-sm hover:shadow-md transition-all rounded-3xl flex flex-col justify-between min-w-0">
      <div>
        <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-3.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-rose-600 to-pink-500 text-white flex items-center justify-center text-xs font-black shadow-sm shrink-0">
              <i className="fas fa-bag-shopping" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h3 className="font-extrabold text-slate-900 text-sm tracking-tight flex items-center gap-1.5 truncate">
                <span>오늘의 핫딜 &amp; 추천템</span>
                <span className="text-[9px] font-black px-1.5 py-0.5 rounded-full bg-rose-100 text-rose-700 shrink-0">
                  HOT
                </span>
              </h3>
            </div>
          </div>
          <Link
            href="/shopping"
            className="text-[11px] font-extrabold text-rose-600 hover:text-rose-700 flex items-center gap-0.5 transition-colors shrink-0"
          >
            <span>더보기</span>
            <i className="fas fa-chevron-right text-[8px]" aria-hidden="true" />
          </Link>
        </div>

        {loading ? (
          <div className="space-y-2.5" role="status" aria-label="추천 상품 로딩 중">
            {[0, 1, 2].map((idx) => (
              <div
                key={`sidebar-shopping-skeleton-${idx}`}
                className="animate-pulse flex items-center gap-3 p-2.5 rounded-2xl bg-slate-50 border border-slate-100"
              >
                <div className="w-14 h-14 rounded-xl bg-slate-200 shrink-0" />
                <div className="flex-1 space-y-2 min-w-0">
                  <div className="h-3 w-3/4 bg-slate-200 rounded" />
                  <div className="h-3.5 w-1/2 bg-slate-200 rounded" />
                </div>
              </div>
            ))}
          </div>
        ) : hasError ? (
          <div className="rounded-2xl border border-amber-200 bg-amber-50/80 p-3.5 text-center space-y-2">
            <p className="text-[11px] font-bold text-amber-900">
              추천 상품을 불러오지 못했습니다.
            </p>
            <button
              type="button"
              onClick={() => void loadViralItems()}
              className="px-3 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-bold transition-colors cursor-pointer"
            >
              다시 시도
            </button>
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/80 p-4 text-center">
            <p className="text-[11px] font-semibold text-slate-500">
              현재 표시할 인기 추천 상품이 없습니다.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {items.map((item) => {
              const safeUrl = normalizeSafeProductUrl(item.productUrl);
              const safeImageUrl = normalizeSafeImageUrl(item.productImage);
              const discountLabel = formatDiscountBadge(item.discountRate);
              const priceLabel = formatKrwPrice(item.productPrice);
              const originalPriceLabel =
                item.originalPrice !== null && item.originalPrice > item.productPrice
                  ? formatKrwPrice(item.originalPrice)
                  : '';

              const rowContent = (
                <>
                  <div className="relative w-14 h-14 rounded-xl overflow-hidden shrink-0 bg-slate-100 border border-slate-200">
                    {safeImageUrl ? (
                      <>
                        <img
                          src={safeImageUrl}
                          alt={item.productName}
                          className="w-full h-full object-contain p-1 group-hover:scale-105 transition-transform duration-300"
                          loading="lazy"
                          onError={(e) => {
                            e.currentTarget.style.display = 'none';
                            const fallbackEl = e.currentTarget.nextElementSibling;
                            if (fallbackEl) {
                              fallbackEl.classList.remove('hidden');
                              fallbackEl.classList.add('flex');
                            }
                          }}
                        />
                        <div className="hidden w-full h-full items-center justify-center text-slate-300 bg-slate-100">
                          <i className="fas fa-bag-shopping text-base" aria-hidden="true" />
                        </div>
                      </>
                    ) : (
                      <div className="flex w-full h-full items-center justify-center text-slate-300 bg-slate-100">
                        <i className="fas fa-bag-shopping text-base" aria-hidden="true" />
                      </div>
                    )}
                    {discountLabel && (
                      <span className="absolute top-0 right-0 bg-rose-600 text-white text-[9px] font-black px-1 rounded-bl">
                        {discountLabel}
                      </span>
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    {item.curationPoint && (
                      <div className="text-[10px] font-extrabold text-indigo-700 truncate mb-0.5">
                        {item.curationPoint}
                      </div>
                    )}
                    <h4 className="text-[12px] font-bold text-slate-800 truncate group-hover:text-rose-600 transition-colors leading-tight">
                      {item.productName}
                    </h4>
                    <div className="flex items-center gap-1.5 mt-1 flex-wrap min-w-0">
                      <span className="text-[12px] font-black text-slate-900 font-mono">
                        {priceLabel || '가격 확인'}
                      </span>
                      {originalPriceLabel && (
                        <span className="text-[10px] text-slate-400 line-through font-mono">
                          {originalPriceLabel}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="text-slate-300 group-hover:text-rose-600 group-hover:translate-x-0.5 transition-all text-xs pr-1 shrink-0">
                    <i className="fas fa-chevron-right text-[10px]" aria-hidden="true" />
                  </div>
                </>
              );

              if (!safeUrl) {
                return (
                  <div
                    key={item.productId}
                    className="flex items-center gap-3 p-2.5 rounded-2xl bg-slate-50 border border-slate-100 opacity-80 min-w-0"
                  >
                    {rowContent}
                  </div>
                );
              }

              return (
                <a
                  key={item.productId}
                  href={safeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  referrerPolicy="unsafe-url"
                  onClick={() =>
                    fireShoppingClick({
                      id: item.id,
                      productId: item.productId,
                    })
                  }
                  className="flex items-center gap-3 p-2.5 rounded-2xl bg-slate-50 hover:bg-rose-50/70 border border-slate-100 hover:border-rose-200 transition-all group cursor-pointer min-w-0"
                >
                  {rowContent}
                </a>
              );
            })}
          </div>
        )}
      </div>

      <Link
        href="/shopping"
        className="mt-3.5 w-full py-2.5 bg-gradient-to-r from-rose-600 to-pink-600 hover:from-rose-700 hover:to-pink-700 text-white font-extrabold text-center text-xs rounded-xl shadow-xs block transition-all"
      >
        쿠팡 특가 쇼핑몰 바로가기
      </Link>
    </Card>
  );
};
