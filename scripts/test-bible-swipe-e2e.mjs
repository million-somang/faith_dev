import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const APP_DIR = path.join(ROOT_DIR, 'apps', 'app-bible');
const VITE_BIN = path.join(ROOT_DIR, 'node_modules', 'vite', 'bin', 'vite.js');
const PORT = 5046;
const BASE_URL = `http://127.0.0.1:${PORT}/app/bible/`;
const ENTRY_URL = `${BASE_URL}?quick=1`;

const PNG_1X1 = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64'
);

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

async function waitForHttp200(url, timeoutMs = 20000, childRef = null) {
  const deadline = Date.now() + timeoutMs;
  let lastError = null;
  while (Date.now() < deadline) {
    if (childRef && childRef.exitCode !== null) {
      throw new Error(`vite preview exited early with code ${childRef.exitCode}`);
    }
    try {
      const res = await fetch(url);
      if (res.status === 200) return;
      lastError = new Error(`HTTP ${res.status}`);
    } catch (err) {
      lastError = err;
    }
    await sleep(250);
  }
  throw new Error(`Timed out waiting for ${url} (HTTP 200): ${lastError?.message ?? 'unknown'}`);
}

function killProcessTree(child) {
  if (!child || !child.pid) return;
  try {
    if (process.platform === 'win32') {
      execFileSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
    } else {
      child.kill('SIGTERM');
    }
  } catch {
    try {
      child.kill('SIGKILL');
    } catch {
      // ignore already exited
    }
  }
}

function resolveBrowserLaunchOptions() {
  const candidates = [
    () => puppeteer.executablePath(),
    () =>
      path.join(
        os.homedir(),
        '.cache',
        'puppeteer',
        'chrome-headless-shell',
        'win64-145.0.7632.77',
        'chrome-headless-shell-win64',
        'chrome-headless-shell.exe'
      ),
    () => 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    () => 'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    () => 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  ];

  for (const getCandidate of candidates) {
    try {
      const p = getCandidate();
      if (p && fs.existsSync(p)) {
        return {
          headless: true,
          executablePath: p,
          args: ['--no-sandbox', '--disable-setuid-sandbox'],
        };
      }
    } catch {
      // ignore missing browser candidate
    }
  }

  return {
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  };
}

async function setupInterception(page) {
  const consoleErrors = [];
  const pageErrors = [];
  const httpErrors = [];

  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      consoleErrors.push(msg.text());
    }
  });
  page.on('pageerror', (err) => {
    pageErrors.push(err?.message || String(err));
  });
  page.on('response', (res) => {
    if (res.status() >= 400) {
      httpErrors.push({ url: res.url(), status: res.status() });
    }
  });

  await page.setRequestInterception(true);
  page.on('request', (req) => {
    const url = req.url();
    let pathname = '';
    try {
      pathname = new URL(url).pathname;
    } catch {
      // ignore malformed URL
    }

    if (pathname === '/api/auth/me') {
      req.respond({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, loggedIn: false, user: null }),
      });
      return;
    }
    if (pathname === '/api/bible/commentary') {
      req.respond({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: false,
          error: { code: 503, message: 'E2E offline check' },
        }),
      });
      return;
    }
    if (pathname === '/favicon.ico') {
      req.respond({
        status: 204,
        body: '',
      });
      return;
    }
    if (url === 'https://veranex.app/logo-192.png') {
      req.respond({
        status: 200,
        contentType: 'image/png',
        body: PNG_1X1,
      });
      return;
    }
    req.continue();
  });

  return { consoleErrors, pageErrors, httpErrors };
}

async function dispatchTouchSwipe(page, x, startY, endY, steps = 10, stepDelayMs = 16) {
  const cdp = await page.createCDPSession();
  try {
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x: Math.round(x), y: Math.round(startY), id: 1 }],
    });

    for (let i = 1; i <= steps; i += 1) {
      const y = startY + ((endY - startY) * i) / steps;
      await sleep(stepDelayMs);
      await cdp.send('Input.dispatchTouchEvent', {
        type: 'touchMove',
        touchPoints: [{ x: Math.round(x), y: Math.round(y), id: 1 }],
      });
    }

    await sleep(stepDelayMs);
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchEnd',
      touchPoints: [],
    });
  } finally {
    await cdp.detach();
  }
}

