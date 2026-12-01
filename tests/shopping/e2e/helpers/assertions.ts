import assert from 'node:assert/strict';
import type { Page } from 'puppeteer';
import type {
  BrowserTelemetry,
  ShoppingProductDTO,
  ShoppingResponseMeta,
} from '../types.js';

const FORBIDDEN_MOCK_MARKERS = [
  'sample-',
  'MOCK_PRODUCTS',
  'DEFAULT_SHOPPING_ITEMS',
  '공중부양 3D 달 무드등',
  '스마트 3in1 머그컵 워머',
  '디지털 스마트 줄자',
];

const LEGACY_SAMPLE_PRODUCT_IDS = new Set([
  '20001',
  '20002',
  '20003',
  '20004',
  '20005',
  '20006',
  '20007',
]);

const VALID_META_SOURCES = new Set(['db', 'coupang_api', 'hybrid', 'cache', 'empty']);

export function assertNoForbiddenMockData(payloadOrText: unknown, context = 'payload'): void {
  const serialized =
    typeof payloadOrText === 'string' ? payloadOrText : JSON.stringify(payloadOrText ?? '');

  for (const marker of FORBIDDEN_MOCK_MARKERS) {
    assert.ok(
      !serialized.includes(marker),
      `[${context}] Forbidden mock/sample marker "${marker}" found in response/DOM`
    );
  }

  for (const legacyId of LEGACY_SAMPLE_PRODUCT_IDS) {
    const idPattern = new RegExp(`"(?:productId|id)"\\s*:\\s*"?${legacyId}"?\\b`);
    assert.ok(
      !idPattern.test(serialized),
      `[${context}] Forbidden legacy sample productId "${legacyId}" found`
    );
  }
}

export function assertShoppingProductDTO(
  item: unknown,
  context = 'ShoppingProductDTO'
): asserts item is ShoppingProductDTO {
  assert.ok(item && typeof item === 'object', `[${context}] Expected object DTO`);
  const dto = item as Record<string, unknown>;

  assert.ok(
    dto.id === null || (typeof dto.id === 'number' && Number.isInteger(dto.id)),
    `[${context}] id must be integer or null, got ${String(dto.id)}`
  );
  assert.equal(typeof dto.productId, 'string', `[${context}] productId must be string`);
  assert.ok(
    (dto.productId as string).trim().length > 0,
    `[${context}] productId must be non-empty`
  );
  assert.ok(
    !(dto.productId as string).includes('sample-'),
    `[${context}] productId must never contain sample-`
  );
  assert.ok(
    !LEGACY_SAMPLE_PRODUCT_IDS.has(dto.productId as string),
    `[${context}] productId must not be legacy sample id ${String(dto.productId)}`
  );

  assert.equal(typeof dto.productName, 'string', `[${context}] productName must be string`);
  assert.ok(
    (dto.productName as string).trim().length > 0,
    `[${context}] productName must be non-empty`
  );

  assert.equal(typeof dto.productPrice, 'number', `[${context}] productPrice must be number`);
  assert.ok(
    Number.isFinite(dto.productPrice) && (dto.productPrice as number) >= 0,
    `[${context}] productPrice must be finite >= 0, got ${String(dto.productPrice)}`
  );

  assert.ok(
    dto.originalPrice === null ||
      (typeof dto.originalPrice === 'number' && Number.isFinite(dto.originalPrice)),
    `[${context}] originalPrice must be finite number or null`
  );

  assert.equal(typeof dto.discountRate, 'number', `[${context}] discountRate must be number`);
  assert.ok(
    Number.isInteger(dto.discountRate) &&
      (dto.discountRate as number) >= 0 &&
      (dto.discountRate as number) <= 99,
    `[${context}] discountRate must be integer 0..99, got ${String(dto.discountRate)}`
  );

  assert.equal(typeof dto.productImage, 'string', `[${context}] productImage must be string`);
  assert.equal(typeof dto.productUrl, 'string', `[${context}] productUrl must be string`);
  assert.match(
    dto.productUrl as string,
    /^https?:\/\//i,
    `[${context}] productUrl must be valid http(s) URL, got ${String(dto.productUrl)}`
  );
  assert.ok(
    !(dto.productUrl as string).includes('sample-'),
    `[${context}] productUrl must never contain sample-`
  );

  assert.equal(typeof dto.categoryName, 'string', `[${context}] categoryName must be string`);
  assert.equal(typeof dto.mallCategory, 'string', `[${context}] mallCategory must be string`);
  assert.ok(
    (dto.mallCategory as string).trim().length > 0,
    `[${context}] mallCategory must be non-empty`
  );
  assert.equal(typeof dto.displaySection, 'string', `[${context}] displaySection must be string`);
  assert.ok(
    (dto.displaySection as string).trim().length > 0,
    `[${context}] displaySection must be non-empty`
  );

  assert.equal(typeof dto.isRocket, 'boolean', `[${context}] isRocket must be boolean`);
  assert.equal(
    typeof dto.isFreeShipping,
    'boolean',
    `[${context}] isFreeShipping must be boolean`
  );
  assert.equal(typeof dto.isPinned, 'boolean', `[${context}] isPinned must be boolean`);

  assert.ok(
    dto.rating === null || (typeof dto.rating === 'number' && Number.isFinite(dto.rating)),
    `[${context}] rating must be finite number or null`
  );
  assert.equal(typeof dto.reviewCount, 'number', `[${context}] reviewCount must be number`);
  assert.ok(
    Number.isFinite(dto.reviewCount) && (dto.reviewCount as number) >= 0,
    `[${context}] reviewCount must be >= 0`
  );

  assert.ok(
    dto.curationPoint === null || typeof dto.curationPoint === 'string',
    `[${context}] curationPoint must be string or null`
  );
  assert.ok(
    dto.badgeTag === null || typeof dto.badgeTag === 'string',
    `[${context}] badgeTag must be string or null`
  );
  assert.equal(typeof dto.rank, 'number', `[${context}] rank must be number`);
  assert.ok(Number.isInteger(dto.rank), `[${context}] rank must be integer`);
}

