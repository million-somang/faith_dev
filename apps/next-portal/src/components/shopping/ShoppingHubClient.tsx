'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import type {
  ShoppingCategoryItem,
  ShoppingProductDTO,
  ShoppingProductsApiResponse,
  ShoppingProductsMeta,
  ShoppingSortOption,
} from '../../types/shopping.types';
import { ShoppingDisclosureBanner } from './ShoppingDisclosureBanner';
import { ShoppingEmptyState } from './ShoppingEmptyState';
import { ShoppingErrorBanner } from './ShoppingErrorBanner';
import { ShoppingFilterBar } from './ShoppingFilterBar';
import { ShoppingGoldboxStrip } from './ShoppingGoldboxStrip';
import { ShoppingHero } from './ShoppingHero';
import { ShoppingProductCard } from './ShoppingProductCard';
import { ShoppingSkeletonGrid } from './ShoppingSkeletonGrid';
import { buildProductsQueryString, RETRY_DELAYS_MS } from './shoppingUtils';

export interface ShoppingHubClientProps {
  initialProducts: ShoppingProductDTO[];
  initialProductsMeta: ShoppingProductsMeta | null;
  initialProductsOk: boolean;
  initialGoldbox: ShoppingProductDTO[];
  initialGoldboxOk: boolean;
  initialCategories: ShoppingCategoryItem[];
  initialCategoriesOk: boolean;
  initialKeyword?: string;
  initialCategory?: string;
  initialSort?: ShoppingSortOption;
  initialRocket?: boolean;
}

