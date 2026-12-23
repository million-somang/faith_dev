import assert from 'node:assert/strict';
import { spawn, execSync } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const APP_DIR = path.join(ROOT_DIR, 'apps', 'app-steel-front');
const VITE_BIN = path.join(ROOT_DIR, 'node_modules', 'vite', 'bin', 'vite.js');
const BASE_URL = 'http://localhost:5047/app/steel-front/';

const ASSET_KEYS = [
  'bg-grassland',
  'bg-snowfield',
  'bg-riftland',
  'unit-alpha-squad',
  'unit-iron-fang',
  'unit-mk4-sentinel',
  'unit-pyro-breacher',
  'unit-vanguard-sniper',
  'unit-aegis-radar',
  'unit-rail-valkyrie',
  'unit-cryo-warden',
  'unit-siege-mortar',
  'unit-arc-plasma',
  'support-fx22-airstrike',
  'support-drop-pod',
  'support-ac90-loitering',
  'support-satellite-emp',
  'enemy-skitterling',
  'enemy-spitter',
  'enemy-carapace-brute',
  'enemy-burrower',
  'enemy-shield-weaver',
  'enemy-brood-carrier',
  'enemy-void-stalker',
  'enemy-avalanche-titan',
  'enemy-omega-spire',
];

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function isPortOpen(port) {
  return new Promise((resolve) => {
    const sock = new net.Socket();
    sock.setTimeout(400);
    sock.once('connect', () => {
      sock.destroy();
      resolve(true);
    });
    sock.once('timeout', () => {
      sock.destroy();
      resolve(false);
    });
    sock.once('error', () => {
      resolve(false);
    });
    sock.connect(port, '127.0.0.1');
  });
}

async function waitForHttp200(url, timeoutMs = 20000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.status === 200) return;
    } catch {
      // retry
    }
    await sleep(250);
  }
  throw new Error(`Timed out waiting for ${url} to return HTTP 200`);
}

function killProcessTree(child) {
  if (!child || !child.pid) return;
  try {
    if (process.platform === 'win32') {
      execSync(`taskkill /PID ${child.pid} /T /F`, { stdio: 'ignore' });
    } else {
      child.kill('SIGTERM');
    }
  } catch {
    // ignore already exited
  }
}

async function setupInterception(page, { abortAssets = false } = {}) {
  const consoleErrors = [];
  const pageErrors = [];
  const assetStatuses = new Map();

  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      consoleErrors.push(msg.text());
    }
  });
  page.on('pageerror', (err) => {
    pageErrors.push(String(err));
  });
  page.on('response', (res) => {
    const url = res.url();
    if (url.includes('/app/steel-front/assets/') && url.endsWith('.png')) {
      const key = path.basename(url, '.png');
      assetStatuses.set(key, res.status());
    }
  });

  await page.setRequestInterception(true);
  page.on('request', (req) => {
    const url = req.url();
    if (abortAssets && url.includes('/app/steel-front/assets/') && url.endsWith('.png')) {
      req.abort('failed');
      return;
    }
    if (url.includes('/api/games/steel-front/leaderboard')) {
      req.respond({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, leaderboard: [] }),
      });
      return;
    }
    if (url.includes('/api/auth/me') || url.includes('/api/')) {
      req.respond({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: false, user: null }),
      });
      return;
    }
    // Stub external veranex.app logo cleanly with a 1x1 transparent PNG to avoid offline net errors in sandbox
    if (url === 'https://veranex.app/logo-192.png') {
      const png1x1 = Buffer.from(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
        'base64'
      );
      req.respond({
        status: 200,
        contentType: 'image/png',
        body: png1x1,
      });
      return;
    }
    req.continue();
  });

  return { consoleErrors, pageErrors, assetStatuses };
}