async function getElementCenter(page, selector) {
  const rect = await page.$eval(selector, (el) => {
    const r = el.getBoundingClientRect();
    return { left: r.left, top: r.top, width: r.width, height: r.height };
  });
  assert.ok(rect.width > 0 && rect.height > 0, `Element ${selector} has zero bounds`);
  return {
    x: rect.left + rect.width / 2,
    y: rect.top + rect.height / 2,
    rect,
  };
}

async function waitForFeedVerse(page, expectedRefText, timeoutMs = 4000) {
  await page.waitForFunction(
    (refText) => {
      const card = document.querySelector('article[aria-label="1절 묵상 스와이프 카드"]');
      return Boolean(card?.textContent?.includes(refText));
    },
    { timeout: timeoutMs },
    expectedRefText
  );
  await sleep(140);
}

async function waitForImmersiveVerse(page, expectedRefText, timeoutMs = 4000) {
  await page.waitForFunction(
    (refText) => {
      const dlg = document.querySelector('div[role="dialog"][aria-label="몰입 스와이프 성경 읽기"]');
      return Boolean(dlg?.querySelector('header')?.textContent?.includes(refText));
    },
    { timeout: timeoutMs },
    expectedRefText
  );
  await sleep(140);
}

async function assertModalStacksAboveImmersive(page, modalSelector, label) {
  const metrics = await page.evaluate((sel) => {
    const immersive = document.querySelector('div[role="dialog"][aria-label="몰입 스와이프 성경 읽기"]');
    const modal = document.querySelector(sel);
    if (!immersive || !modal) {
      return { foundImmersive: Boolean(immersive), foundModal: Boolean(modal) };
    }
    const immersiveZ = Number(getComputedStyle(immersive).zIndex || '0');
    const modalZ = Number(getComputedStyle(modal).zIndex || '0');
    const cx = Math.floor(window.innerWidth / 2);
    const cy = Math.floor(window.innerHeight / 2);
    const topEl = document.elementFromPoint(cx, cy);
    const topInsideModal = Boolean(topEl && modal.contains(topEl));
    return {
      foundImmersive: true,
      foundModal: true,
      immersiveZ,
      modalZ,
      topInsideModal,
      topTag: topEl?.tagName ?? null,
    };
  }, modalSelector);

  assert.equal(metrics.foundImmersive, true, `${label}: ImmersiveSwipeView must still be mounted`);
  assert.equal(metrics.foundModal, true, `${label}: Modal ${modalSelector} must be open`);
  assert.ok(
    metrics.modalZ > metrics.immersiveZ,
    `${label}: Expected modal z-index (${metrics.modalZ}) > immersive z-index (${metrics.immersiveZ})`
  );
  assert.equal(
    metrics.topInsideModal,
    true,
    `${label}: Center elementFromPoint (${metrics.topTag}) must belong to modal ${modalSelector}`
  );
}