export function ShoppingHubClient({
  initialProducts,
  initialProductsMeta,
  initialProductsOk,
  initialGoldbox,
  initialGoldboxOk,
  initialCategories,
  initialCategoriesOk,
  initialKeyword = '',
  initialCategory = 'all',
  initialSort = 'ranking',
  initialRocket = false,
}: ShoppingHubClientProps) {
  const [categories, setCategories] =
    useState<ShoppingCategoryItem[]>(initialCategories);
  const [goldboxItems, setGoldboxItems] =
    useState<ShoppingProductDTO[]>(initialGoldbox);
  const [products, setProducts] =
    useState<ShoppingProductDTO[]>(initialProducts);
  const [totalCount, setTotalCount] = useState<number>(
    initialProductsMeta?.total ?? initialProducts.length
  );
  const [hasMore, setHasMore] = useState<boolean>(
    initialProductsMeta?.hasMore ?? false
  );
  const [page, setPage] = useState<number>(initialProductsMeta?.page ?? 1);

  const [selectedCategory, setSelectedCategory] = useState<string>(initialCategory);
  const [sort, setSort] = useState<ShoppingSortOption>(initialSort);
  const [rocketOnly, setRocketOnly] = useState<boolean>(initialRocket);
  const [searchInput, setSearchInput] = useState<string>(initialKeyword);
  const [activeKeyword, setActiveKeyword] = useState<string>(initialKeyword);

  const [loading, setLoading] = useState<boolean>(!initialProductsOk);
  const [loadingMore, setLoadingMore] = useState<boolean>(false);
  const [isRetrying, setIsRetrying] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const mountedRef = useRef<boolean>(true);
  const requestSeqRef = useRef<number>(0);
  const categoriesLoadedRef = useRef<boolean>(
    initialCategoriesOk && initialCategories.length > 0
  );
  const goldboxLoadedRef = useRef<boolean>(initialGoldboxOk);
  const auxRetryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const auxInFlightRef = useRef<Promise<void> | null>(null);
  const retryTimerRef = useRef<{
    timer: ReturnType<typeof setTimeout>;
    resolve: () => void;
  } | null>(null);
  const failedRequestRef = useRef<{
    pageNum: number;
    append: boolean;
  } | null>(null);

  const clearRetryTimer = useCallback(() => {
    if (retryTimerRef.current) {
      clearTimeout(retryTimerRef.current.timer);
      const resolvePending = retryTimerRef.current.resolve;
      retryTimerRef.current = null;
      resolvePending();
    }
  }, []);

  const clearAuxRetryTimer = useCallback(() => {
    if (auxRetryTimerRef.current) {
      clearTimeout(auxRetryTimerRef.current);
      auxRetryTimerRef.current = null;
    }
  }, []);

  const fetchAuxSections = useCallback(async () => {
    if (categoriesLoadedRef.current && goldboxLoadedRef.current) {
      clearAuxRetryTimer();
      return;
    }
    if (auxInFlightRef.current) {
      return auxInFlightRef.current;
    }

    const run = (async () => {
      const tasks: Array<Promise<void>> = [];

      if (!categoriesLoadedRef.current) {
        tasks.push(
          fetch('/api/shopping/categories', { cache: 'no-store' })
            .then((res) => (res.ok ? res.json() : null))
            .then((json) => {
              if (
                mountedRef.current &&
                json?.success &&
                Array.isArray(json.data) &&
                json.data.length > 0
              ) {
                categoriesLoadedRef.current = true;
                setCategories(json.data);
              }
            })
            .catch(() => {})
        );
      }

      if (!goldboxLoadedRef.current) {
        tasks.push(
          fetch('/api/shopping/goldbox', { cache: 'no-store' })
            .then((res) => (res.ok ? res.json() : null))
            .then((json) => {
              if (mountedRef.current && json?.success && Array.isArray(json.data)) {
                goldboxLoadedRef.current = true;
                setGoldboxItems(json.data);
              }
            })
            .catch(() => {})
        );
      }

      if (tasks.length > 0) {
        await Promise.allSettled(tasks);
      }
      if (categoriesLoadedRef.current && goldboxLoadedRef.current) {
        clearAuxRetryTimer();
      }
    })();

    auxInFlightRef.current = run;
    try {
      await run;
    } finally {
      if (auxInFlightRef.current === run) {
        auxInFlightRef.current = null;
      }
    }
  }, [clearAuxRetryTimer]);

  const loadProducts = useCallback(
    async (opts: {
      keyword: string;
      category: string;
      sort: ShoppingSortOption;
      rocket: boolean;
      pageNum: number;
      append: boolean;
      allowBackoffRetry: boolean;
      isManualRetry?: boolean;
    }) => {
      clearRetryTimer();
      const seq = ++requestSeqRef.current;
      failedRequestRef.current = null;

      if (opts.append) {
        setLoadingMore(true);
      } else {
        setLoading(true);
      }
      if (opts.isManualRetry) {
        setIsRetrying(true);
      }
      setErrorMessage(null);

      const queryStr = buildProductsQueryString({
        keyword: opts.keyword,
        category: opts.category,
        sort: opts.sort,
        rocket: opts.rocket,
        page: opts.pageNum,
        limit: 20,
      });

      const maxAttempts = opts.allowBackoffRetry ? RETRY_DELAYS_MS.length : 0;
      let lastError = '상품 목록을 불러오지 못했습니다. 잠시 후 다시 시도해주세요.';

      for (let attempt = 0; attempt <= maxAttempts; attempt++) {
        if (!mountedRef.current || requestSeqRef.current !== seq) {
          return;
        }

        if (attempt > 0 && (!categoriesLoadedRef.current || !goldboxLoadedRef.current)) {
          void fetchAuxSections();
        }

        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 10500);

        try {
          const res = await fetch(`/api/shopping/products?${queryStr}`, {
            cache: 'no-store',
            signal: controller.signal,
          });
          clearTimeout(timeoutId);

          if (!mountedRef.current || requestSeqRef.current !== seq) {
            return;
          }

          const json = (await res.json().catch(() => null)) as
            | ShoppingProductsApiResponse
            | null;

          if (res.ok && json?.success && Array.isArray(json.data)) {
            const incoming = json.data;
            setProducts((prev) => {
              if (!opts.append) return incoming;
              const seen = new Set(prev.map((p) => p.productId));
              return [...prev, ...incoming.filter((p) => !seen.has(p.productId))];
            });
            setPage(json.meta?.page ?? opts.pageNum);
            setTotalCount(json.meta?.total ?? incoming.length);
            setHasMore(Boolean(json.meta?.hasMore));
            setErrorMessage(null);
            setLoading(false);
            setLoadingMore(false);
            setIsRetrying(false);
            if (!categoriesLoadedRef.current || !goldboxLoadedRef.current) {
              void fetchAuxSections();
            }
            return;
          }

          if (json?.error?.message) {
            lastError = json.error.message;
          }
        } catch {
          clearTimeout(timeoutId);
          lastError = '네트워크 연결이 원활하지 않습니다. 잠시 후 다시 시도해주세요.';
        }

        if (attempt < maxAttempts) {
          const delayMs = RETRY_DELAYS_MS[attempt];
          await new Promise<void>((resolve) => {
            const timer = setTimeout(() => {
              retryTimerRef.current = null;
              resolve();
            }, delayMs);
            retryTimerRef.current = { timer, resolve };
          });
        }
      }

      if (!mountedRef.current || requestSeqRef.current !== seq) {
        return;
      }

      failedRequestRef.current = {
        pageNum: opts.pageNum,
        append: opts.append,
      };
      if (!opts.append) {
        setProducts([]);
        setTotalCount(0);
        setHasMore(false);
      }
      setErrorMessage(lastError);
      setLoading(false);
      setLoadingMore(false);
      setIsRetrying(false);
    },
    [clearRetryTimer, fetchAuxSections]
  );

  useEffect(() => {
    mountedRef.current = true;

    if (!initialProductsOk) {
      void loadProducts({
        keyword: initialKeyword,
        category: initialCategory,
        sort: initialSort,
        rocket: initialRocket,
        pageNum: 1,
        append: false,
        allowBackoffRetry: true,
      });
    }

    if (!categoriesLoadedRef.current || !goldboxLoadedRef.current) {
      const runAuxWithBackoff = async (retryIndex: number) => {
        await fetchAuxSections();
        if (!mountedRef.current) {
          return;
        }
        if (categoriesLoadedRef.current && goldboxLoadedRef.current) {
          clearAuxRetryTimer();
          return;
        }
        if (retryIndex >= RETRY_DELAYS_MS.length) {
          return;
        }
        clearAuxRetryTimer();
        auxRetryTimerRef.current = setTimeout(() => {
          auxRetryTimerRef.current = null;
          if (
            mountedRef.current &&
            (!categoriesLoadedRef.current || !goldboxLoadedRef.current)
          ) {
            void runAuxWithBackoff(retryIndex + 1);
          }
        }, RETRY_DELAYS_MS[retryIndex]);
      };

      void runAuxWithBackoff(0);
    }

    return () => {
      mountedRef.current = false;
      clearRetryTimer();
      clearAuxRetryTimer();
    };
  }, [
    initialProductsOk,
    initialKeyword,
    initialCategory,
    initialSort,
    initialRocket,
    loadProducts,
    fetchAuxSections,
    clearRetryTimer,
    clearAuxRetryTimer,
  ]);

  const handleSubmitSearch = (rawKeyword: string) => {
    const trimmed = rawKeyword.trim();
    setSearchInput(trimmed);
    setActiveKeyword(trimmed);
    void loadProducts({
      keyword: trimmed,
      category: selectedCategory,
      sort,
      rocket: rocketOnly,
      pageNum: 1,
      append: false,
      allowBackoffRetry: false,
    });
  };

  const handleClearSearch = () => {
    setSearchInput('');
    if (!activeKeyword) return;
    setActiveKeyword('');
    void loadProducts({
      keyword: '',
      category: selectedCategory,
      sort,
      rocket: rocketOnly,
      pageNum: 1,
      append: false,
      allowBackoffRetry: false,
    });
  };

  const handleSelectCategory = (categoryId: string) => {
    setSelectedCategory(categoryId);
    void loadProducts({
      keyword: activeKeyword,
      category: categoryId,
      sort,
      rocket: rocketOnly,
      pageNum: 1,
      append: false,
      allowBackoffRetry: false,
    });
  };

  const handleSelectSort = (nextSort: ShoppingSortOption) => {
    setSort(nextSort);
    void loadProducts({
      keyword: activeKeyword,
      category: selectedCategory,
      sort: nextSort,
      rocket: rocketOnly,
      pageNum: 1,
      append: false,
      allowBackoffRetry: false,
    });
  };

  const handleToggleRocket = () => {
    const nextRocket = !rocketOnly;
    setRocketOnly(nextRocket);
    void loadProducts({
      keyword: activeKeyword,
      category: selectedCategory,
      sort,
      rocket: nextRocket,
      pageNum: 1,
      append: false,
      allowBackoffRetry: false,
    });
  };

  const handleResetAll = () => {
    setSearchInput('');
    setActiveKeyword('');
    setSelectedCategory('all');
    setSort('ranking');
    setRocketOnly(false);
    void loadProducts({
      keyword: '',
      category: 'all',
      sort: 'ranking',
      rocket: false,
      pageNum: 1,
      append: false,
      allowBackoffRetry: false,
    });
  };

  const handleLoadMore = () => {
    if (loadingMore || !hasMore) return;
    void loadProducts({
      keyword: activeKeyword,
      category: selectedCategory,
      sort,
      rocket: rocketOnly,
      pageNum: page + 1,
      append: true,
      allowBackoffRetry: false,
    });
  };

  const handleManualRetry = () => {
    void fetchAuxSections();
    const failedCtx = failedRequestRef.current;
    void loadProducts({
      keyword: activeKeyword,
      category: selectedCategory,
      sort,
      rocket: rocketOnly,
      pageNum: failedCtx?.pageNum ?? 1,
      append: failedCtx?.append ?? false,
      allowBackoffRetry: false,
      isManualRetry: true,
    });
  };

  const hasActiveFilters =
    selectedCategory !== 'all' || rocketOnly || Boolean(activeKeyword);

  return (
    <main className="flex-1 max-w-6xl mx-auto px-3 sm:px-4 py-5 sm:py-7 w-full space-y-6">
      <ShoppingHero
        searchInput={searchInput}
        activeKeyword={activeKeyword}
        onSearchInputChange={setSearchInput}
        onSubmitSearch={handleSubmitSearch}
        onClearSearch={handleClearSearch}
      />

      <ShoppingDisclosureBanner variant="top" />

      {!activeKeyword && selectedCategory === 'all' && !rocketOnly && (
        <ShoppingGoldboxStrip items={goldboxItems} />
      )}

      <ShoppingFilterBar
        categories={categories}
        selectedCategory={selectedCategory}
        sort={sort}
        rocketOnly={rocketOnly}
        activeKeyword={activeKeyword}
        totalCount={totalCount}
        onSelectCategory={handleSelectCategory}
        onSelectSort={handleSelectSort}
        onToggleRocket={handleToggleRocket}
        onClearKeyword={handleClearSearch}
      />

      {errorMessage && (
        <ShoppingErrorBanner
          message={errorMessage}
          isRetrying={isRetrying}
          onRetry={handleManualRetry}
        />
      )}

      {loading ? (
        <ShoppingSkeletonGrid count={8} />
      ) : products.length === 0 && !errorMessage ? (
        <ShoppingEmptyState
          activeKeyword={activeKeyword}
          hasActiveFilters={hasActiveFilters}
          onReset={handleResetAll}
        />
      ) : products.length > 0 ? (
        <section aria-label="쿠팡 추천 및 검색 상품 목록" className="space-y-5">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-4">
            {products.map((product) => (
              <ShoppingProductCard
                key={`product-${product.productId}`}
                product={product}
              />
            ))}
          </div>

          {hasMore && (
            <div className="flex justify-center pt-2">
              <button
                type="button"
                onClick={handleLoadMore}
                disabled={loadingMore}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-2xl bg-white border border-slate-300 hover:border-rose-300 hover:text-rose-600 text-slate-800 text-[13px] sm:text-sm font-extrabold shadow-xs transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
              >
                <i
                  className={`fas ${loadingMore ? 'fa-spinner fa-spin' : 'fa-plus'}`}
                  aria-hidden="true"
                />
                <span>{loadingMore ? '상품 불러오는 중...' : '상품 더보기'}</span>
              </button>
            </div>
          )}
        </section>
      ) : null}

      <ShoppingDisclosureBanner variant="bottom" />
    </main>
  );
}
