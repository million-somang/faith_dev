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
  const httpErrors = [];
  const assetStatuses = new Map();
  const audioStatuses = [];
  let bgmJson = null;

  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      const text = msg.text();
      if (abortAssets && text.includes('ERR_FAILED')) {
        return;
      }
      consoleErrors.push(text);
    }
  });
  page.on('pageerror', (err) => {
    pageErrors.push(String(err));
  });
  page.on('response', async (res) => {
    const url = res.url();
    const status = res.status();
    if (status >= 400) {
      httpErrors.push({ url, status });
    }
    if (url.includes('/app/steel-front/assets/') && url.endsWith('.png')) {
      const key = path.basename(url, '.png');
      assetStatuses.set(key, status);
    }
    if (url.includes('/audio/')) {
      audioStatuses.push({ url, status });
      if (url.endsWith('/audio/bgm.json') && status === 200) {
        try {
          bgmJson = await res.json();
        } catch {
          // ignore parse error here; asserted downstream
        }
      }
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

  return { consoleErrors, pageErrors, httpErrors, assetStatuses, audioStatuses, getBgmJson: () => bgmJson };
}

async function measureBattleViewport(page) {
  return page.evaluate(() => {
    const doc = document.documentElement;
    const header = document.querySelector('header[aria-label="전투 상태 HUD"]');
    const mainEl = document.querySelector('main.battle-stage-area');
    const boxEl = document.querySelector('.battle-canvas-box');
    const canvas = document.querySelector('canvas[aria-label="6×8 전술 전장 캔버스"]');
    const tray = document.querySelector('section[aria-label="출격 덱 및 전술 지원 트레이"]');
    const headerRect = header?.getBoundingClientRect();
    const mainRect = mainEl?.getBoundingClientRect();
    const boxRect = boxEl?.getBoundingClientRect();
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

    const hudItems = Array.from(header?.children ?? []).map((c) => {
      const r = c.getBoundingClientRect();
      return { top: Math.round(r.top), bottom: Math.round(r.bottom), height: Math.round(r.height) };
    });
    const hudMaxTop = hudItems.length > 0 ? Math.max(...hudItems.map((i) => i.top)) : 0;
    const hudMinTop = hudItems.length > 0 ? Math.min(...hudItems.map((i) => i.top)) : 0;

    const ratio = canvasRect && canvasRect.height > 0 ? canvasRect.width / canvasRect.height : 0;

    return {
      scrollHeight: doc.scrollHeight,
      clientHeight: doc.clientHeight,
      scrollWidth: doc.scrollWidth,
      clientWidth: doc.clientWidth,
      nestedScrollCount: nestedScrolls.length,
      nestedScrolls,
      headerHeight: headerRect ? Math.round(headerRect.height) : 0,
      headerScrollWidth: header ? header.scrollWidth : 0,
      headerClientWidth: header ? header.clientWidth : 0,
      hudVerticalSpread: hudMaxTop - hudMinTop,
      mainRect: mainRect ? { w: Math.round(mainRect.width), h: Math.round(mainRect.height) } : null,
      boxRect: boxRect ? { w: Math.round(boxRect.width), h: Math.round(boxRect.height) } : null,
      canvasWidth: canvasRect ? Math.round(canvasRect.width) : 0,
      canvasHeight: canvasRect ? Math.round(canvasRect.height) : 0,
      canvasAspectRatio: Number(ratio.toFixed(4)),
      trayBottom: trayRect ? Math.round(trayRect.bottom) : 0,
      hasCanvas: Boolean(canvas),
      rootHtmlClass: document.querySelector('[data-screenshot-point="result"]')?.className ?? null,
      bodyText: !canvas ? document.body.innerText.slice(0, 300) : undefined,
    };
  });
}

function assertBattleZeroScroll(metrics, label) {
  assert.ok(
    metrics.scrollHeight <= metrics.clientHeight,
    `${label}: vertical scroll detected (${metrics.scrollHeight} > ${metrics.clientHeight})`
  );
  assert.ok(
    metrics.scrollWidth <= metrics.clientWidth,
    `${label}: horizontal overflow detected (${metrics.scrollWidth} > ${metrics.clientWidth})`
  );
  assert.equal(
    metrics.nestedScrollCount,
    0,
    `${label}: nested scrolls found: ${JSON.stringify(metrics.nestedScrolls)}`
  );
  assert.ok(
    metrics.canvasWidth > 120 && metrics.canvasHeight > 160,
    `${label}: canvas too small (${metrics.canvasWidth}x${metrics.canvasHeight}) metrics=${JSON.stringify(metrics)}`
  );
  assert.ok(
    Math.abs(metrics.canvasAspectRatio - 0.75) < 0.03,
    `${label}: canvas aspect ratio ${metrics.canvasAspectRatio} is not 3:4 (0.75)`
  );
  assert.ok(
    metrics.headerScrollWidth <= metrics.headerClientWidth + 1,
    `${label}: HUD horizontal overflow (${metrics.headerScrollWidth} > ${metrics.headerClientWidth})`
  );
  assert.ok(
    metrics.headerHeight > 0 && metrics.headerHeight <= 48 && metrics.hudVerticalSpread <= 14,
    `${label}: HUD wrapped or too tall (height=${metrics.headerHeight}, spread=${metrics.hudVerticalSpread})`
  );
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

  let browser;
  const report = {};

  try {
    await waitForHttp200(BASE_URL, 25000);
    browser = await puppeteer.launch({
      headless: 'new',
      args: ['--no-sandbox', '--disable-setuid-sandbox'],
    });

    // -----------------------------------------------------------------------
    // 1. Splash 4,000ms verification (450x850, no ?quick=1) -> Lobby
    // -----------------------------------------------------------------------
    {
      const context = await browser.createBrowserContext();
      const page = await context.newPage();
      await page.setViewport({ width: 450, height: 850, isMobile: true, hasTouch: true });
      const { consoleErrors, pageErrors, httpErrors } = await setupInterception(page);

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

      await page.waitForSelector('nav[aria-label="주요 메뉴"]', { timeout: 3000 });
      assert.deepEqual(consoleErrors, [], `Console errors during splash: ${consoleErrors.join('; ')}`);
      assert.deepEqual(pageErrors, [], `Page errors during splash: ${pageErrors.join('; ')}`);
      assert.deepEqual(httpErrors, [], `HTTP >=400 errors during splash: ${JSON.stringify(httpErrors)}`);
      report.splash = { ...splashMetrics, midProgress, elapsedMs };
      await context.close();
    }

    // -----------------------------------------------------------------------
    // 2. ?quick=1 Lobby -> Battle Transition, Zero-Scroll (450x850 & 1280x800),
    //    26 Assets, Coin Economy, Counter-Attack, Repair, Upgrade & Sell
    // -----------------------------------------------------------------------
    {
      const context = await browser.createBrowserContext();
      const page = await context.newPage();
      await page.setViewport({ width: 450, height: 850, isMobile: true, hasTouch: true });
      const { consoleErrors, pageErrors, httpErrors, assetStatuses, audioStatuses, getBgmJson } =
        await setupInterception(page);

      await page.goto(`${BASE_URL}?quick=1`, { waitUntil: 'networkidle0' });
      await page.waitForSelector('nav[aria-label="주요 메뉴"]', { timeout: 5000 });

      const splashCount = await page.$$eval('[data-testid="splash-screen"]', (els) => els.length);
      assert.equal(splashCount, 0, '?quick=1 must bypass splash screen immediately');

      // Verify all 26 PNG assets return HTTP 200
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

      // Lobby verification: Header, 6 tabs, map selector, callsign input, [작전 출격] CTA, Empty State
      const lobbyCheck = await page.evaluate(() => {
        const navBtns = Array.from(document.querySelectorAll('nav[aria-label="주요 메뉴"] button')).map(
          (b) => b.textContent?.trim() ?? ''
        );
        const header = document.querySelector('header');
        const headerText = header?.textContent ?? '';
        const hasCallsignInput = Boolean(document.querySelector('[data-screenshot-input]'));
        const actionBtn = document.querySelector('[data-screenshot-click="action"]');
        const hasSCurve = document.body.innerText.includes('S-커브 협곡 전선');
        const hasYBranch = document.body.innerText.includes('Y-분기 합류 전선');
        return {
          navBtns,
          hasVeranex: headerText.includes('VERANEX'),
          hasBadge: headerText.includes('베라 디펜스'),
          hasCallsignInput,
          actionText: actionBtn?.textContent?.trim() ?? '',
          hasSCurve,
          hasYBranch,
        };
      });

      assert.equal(lobbyCheck.navBtns.length, 6, `Expected 6 lobby tabs, got ${lobbyCheck.navBtns}`);
      for (const expected of ['작전 출격', '전초기지', '도감', '명예의전당', '사용방법', 'FAQ']) {
        assert.ok(
          lobbyCheck.navBtns.some((t) => t.includes(expected)),
          `Missing lobby tab: ${expected}`
        );
      }
      assert.equal(lobbyCheck.hasVeranex, true);
      assert.equal(lobbyCheck.hasBadge, true);
      assert.equal(lobbyCheck.hasCallsignInput, true);
      assert.ok(lobbyCheck.actionText.includes('작전 출격'));
      assert.equal(lobbyCheck.hasSCurve, true);
      assert.equal(lobbyCheck.hasYBranch, true);

      // Type callsign & test map selector toggle (Y-branch -> S-curve)
      await page.click('[data-screenshot-input]');
      await page.keyboard.type(' 알파');
      await page.evaluate(() => {
        const yBtn = Array.from(document.querySelectorAll('button')).find((b) =>
          b.textContent?.includes('Y-분기 합류 전선')
        );
        yBtn?.click();
      });
      await sleep(80);
      await page.evaluate(() => {
        const sBtn = Array.from(document.querySelectorAll('button')).find((b) =>
          b.textContent?.includes('S-커브 협곡 전선')
        );
        sBtn?.click();
      });

      // Switch through tabs & verify honest Empty State on 명예의전당
      for (const tabLabel of ['전초기지', '도감', '명예의전당', '사용방법', 'FAQ']) {
        await page.evaluate((label) => {
          const btn = Array.from(document.querySelectorAll('nav[aria-label="주요 메뉴"] button')).find(
            (b) => b.textContent?.includes(label)
          );
          btn?.click();
        }, tabLabel);
        await sleep(120);
        if (tabLabel === '명예의전당') {
          await page.waitForFunction(
            () => document.body.innerText.includes('아직 등록된 기록이 없습니다.'),
            { timeout: 3000 }
          );
        }
      }

      // Return to 작전 출격 tab and click [작전 출격] -> battle screen
      await page.evaluate(() => {
        const btn = Array.from(document.querySelectorAll('nav[aria-label="주요 메뉴"] button')).find(
          (b) => b.textContent?.includes('작전 출격')
        );
        btn?.click();
      });
      await page.waitForSelector('[data-screenshot-click="action"]', { timeout: 3000 });
      await page.click('[data-screenshot-click="action"]');

      await page.waitForSelector('[data-screenshot-point="result"]', { timeout: 3000 });
      await page.waitForSelector('canvas[aria-label="6×8 전술 전장 캔버스"]', { timeout: 3000 });

      // Battle 3-step screenshot selectors check
      const battleSelectors = await page.evaluate(() => ({
        actionCount: document.querySelectorAll('[data-screenshot-click="action"]').length,
        resultClickCount: document.querySelectorAll('[data-screenshot-click="result"]').length,
        resultPointCount: document.querySelectorAll('[data-screenshot-point="result"]').length,
      }));
      assert.ok(battleSelectors.actionCount >= 1);
      assert.ok(battleSelectors.resultClickCount >= 1);
      assert.ok(battleSelectors.resultPointCount >= 1);

      // Verify bgm.json and bgm.mp3 loaded cleanly with zero /audio/ 4xx/5xx errors
      const bgmFetchCheck = await page.evaluate(async () => {
        const r = await fetch('/app/steel-front/audio/bgm.json');
        const body = await r.json();
        const audioRes = await fetch(`/app/steel-front/audio/${body.track}`, {
          headers: { Range: 'bytes=0-1023' },
        });
        return {
          status: r.status,
          body,
          audioStatus: audioRes.status,
          contentType: audioRes.headers.get('content-type') || '',
        };
      });
      assert.equal(bgmFetchCheck.status, 200, 'bgm.json must return HTTP 200');
      assert.deepEqual(bgmFetchCheck.body, { track: 'bgm.mp3', volume: 0.35 });
      assert.ok(
        bgmFetchCheck.audioStatus === 200 || bgmFetchCheck.audioStatus === 206,
        `bgm.mp3 unexpected HTTP status: ${bgmFetchCheck.audioStatus}`
      );
      assert.ok(
        bgmFetchCheck.contentType.startsWith('audio/'),
        `bgm.mp3 unexpected content-type: ${bgmFetchCheck.contentType}`
      );
      const loadedBgm = getBgmJson();
      if (loadedBgm !== null) {
        assert.equal(loadedBgm.track, 'bgm.mp3');
      }
      assert.equal(
        audioStatuses.filter((a) => a.status >= 400).length,
        0,
        `Unexpected /audio/ HTTP >= 400: ${JSON.stringify(audioStatuses)}`
      );

      // Verify Wave 1 HUD badge, countdown, countdown chip, and removal of [웨이브 시작] button
      const initialHudCheck = await page.evaluate(() => {
        const waveBadge = document.querySelector('[data-testid="hud-wave-badge"]')?.textContent ?? '';
        const countdownEl = document.querySelector('[data-testid="hud-wave-countdown"]');
        const chipEl = document.querySelector('[data-testid="wave-countdown-chip"]');
        const hasManualWaveBtn = Array.from(document.querySelectorAll('button')).some((b) =>
          b.textContent?.includes('웨이브 시작')
        );
        const canvas = document.querySelector('canvas[aria-label="6×8 전술 전장 캔버스"]');
        return {
          waveBadge,
          countdownText: countdownEl?.textContent ?? '',
          chipText: chipEl?.textContent ?? '',
          hasManualWaveBtn,
          placingAttr: canvas?.getAttribute('data-placing-unit'),
        };
      });
      assert.ok(initialHudCheck.waveBadge.includes('Wave 1'), `Expected Wave 1 badge, got "${initialHudCheck.waveBadge}"`);
      assert.ok(initialHudCheck.countdownText.includes('s'), `Expected countdown text, got "${initialHudCheck.countdownText}"`);
      assert.ok(
        initialHudCheck.chipText.includes('Wave 1 시작까지') && initialHudCheck.chipText.includes('유닛을 배치하세요'),
        `Expected Wave 1 countdown chip, got "${initialHudCheck.chipText}"`
      );
      assert.equal(initialHudCheck.hasManualWaveBtn, false, '[웨이브 시작] button must be removed');
      assert.equal(initialHudCheck.placingAttr, 'false', 'Canvas data-placing-unit must start as false');

      // Mobile 450x850 zero-scroll & single-row HUD fit check during countdown
      const mobileMetrics = await measureBattleViewport(page);
      assertBattleZeroScroll(mobileMetrics, 'Mobile 450x850');

      // Verify Space key toggles pause/resume only (does NOT skip countdown into active wave)
      await page.keyboard.press('Space');
      await page.waitForFunction(
        () => document.querySelector('[data-screenshot-click="result"]')?.textContent?.includes('재개'),
        { timeout: 2000 }
      );
      const pausedChipText = await page.$eval('[data-testid="wave-countdown-chip"]', (el) => el.textContent ?? '');
      await sleep(350);
      const afterPauseCheck = await page.evaluate(() => ({
        chipText: document.querySelector('[data-testid="wave-countdown-chip"]')?.textContent ?? '',
        hasWaveBanner: Boolean(document.querySelector('[data-testid="wave-start-banner"]')),
      }));
      assert.equal(afterPauseCheck.chipText, pausedChipText, 'Paused state must freeze wave countdown');
      assert.equal(afterPauseCheck.hasWaveBanner, false, 'Space pause must not trigger wave-start-banner');

      await page.keyboard.press('Space');
      await page.waitForFunction(
        () => {
          const txt = document.querySelector('[data-screenshot-click="result"]')?.textContent ?? '';
          return txt.includes('정지') || txt.includes('일시정지');
        },
        { timeout: 2000 }
      );
      const hasBannerAfterResume = await page.evaluate(() =>
        Boolean(document.querySelector('[data-testid="wave-start-banner"]'))
      );
      assert.equal(hasBannerAfterResume, false, 'Space resume must not skip countdown into active wave');

      // Initial starting coins = 150G
      const initialCoins = await page.$eval('[data-testid="hud-coins"]', (el) => el.textContent?.trim());
      assert.equal(initialCoins, '150G', `Expected initial coins 150G, got ${initialCoins}`);

      // Measure emerald pixel baseline on empty deploy tile (2, 2) while !isPlacingUnit
      const idleEmeraldPixels = await page.evaluate(() => {
        const canvas = document.querySelector('canvas[aria-label="6×8 전술 전장 캔버스"]');
        const ctx = canvas?.getContext('2d');
        if (!ctx || !canvas) return -1;
        const cellW = Math.floor(canvas.width / 6);
        const cellH = Math.floor(canvas.height / 8);
        const data = ctx.getImageData(2 * cellW, 2 * cellH, cellW, cellH).data;
        let count = 0;
        for (let i = 0; i < data.length; i += 4) {
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          if (g >= 120 && b >= 80 && g - r >= 55 && b - r >= 30 && g > b) {
            count += 1;
          }
        }
        return count;
      });

      // 2-tap placement: select slot 1 (alpha-squad, 100G) -> verify data-placing-unit="true" & emerald highlight/arrow pixels -> tile (2, 2)
      await page.click('[data-screenshot-click="action"]');
      await page.waitForFunction(
        () => document.querySelector('canvas[aria-label="6×8 전술 전장 캔버스"]')?.getAttribute('data-placing-unit') === 'true',
        { timeout: 2000 }
      );
      await page.evaluate(
        () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
      );
      const placingEmeraldPixels = await page.evaluate(() => {
        const canvas = document.querySelector('canvas[aria-label="6×8 전술 전장 캔버스"]');
        const ctx = canvas?.getContext('2d');
        if (!ctx || !canvas) return 0;
        const cellW = Math.floor(canvas.width / 6);
        const cellH = Math.floor(canvas.height / 8);
        const data = ctx.getImageData(2 * cellW, 2 * cellH, cellW, cellH).data;
        let count = 0;
        for (let i = 0; i < data.length; i += 4) {
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          if (g >= 120 && b >= 80 && g - r >= 55 && b - r >= 30 && g > b) {
            count += 1;
          }
        }
        return count;
      });
      assert.ok(
        placingEmeraldPixels > idleEmeraldPixels + 150,
        `Expected vivid emerald placement highlight/arrow pixels on tile (2,2) when placing (idle=${idleEmeraldPixels}, placing=${placingEmeraldPixels})`
      );

      const canvasRect = await page.$eval('canvas[aria-label="6×8 전술 전장 캔버스"]', (c) => {
        const r = c.getBoundingClientRect();
        return { left: r.left, top: r.top, width: r.width, height: r.height };
      });
      const tile22X = canvasRect.left + (2.5 / 6) * canvasRect.width;
      const tile22Y = canvasRect.top + (2.5 / 8) * canvasRect.height;
      await page.mouse.click(tile22X, tile22Y);

      await page.waitForFunction(
        () => document.querySelector('[data-testid="hud-coins"]')?.textContent?.trim() === '50G',
        { timeout: 3000 }
      );

      // Unaffordable unit card click (slot 2: iron-fang 140G when 50G left -> -90G deficit + toast)
      const slot2Check = await page.evaluate(() => {
        const tray = document.querySelector('section[aria-label="출격 덱 및 전술 지원 트레이"]');
        const btns = tray?.querySelectorAll('div.grid button') ?? [];
        const slot2 = btns[1];
        const text = slot2?.textContent ?? '';
        slot2?.click();
        return text;
      });
      assert.ok(slot2Check.includes('-90G'), `Expected -90G deficit badge on iron-fang, got "${slot2Check}"`);
      await page.waitForFunction(
        () => {
          const toast = document.querySelector('div[role="status"]');
          return Boolean(toast?.textContent?.includes('코인이 부족합니다') && toast?.textContent?.includes('90G 부족'));
        },
        { timeout: 3000 }
      );

      // Zero-scroll check with non-flow toast visible
      const mobileWithToast = await measureBattleViewport(page);
      assertBattleZeroScroll(mobileWithToast, 'Mobile 450x850 + Toast');

      // Select placed unit at (2, 2) -> verify inspector bar & zero-scroll -> test Sell (+70G -> 120G)
      await page.mouse.click(tile22X, tile22Y);
      await page.waitForSelector('[data-testid="unit-inspector-bar"]', { timeout: 3000 });
      const mobileWithInspector = await measureBattleViewport(page);
      assertBattleZeroScroll(mobileWithInspector, 'Mobile 450x850 + Inspector');

      await page.evaluate(() => {
        const bar = document.querySelector('[data-testid="unit-inspector-bar"]');
        const sellBtn = Array.from(bar?.querySelectorAll('button') ?? []).find((b) =>
          b.textContent?.includes('철거')
        );
        sellBtn?.click();
      });
      await page.waitForFunction(
        () => document.querySelector('[data-testid="hud-coins"]')?.textContent?.trim() === '120G',
        { timeout: 3000 }
      );

      // +44px Pointer drag placement: drag slot 1 (alpha-squad, 100G) to tile (2, 2) -> 20G
      const slot1Rect = await page.evaluate(() => {
        const tray = document.querySelector('section[aria-label="출격 덱 및 전술 지원 트레이"]');
        const btns = tray?.querySelectorAll('div.grid button') ?? [];
        const r = btns[0]?.getBoundingClientRect();
        return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null;
      });
      assert.ok(slot1Rect, 'Slot 1 button not found');
      await page.mouse.move(slot1Rect.x, slot1Rect.y);
      await page.mouse.down();
      await page.mouse.move(slot1Rect.x, slot1Rect.y - 16, { steps: 4 });
      await page.mouse.move(tile22X, tile22Y + 44, { steps: 8 });
      const dragBadgeVisible = await page.evaluate(() =>
        document.body.innerText.includes('배치 위치로 드롭')
      );
      assert.equal(dragBadgeVisible, true, 'Drag +44px offset badge should appear');
      await page.mouse.up();

      await page.waitForFunction(
        () => document.querySelector('[data-testid="hud-coins"]')?.textContent?.trim() === '20G',
        { timeout: 3000 }
      );

      // Wait for automatic Wave 1 countdown completion -> Wave 1 banner appears, then toggle 2x speed
      await page.waitForFunction(
        () => {
          const banner = document.querySelector('[data-testid="wave-start-banner"]');
          return Boolean(banner && banner.textContent?.includes('Wave 1'));
        },
        { timeout: 8000 }
      );
      await page.click('button[aria-label="배속 전환"]');

      // Select unit at (2, 2) and wait until counter-attack reduces HP below 210 and funds >= repair cost
      await page.mouse.click(tile22X, tile22Y);
      await page.waitForSelector('[data-testid="unit-inspector-bar"]', { timeout: 3000 });
      await page.waitForFunction(
        () => {
          const bar = document.querySelector('[data-testid="unit-inspector-bar"]');
          if (!bar) return false;
          const text = bar.textContent ?? '';
          const repairBtn = Array.from(bar.querySelectorAll('button')).find((b) =>
            b.textContent?.includes('수리 (')
          );
          if (!repairBtn || repairBtn.disabled) return false;
          const m = repairBtn.textContent?.match(/수리 \((\d+)G\)/);
          const cost = m ? Number(m[1]) : 999;
          const coinsText = document.querySelector('[data-testid="hud-coins"]')?.textContent ?? '0';
          const funds = parseInt(coinsText, 10);
          return text.includes('/210') && !text.includes('210/210') && funds >= cost;
        },
        { timeout: 10000 }
      );

      // Click [수리 (XG)] -> verifies HP restores to 210/210 & coins deducted
      const preRepairFunds = await page.$eval('[data-testid="hud-coins"]', (el) =>
        parseInt(el.textContent ?? '0', 10)
      );
      const repairCost = await page.evaluate(() => {
        const bar = document.querySelector('[data-testid="unit-inspector-bar"]');
        const repairBtn = Array.from(bar?.querySelectorAll('button') ?? []).find((b) =>
          b.textContent?.includes('수리 (')
        );
        const m = repairBtn?.textContent?.match(/수리 \((\d+)G\)/);
        repairBtn?.click();
        return m ? Number(m[1]) : 0;
      });
      await page.waitForFunction(
        () => {
          const bar = document.querySelector('[data-testid="unit-inspector-bar"]');
          return Boolean(bar?.textContent?.includes('210/210'));
        },
        { timeout: 3000 }
      );
      const postRepairFunds = await page.$eval('[data-testid="hud-coins"]', (el) =>
        parseInt(el.textContent ?? '0', 10)
      );
      assert.equal(postRepairFunds, preRepairFunds - repairCost);

      // Wait for enough coins (>= 90G) from W1 kills/clear bonus, then upgrade unit Lv.1 -> Lv.2
      await page.waitForFunction(
        () => {
          const coinsText = document.querySelector('[data-testid="hud-coins"]')?.textContent ?? '0';
          return parseInt(coinsText, 10) >= 90;
        },
        { timeout: 12000 }
      );
      await page.evaluate(() => {
        const bar = document.querySelector('[data-testid="unit-inspector-bar"]');
        const upgBtn = Array.from(bar?.querySelectorAll('button') ?? []).find((b) =>
          b.textContent?.includes('강화 (')
        );
        upgBtn?.click();
      });
      await page.waitForFunction(
        () => Boolean(document.querySelector('[data-testid="unit-inspector-bar"]')?.textContent?.includes('Lv.2')),
        { timeout: 3000 }
      );

      // Mobile 450x850 zero-scroll & aspect-[3/4] verification after upgrade
      const mobilePostUpgrade = await measureBattleViewport(page);
      assertBattleZeroScroll(mobilePostUpgrade, 'Mobile 450x850 + Post-Upgrade');

      assert.deepEqual(consoleErrors, [], `Console errors: ${consoleErrors.join('; ')}`);
      assert.deepEqual(pageErrors, [], `Page errors: ${pageErrors.join('; ')}`);
      assert.deepEqual(httpErrors, [], `HTTP >=400 errors: ${JSON.stringify(httpErrors)}`);

      report.mobileLobbyAndBattle = {
        assetsVerifiedCount: fetchedAssetChecks.length,
        assetStatusesRecorded: assetStatuses.size,
        bgmStatus: bgmFetchCheck.status,
        idleEmeraldPixels,
        placingEmeraldPixels,
        mobileMetrics,
        mobilePostUpgrade,
        repairVerified: { preRepairFunds, repairCost, postRepairFunds },
      };
      await context.close();
    }

    // -----------------------------------------------------------------------
    // 2b. Desktop 1280x800 Zero-Scroll & Layout Verification (Lobby -> Battle)
    // -----------------------------------------------------------------------
    {
      const context = await browser.createBrowserContext();
      const page = await context.newPage();
      await page.setViewport({ width: 1280, height: 800, isMobile: false, hasTouch: false });
      const { consoleErrors, pageErrors, httpErrors } = await setupInterception(page);

      await page.goto(`${BASE_URL}?quick=1`, { waitUntil: 'networkidle0' });
      await page.waitForSelector('[data-screenshot-click="action"]', { timeout: 5000 });
      await page.click('[data-screenshot-click="action"]');
      await page.waitForSelector('[data-screenshot-point="result"]', { timeout: 5000 });
      await page.waitForSelector('canvas[aria-label="6×8 전술 전장 캔버스"]', { timeout: 5000 });

      const desktopInitial = await measureBattleViewport(page);
      assertBattleZeroScroll(desktopInitial, 'Desktop 1280x800 Initial');

      // Place alpha-squad on (2, 2) & select it so inspector bar is open during desktop check
      await page.click('[data-screenshot-click="action"]');
      const canvasRect = await page.$eval('canvas[aria-label="6×8 전술 전장 캔버스"]', (c) => {
        const r = c.getBoundingClientRect();
        return { left: r.left, top: r.top, width: r.width, height: r.height };
      });
      const tile22X = canvasRect.left + (2.5 / 6) * canvasRect.width;
      const tile22Y = canvasRect.top + (2.5 / 8) * canvasRect.height;
      await page.mouse.click(tile22X, tile22Y);
      await page.waitForFunction(
        () => document.querySelector('[data-testid="hud-coins"]')?.textContent?.trim() === '50G',
        { timeout: 3000 }
      );
      await page.mouse.click(tile22X, tile22Y);
      await page.waitForSelector('[data-testid="unit-inspector-bar"]', { timeout: 3000 });

      const desktopWithInspector = await measureBattleViewport(page);
      assertBattleZeroScroll(desktopWithInspector, 'Desktop 1280x800 + Inspector');

      assert.deepEqual(consoleErrors, [], `Desktop console errors: ${consoleErrors.join('; ')}`);
      assert.deepEqual(pageErrors, [], `Desktop page errors: ${pageErrors.join('; ')}`);
      assert.deepEqual(httpErrors, [], `Desktop HTTP >=400 errors: ${JSON.stringify(httpErrors)}`);
      report.desktopBattle = { desktopInitial, desktopWithInspector };
      await context.close();
    }

    // -----------------------------------------------------------------------
    // 3. Boss Wave Top Bar Verification (W1 -> W5 Avalanche Titan at 2x speed)
    // -----------------------------------------------------------------------
    {
      const context = await browser.createBrowserContext();
      const page = await context.newPage();
      await page.setViewport({ width: 450, height: 850, isMobile: true, hasTouch: true });
      const { consoleErrors, pageErrors, httpErrors } = await setupInterception(page);

      // Pre-seed Outpost meta via localStorage so W1->W4 clears swiftly with Siege Mortar
      await page.evaluateOnNewDocument(() => {
        window.localStorage.setItem(
          'vera_steel_front_meta_v1',
          JSON.stringify({
            rewardCores: 0,
            unlockedUnits: [
              'alpha-squad',
              'iron-fang',
              'mk4-sentinel',
              'pyro-breacher',
              'vanguard-sniper',
              'aegis-radar',
              'cryo-warden',
              'rail-valkyrie',
              'siege-mortar',
            ],
            unlockedSupports: ['fx22-airstrike', 'drop-pod'],
            selectedDeck: ['siege-mortar', 'rail-valkyrie', 'mk4-sentinel', 'alpha-squad'],
            selectedSupports: ['fx22-airstrike', 'drop-pod'],
            selectedMap: 's-curve',
            outpost: { wallDurabilityLv: 10, startingFundsLv: 10, armyFirepowerLv: 10 },
            bestWave: 0,
            bestScore: 0,
            totalClears: 0,
            isMuted: true,
          })
        );
      });

      await page.goto(`${BASE_URL}?quick=1`, { waitUntil: 'networkidle0' });
      await page.waitForSelector('[data-screenshot-click="action"]', { timeout: 5000 });
      await page.click('[data-screenshot-click="action"]');
      await page.waitForSelector('canvas[aria-label="6×8 전술 전장 캔버스"]', { timeout: 5000 });

      // Deploy Siege Mortar (320G) at (2, 2) from 350G starting coins
      await page.click('[data-screenshot-click="action"]');
      const canvasRect = await page.$eval('canvas[aria-label="6×8 전술 전장 캔버스"]', (c) => {
        const r = c.getBoundingClientRect();
        return { left: r.left, top: r.top, width: r.width, height: r.height };
      });
      await page.mouse.click(
        canvasRect.left + (2.5 / 6) * canvasRect.width,
        canvasRect.top + (2.5 / 8) * canvasRect.height
      );
      await page.click('button[aria-label="배속 전환"]');

      // Auto-progress waves W1 -> W5; reinforce with Rail Valkyrie at (2, 4) once affordable
      let reinforced = false;
      const bossWaitStart = Date.now();
      let bossTopBarFound = false;

      while (Date.now() - bossWaitStart < 75000) {
        const hasBossBar = await page.$('[data-testid="boss-top-bar"]');
        if (hasBossBar) {
          bossTopBarFound = true;
          break;
        }

        if (!reinforced) {
          const funds = await page.$eval('[data-testid="hud-coins"]', (el) =>
            parseInt(el.textContent ?? '0', 10)
          );
          if (funds >= 300) {
            await page.evaluate(() => {
              const tray = document.querySelector('section[aria-label="출격 덱 및 전술 지원 트레이"]');
              const btns = tray?.querySelectorAll('div.grid button') ?? [];
              btns[1]?.click();
            });
            await page.mouse.click(
              canvasRect.left + (2.5 / 6) * canvasRect.width,
              canvasRect.top + (4.5 / 8) * canvasRect.height
            );
            reinforced = true;
          }
        }

        await sleep(250);
      }

      assert.equal(bossTopBarFound, true, 'Boss top bar must appear when Wave 5 boss spawns');
      const bossInfo = await page.evaluate(() => {
        const bar = document.querySelector('[data-testid="boss-top-bar"]');
        const hpBar = bar?.querySelector('progress[aria-label="보스 체력"]');
        const shieldBar = bar?.querySelector('progress[aria-label="보스 실드"]');
        return {
          text: bar?.textContent ?? '',
          hasHpBar: Boolean(hpBar),
          hasShieldBar: Boolean(shieldBar),
        };
      });
      assert.ok(bossInfo.text.includes('애벌랜치 타이탄'));
      assert.ok(bossInfo.text.includes('P1'));
      assert.equal(bossInfo.hasHpBar, true);
      assert.equal(bossInfo.hasShieldBar, true);

      const mobileWithBossBar = await measureBattleViewport(page);
      assertBattleZeroScroll(mobileWithBossBar, 'Mobile 450x850 + Boss Top Bar');

      assert.deepEqual(consoleErrors, [], `Console errors in boss test: ${consoleErrors.join('; ')}`);
      assert.deepEqual(pageErrors, [], `Page errors in boss test: ${pageErrors.join('; ')}`);
      assert.deepEqual(httpErrors, [], `HTTP >=400 errors in boss test: ${JSON.stringify(httpErrors)}`);
      report.bossWave = { bossInfo, mobileWithBossBar };
      await context.close();
    }

    // -----------------------------------------------------------------------
    // 4. Vector Fallback Probe (abort all /assets/*.png)
    // -----------------------------------------------------------------------
    {
      const context = await browser.createBrowserContext();
      const page = await context.newPage();
      await page.setViewport({ width: 450, height: 850, isMobile: true, hasTouch: true });
      const { consoleErrors, pageErrors, httpErrors } = await setupInterception(page, { abortAssets: true });

      await page.goto(`${BASE_URL}?quick=1`, { waitUntil: 'domcontentloaded' });
      await page.waitForSelector('[data-screenshot-click="action"]', { timeout: 5000 });
      await page.click('[data-screenshot-click="action"]');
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
      assert.deepEqual(consoleErrors, [], `Console errors during vector fallback: ${consoleErrors.join('; ')}`);
      assert.deepEqual(pageErrors, [], `Page errors during vector fallback: ${pageErrors.join('; ')}`);
      assert.deepEqual(httpErrors, [], `HTTP >=400 errors during vector fallback: ${JSON.stringify(httpErrors)}`);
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
