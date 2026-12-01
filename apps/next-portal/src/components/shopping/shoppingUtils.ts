import type {
  ShoppingProductDTO,
  ShoppingProductsQuery,
  ShoppingSortOption,
} from '../../types/shopping.types';

export const COUPANG_PARTNERS_DISCLOSURE =
  '이 포스팅은 쿠팡 파트너스 활동의 일환으로, 이에 따른 일정액의 수수료를 제공받습니다.';

export const RETRY_DELAYS_MS = [1500, 3000, 5000] as const;

export const SHOPPING_SORT_OPTIONS: ReadonlyArray<{
  value: ShoppingSortOption;
  label: string;
}> = [
  { value: 'ranking', label: '추천 · 인기순' },
  { value: 'discount', label: '할인율 높은순' },
  { value: 'price_asc', label: '낮은 가격순' },
  { value: 'price_desc', label: '높은 가격순' },
  { value: 'rating', label: '평점 높은순' },
];

export const SHOPPING_QUICK_KEYWORDS: readonly string[] = [
  '로켓프레시',
  '가전특가',
  '생활필수품',
  '무선이어폰',
  '건강식품',
  '캠핑용품',
];

export function formatKrwPrice(price: number | null | undefined): string {
  if (typeof price !== 'number' || !Number.isFinite(price) || price < 0) {
    return '';
  }
  return `${Math.round(price).toLocaleString('ko-KR')}원`;
}

export function formatDiscountBadge(discountRate: number | null | undefined): string | null {
  if (typeof discountRate !== 'number' || !Number.isFinite(discountRate)) {
    return null;
  }
  const rounded = Math.round(discountRate);
  if (rounded <= 0) {
    return null;
  }
  return `-${Math.min(99, rounded)}%`;
}

export function formatReviewCount(count: number | null | undefined): string {
  if (typeof count !== 'number' || !Number.isFinite(count) || count <= 0) {
    return '';
  }
  const rounded = Math.round(count);
  if (rounded > 9999) {
    return '9,999+';
  }
  return rounded.toLocaleString('ko-KR');
}

export function formatRating(rating: number | null | undefined): string | null {
  if (typeof rating !== 'number' || !Number.isFinite(rating) || rating <= 0) {
    return null;
  }
  return Math.min(5, rating).toFixed(1);
}

export function buildProductsQueryString(query: ShoppingProductsQuery): string {
  const params = new URLSearchParams();

  const keyword = typeof query.keyword === 'string' ? query.keyword.trim() : '';
  if (keyword) {
    params.set('keyword', keyword);
  }

  const category = typeof query.category === 'string' ? query.category.trim() : '';
  if (category && category !== 'all') {
    params.set('category', category);
  }

  if (query.sort) {
    params.set('sort', query.sort);
  }

  if (query.rocket) {
    params.set('rocket', 'true');
  }

  const page =
    typeof query.page === 'number' && Number.isInteger(query.page) && query.page >= 1
      ? query.page
      : 1;
  params.set('page', String(page));

  const limit =
    typeof query.limit === 'number' &&
    Number.isInteger(query.limit) &&
    query.limit >= 1 &&
    query.limit <= 40
      ? query.limit
      : 20;
  params.set('limit', String(limit));

  return params.toString();
}

const CONTROL_CHAR_REGEX = /[\x00-\x1f\x7f]/;

function isAllowedProductHostname(hostname: string): boolean {
  const host = hostname.toLowerCase();
  return host === 'coupang.com' || host.endsWith('.coupang.com') || host === 'coupa.ng';
}

export function normalizeSafeProductUrl(rawUrl: string | null | undefined): string | null {
  if (typeof rawUrl !== 'string' || CONTROL_CHAR_REGEX.test(rawUrl)) {
    return null;
  }
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.startsWith('/')) {
    return null;
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null;
    }
    if (parsed.username !== '' || parsed.password !== '') {
      return null;
    }
    if (!parsed.hostname || !isAllowedProductHostname(parsed.hostname)) {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

export function normalizeSafeImageUrl(rawUrl: string | null | undefined): string | null {
  if (typeof rawUrl !== 'string' || CONTROL_CHAR_REGEX.test(rawUrl)) {
    return null;
  }
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return null;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null;
    }
    if (parsed.username !== '' || parsed.password !== '') {
      return null;
    }
    if (!parsed.hostname) {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

export function shouldShowGoldbox(items: ShoppingProductDTO[] | null | undefined): boolean {
  return Array.isArray(items) && items.length > 0;
}

export function fireShoppingClick(payload: {
  id?: number | null;
  productId?: string | number | null;
}): void {
  if (typeof window === 'undefined') {
    return;
  }

  const bodyObj: Record<string, number | string> = {};
  if (typeof payload.id === 'number' && Number.isInteger(payload.id) && payload.id > 0) {
    bodyObj.id = payload.id;
  }
  if (
    payload.productId !== undefined &&
    payload.productId !== null &&
    String(payload.productId).trim() !== ''
  ) {
    bodyObj.productId = String(payload.productId).trim();
  }

  if (Object.keys(bodyObj).length === 0) {
    return;
  }

  const serialized = JSON.stringify(bodyObj);

  try {
    if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
      const blob = new Blob([serialized], { type: 'application/json' });
      const sent = navigator.sendBeacon('/api/shopping/click', blob);
      if (sent) return;
    }
  } catch {
    // fallback to keepalive fetch
  }

  try {
    void fetch('/api/shopping/click', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: serialized,
      keepalive: true,
    }).catch(() => {});
  } catch {
    // ignore tracking failures
  }
}
