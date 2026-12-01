import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import { ShoppingDisclosureBanner } from '../../../apps/next-portal/src/components/shopping/ShoppingDisclosureBanner.tsx';
import { ShoppingEmptyState } from '../../../apps/next-portal/src/components/shopping/ShoppingEmptyState.tsx';
import { ShoppingErrorBanner } from '../../../apps/next-portal/src/components/shopping/ShoppingErrorBanner.tsx';
import { ShoppingFilterBar } from '../../../apps/next-portal/src/components/shopping/ShoppingFilterBar.tsx';
import { ShoppingGoldboxStrip } from '../../../apps/next-portal/src/components/shopping/ShoppingGoldboxStrip.tsx';
import { ShoppingHero } from '../../../apps/next-portal/src/components/shopping/ShoppingHero.tsx';
import { ShoppingProductCard } from '../../../apps/next-portal/src/components/shopping/ShoppingProductCard.tsx';
import { ShoppingSkeletonGrid } from '../../../apps/next-portal/src/components/shopping/ShoppingSkeletonGrid.tsx';
import { SidebarShoppingWidget } from '../../../apps/next-portal/src/components/homepage/SidebarShoppingWidget.tsx';
import type {
  ShoppingCategoryItem,
  ShoppingProductDTO,
} from '../../../apps/next-portal/src/types/shopping.types.ts';

function makeProduct(overrides: Partial<ShoppingProductDTO> = {}): ShoppingProductDTO {
  return {
    id: 101,
    productId: '99112233',
    productName: '쿠팡 로켓배송 스마트 공기청정기 프로',
    productPrice: 149000,
    originalPrice: 210000,
    discountRate: 29,
    productImage: 'https://thumbnail6.coupangcdn.com/thumbnails/remote/230x230ex/image/air.jpg',
    productUrl: 'https://link.coupang.com/a/validProduct101',
    categoryName: '가전디지털',
    mallCategory: 'digital',
    displaySection: 'general',
    isRocket: true,
    isFreeShipping: true,
    rating: 4.9,
    reviewCount: 2340,
    curationPoint: 'HEPA H13 필터 기본 탑재',
    badgeTag: '오늘특가',
    isPinned: true,
    rank: 1,
    ...overrides,
  };
}

test('ShoppingDisclosureBanner renders Coupang Partners commission text for top and bottom variants', () => {
  const topHtml = renderToStaticMarkup(
    React.createElement(ShoppingDisclosureBanner, { variant: 'top' })
  );
  const bottomHtml = renderToStaticMarkup(
    React.createElement(ShoppingDisclosureBanner, { variant: 'bottom' })
  );

  assert.match(topHtml, /이 포스팅은 쿠팡 파트너스 활동의 일환으로, 이에 따른 일정액의 수수료를 제공받습니다\./);
  assert.match(bottomHtml, /이 포스팅은 쿠팡 파트너스 활동의 일환으로, 이에 따른 일정액의 수수료를 제공받습니다\./);
});