export function assertShoppingResponseMeta(
  meta: unknown,
  opts: { expectPagination?: boolean; context?: string } = {}
): asserts meta is ShoppingResponseMeta {
  const ctx = opts.context ?? 'ShoppingResponseMeta';
  assert.ok(meta && typeof meta === 'object', `[${ctx}] Expected meta object`);
  const m = meta as Record<string, unknown>;

  assert.equal(typeof m.source, 'string', `[${ctx}] meta.source must be string`);
  assert.ok(
    VALID_META_SOURCES.has(m.source as string),
    `[${ctx}] Unexpected meta.source="${String(m.source)}"`
  );
  assert.equal(typeof m.isConfigured, 'boolean', `[${ctx}] meta.isConfigured must be boolean`);
  assert.equal(typeof m.isLiveApi, 'boolean', `[${ctx}] meta.isLiveApi must be boolean`);
  assert.equal(typeof m.cached, 'boolean', `[${ctx}] meta.cached must be boolean`);
  assert.equal(typeof m.total, 'number', `[${ctx}] meta.total must be number`);
  assert.ok(
    Number.isInteger(m.total) && (m.total as number) >= 0,
    `[${ctx}] meta.total must be integer >= 0`
  );

  if (opts.expectPagination) {
    assert.equal(typeof m.page, 'number', `[${ctx}] meta.page must be number`);
    assert.ok(
      Number.isInteger(m.page) && (m.page as number) >= 1,
      `[${ctx}] meta.page must be integer >= 1`
    );
    assert.equal(typeof m.limit, 'number', `[${ctx}] meta.limit must be number`);
    assert.ok(
      Number.isInteger(m.limit) && (m.limit as number) >= 1 && (m.limit as number) <= 40,
      `[${ctx}] meta.limit must be integer 1..40, got ${String(m.limit)}`
    );
    assert.equal(typeof m.hasMore, 'boolean', `[${ctx}] meta.hasMore must be boolean`);
  }
}

