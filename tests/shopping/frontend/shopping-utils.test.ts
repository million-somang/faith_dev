import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  COUPANG_PARTNERS_DISCLOSURE,
  RETRY_DELAYS_MS,
  buildProductsQueryString,
  formatDiscountBadge,
  formatKrwPrice,
  formatRating,
  formatReviewCount,
  normalizeSafeImageUrl,
  normalizeSafeProductUrl,
  shouldShowGoldbox,
} from '../../../apps/next-portal/src/components/shopping/shoppingUtils.ts';
import type { ShoppingProductDTO } from '../../../apps/next-portal/src/types/shopping.types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '../../..');

function createProduct(overrides: Partial<ShoppingProductDTO> = {}): ShoppingProductDTO {
  return {
    id: 1,
    productId: '880123456',
    productName: '테스트 로켓배송 무선 청소기',
    productPrice: 129000,
    originalPrice: 189000,
    discountRate: 32,
    productImage: 'https://thumbnail6.coupangcdn.com/thumbnails/remote/230x230ex/image/sample.jpg',
    productUrl: 'https://link.coupang.com/a/example123',
    categoryName: '가전디지털',
    mallCategory: 'digital',
    displaySection: 'general',
    isRocket: true,
    isFreeShipping: true,
    rating: 4.8,
    reviewCount: 1520,
    curationPoint: '초경량 브러시리스 모터',
    badgeTag: '베스트',
    isPinned: false,
    rank: 1,
    ...overrides,
  };
}

test('COUPANG_PARTNERS_DISCLOSURE and RETRY_DELAYS_MS match specification', () => {
  assert.match(COUPANG_PARTNERS_DISCLOSURE, /쿠팡 파트너스 활동의 일환/);
  assert.match(COUPANG_PARTNERS_DISCLOSURE, /일정액의 수수료/);
  assert.deepEqual([...RETRY_DELAYS_MS], [1500, 3000, 5000]);
});

test('formatKrwPrice formats valid prices and rejects invalid inputs', () => {
  assert.equal(formatKrwPrice(49800), '49,800원');
  assert.equal(formatKrwPrice(1290000), '1,290,000원');
  assert.equal(formatKrwPrice(0), '0원');
  assert.equal(formatKrwPrice(-100), '');
  assert.equal(formatKrwPrice(Number.NaN), '');
  assert.equal(formatKrwPrice(null), '');
  assert.equal(formatKrwPrice(undefined), '');
});

test('formatDiscountBadge and formatReviewCount format boundaries cleanly', () => {
  assert.equal(formatDiscountBadge(32), '-32%');
  assert.equal(formatDiscountBadge(120), '-99%');
  assert.equal(formatDiscountBadge(0), null);
  assert.equal(formatDiscountBadge(-5), null);
  assert.equal(formatDiscountBadge(null), null);

  assert.equal(formatReviewCount(1520), '1,520');
  assert.equal(formatReviewCount(12500), '9,999+');
  assert.equal(formatReviewCount(0), '');
  assert.equal(formatReviewCount(null), '');
});

test('formatRating formats positive finite numbers and rejects invalid/non-numeric ratings', () => {
  assert.equal(formatRating(4.8), '4.8');
  assert.equal(formatRating(5), '5.0');
  assert.equal(formatRating(99.5), '5.0');
  assert.equal(formatRating(0), null);
  assert.equal(formatRating(-1.5), null);
  assert.equal(formatRating(Number.NaN), null);
  assert.equal(formatRating(Number.POSITIVE_INFINITY), null);
  assert.equal(formatRating('4.8' as unknown as number), null);
  assert.equal(formatRating(null), null);
  assert.equal(formatRating(undefined), null);
});

test('buildProductsQueryString builds deterministic API query parameters', () => {
  assert.equal(
    buildProductsQueryString({
      keyword: '  무선 이어폰 ',
      category: 'digital',
      sort: 'discount',
      rocket: true,
      page: 2,
      limit: 20,
    }),
    'keyword=%EB%AC%B4%EC%84%A0+%EC%9D%B4%EC%96%B4%ED%8F%B0&category=digital&sort=discount&rocket=true&page=2&limit=20'
  );

  // Omits 'all' category, empty keyword, false rocket, and clamps out-of-range page/limit
  assert.equal(
    buildProductsQueryString({
      keyword: '   ',
      category: 'all',
      rocket: false,
      page: 0,
      limit: 99,
    }),
    'page=1&limit=20'
  );
});