async function assertThreeSlotGeometry(page, viewportSelector, label, { minHeight = 240 } = {}) {
  await page.waitForFunction(
    (sel) => {
      const viewport = document.querySelector(sel);
      if (!viewport) return false;
      const track = Array.from(viewport.children).find(
        (el) => el.querySelector(':scope > .bottom-full') && el.querySelector(':scope > .top-full')
      );
      if (!track) return false;
      const tr = getComputedStyle(track).transform;
      return tr === 'none' || tr === 'matrix(1, 0, 0, 1, 0, 0)';
    },
    { timeout: 3000 },
    viewportSelector
  );
  const g = await page.evaluate((sel) => {
    const viewport = document.querySelector(sel);
    if (!viewport) return { foundViewport: false };
    const track = Array.from(viewport.children).find(
      (el) => el.querySelector(':scope > .bottom-full') && el.querySelector(':scope > .top-full')
    );
    if (!track) return { foundViewport: true, foundTrack: false };
    const prevSlot = track.querySelector(':scope > .bottom-full');
    const nextSlot = track.querySelector(':scope > .top-full');
    const vRect = viewport.getBoundingClientRect();
    const tRect = track.getBoundingClientRect();
    const pRect = prevSlot?.getBoundingClientRect() ?? null;
    const nRect = nextSlot?.getBoundingClientRect() ?? null;
    return {
      foundViewport: true,
      foundTrack: true,
      viewportOverflow: getComputedStyle(viewport).overflow,
      viewportHeight: vRect.height,
      viewportTop: vRect.top,
      viewportBottom: vRect.bottom,
      trackHeight: tRect.height,
      prevBottom: pRect?.bottom ?? null,
      prevOverflow: prevSlot ? getComputedStyle(prevSlot).overflow : null,
      nextTop: nRect?.top ?? null,
      nextOverflow: nextSlot ? getComputedStyle(nextSlot).overflow : null,
    };
  }, viewportSelector);

  assert.equal(g.foundViewport, true, `${label}: viewport not found`);
  assert.equal(g.foundTrack, true, `${label}: 3-slot track not found`);
  assert.equal(g.viewportOverflow, 'hidden', `${label}: viewport overflow must be hidden`);
  assert.ok(
    g.viewportHeight >= minHeight,
    `${label}: viewport height (${g.viewportHeight}) must be >= ${minHeight}`
  );
  assert.ok(
    Math.abs(g.trackHeight - g.viewportHeight) <= 0.5,
    `${label}: track height (${g.trackHeight}) must match viewport height (${g.viewportHeight})`
  );
  assert.notEqual(g.prevBottom, null, `${label}: prev slot missing`);
  assert.ok(
    g.prevBottom <= g.viewportTop + 0.5,
    `${label}: prev slot bottom (${g.prevBottom}) must be <= viewport top (${g.viewportTop})`
  );
  assert.equal(g.prevOverflow, 'hidden', `${label}: prev slot overflow must be hidden`);
  assert.notEqual(g.nextTop, null, `${label}: next slot missing`);
  assert.ok(
    g.nextTop >= g.viewportBottom - 0.5,
    `${label}: next slot top (${g.nextTop}) must be >= viewport bottom (${g.viewportBottom})`
  );
  assert.equal(g.nextOverflow, 'hidden', `${label}: next slot overflow must be hidden`);
}

async function selectFeedTranslation(page, label) {
  await page.evaluate((targetLabel) => {
    const tablist = document.querySelector('div[role="tablist"][aria-label="번역본 선택"]');
    const btn = Array.from(tablist?.querySelectorAll('button[role="tab"]') ?? []).find(
      (b) => b.textContent?.trim() === targetLabel
    );
    btn?.click();
  }, label);
  await sleep(100);
}