export async function assertZeroOverflow(page: Page, label = 'page'): Promise<void> {
  const metrics = await page.evaluate(() => {
    const docOverflow = document.documentElement.scrollWidth;
    const bodyOverflow = document.body ? document.body.scrollWidth : 0;
    const innerWidth = window.innerWidth;
    const rootStyle = window.getComputedStyle(document.documentElement);
    const bodyStyle = document.body ? window.getComputedStyle(document.body) : null;
    const rootClipsX =
      rootStyle.overflowX === 'hidden' ||
      rootStyle.overflowX === 'clip' ||
      bodyStyle?.overflowX === 'hidden' ||
      bodyStyle?.overflowX === 'clip';

    const scopeSelector = rootClipsX ? 'body *' : 'main *, header *, footer *';
    let offendingChild: { tag: string; right: number; left: number } | null = null;

    for (const el of Array.from(document.querySelectorAll(scopeSelector))) {
      const cs = window.getComputedStyle(el);
      if (
        cs.display === 'none' ||
        cs.visibility === 'hidden' ||
        cs.visibility === 'collapse' ||
        Number(cs.opacity) <= 0
      ) {
        continue;
      }
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) continue;

      let clippedByNonRootAncestor = false;
      let cur: Element | null = el.parentElement;
      while (cur && cur !== document.body && cur !== document.documentElement) {
        const ox = window.getComputedStyle(cur).overflowX;
        if (ox === 'auto' || ox === 'scroll' || ox === 'hidden' || ox === 'clip') {
          clippedByNonRootAncestor = true;
          break;
        }
        cur = cur.parentElement;
      }
      if (clippedByNonRootAncestor) continue;

      if (rect.right > innerWidth + 2 || rect.left < -2) {
        offendingChild = {
          tag: el.tagName.toLowerCase(),
          right: Math.round(rect.right),
          left: Math.round(rect.left),
        };
        break;
      }
    }

    return {
      scrollWidth: Math.max(docOverflow, bodyOverflow),
      innerWidth,
      offendingChild,
    };
  });

  assert.ok(
    metrics.scrollWidth <= metrics.innerWidth && !metrics.offendingChild,
    `[${label}] Horizontal overflow detected: scrollWidth=${metrics.scrollWidth}, innerWidth=${metrics.innerWidth}${
      metrics.offendingChild
        ? `, offending=${metrics.offendingChild.tag}(left=${metrics.offendingChild.left}, right=${metrics.offendingChild.right})`
        : ''
    }`
  );
}

export async function assertMaxW6xlAligned(page: Page): Promise<void> {
  const result = await page.evaluate(() => {
    const navInner = document.querySelector('header > div');
    if (!navInner) {
      return { ok: false, reason: 'header > div not found' };
    }
    const navRect = navInner.getBoundingClientRect();

    // Locate main /shopping container matching portal max-w-6xl root container
    const candidates = Array.from(
      document.querySelectorAll('main, main > div, body > div > div, [class*="max-w-6xl"]')
    ).filter((el) => {
      if (el.closest('header') || el.closest('footer') || el.closest('.mobile-tab-bar')) {
        return false;
      }
      const rect = el.getBoundingClientRect();
      return rect.width > 600 && rect.height > 100;
    });

    if (candidates.length === 0) {
      return {
        ok: false,
        reason: 'No shopping root container found outside header/footer',
      };
    }

    const best = candidates.find((el) => {
      const r = el.getBoundingClientRect();
      return Math.abs(r.left - navRect.left) <= 2 && Math.abs(r.width - navRect.width) <= 2;
    });

    if (best) {
      const r = best.getBoundingClientRect();
      const bestCs = window.getComputedStyle(best);
      const padLeft = parseFloat(bestCs.paddingLeft || '0') || 0;
      const padRight = parseFloat(bestCs.paddingRight || '0') || 0;
      const innerLeft = r.left + padLeft;
      const innerWidth = r.width - padLeft - padRight;

      for (const child of Array.from(best.children)) {
        const ccs = window.getComputedStyle(child);
        if (ccs.display === 'none' || ccs.position === 'fixed' || ccs.position === 'absolute') {
          continue;
        }
        const cr = child.getBoundingClientRect();
        if (cr.height <= 100 || cr.width <= 0) continue;
        if (Math.abs(cr.left - innerLeft) > 2 || Math.abs(cr.width - innerWidth) > 4) {
          return {
            ok: false,
            reason: `Inner content wrapper misaligned inside max-w-6xl container: expected(left=${innerLeft}, width=${innerWidth}) vs child(${child.tagName.toLowerCase()} left=${cr.left}, width=${cr.width})`,
          };
        }
      }

      return {
        ok: true,
        navLeft: navRect.left,
        navWidth: navRect.width,
        mainLeft: r.left,
        mainWidth: r.width,
      };
    }

    const firstRect = candidates[0]!.getBoundingClientRect();
    return {
      ok: false,
      reason: `Container misaligned with PortalNavbar: nav(left=${navRect.left}, width=${navRect.width}) vs container(left=${firstRect.left}, width=${firstRect.width})`,
    };
  });

  assert.ok(result.ok, result.reason ?? 'max-w-6xl alignment failed');
}

