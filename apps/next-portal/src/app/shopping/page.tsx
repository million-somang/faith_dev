import React from 'react';
import { ShoppingHubClient } from '@/components/shopping/ShoppingHubClient';
import { buildProductsQueryString } from '@/components/shopping/shoppingUtils';
import type {
  ShoppingCategoriesApiResponse,
  ShoppingCategoryItem,
  ShoppingListApiResponse,
  ShoppingProductDTO,
  ShoppingProductsApiResponse,
  ShoppingProductsMeta,
  ShoppingSortOption,
} from '@/types/shopping.types';

const API_SERVER_URL = process.env.API_SERVER_URL || 'http://127.0.0.1:4200';

export const dynamic = 'force-dynamic';

const ALLOWED_MALL_CATEGORY_IDS = new Set([
  'all',
  'curation',
  'digital',
  'food',
  'living',
  'fashion',
  'beauty',
  'home',
  'sports',
  'pets',
  'etc',
]);

const ALLOWED_SORT_OPTIONS = new Set<ShoppingSortOption>([
  'ranking',
  'discount',
  'price_asc',
  'price_desc',
  'rating',
]);

function getFirstQueryValue(
  raw: string | string[] | undefined
): string {
  if (Array.isArray(raw)) {
    return typeof raw[0] === 'string' ? raw[0] : '';
  }
  return typeof raw === 'string' ? raw : '';
}

async function fetchWithTimeout(
  url: string,
  timeoutMs = 3000
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      cache: 'no-store',
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}

async function fetchInitialCategories(): Promise<{
  items: ShoppingCategoryItem[];
  ok: boolean;
}> {
  try {
    const res = await fetchWithTimeout(`${API_SERVER_URL}/api/shopping/categories`);
    if (!res.ok) return { items: [], ok: false };
    const json = (await res.json()) as ShoppingCategoriesApiResponse;
    if (json?.success && Array.isArray(json.data)) {
      return { items: json.data, ok: true };
    }
    return { items: [], ok: false };
  } catch {
    return { items: [], ok: false };
  }
}

async function fetchInitialGoldbox(): Promise<{
  items: ShoppingProductDTO[];
  ok: boolean;
}> {
  try {
    const res = await fetchWithTimeout(`${API_SERVER_URL}/api/shopping/goldbox`);
    if (!res.ok) return { items: [], ok: false };
    const json = (await res.json()) as ShoppingListApiResponse;
    if (json?.success && Array.isArray(json.data)) {
      return { items: json.data, ok: true };
    }
    return { items: [], ok: false };
  } catch {
    return { items: [], ok: false };
  }
}

async function fetchInitialProducts(opts: {
  keyword: string;
  category: string;
  sort: ShoppingSortOption;
  rocket: boolean;
}): Promise<{
  items: ShoppingProductDTO[];
  meta: ShoppingProductsMeta | null;
  ok: boolean;
}> {
  try {
    const queryStr = buildProductsQueryString({
      keyword: opts.keyword,
      category: opts.category,
      sort: opts.sort,
      rocket: opts.rocket,
      page: 1,
      limit: 20,
    });
    const res = await fetchWithTimeout(
      `${API_SERVER_URL}/api/shopping/products?${queryStr}`
    );
    if (!res.ok) return { items: [], meta: null, ok: false };
    const json = (await res.json()) as ShoppingProductsApiResponse;
    if (json?.success && Array.isArray(json.data)) {
      return { items: json.data, meta: json.meta ?? null, ok: true };
    }
    return { items: [], meta: null, ok: false };
  } catch {
    return { items: [], meta: null, ok: false };
  }
}

interface ShoppingPageProps {
  searchParams?: Record<string, string | string[] | undefined>;
}

export default async function ShoppingPage({ searchParams }: ShoppingPageProps) {
  const initialKeyword = getFirstQueryValue(searchParams?.keyword).trim().slice(0, 80);
  const rawCategory = getFirstQueryValue(searchParams?.category).trim();
  const initialCategory = ALLOWED_MALL_CATEGORY_IDS.has(rawCategory)
    ? rawCategory
    : 'all';
  const rawSort = getFirstQueryValue(searchParams?.sort).trim();
  const initialSort: ShoppingSortOption = ALLOWED_SORT_OPTIONS.has(
    rawSort as ShoppingSortOption
  )
    ? (rawSort as ShoppingSortOption)
    : 'ranking';
  const rawRocket = getFirstQueryValue(searchParams?.rocket).trim().toLowerCase();
  const initialRocket = rawRocket === 'true' || rawRocket === '1';

  const [categoriesRes, goldboxRes, productsRes] = await Promise.allSettled([
    fetchInitialCategories(),
    fetchInitialGoldbox(),
    fetchInitialProducts({
      keyword: initialKeyword,
      category: initialCategory,
      sort: initialSort,
      rocket: initialRocket,
    }),
  ]);

  const categoriesPayload =
    categoriesRes.status === 'fulfilled'
      ? categoriesRes.value
      : { items: [], ok: false };
  const goldboxPayload =
    goldboxRes.status === 'fulfilled'
      ? goldboxRes.value
      : { items: [], ok: false };
  const productsPayload =
    productsRes.status === 'fulfilled'
      ? productsRes.value
      : { items: [], meta: null, ok: false };

  return (
    <ShoppingHubClient
      initialProducts={productsPayload.items}
      initialProductsMeta={productsPayload.meta}
      initialProductsOk={productsPayload.ok}
      initialGoldbox={goldboxPayload.items}
      initialGoldboxOk={goldboxPayload.ok}
      initialCategories={categoriesPayload.items}
      initialCategoriesOk={categoriesPayload.ok}
      initialKeyword={initialKeyword}
      initialCategory={initialCategory}
      initialSort={initialSort}
      initialRocket={initialRocket}
    />
  );
}