async function main() {
  assert.equal(
    await isPortOpen(PORT),
    false,
    `Port ${PORT} is already in use before starting E2E test`
  );
  assert.ok(fs.existsSync(VITE_BIN), `Vite binary not found at ${VITE_BIN}`);
  const distIndex = path.join(APP_DIR, 'dist', 'index.html');
  assert.ok(
    fs.existsSync(distIndex),
    `Missing built app at ${distIndex}. Run "npm.cmd --workspace=@faithportal/app-bible run build" first.`
  );

  const previewLogs = [];
  const viteProc = spawn(
    process.execPath,
    [VITE_BIN, 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'],
    {
      cwd: APP_DIR,
      stdio: ['ignore', 'pipe', 'pipe'],
    }
  );
  viteProc.stdout.on('data', (d) => previewLogs.push(d.toString()));
  viteProc.stderr.on('data', (d) => previewLogs.push(d.toString()));

  let browser = null;

  try {
    await waitForHttp200(ENTRY_URL, 20000, viteProc);
    browser = await puppeteer.launch(resolveBrowserLaunchOptions());

    // =========================================================================
    // 1. Mobile (390x844, hasTouch: true)
    // =========================================================================
    console.log('[E2E] 1. Testing mobile (390x844) feed card swipe, boundary, immersive, sheets & z-50 modals...');
    {
      const context = await browser.createBrowserContext();
      const page = await context.newPage();
      await page.setViewport({
        width: 390,
        height: 844,
        deviceScaleFactor: 2,
        isMobile: true,
        hasTouch: true,
      });
      const { consoleErrors, pageErrors, httpErrors } = await setupInterception(page);

      await page.goto(ENTRY_URL, { waitUntil: 'networkidle0', timeout: 30000 });
      await waitForFeedVerse(page, '요한복음 3장 16절', 8000);

      // Verify 3-stage screenshot markers in feed mode
      const screenshotMarkers = await page.evaluate(() => ({
        inputCount: document.querySelectorAll('[data-screenshot-input="태초에"]').length,
        actionCount: document.querySelectorAll('[data-screenshot-click="action"]').length,
        pointCount: document.querySelectorAll('[data-screenshot-point="result"]').length,
        resultClickCount: document.querySelectorAll('[data-screenshot-click="result"]').length,
      }));
      assert.ok(screenshotMarkers.inputCount >= 1, 'Missing data-screenshot-input="태초에"');
      assert.ok(screenshotMarkers.actionCount >= 1, 'Missing data-screenshot-click="action"');
      assert.ok(screenshotMarkers.pointCount >= 1, 'Missing data-screenshot-point="result"');
      assert.ok(screenshotMarkers.resultClickCount >= 1, 'Missing data-screenshot-click="result"');

      // 1a. Feed card swipe: John 3:16 -> swipe up -> John 3:17 (scrollY delta === 0) -> swipe down -> John 3:16
      const cardViewportSelector = 'article[aria-label="1절 묵상 스와이프 카드"] > div:nth-child(2)';
      const cardCenter = await getElementCenter(page, cardViewportSelector);
      const scrollYBefore = await page.evaluate(() => window.scrollY);

      await dispatchTouchSwipe(
        page,
        cardCenter.x,
        cardCenter.y + 60,
        cardCenter.y - 90,
        10,
        16
      );
      await waitForFeedVerse(page, '요한복음 3장 17절');

      const scrollYAfterUp = await page.evaluate(() => window.scrollY);
      assert.equal(
        scrollYAfterUp - scrollYBefore,
        0,
        `Feed card swipe up must not scroll window (before=${scrollYBefore}, after=${scrollYAfterUp})`
      );

      await dispatchTouchSwipe(
        page,
        cardCenter.x,
        cardCenter.y - 60,
        cardCenter.y + 90,
        10,
        16
      );
      await waitForFeedVerse(page, '요한복음 3장 16절');

      const scrollYAfterDown = await page.evaluate(() => window.scrollY);
      assert.equal(
        scrollYAfterDown - scrollYBefore,
        0,
        `Feed card swipe down must not scroll window (before=${scrollYBefore}, after=${scrollYAfterDown})`
      );

      // 1b. Bible start boundary: navigate to Genesis 1:1 via 66권 점프 modal -> swipe down -> stays at 1:1 & boundary toast
      await page.evaluate(() => {
        const btn = Array.from(document.querySelectorAll('button')).find((b) =>
          b.textContent?.includes('66권 점프')
        );
        btn?.click();
      });
      await page.waitForSelector('div[role="dialog"][aria-label="성경 66권 책 선택 및 전체 검색"]', {
        timeout: 3000,
      });
      await page.evaluate(() => {
        const dlg = document.querySelector('div[role="dialog"][aria-label="성경 66권 책 선택 및 전체 검색"]');
        const genBtn = Array.from(dlg?.querySelectorAll('button') ?? []).find((b) =>
          b.textContent?.includes('창세기')
        );
        genBtn?.click();
      });
      await page.waitForFunction(
        () =>
          Boolean(
            document
              .querySelector('div[role="dialog"][aria-label="성경 66권 책 선택 및 전체 검색"]')
              ?.textContent?.includes('창세기 (50장)')
          ),
        { timeout: 3000 }
      );
      await page.evaluate(() => {
        const dlg = document.querySelector('div[role="dialog"][aria-label="성경 66권 책 선택 및 전체 검색"]');
        const ch1Btn = Array.from(dlg?.querySelectorAll('button') ?? []).find(
          (b) => b.textContent?.trim() === '1장'
        );
        ch1Btn?.click();
      });
      await page.waitForFunction(
        () =>
          Boolean(
            document
              .querySelector('div[role="dialog"][aria-label="성경 66권 책 선택 및 전체 검색"]')
              ?.textContent?.includes('1장 1절부터 읽기')
          ),
        { timeout: 3000 }
      );
      await page.evaluate(() => {
        const dlg = document.querySelector('div[role="dialog"][aria-label="성경 66권 책 선택 및 전체 검색"]');
        const v1Btn = Array.from(dlg?.querySelectorAll('button') ?? []).find((b) =>
          b.textContent?.includes('1장 1절부터 읽기')
        );
        v1Btn?.click();
      });
      await waitForFeedVerse(page, '창세기 1장 1절');

      const genCardCenter = await getElementCenter(page, cardViewportSelector);
      await dispatchTouchSwipe(
        page,
        genCardCenter.x,
        genCardCenter.y - 60,
        genCardCenter.y + 80,
        10,
        16
      );
      await page.waitForFunction(
        () => {
          const toast = document.querySelector('[role="status"]');
          return Boolean(toast?.textContent?.includes('성경의 첫 구절(창세기 1장 1절)입니다.'));
        },
        { timeout: 3000 }
      );
      await waitForFeedVerse(page, '창세기 1장 1절');

      // Verify idle 3-slot geometry on Gen 1:1 (next slot must not bleed into viewport in 대조 or 개역한글)
      await assertThreeSlotGeometry(page, cardViewportSelector, 'Mobile Feed Gen 1:1 (대조)');
      await selectFeedTranslation(page, '개역한글');
      await assertThreeSlotGeometry(page, cardViewportSelector, 'Mobile Feed Gen 1:1 (개역한글)');
      await selectFeedTranslation(page, '한·영 대조');

      // 1c. Enter Immersive Swipe Mode ([몰입 스와이프])
      await page.evaluate(() => {
        const btn = Array.from(document.querySelectorAll('button')).find((b) =>
          b.textContent?.includes('몰입 스와이프')
        );
        btn?.click();
      });
      await page.waitForSelector('div[role="dialog"][aria-label="몰입 스와이프 성경 읽기"]', {
        timeout: 3000,
      });
      await waitForImmersiveVerse(page, '창세기 1장 1절');

      const immersiveLockMetrics = await page.evaluate(() => ({
        scrollHeight: document.documentElement.scrollHeight,
        innerHeight: window.innerHeight,
        bodyOverflow: document.body.style.overflow,
        htmlOverflow: document.documentElement.style.overflow,
      }));
      assert.ok(
        immersiveLockMetrics.scrollHeight <= immersiveLockMetrics.innerHeight,
        `Immersive mode must lock document height (${immersiveLockMetrics.scrollHeight} <= ${immersiveLockMetrics.innerHeight})`
      );
      assert.equal(
        immersiveLockMetrics.bodyOverflow,
        'hidden',
        'Immersive mode must set document.body.style.overflow = "hidden"'
      );

      // Swipe up -> Gen 1:2, swipe down -> Gen 1:1
      const stageSelector = 'div[role="dialog"][aria-label="몰입 스와이프 성경 읽기"] > div.flex-1';
      await assertThreeSlotGeometry(page, stageSelector, 'Mobile Immersive Gen 1:1');
      const stageCenter = await getElementCenter(page, stageSelector);

      await dispatchTouchSwipe(
        page,
        stageCenter.x,
        stageCenter.y + 110,
        stageCenter.y - 130,
        10,
        16
      );
      await waitForImmersiveVerse(page, '창세기 1장 2절');

      await dispatchTouchSwipe(
        page,
        stageCenter.x,
        stageCenter.y - 110,
        stageCenter.y + 130,
        10,
        16
      );
      await waitForImmersiveVerse(page, '창세기 1장 1절');

      // 1d. Immersive bottom sheets (문맥 -> jump to verse -> close; 형광펜·노트 -> close)
      await page.evaluate(() => {
        const nav = document.querySelector('nav[aria-label="몰입 읽기 도구 모음"]');
        const contextBtn = Array.from(nav?.querySelectorAll('button') ?? []).find(
          (b) => b.textContent?.trim() === '문맥'
        );
        contextBtn?.click();
      });
      await page.waitForSelector('section[aria-label="주변 문맥 바텀시트"]', { timeout: 3000 });

      await page.evaluate(() => {
        const sheet = document.querySelector('section[aria-label="주변 문맥 바텀시트"]');
        const verse2Btn = Array.from(sheet?.querySelectorAll('button') ?? []).find((b) =>
          b.textContent?.includes('2절')
        );
        verse2Btn?.click();
      });
      await waitForImmersiveVerse(page, '창세기 1장 2절');

      await page.click('button[aria-label="바텀시트 닫기"]');
      await page.waitForFunction(
        () => !document.querySelector('section[aria-label="주변 문맥 바텀시트"]'),
        { timeout: 3000 }
      );

      await page.evaluate(() => {
        const nav = document.querySelector('nav[aria-label="몰입 읽기 도구 모음"]');
        const hlBtn = Array.from(nav?.querySelectorAll('button') ?? []).find((b) =>
          b.textContent?.includes('형광펜·노트')
        );
        hlBtn?.click();
      });
      await page.waitForSelector('section[aria-label="형광펜 및 묵상 노트 바텀시트"]', {
        timeout: 3000,
      });
      await page.click('button[aria-label="바텀시트 닫기"]');
      await page.waitForFunction(
        () => !document.querySelector('section[aria-label="형광펜 및 묵상 노트 바텀시트"]'),
        { timeout: 3000 }
      );

      // 1e. z-50 modals above z-40 ImmersiveSwipeView + Escape priority
      await page.click(
        'div[role="dialog"][aria-label="몰입 스와이프 성경 읽기"] header button[title="책·장·절 점프"]'
      );
      await page.waitForSelector('div[role="dialog"][aria-label="성경 66권 책 선택 및 전체 검색"]', {
        timeout: 3000,
      });
      await assertModalStacksAboveImmersive(
        page,
        'div[role="dialog"][aria-label="성경 66권 책 선택 및 전체 검색"]',
        'BookSearchModal over ImmersiveSwipeView'
      );

      await page.keyboard.press('Escape');
      await page.waitForFunction(
        () => !document.querySelector('div[role="dialog"][aria-label="성경 66권 책 선택 및 전체 검색"]'),
        { timeout: 3000 }
      );
      assert.ok(
        await page.$('div[role="dialog"][aria-label="몰입 스와이프 성경 읽기"]'),
        'First Escape must only close BookSearchModal, keeping ImmersiveSwipeView open'
      );

      await page.evaluate(() => {
        const nav = document.querySelector('nav[aria-label="몰입 읽기 도구 모음"]');
        const aiBtn = Array.from(nav?.querySelectorAll('button') ?? []).find((b) =>
          b.textContent?.includes('AI 원어해설')
        );
        aiBtn?.click();
      });
      await page.waitForSelector('div[role="dialog"][aria-label="AI 성경 원어 해설"]', {
        timeout: 3000,
      });
      await page.waitForFunction(
        () =>
          Boolean(
            document
              .querySelector('div[role="dialog"][aria-label="AI 성경 원어 해설"]')
              ?.textContent?.includes('E2E offline check')
          ),
        { timeout: 3000 }
      );
      await assertModalStacksAboveImmersive(
        page,
        'div[role="dialog"][aria-label="AI 성경 원어 해설"]',
        'AiCommentaryModal over ImmersiveSwipeView'
      );

      await page.keyboard.press('Escape');
      await page.waitForFunction(
        () => !document.querySelector('div[role="dialog"][aria-label="AI 성경 원어 해설"]'),
        { timeout: 3000 }
      );
      assert.ok(
        await page.$('div[role="dialog"][aria-label="몰입 스와이프 성경 읽기"]'),
        'Escape must close AiCommentaryModal while keeping ImmersiveSwipeView open'
      );

      await page.keyboard.press('Escape');
      await page.waitForFunction(
        () => !document.querySelector('div[role="dialog"][aria-label="몰입 스와이프 성경 읽기"]'),
        { timeout: 3000 }
      );

      // 1f. Short-verse 3-slot geometry regression (John 11:35 where prev 11:34 is longer & current < 240px)
      await page.click('[data-screenshot-input="태초에"]', { clickCount: 3 });
      await page.keyboard.type('요한복음 11:35');
      await page.click('[data-screenshot-click="action"]');
      await waitForFeedVerse(page, '요한복음 11장 35절');

      await assertThreeSlotGeometry(page, cardViewportSelector, 'Mobile Feed John 11:35 (대조)');
      await selectFeedTranslation(page, '개역한글');
      await assertThreeSlotGeometry(page, cardViewportSelector, 'Mobile Feed John 11:35 (개역한글)');
      await selectFeedTranslation(page, '한·영 대조');

      assert.deepEqual(consoleErrors, [], `Mobile console errors: ${consoleErrors.join('; ')}`);
      assert.deepEqual(pageErrors, [], `Mobile page errors: ${pageErrors.join('; ')}`);
      assert.deepEqual(httpErrors, [], `Mobile HTTP >=400 errors: ${JSON.stringify(httpErrors)}`);
      await context.close();
    }

    // =========================================================================
    // 2. Desktop (1280x800): Immersive Mouse Wheel & Chapter Mode Native Scroll
    // =========================================================================
    console.log('[E2E] 2. Testing desktop (1280x800) immersive wheel & chapter mode native scroll...');
    {
      const context = await browser.createBrowserContext();
      const page = await context.newPage();
      await page.setViewport({
        width: 1280,
        height: 800,
        deviceScaleFactor: 1,
        isMobile: false,
        hasTouch: false,
      });
      const { consoleErrors, pageErrors, httpErrors } = await setupInterception(page);

      await page.goto(ENTRY_URL, { waitUntil: 'networkidle0', timeout: 30000 });
      await waitForFeedVerse(page, '요한복음 3장 16절', 8000);

      // 2a. Immersive mode wheel transition
      await page.evaluate(() => {
        const btn = Array.from(document.querySelectorAll('button')).find((b) =>
          b.textContent?.includes('몰입 스와이프')
        );
        btn?.click();
      });
      await page.waitForSelector('div[role="dialog"][aria-label="몰입 스와이프 성경 읽기"]', {
        timeout: 3000,
      });
      await waitForImmersiveVerse(page, '요한복음 3장 16절');

      const stageSelector = 'div[role="dialog"][aria-label="몰입 스와이프 성경 읽기"] > div.flex-1';
      const stageCenter = await getElementCenter(page, stageSelector);
      await page.mouse.move(stageCenter.x, stageCenter.y);
      await page.mouse.wheel({ deltaY: 120 });
      await waitForImmersiveVerse(page, '요한복음 3장 17절');

      // Exit immersive mode via Escape
      await page.keyboard.press('Escape');
      await page.waitForFunction(
        () => !document.querySelector('div[role="dialog"][aria-label="몰입 스와이프 성경 읽기"]'),
        { timeout: 3000 }
      );

      // 2b. Switch to 장 통독 mode and verify native page scroll works
      await page.evaluate(() => {
        const btn = Array.from(document.querySelectorAll('button')).find(
          (b) => b.textContent?.trim() === '장 통독'
        );
        btn?.click();
      });
      await page.waitForSelector('section[aria-label="장 통독 모드"]', { timeout: 3000 });
      await page.waitForFunction(
        () => document.documentElement.scrollHeight > window.innerHeight,
        { timeout: 4000 }
      );

      await page.evaluate(() => window.scrollTo(0, 260));
      await sleep(80);
      const desktopChapterScroll = await page.evaluate(() => ({
        scrollHeight: document.documentElement.scrollHeight,
        innerHeight: window.innerHeight,
        scrollY: window.scrollY,
      }));
      assert.ok(
        desktopChapterScroll.scrollHeight > desktopChapterScroll.innerHeight,
        `Chapter mode must expand vertically (${desktopChapterScroll.scrollHeight} > ${desktopChapterScroll.innerHeight})`
      );
      assert.ok(
        desktopChapterScroll.scrollY > 0,
        `Chapter mode must support native window scroll (scrollY=${desktopChapterScroll.scrollY})`
      );

      // Switch back to 1절 스와이프 and re-confirm 3-stage markers
      await page.evaluate(() => {
        const btn = Array.from(document.querySelectorAll('button')).find(
          (b) => b.textContent?.trim() === '1절 스와이프'
        );
        btn?.click();
      });
      await waitForFeedVerse(page, '요한복음 3장 17절');
      const desktopMarkers = await page.evaluate(() => ({
        input: Boolean(document.querySelector('[data-screenshot-input="태초에"]')),
        action: Boolean(document.querySelector('[data-screenshot-click="action"]')),
        point: Boolean(document.querySelector('[data-screenshot-point="result"]')),
        resultClick: Boolean(document.querySelector('[data-screenshot-click="result"]')),
      }));
      assert.deepEqual(desktopMarkers, {
        input: true,
        action: true,
        point: true,
        resultClick: true,
      });

      assert.deepEqual(consoleErrors, [], `Desktop console errors: ${consoleErrors.join('; ')}`);
      assert.deepEqual(pageErrors, [], `Desktop page errors: ${pageErrors.join('; ')}`);
      assert.deepEqual(httpErrors, [], `Desktop HTTP >=400 errors: ${JSON.stringify(httpErrors)}`);
      await context.close();
    }

    console.log('[E2E] ALL CHECKS PASSED (mobile feed swipe, boundary, immersive, sheets, z-50 modals, desktop wheel, chapter native scroll, 3-stage markers, 0 errors)');
  } catch (err) {
    console.error('[E2E] FAILED:', err);
    if (previewLogs.length > 0) {
      console.error('[E2E] vite preview logs:\n' + previewLogs.slice(-20).join(''));
    }
    process.exitCode = 1;
  } finally {
    if (browser) {
      await browser.close().catch(() => {});
    }
    killProcessTree(viteProc);
  }
}

await main();