async function main() {
  if (await isPortOpen(5047)) {
    throw new Error('Port 5047 is already in use before starting E2E test');
  }
  assert.ok(fs.existsSync(VITE_BIN), `Vite binary not found at ${VITE_BIN}`);

  const viteProc = spawn(process.execPath, [VITE_BIN, '--port', '5047', '--strictPort'], {
    cwd: APP_DIR,
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  let viteLogs = '';
  viteProc.stdout.on('data', (d) => {
    viteLogs += d.toString();
  });
  viteProc.stderr.on('data', (d) => {
    viteLogs += d.toString();
  });

  let browser;
  const report = {};

  try {
    await waitForHttp200(BASE_URL, 25000);
    browser = await puppeteer.launch({
      headless: 'new',
      args: ['--no-sandbox', '--disable-setuid-sandbox'],
    });

    // -----------------------------------------------------------------------
    // (a) 4,000ms Splash on 450x850 without ?quick=1
    // -----------------------------------------------------------------------
    {
      const context = await browser.createBrowserContext();
      const page = await context.newPage();
      await page.setViewport({ width: 450, height: 850, isMobile: true, hasTouch: true });
      const { consoleErrors, pageErrors } = await setupInterception(page);

      const navStart = Date.now();
      await page.goto(BASE_URL, { waitUntil: 'domcontentloaded' });
      await page.waitForSelector('[data-testid="splash-screen"]', { timeout: 5000 });

      const splashMetrics = await page.evaluate(() => {
        const el = document.querySelector('[data-testid="splash-screen"]');
        const prog = document.querySelector('[data-testid="splash-progress"]');
        const cs = el ? getComputedStyle(el) : null;
        const adEl = Array.from(el?.querySelectorAll('*') ?? []).find((n) =>
          n.textContent?.includes('SPONSORED AD')
        );
        const adRect = adEl?.getBoundingClientRect();
        return {
          bgColor: cs?.backgroundColor ?? null,
          opacity: cs?.opacity ?? null,
          progressText: prog?.textContent ?? null,
          adVisible: Boolean(adRect && adRect.height > 0 && adRect.bottom <= 850),
          adBottom: adRect ? Math.round(adRect.bottom) : null,
        };
      });

      assert.equal(splashMetrics.bgColor, 'rgb(250, 248, 245)');
      assert.equal(splashMetrics.opacity, '1');
      assert.ok(splashMetrics.progressText?.includes('%'));
      assert.equal(splashMetrics.adVisible, true, 'SPONSORED AD slot must be visible within 850px');

      await sleep(1600);
      const midProgress = await page.$eval('[data-testid="splash-progress"]', (el) =>
        parseInt(el.textContent ?? '0', 10)
      );
      assert.ok(midProgress >= 20 && midProgress <= 99, `Expected mid-progress 20..99, got ${midProgress}`);

      await page.waitForFunction(
        () => !document.querySelector('[data-testid="splash-screen"]'),
        { timeout: 6000 }
      );
      const elapsedMs = Date.now() - navStart;
      assert.ok(elapsedMs >= 3500, `Splash disappeared too early (${elapsedMs}ms)`);

      assert.deepEqual(consoleErrors, [], `Console errors during splash: ${consoleErrors.join('; ')}`);
      assert.deepEqual(pageErrors, [], `Page errors during splash: ${pageErrors.join('; ')}`);
      report.splash = { ...splashMetrics, midProgress, elapsedMs };
      await context.close();
    }

    // -----------------------------------------------------------------------
    // (b) ?quick=1 Mobile 450x850 + (d) Core Gameplay E2E + All 26 Assets
    // -----------------------------------------------------------------------
    {
      const context = await browser.createBrowserContext();
      const page = await context.newPage();
      await page.setViewport({ width: 450, height: 850, isMobile: true, hasTouch: true });
      const { consoleErrors, pageErrors, assetStatuses } = await setupInterception(page);

      await page.goto(`${BASE_URL}?quick=1`, { waitUntil: 'networkidle0' });
      await page.waitForSelector('canvas[aria-label="6×8 전술 전장 캔버스"]', { timeout: 5000 });

      const splashCount = await page.$$eval('[data-testid="splash-screen"]', (els) => els.length);
      assert.equal(splashCount, 0, '?quick=1 must bypass splash screen immediately');

      // Check all 26 PNG assets return 200 OK
      const fetchedAssetChecks = await page.evaluate(async (keys) => {
        const results = [];
        for (const k of keys) {
          const r = await fetch(`/app/steel-front/assets/${k}.png`);
          results.push({ key: k, status: r.status, ok: r.ok });
        }
        return results;
      }, ASSET_KEYS);
      const failedAssets = fetchedAssetChecks.filter((a) => !a.ok);
      assert.equal(failedAssets.length, 0, `Failed assets: ${JSON.stringify(failedAssets)}`);

      // Mobile layout & 680px above-the-fold + VeraNex header + zero nested scroll
      const mobileLayout = await page.evaluate(() => {
        const doc = document.documentElement;
        const canvas = document.querySelector('canvas[aria-label="6×8 전술 전장 캔버스"]');
        const tray = document.querySelector('section[aria-label="출격 덱 및 전술 지원 트레이"]');
        const header = document.querySelector('header');
        const canvasRect = canvas?.getBoundingClientRect();
        const trayRect = tray?.getBoundingClientRect();

        const nestedScrolls = [];
        for (const el of document.querySelectorAll('*')) {
          if (el.closest('[role="dialog"]')) continue;
          const tag = el.tagName.toLowerCase();
          if (tag === 'html' || tag === 'body') continue;
          const cs = getComputedStyle(el);
          if (
            (cs.overflowY === 'auto' || cs.overflowY === 'scroll') &&
            el.scrollHeight > el.clientHeight + 2
          ) {
            nestedScrolls.push({ tag, cls: el.className });
          }
        }

        const headerText = header?.textContent ?? '';
        const portalLink = header?.querySelector('a[href="https://veranex.app"]');
        const shareBtn = header?.querySelector('button[aria-label="게임 링크 공유"]');
        const fsBtn = header?.querySelector('button[aria-label*="전체화면"]');
        const headerButtons = Array.from(header?.querySelectorAll('button') ?? []).map((b) =>
          b.getAttribute('aria-label')
        );
        const hasMuteOrHelpInHeader = headerButtons.some(
          (l) => l && (l.includes('음소거') || l.includes('소리') || l.includes('도움말'))
        );

        return {
          scrollWidth: doc.scrollWidth,
          clientWidth: doc.clientWidth,
          canvasBottom: canvasRect ? Math.round(canvasRect.bottom) : null,
          trayBottom: trayRect ? Math.round(trayRect.bottom) : null,
          nestedScrollCount: nestedScrolls.length,
          hasVeranex: headerText.includes('VERANEX'),
          hasPortalHome: headerText.includes('PORTAL HOME') && Boolean(portalLink),
          hasBadge: headerText.includes('베라 디펜스'),
          hasShareBtn: Boolean(shareBtn),
          hasFsBtn: Boolean(fsBtn),
          hasMuteOrHelpInHeader,
        };
      });

      assert.ok(
        mobileLayout.scrollWidth <= mobileLayout.clientWidth,
        `Mobile horizontal overflow: ${mobileLayout.scrollWidth} > ${mobileLayout.clientWidth}`
      );
      assert.ok(
        mobileLayout.trayBottom !== null && mobileLayout.trayBottom <= 680,
        `Tray bottom ${mobileLayout.trayBottom}px exceeds 680px mobile budget`
      );
      assert.equal(mobileLayout.nestedScrollCount, 0, 'Zero nested vertical scrolls allowed');
      assert.equal(mobileLayout.hasVeranex, true);
      assert.equal(mobileLayout.hasPortalHome, true);
      assert.equal(mobileLayout.hasBadge, true);
      assert.equal(mobileLayout.hasShareBtn, true);
      assert.equal(mobileLayout.hasFsBtn, true);
      assert.equal(mobileLayout.hasMuteOrHelpInHeader, false);

      // 3-step screenshot selectors check & input test
      const screenshotSelectors = await page.evaluate(() => ({
        actionCount: document.querySelectorAll('[data-screenshot-click="action"]').length,
        inputCount: document.querySelectorAll('[data-screenshot-input]').length,
        resultClickCount: document.querySelectorAll('[data-screenshot-click="result"]').length,
        resultPointCount: document.querySelectorAll('[data-screenshot-point="result"]').length,
      }));
      assert.ok(screenshotSelectors.actionCount >= 1);
      assert.ok(screenshotSelectors.inputCount >= 1);
      assert.ok(screenshotSelectors.resultClickCount >= 1);
      assert.ok(screenshotSelectors.resultPointCount >= 1);

      await page.click('[data-screenshot-input]');
      await page.keyboard.type(' 테스트');
      const reportCallsign = await page.$eval(
        'aside[aria-label="실시간 전술 리포트"]',
        (el) => el.textContent ?? ''
      );
      assert.ok(reportCallsign.includes('테스트'));

      // 2-tap unit placement: click slot 1 (alpha-squad) -> click deploy tile (0, 1) on canvas
      await page.click('[data-screenshot-click="action"]');
      const canvasRect = await page.$eval('canvas[aria-label="6×8 전술 전장 캔버스"]', (c) => {
        const r = c.getBoundingClientRect();
        return { left: r.left, top: r.top, width: r.width, height: r.height };
      });
      const tile01X = canvasRect.left + (0.5 / 6) * canvasRect.width;
      const tile01Y = canvasRect.top + (1.5 / 8) * canvasRect.height;
      await page.mouse.click(tile01X, tile01Y);

      await page.waitForFunction(
        () => document.body.innerText.includes('배치 부대 현황 (1기)'),
        { timeout: 3000 }
      );

      // Pointer drag placement (+44px offset preview): drag slot 2 (iron-fang) to tile (0, 2) -> pointerup at tile02Y + 44
      const slot2Rect = await page.evaluate(() => {
        const tray = document.querySelector('section[aria-label="출격 덱 및 전술 지원 트레이"]');
        const btns = tray?.querySelectorAll('div.grid button') ?? [];
        const r = btns[1]?.getBoundingClientRect();
        return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null;
      });
      assert.ok(slot2Rect, 'Slot 2 button not found');
      const tile02X = canvasRect.left + (0.5 / 6) * canvasRect.width;
      const tile02Y = canvasRect.top + (2.5 / 8) * canvasRect.height;

      await page.mouse.move(slot2Rect.x, slot2Rect.y);
      await page.mouse.down();
      await page.mouse.move(slot2Rect.x, slot2Rect.y - 16, { steps: 4 });
      await page.mouse.move(tile02X, tile02Y + 44, { steps: 8 });
      const dragBadgeVisible = await page.evaluate(() =>
        document.body.innerText.includes('배치 위치로 드롭')
      );
      assert.equal(dragBadgeVisible, true, 'Drag +44px offset badge should appear');
      await page.mouse.up();

      await page.waitForFunction(
        () => document.body.innerText.includes('배치 부대 현황 (2기)'),
        { timeout: 3000 }
      );

      // Start Wave & observe combat damage
      await page.click('[data-screenshot-click="result"]');
      await page.waitForFunction(
        () => {
          const m = document.body.innerText.match(/누적\s+([\d,]+)\s+DMG/);
          return Boolean(m && Number(m[1].replace(/,/g, '')) > 0);
        },
        { timeout: 7000 }
      );

      // Trigger Tactical Support: FX-22 Airstrike (button Q / index 4 in 6-col tray)
      const fxBtn = await page.evaluateHandle(() => {
        const tray = document.querySelector('section[aria-label="출격 덱 및 전술 지원 트레이"]');
        const btns = tray?.querySelectorAll('div.grid button') ?? [];
        return btns[4];
      });
      await fxBtn.asElement().click();
      // Drag airstrike across top road (1.5, 1.5) -> (3.5, 1.5)
      await page.mouse.move(
        canvasRect.left + (1.5 / 6) * canvasRect.width,
        canvasRect.top + (1.5 / 8) * canvasRect.height
      );
      await page.mouse.down();
      await page.mouse.move(
        canvasRect.left + (3.5 / 6) * canvasRect.width,
        canvasRect.top + (1.5 / 8) * canvasRect.height,
        { steps: 5 }
      );
      await page.mouse.up();
      await page.waitForFunction(
        () => {
          const tray = document.querySelector('section[aria-label="출격 덱 및 전술 지원 트레이"]');
          return Boolean(tray?.textContent?.match(/\d+s/));
        },
        { timeout: 3000 }
      );

      // Unit Upgrade Lv.1 -> Lv.2: click placed unit at (0, 1) -> click 강화 button
      await page.mouse.click(tile01X, tile01Y);
      const upgradeClicked = await page.evaluate(() => {
        const btn = Array.from(document.querySelectorAll('button')).find((b) =>
          b.textContent?.includes('강화 ')
        );
        if (!btn) return false;
        btn.click();
        return true;
      });
      assert.equal(upgradeClicked, true, 'Upgrade button should appear for selected placed unit');
      await page.waitForFunction(
        () => document.body.innerText.includes('(Lv.2)'),
        { timeout: 3000 }
      );

      // 1-time Emergency Recovery
      const emergencyClicked = await page.evaluate(() => {
        const btn = Array.from(document.querySelectorAll('button')).find((b) =>
          b.textContent?.includes('비상복구')
        );
        if (!btn) return false;
        btn.click();
        return true;
      });
      assert.equal(emergencyClicked, true);
      await page.waitForFunction(
        () => document.body.innerText.includes('복구됨'),
        { timeout: 3000 }
      );

      // Switch through all tabs & verify honest Empty State on 명예의전당
      for (const tabLabel of ['전초기지', '도감', '명예의전당', '사용방법', 'FAQ']) {
        await page.evaluate((label) => {
          const btn = Array.from(document.querySelectorAll('nav button')).find((b) =>
            b.textContent?.includes(label)
          );
          btn?.click();
        }, tabLabel);
        await sleep(150);
        if (tabLabel === '명예의전당') {
          await page.waitForFunction(
            () => document.body.innerText.includes('아직 등록된 기록이 없습니다.'),
            { timeout: 3000 }
          );
        }
      }

      // (c) Desktop 1280x800 check on battle tab
      await page.evaluate(() => {
        const btn = Array.from(document.querySelectorAll('nav button')).find((b) =>
          b.textContent?.includes('전투')
        );
        btn?.click();
      });
      await page.setViewport({ width: 1280, height: 800, isMobile: false, hasTouch: false });
      await sleep(200);
      const desktopLayout = await page.evaluate(() => {
        const doc = document.documentElement;
        const gridEl = document.querySelector('[data-screenshot-point="result"]');
        const cs = gridEl ? getComputedStyle(gridEl) : null;
        const cols = cs ? cs.gridTemplateColumns.split(' ').filter(Boolean) : [];
        return {
          scrollWidth: doc.scrollWidth,
          clientWidth: doc.clientWidth,
          display: cs?.display ?? null,
          columnCount: cols.length,
        };
      });
      assert.equal(desktopLayout.display, 'grid');
      assert.equal(desktopLayout.columnCount, 2, 'Desktop 1280px must render 2-column layout');
      assert.ok(desktopLayout.scrollWidth <= desktopLayout.clientWidth);

      assert.deepEqual(consoleErrors, [], `Console errors: ${consoleErrors.join('; ')}`);
      assert.deepEqual(pageErrors, [], `Page errors: ${pageErrors.join('; ')}`);

      report.mobileAndGameplay = {
        mobileLayout,
        desktopLayout,
        screenshotSelectors,
        assetsVerifiedCount: fetchedAssetChecks.length,
        assetStatusesRecorded: assetStatuses.size,
      };
      await context.close();
    }

    // -----------------------------------------------------------------------
    // (e) Vector Fallback Probe (abort all /assets/*.png)
    // -----------------------------------------------------------------------
    {
      const context = await browser.createBrowserContext();
      const page = await context.newPage();
      await page.setViewport({ width: 450, height: 850, isMobile: true, hasTouch: true });
      const { pageErrors } = await setupInterception(page, { abortAssets: true });

      await page.goto(`${BASE_URL}?quick=1`, { waitUntil: 'domcontentloaded' });
      await page.waitForSelector('canvas[aria-label="6×8 전술 전장 캔버스"]', { timeout: 5000 });
      await sleep(700);

      const canvasNonEmptyPixels = await page.evaluate(() => {
        const canvas = document.querySelector('canvas[aria-label="6×8 전술 전장 캔버스"]');
        const ctx = canvas?.getContext('2d');
        if (!ctx || !canvas) return 0;
        const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
        let nonZero = 0;
        for (let i = 3; i < data.length; i += 4) {
          if (data[i] > 0) nonZero += 1;
        }
        return nonZero;
      });

      assert.ok(
        canvasNonEmptyPixels > 10000,
        `Vector fallback canvas should be non-blank, got ${canvasNonEmptyPixels} pixels`
      );
      assert.deepEqual(pageErrors, [], `Page errors during vector fallback: ${pageErrors.join('; ')}`);
      report.vectorFallback = { canvasNonEmptyPixels, pageErrors: pageErrors.length };
      await context.close();
    }

    console.log('E2E_VERIFICATION_PASS');
    console.log(JSON.stringify(report, null, 2));
  } finally {
    if (browser) {
      await browser.close().catch(() => {});
    }
    killProcessTree(viteProc);
  }
}

main().catch((err) => {
  console.error('E2E_VERIFICATION_FAIL:', err);
  process.exit(1);
});