test('normalizeSafeProductUrl accepts http/https URLs and rejects unsafe or relative URLs', () => {
  assert.equal(
    normalizeSafeProductUrl('https://link.coupang.com/a/abc123'),
    'https://link.coupang.com/a/abc123'
  );
  assert.equal(
    normalizeSafeProductUrl('http://www.coupang.com/vp/products/123'),
    'http://www.coupang.com/vp/products/123'
  );
  assert.equal(normalizeSafeProductUrl('/shopping'), null);
  assert.equal(normalizeSafeProductUrl('javascript:alert(1)'), null);
  assert.equal(normalizeSafeProductUrl('data:text/html,<script>'), null);
  assert.equal(normalizeSafeProductUrl('   '), null);
  assert.equal(normalizeSafeProductUrl(null), null);
  assert.equal(normalizeSafeProductUrl('https://evil.com@www.coupang.com/vp/products/1'), null);
  assert.equal(normalizeSafeProductUrl('https://user:pass@link.coupang.com/a/123'), null);
  assert.equal(normalizeSafeProductUrl('https://www.coupang.com/vp/products/1\n'), null);
  assert.equal(normalizeSafeProductUrl('https://www.coupang.com/vp/products/1\x00'), null);
  assert.equal(normalizeSafeProductUrl('https://evil.phish.com/steal'), null);
  assert.equal(normalizeSafeProductUrl('https://coupa.ng/short123'), 'https://coupa.ng/short123');

  assert.equal(
    normalizeSafeImageUrl('https://thumbnail.coupangcdn.com/a.jpg'),
    'https://thumbnail.coupangcdn.com/a.jpg'
  );
  assert.equal(normalizeSafeImageUrl('javascript:void(0)'), null);
  assert.equal(normalizeSafeImageUrl('https://evil.com@thumbnail.coupangcdn.com/a.jpg'), null);
  assert.equal(normalizeSafeImageUrl('https://thumbnail.coupangcdn.com/a.jpg\n'), null);
  assert.equal(normalizeSafeImageUrl('https://thumbnail.coupangcdn.com/a.jpg\x00'), null);
});

test('shouldShowGoldbox hides Goldbox section when empty', () => {
  assert.equal(shouldShowGoldbox([]), false);
  assert.equal(shouldShowGoldbox(null), false);
  assert.equal(shouldShowGoldbox([createProduct({ displaySection: 'goldbox' })]), true);
});

test('Zero-mock static guard: no DEFAULT_SHOPPING_ITEMS, MOCK_, sample-, or unsplash fallback in shopping UI', () => {
  const shoppingDir = path.join(REPO_ROOT, 'apps/next-portal/src/components/shopping');
  const files = fs
    .readdirSync(shoppingDir)
    .filter((name) => name.endsWith('.ts') || name.endsWith('.tsx'))
    .map((name) => path.join(shoppingDir, name));

  files.push(
    path.join(REPO_ROOT, 'apps/next-portal/src/components/homepage/SidebarShoppingWidget.tsx'),
    path.join(REPO_ROOT, 'apps/next-portal/src/app/shopping/page.tsx')
  );

  for (const filePath of files) {
    const content = fs.readFileSync(filePath, 'utf8');
    assert.equal(
      /DEFAULT_SHOPPING_ITEMS|MOCK_|unsplash\.com|sample-/i.test(content),
      false,
      `Forbidden mock/sample identifier found in ${filePath}`
    );
  }
});

test('ShoppingHubClient enforces AGENTS.md §2 root container width class', () => {
  const hubPath = path.join(
    REPO_ROOT,
    'apps/next-portal/src/components/shopping/ShoppingHubClient.tsx'
  );
  const content = fs.readFileSync(hubPath, 'utf8');
  assert.match(content, /max-w-6xl\s+mx-auto\s+px-3\s+sm:px-4[^\n"]*w-full/);
});