test('ShoppingHero renders headline, search input, clear button, and quick chips', () => {
  const html = renderToStaticMarkup(
    React.createElement(ShoppingHero, {
      searchInput: '무선청소기',
      activeKeyword: '무선청소기',
      onSearchInputChange: () => {},
      onSubmitSearch: () => {},
      onClearSearch: () => {},
    })
  );

  assert.match(html, /<h1[^>]*>.*오늘의 쿠팡 특가/);
  assert.match(html, /id="shopping-search-input"/);
  assert.match(html, /aria-label="검색어 지우기"/);
  assert.match(html, /#로켓프레시/);
});

test('ShoppingProductCard renders outbound Coupang link attributes, KRW price, discount, and Rocket badge', () => {
  const html = renderToStaticMarkup(
    React.createElement(ShoppingProductCard, {
      product: makeProduct(),
    })
  );

  assert.match(html, /href="https:\/\/link\.coupang\.com\/a\/validProduct101"/);
  assert.match(html, /target="_blank"/);
  assert.match(html, /rel="noopener noreferrer"/);
  assert.match(html, /referrerPolicy="unsafe-url"/i);
  assert.match(html, /쿠팡 로켓배송 스마트 공기청정기 프로/);
  assert.match(html, /149,000원/);
  assert.match(html, /210,000원/);
  assert.match(html, /-29%/);
  assert.match(html, /로켓배송/);
  assert.match(html, /무료배송/);
  assert.match(html, /쿠팡에서 보기/);
});

test('ShoppingProductCard omits outbound anchor when productUrl is unsafe or relative', () => {
  const unsafeHtml = renderToStaticMarkup(
    React.createElement(ShoppingProductCard, {
      product: makeProduct({ productUrl: 'javascript:alert(1)' }),
    })
  );
  const relativeHtml = renderToStaticMarkup(
    React.createElement(ShoppingProductCard, {
      product: makeProduct({ productUrl: '/shopping' }),
    })
  );

  assert.doesNotMatch(unsafeHtml, /<a\s/i);
  assert.doesNotMatch(unsafeHtml, /javascript:/i);
  assert.match(unsafeHtml, /상품 링크 준비 중/);

  assert.doesNotMatch(relativeHtml, /<a\s/i);
  assert.match(relativeHtml, /상품 링크 준비 중/);

  for (const adversarialUrl of [
    'https://evil.com@www.coupang.com/vp/products/1',
    'https://evil.phish.com/steal',
    'https://www.coupang.com/vp/products/1\n',
  ]) {
    const blockedHtml = renderToStaticMarkup(
      React.createElement(ShoppingProductCard, {
        product: makeProduct({ productUrl: adversarialUrl }),
      })
    );
    assert.doesNotMatch(blockedHtml, /<a\s/i);
    assert.match(blockedHtml, /상품 링크 준비 중/);
  }
});

test('ShoppingGoldboxStrip returns empty markup when items=[] and renders deal cards when populated', () => {
  const emptyHtml = renderToStaticMarkup(
    React.createElement(ShoppingGoldboxStrip, { items: [] })
  );
  assert.equal(emptyHtml, '');

  const populatedHtml = renderToStaticMarkup(
    React.createElement(ShoppingGoldboxStrip, {
      items: [makeProduct({ productId: 'gb-1', productName: '골드박스 특가 커피머신' })],
    })
  );
  assert.match(populatedHtml, /오늘의 골드박스 한정 특가/);
  assert.match(populatedHtml, /골드박스 특가 커피머신/);
});

test('ShoppingFilterBar renders categories, total count, rocket toggle, and sort selector', () => {
  const categories: ShoppingCategoryItem[] = [
    { id: 'digital', name: '가전·디지털', icon: 'fa-laptop', coupangCategoryId: 1016 },
    { id: 'food', name: '식품·생필품', icon: 'fa-utensils', coupangCategoryId: 1012 },
  ];

  const html = renderToStaticMarkup(
    React.createElement(ShoppingFilterBar, {
      categories,
      selectedCategory: 'digital',
      sort: 'discount',
      rocketOnly: true,
      activeKeyword: '모니터',
      totalCount: 42,
      onSelectCategory: () => {},
      onSelectSort: () => {},
      onToggleRocket: () => {},
      onClearKeyword: () => {},
    })
  );

  assert.match(html, />전체</);
  assert.match(html, /가전·디지털/);
  assert.match(html, /식품·생필품/);
  assert.match(html, /42/);
  assert.match(html, /모니터/);
  assert.match(html, /aria-pressed="true"/);
  assert.match(html, /로켓배송만/);
  assert.match(html, /할인율 높은순/);
});

test('ShoppingFilterBar deduplicates backend all category and normalizes fas icon prefixes', () => {
  const backendCategories: ShoppingCategoryItem[] = [
    { id: 'curation', name: '신박 꿀템', icon: 'fas fa-wand-magic-sparkles', coupangCategoryId: 1016 },
    { id: 'all', name: '전체 핫딜', icon: 'fas fa-fire', coupangCategoryId: 0 },
    { id: 'digital', name: '가전 · 디지털', icon: 'fas fa-laptop', coupangCategoryId: 1016 },
    { id: 'food', name: '식품 · 건강', icon: 'fas fa-utensils', coupangCategoryId: 1012 },
    { id: 'beauty', name: '뷰티 · 케어', icon: 'far fa-star', coupangCategoryId: 1010 },
  ];

  const html = renderToStaticMarkup(
    React.createElement(ShoppingFilterBar, {
      categories: backendCategories,
      selectedCategory: 'all',
      sort: 'ranking',
      rocketOnly: false,
      activeKeyword: '',
      totalCount: 12,
      onSelectCategory: () => {},
      onSelectSort: () => {},
      onToggleRocket: () => {},
      onClearKeyword: () => {},
    })
  );

  assert.equal((html.match(/>전체</g) || []).length, 1);
  assert.doesNotMatch(html, /전체 핫딜/);
  assert.equal((html.match(/bg-slate-900 text-white/g) || []).length, 1);
  assert.doesNotMatch(html, /bg-rose-600 text-white/);
  assert.doesNotMatch(html, /fas\s+fas\s+/);
  assert.match(html, /class="fas fa-wand-magic-sparkles text-\[10px\]"/);
  assert.match(html, /class="fas fa-laptop text-\[10px\]"/);
  assert.match(html, /class="far fa-star text-\[10px\]"/);
});

test('ShoppingProductCard handles malformed string, Infinity, and NaN rating without crashing', () => {
  const stringRatingHtml = renderToStaticMarkup(
    React.createElement(ShoppingProductCard, {
      product: makeProduct({ rating: '4.8' as unknown as number }),
    })
  );
  const infinityRatingHtml = renderToStaticMarkup(
    React.createElement(ShoppingProductCard, {
      product: makeProduct({ rating: Number.POSITIVE_INFINITY }),
    })
  );
  const nanRatingHtml = renderToStaticMarkup(
    React.createElement(ShoppingProductCard, {
      product: makeProduct({ rating: Number.NaN }),
    })
  );

  for (const html of [stringRatingHtml, infinityRatingHtml, nanRatingHtml]) {
    assert.doesNotMatch(html, /Infinity/);
    assert.doesNotMatch(html, /\bNaN\b/);
    assert.doesNotMatch(html, /fa-star/);
  }
});

test('ShoppingSkeletonGrid, ShoppingErrorBanner, and ShoppingEmptyState render honest UI states', () => {
  const skeletonHtml = renderToStaticMarkup(
    React.createElement(ShoppingSkeletonGrid, { count: 4 })
  );
  assert.match(skeletonHtml, /animate-pulse/);
  assert.equal((skeletonHtml.match(/animate-pulse/g) || []).length, 4);

  const errorIdleHtml = renderToStaticMarkup(
    React.createElement(ShoppingErrorBanner, {
      message: '일시적 오류',
      isRetrying: false,
      onRetry: () => {},
    })
  );
  assert.match(errorIdleHtml, /상품 정보를 불러오지 못했습니다/);
  assert.match(errorIdleHtml, /다시 불러오기/);
  assert.doesNotMatch(errorIdleHtml, /disabled=""/);

  const errorRetryingHtml = renderToStaticMarkup(
    React.createElement(ShoppingErrorBanner, {
      isRetrying: true,
      onRetry: () => {},
    })
  );
  assert.match(errorRetryingHtml, /disabled=""/);
  assert.match(errorRetryingHtml, /불러오는 중\.\.\./);

  const emptyHtml = renderToStaticMarkup(
    React.createElement(ShoppingEmptyState, {
      activeKeyword: '없는상품XYZ',
      hasActiveFilters: true,
      onReset: () => {},
    })
  );
  assert.match(emptyHtml, /없는상품XYZ/);
  assert.match(emptyHtml, /전체 상품 보기/);
});

test('SidebarShoppingWidget renders initial skeleton state with zero mock product strings', () => {
  const html = renderToStaticMarkup(React.createElement(SidebarShoppingWidget));

  assert.match(html, /오늘의 핫딜/);
  assert.match(html, /animate-pulse/);
  assert.match(html, /href="\/shopping"/);
  assert.doesNotMatch(html, /공중부양 3D 달 무드등/);
  assert.doesNotMatch(html, /unsplash\.com/);
});