export async function assertDisclosureVisible(page: Page): Promise<void> {
  const result = await page.evaluate(() => {
    const allElements = Array.from(document.querySelectorAll('p, div, span, section, aside, footer'));
    for (const el of allElements) {
      const text = (el.textContent ?? '').replace(/\s+/g, ' ').trim();
      if (!/쿠팡\s*파트너스/.test(text) || !/수수료/.test(text)) continue;
      // Prefer innermost element containing the full disclosure
      const childMatch = Array.from(el.children).some((child) => {
        const ct = (child.textContent ?? '').replace(/\s+/g, ' ').trim();
        return /쿠팡\s*파트너스/.test(ct) && /수수료/.test(ct);
      });
      if (childMatch) continue;

      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) continue;

      let allAncestorsVisible = true;
      let cur: Element | null = el;
      while (cur && cur.nodeType === 1) {
        const cs = window.getComputedStyle(cur);
        const opacity = Number.isFinite(Number(cs.opacity)) ? Number(cs.opacity) : 1;
        if (
          cs.display === 'none' ||
          cs.visibility === 'hidden' ||
          cs.visibility === 'collapse' ||
          opacity <= 0
        ) {
          allAncestorsVisible = false;
          break;
        }
        cur = cur.parentElement;
      }

      if (allAncestorsVisible) {
        return { ok: true, text, rect: { top: rect.top, bottom: rect.bottom, left: rect.left, right: rect.right } };
      }
    }
    return { ok: false, reason: 'No visible Coupang Partners commission disclosure element found' };
  });

  assert.ok(result.ok, result.reason ?? 'Coupang disclosure not visible');
}

export async function assertOutboundNewTabLink(
  page: Page,
  selector = 'a[href*="coupang.com"]'
): Promise<number> {
  const links = await page.evaluate((sel) => {
    const anchors = Array.from(document.querySelectorAll<HTMLAnchorElement>(sel));
    return anchors.map((a) => ({
      href: a.getAttribute('href') ?? '',
      target: a.getAttribute('target') ?? '',
      rel: a.getAttribute('rel') ?? '',
      referrerPolicy: a.getAttribute('referrerpolicy') ?? a.referrerPolicy ?? '',
    }));
  }, selector);

  assert.ok(links.length > 0, `Expected at least one outbound link matching ${selector}`);

  for (const link of links) {
    assert.equal(link.target, '_blank', `Outbound link target must be _blank: ${link.href}`);
    assert.ok(
      link.rel.toLowerCase().includes('noopener'),
      `Outbound link rel must include noopener: ${link.href} (got "${link.rel}")`
    );
    assert.equal(
      link.referrerPolicy.toLowerCase(),
      'unsafe-url',
      `Outbound link referrerPolicy must be unsafe-url: ${link.href} (got "${link.referrerPolicy}")`
    );
    assert.match(
      link.href,
      /^https:\/\/(.*\.)?coupang\.com\//i,
      `Outbound link must point to valid https coupang.com URL, got ${link.href}`
    );
    assert.ok(!link.href.includes('sample-'), `Outbound link must not contain sample-: ${link.href}`);
  }

  return links.length;
}

export interface TelemetryCleanOptions {
  allowed5xxPaths?: string[];
  allowedResourceErrors?: Array<{ path: string; statuses: number[] }>;
}

export function assertTelemetryClean(
  telemetry: BrowserTelemetry,
  allowed5xxPathsOrOpts: string[] | TelemetryCleanOptions = []
): void {
  const opts: TelemetryCleanOptions = Array.isArray(allowed5xxPathsOrOpts)
    ? { allowed5xxPaths: allowed5xxPathsOrOpts }
    : allowed5xxPathsOrOpts;
  const allowed5xxPaths = opts.allowed5xxPaths ?? [];
  const allowedResourceErrors = opts.allowedResourceErrors ?? [];

  assert.deepEqual(
    telemetry.pageErrors,
    [],
    `Expected zero pageErrors, got: ${telemetry.pageErrors.join(' | ')}`
  );

  const unexpectedConsoleErrors = telemetry.sameOriginConsoleErrors.filter((entry) => {
    const match = entry.match(
      /^Failed to load resource: the server responded with a status of (\d{3})(?:\s*\([^)]*\))?\s*\((https?:\/\/.+)\)$/
    );
    if (!match) return true;
    const status = Number(match[1]);
    const url = match[2] ?? '';

    if (
      status >= 500 &&
      status <= 504 &&
      allowed5xxPaths.some((prefix) => url.includes(prefix))
    ) {
      return false;
    }

    if (
      allowedResourceErrors.some(
        (rule) => rule.statuses.includes(status) && url.includes(rule.path)
      )
    ) {
      return false;
    }

    return true;
  });

  assert.deepEqual(
    unexpectedConsoleErrors,
    [],
    `Expected zero same-origin console errors, got: ${unexpectedConsoleErrors.join(' | ')}`
  );

  const unexpected5xx = telemetry.sameOrigin5xx.filter((entry) => {
    return !allowed5xxPaths.some((prefix) => entry.url.includes(prefix));
  });
  assert.deepEqual(
    unexpected5xx,
    [],
    `Expected zero unexpected same-origin 5xx responses, got: ${JSON.stringify(unexpected5xx)}`
  );
}
