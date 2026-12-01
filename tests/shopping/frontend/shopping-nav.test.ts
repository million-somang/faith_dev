import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { FULL_MENU_ITEMS } from '../../../apps/next-portal/src/components/layout/PortalNavbar.tsx';
import { ALL_MOBILE_TAB_ITEMS } from '../../../apps/next-portal/src/types/homepage.types.ts';
import { PORTAL_MENU_CATALOG } from '../../../apps/next-portal/src/data/portalAppCatalog.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '../../..');

test('FULL_MENU_ITEMS includes /shopping right after /news', () => {
  const newsIdx = FULL_MENU_ITEMS.findIndex((item) => item.path === '/news');
  const shoppingIdx = FULL_MENU_ITEMS.findIndex((item) => item.path === '/shopping');

  assert.ok(newsIdx >= 0, 'news item must exist in FULL_MENU_ITEMS');
  assert.equal(shoppingIdx, newsIdx + 1, 'shopping item must follow news in FULL_MENU_ITEMS');
  assert.equal(FULL_MENU_ITEMS[shoppingIdx].label, '쇼핑');
});

test('ALL_MOBILE_TAB_ITEMS includes shopping at index 3 for mobile 375px above-the-fold visibility', () => {
  const shoppingIdx = ALL_MOBILE_TAB_ITEMS.findIndex((item) => item.path === '/shopping');
  assert.equal(shoppingIdx, 3);
  assert.equal(ALL_MOBILE_TAB_ITEMS[shoppingIdx].id, 'shopping');
  assert.equal(ALL_MOBILE_TAB_ITEMS[shoppingIdx].label, '쇼핑');
});

test('PORTAL_MENU_CATALOG includes portal:shopping entry', () => {
  const entry = PORTAL_MENU_CATALOG.find((item) => item.catalogKey === 'portal:shopping');
  assert.ok(entry, 'portal:shopping must exist in PORTAL_MENU_CATALOG');
  assert.equal(entry.url, '/shopping');
  assert.equal(entry.source, 'portal');
});

test('PortalNavbar, HomePortalTopBar, PortalFooter, and sitemap route include /shopping', () => {
  const navbarSrc = fs.readFileSync(
    path.join(REPO_ROOT, 'apps/next-portal/src/components/layout/PortalNavbar.tsx'),
    'utf8'
  );
  assert.match(navbarSrc, /href="\/shopping"/);
  assert.match(navbarSrc, /whitespace-nowrap/);

  const topBarSrc = fs.readFileSync(
    path.join(REPO_ROOT, 'apps/next-portal/src/components/homepage/HomePortalTopBar.tsx'),
    'utf8'
  );
  assert.match(topBarSrc, /href:\s*'\/shopping'/);
  assert.match(topBarSrc, /lg:grid-cols-9/);

  const footerSrc = fs.readFileSync(
    path.join(REPO_ROOT, 'apps/next-portal/src/components/layout/PortalFooter.tsx'),
    'utf8'
  );
  assert.match(footerSrc, /href="\/shopping"/);

  const sitemapSrc = fs.readFileSync(
    path.join(REPO_ROOT, 'apps/next-portal/src/app/sitemaps/[name]/route.ts'),
    'utf8'
  );
  assert.match(sitemapSrc, /\$\{BASE_URL\}\/shopping/);
});
