import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Database from 'better-sqlite3';
import puppeteer from 'puppeteer';
import { register as registerTsx } from 'tsx/esm/api';

registerTsx();

const { generateLevel } = await import('../apps/app-shuttle/src/engine/generator.ts');
const { verifySolvable } = await import('../apps/app-shuttle/src/engine/solver.ts');
const { createInitialState, dispatchVehicle, getLimousineFrontRear } = await import(
  '../apps/app-shuttle/src/engine/simulator.ts'
);

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

const MINIAPP_ONLY = process.argv.includes('--miniapp-only');

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function getAvailablePort(preferredPort) {
  const tryListen = (port) =>
    new Promise((resolve) => {
      const server = net.createServer();
      server.unref();
      server.on('error', () => resolve(null));
      server.listen(port, '127.0.0.1', () => {
        const addr = server.address();
        const resolvedPort = typeof addr === 'object' && addr ? addr.port : port;
        server.close(() => resolve(resolvedPort));
      });
    });

  const preferred = await tryListen(preferredPort);
  if (preferred) return preferred;
  const fallback = await tryListen(0);
  if (!fallback) throw new Error('Unable to allocate an ephemeral TCP port');
  return fallback;
}

function initTempSqliteDb(tempDbPath) {
  const db = new Database(tempDbPath);
  db.exec(`
    CREATE TABLE IF NOT EXISTS migrations_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      filename TEXT NOT NULL UNIQUE,
      executed_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL DEFAULT 'test',
      name TEXT NOT NULL DEFAULT '테스터',
      role TEXT NOT NULL DEFAULT 'user',
      level INTEGER NOT NULL DEFAULT 1,
      status TEXT NOT NULL DEFAULT 'active',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS sessions (
      session_id TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL,
      expires_at TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS game_scores (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      game_id TEXT NOT NULL,
      user_id INTEGER NOT NULL,
      score INTEGER NOT NULL DEFAULT 0,
      metadata TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS mini_apps (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE,
      icon_url TEXT DEFAULT '',
      description TEXT DEFAULT '',
      app_url TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'active',
      require_auth INTEGER DEFAULT 0,
      sort_order INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS mini_app_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      mini_app_id INTEGER NOT NULL,
      user_id INTEGER,
      action_type TEXT NOT NULL DEFAULT 'LAUNCH',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS banner_slots (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slot_key TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      width INTEGER NOT NULL,
      height INTEGER NOT NULL,
      description TEXT,
      is_active INTEGER DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS banners (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slot_key TEXT NOT NULL,
      title TEXT NOT NULL,
      image_url TEXT NOT NULL,
      link_url TEXT,
      open_new_tab INTEGER DEFAULT 1,
      sort_order INTEGER DEFAULT 0,
      start_at DATETIME,
      end_at DATETIME,
      is_active INTEGER DEFAULT 1,
      ad_code TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS travel_articles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT,
      destination TEXT,
      region TEXT,
      category TEXT,
      summary TEXT,
      ai_summary TEXT,
      thumbnail TEXT,
      best_season TEXT,
      duration TEXT,
      estimated_cost TEXT,
      location_address TEXT,
      province TEXT DEFAULT '',
      city TEXT DEFAULT '',
      tags TEXT,
      author TEXT,
      source TEXT,
      hidden INTEGER DEFAULT 0,
      is_featured INTEGER DEFAULT 0,
      view_count INTEGER DEFAULT 0,
      like_count INTEGER DEFAULT 0,
      published_at TEXT,
      lat REAL,
      lng REAL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS page_views (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      session_id TEXT,
      user_id INTEGER,
      path TEXT,
      referrer TEXT,
      user_agent TEXT,
      duration_ms INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS news (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      content TEXT,
      source TEXT,
      category TEXT,
      published_at TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS homepage_config (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      config_key TEXT UNIQUE,
      config_value TEXT,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS user_schedules (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      schedule_date TEXT,
      schedule_time TEXT,
      schedule_text TEXT,
      color TEXT,
      notified_1h INTEGER DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      status TEXT DEFAULT 'pending',
      scheduled_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);

  db.prepare(`
    INSERT OR IGNORE INTO banner_slots (slot_key, name, width, height, description, is_active)
    VALUES ('miniapp_game_bottom', '미니게임 하단 스폰서', 420, 64, '스플래시 및 인라인 배너 슬롯', 1)
  `).run();

  db.prepare(`
    INSERT OR IGNORE INTO mini_apps (name, slug, icon_url, description, app_url, status, require_auth, sort_order)
    VALUES ('베라 셔틀', 'shuttle', 'fas fa-shuttle-van', '자율주행 포드 배차 퍼즐', '/app/shuttle/', 'active', 0, 1)
  `).run();

  const migrationsDir = path.join(ROOT_DIR, 'packages', 'database', 'migrations');
  if (fs.existsSync(migrationsDir)) {
    const files = fs.readdirSync(migrationsDir).filter((f) => f.endsWith('.sql')).sort();
    const insertMig = db.prepare('INSERT OR IGNORE INTO migrations_history (filename) VALUES (?)');
    for (const file of files) {
      insertMig.run(file);
    }
  }

  db.close();
}

async function waitForHttpOk(url, timeoutMs = 30000, childRef = null) {
  const deadline = Date.now() + timeoutMs;
  let lastErr = null;
  while (Date.now() < deadline) {
    if (childRef && childRef.exitCode !== null) {
      throw new Error(`Process exited early with code ${childRef.exitCode} while waiting for ${url}`);
    }
    try {
      const res = await fetch(url);
      if (res.ok) return;
      lastErr = new Error(`HTTP ${res.status}`);
    } catch (err) {
      lastErr = err;
    }
    await sleep(250);
  }
  throw new Error(`Timed out waiting for ${url}: ${lastErr?.message ?? 'unknown error'}`);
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
      // ignore
    }
  }
}

function findFailSequence(level) {
  const queue = [{ state: createInitialState(level), moves: [] }];
  const seen = new Set();
  while (queue.length > 0 && seen.size < 1200) {
    const cur = queue.shift();
    for (const v of cur.state.vehiclesOnGrid) {
      const res = dispatchVehicle(cur.state, v.id);
      if (!res.accepted) continue;
      const nextMoves = [...cur.moves, v.id];
      if (res.state.status === 'failed') {
        return { failReason: res.state.failReason, moves: nextMoves };
      }
      if (res.state.status === 'playing') {
        const key = `${res.state.vehiclesOnGrid.map((x) => x.id).join(',')}|${res.state.queue.length}`;
        if (!seen.has(key)) {
          seen.add(key);
          queue.push({ state: res.state, moves: nextMoves });
        }
      }
    }
  }
  throw new Error('Could not find a failing move sequence for level');
}

function getVehicleClickCoord(level, vehicleId) {
  const v = level.vehicles.find((item) => item.id === vehicleId);
  if (!v) throw new Error(`Vehicle ${vehicleId} not found in level`);
  if (v.type === 'limousine') {
    return getLimousineFrontRear(v).front;
  }
  return { row: v.row, col: v.col };
}

async function clickGridCellOnCanvas(page, row, col) {
  const point = await page.evaluate(
    ({ r, c }) => {
      const canvas = document.querySelector('[data-testid="shuttle-canvas"]');
      if (!canvas) throw new Error('Canvas not found');
      const rect = canvas.getBoundingClientRect();
      const rawGeom = canvas.dataset.gridGeom;
      if (!rawGeom) throw new Error('Canvas data-grid-geom missing');
      const geom = JSON.parse(rawGeom);
      const clientW = canvas.clientWidth || rect.width;
      const clientH = canvas.clientHeight || rect.height;
      const x = rect.left + ((geom.gridX + (c + 0.5) * geom.cellSize) / clientW) * rect.width;
      const y = rect.top + ((geom.gridY + (r + 0.5) * geom.cellSize) / clientH) * rect.height;
      return { x, y };
    },
    { r: row, c: col }
  );
  await page.mouse.click(point.x, point.y);
}

function attachErrorListeners(page, errors) {
  page.on('pageerror', (err) => {
    errors.pageErrors.push(err?.message || String(err));
  });
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      const text = msg.text();
      // Ignore third-party external logo fetch failures if running offline
      if (text.includes('veranex.app/logo-192.png')) return;
      errors.consoleErrors.push(text);
    }
  });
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
      // ignore missing default browser
    }
  }

  return {
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  };
}

function startGatewayProxy(listenPort, apiPort, nextPort) {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const reqPath = req.url || '/';
      const isApiOrApp =
        reqPath.startsWith('/api/') ||
        reqPath === '/api' ||
        reqPath.startsWith('/app/') ||
        reqPath === '/app' ||
        reqPath.startsWith('/uploads/');
      const targetPort = isApiOrApp ? apiPort : nextPort;

      const proxyReq = http.request(
        {
          hostname: '127.0.0.1',
          port: targetPort,
          path: reqPath,
          method: req.method,
          headers: { ...req.headers, host: `127.0.0.1:${targetPort}` },
        },
        (proxyRes) => {
          res.writeHead(proxyRes.statusCode || 502, proxyRes.headers);
          proxyRes.pipe(res, { end: true });
        }
      );

      proxyReq.on('error', (err) => {
        if (!res.headersSent) {
          res.writeHead(502, { 'Content-Type': 'text/plain' });
        }
        res.end(`Gateway proxy error: ${err.message}`);
      });

      req.pipe(proxyReq, { end: true });
    });

    server.on('error', reject);
    server.listen(listenPort, '127.0.0.1', () => resolve(server));
  });
}

async function runTests() {
  const shuttleDist = path.join(ROOT_DIR, 'apps', 'app-shuttle', 'dist', 'index.html');
  assert.ok(fs.existsSync(shuttleDist), `Missing built mini-app: ${shuttleDist}`);

  if (!MINIAPP_ONLY) {
    const nextBuildId = path.join(ROOT_DIR, 'apps', 'next-portal', '.next', 'BUILD_ID');
    if (!fs.existsSync(nextBuildId)) {
      throw new Error(
        `Missing Next.js production build (${nextBuildId}). Run "npm run build" in apps/next-portal before running the full E2E suite.`
      );
    }
  }

  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'shuttle-e2e-'));
  const tempDbPath = path.join(tempDir, 'shuttle-e2e.db');
  initTempSqliteDb(tempDbPath);

  const apiPort = await getAvailablePort(4299);
  const portalPort = MINIAPP_ONLY ? null : await getAvailablePort(3099);
  const nextInternalPort = MINIAPP_ONLY ? null : await getAvailablePort(3098);

  let apiServerProc = null;
  let nextPortalProc = null;
  let gatewayServer = null;
  let browser = null;
  const apiLogs = [];
  const nextLogs = [];

  try {
    const tsxCli = path.join(ROOT_DIR, 'node_modules', 'tsx', 'dist', 'cli.mjs');
    apiServerProc = spawn(process.execPath, [tsxCli, 'apps/api-server/src/server.ts'], {
      cwd: ROOT_DIR,
      env: {
        ...process.env,
        PORT: String(apiPort),
        DATABASE_PATH: tempDbPath,
        NODE_ENV: 'test',
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    apiServerProc.stdout.on('data', (d) => apiLogs.push(d.toString()));
    apiServerProc.stderr.on('data', (d) => apiLogs.push(d.toString()));

    await waitForHttpOk(`http://127.0.0.1:${apiPort}/health`, 30000, apiServerProc);
    console.log(`[E2E] Ephemeral api-server ready on port ${apiPort} (DB: ${tempDbPath})`);

    let baseAppHost = `http://127.0.0.1:${apiPort}`;

    if (!MINIAPP_ONLY) {
      const nextBin = path.join(ROOT_DIR, 'node_modules', 'next', 'dist', 'bin', 'next');
      nextPortalProc = spawn(
        process.execPath,
        [nextBin, 'start', '-p', String(nextInternalPort), '-H', '127.0.0.1'],
        {
          cwd: path.join(ROOT_DIR, 'apps', 'next-portal'),
          env: {
            ...process.env,
            PORT: String(nextInternalPort),
            API_SERVER_URL: `http://127.0.0.1:${apiPort}`,
            NODE_ENV: 'production',
          },
          stdio: ['ignore', 'pipe', 'pipe'],
        }
      );
      nextPortalProc.stdout.on('data', (d) => nextLogs.push(d.toString()));
      nextPortalProc.stderr.on('data', (d) => nextLogs.push(d.toString()));

      await waitForHttpOk(`http://127.0.0.1:${nextInternalPort}/game`, 30000, nextPortalProc);
      gatewayServer = await startGatewayProxy(portalPort, apiPort, nextInternalPort);
      console.log(
        `[E2E] Ephemeral next-portal ready on port ${nextInternalPort} (gateway: ${portalPort} -> api:${apiPort})`
      );
      baseAppHost = `http://127.0.0.1:${portalPort}`;
    }

    browser = await puppeteer.launch(resolveBrowserLaunchOptions());

    const errors = { pageErrors: [], consoleErrors: [] };

    // =========================================================================
    // 1. 450x850 Mobile Viewport (/app/shuttle/ without ?nosplash=true)
    // =========================================================================
    console.log('[E2E] 1. Testing 450x850 mobile splash, compliance & lobby...');
    const mobilePage = await browser.newPage();
    attachErrorListeners(mobilePage, errors);
    await mobilePage.setViewport({
      width: 450,
      height: 850,
      deviceScaleFactor: 1,
      isMobile: true,
      hasTouch: true,
    });

    await mobilePage.goto(`${baseAppHost}/app/shuttle/`, {
      waitUntil: 'domcontentloaded',
      timeout: 30000,
    });

    await mobilePage.waitForSelector('.loading-screen, [aria-label="로딩 화면"]', {
      timeout: 4000,
    });

    const splashCheck1 = await mobilePage.evaluate(() => {
      const splash = document.querySelector('.loading-screen, [aria-label="로딩 화면"]');
      if (!splash) return null;
      const cs = window.getComputedStyle(splash);
      const pctEl = document.querySelector('[data-testid="splash-progress"]');
      const adEl = splash.querySelector('aside[aria-label="SPONSORED AD"]');
      const adRect = adEl ? adEl.getBoundingClientRect() : null;
      return {
        bg: cs.backgroundColor,
        opacity: cs.opacity,
        pctText: pctEl ? pctEl.textContent?.trim() : null,
        hasAd: Boolean(adEl),
        adRect: adRect
          ? { x: adRect.x, y: adRect.y, width: adRect.width, height: adRect.height }
          : null,
      };
    });

    assert.ok(splashCheck1, 'Splash screen must be visible initially');
    assert.equal(splashCheck1.bg, 'rgb(250, 248, 245)', 'Splash must have opaque #FAF8F5 background');
    assert.equal(splashCheck1.opacity, '1', 'Splash opacity must be 1');
    assert.ok(splashCheck1.hasAd && splashCheck1.adRect, 'Splash bottom SPONSORED AD must exist');
    assert.ok(
      splashCheck1.adRect.y + splashCheck1.adRect.height <= 850,
      `Splash SPONSORED AD bottom (${splashCheck1.adRect.y + splashCheck1.adRect.height}) must fit inside 850px viewport`
    );

    const initialPct = parseInt(splashCheck1.pctText || '0', 10);
    await sleep(750);
    const laterPctText = await mobilePage.$eval('[data-testid="splash-progress"]', (el) =>
      el.textContent?.trim()
    );
    const laterPct = parseInt(laterPctText || '0', 10);
    assert.ok(
      laterPct > initialPct && laterPct <= 100,
      `Splash progress should advance toward 100% (initial=${initialPct}%, later=${laterPct}%)`
    );

    // Wait for 4s splash completion
    await mobilePage.waitForFunction(
      () => !document.querySelector('[data-testid="splash-screen"]'),
      { timeout: 8000 }
    );
    await sleep(250);

    const lobbyAudit = await mobilePage.evaluate(() => {
      const startBtn = document.querySelector('[data-testid="start-game-btn"]');
      const startRect = startBtn ? startBtn.getBoundingClientRect() : null;
      const bodyBg = window.getComputedStyle(document.body).backgroundColor;
      const htmlBg = window.getComputedStyle(document.documentElement).backgroundColor;

      const header = document.querySelector('header');
      const headerText = header ? header.textContent || '' : '';
      const headerLink = header ? header.querySelector('a[href="https://veranex.app"]') : null;
      const headerLogoImg = header ? header.querySelector('img[src*="logo-192.png"]') : null;
      const headerButtons = header ? header.querySelectorAll('button').length : -1;
      const headerMuteOrHelp = header
        ? Array.from(header.querySelectorAll('[aria-label], [title]')).filter((el) =>
            /음소거|소리|도움말|mute|volume|help/i.test(
              `${el.getAttribute('aria-label') || ''} ${el.getAttribute('title') || ''}`
            )
          ).length
        : -1;

      const allHtml = document.documentElement.innerHTML;
      const faithlinkMatches = allHtml.match(/faithlink/gi) || [];

      const overflowViolations = [];
      for (const el of document.querySelectorAll('main, main section, main aside, main div')) {
        const cls = typeof el.className === 'string' ? el.className : '';
        const cs = window.getComputedStyle(el);
        if (
          /\boverflow-y-auto\b|\boverflow-auto\b/.test(cls) ||
          cs.overflowY === 'auto' ||
          cs.overflowY === 'scroll'
        ) {
          overflowViolations.push({ tag: el.tagName, cls });
        }
      }

      const darkSurfaces = [];
      for (const el of document.querySelectorAll('body, header, main, section, aside')) {
        const bg = window.getComputedStyle(el).backgroundColor;
        const m = bg.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/);
        if (m) {
          const alpha = m[4] !== undefined ? parseFloat(m[4]) : 1;
          const r = Number(m[1]);
          const g = Number(m[2]);
          const b = Number(m[3]);
          if (alpha > 0.1 && (r < 180 || g < 170 || b < 160)) {
            darkSurfaces.push({ tag: el.tagName, bg });
          }
        }
      }

      return {
        startRect: startRect
          ? { y: startRect.y, height: startRect.height, bottom: startRect.y + startRect.height }
          : null,
        bodyBg,
        htmlBg,
        headerText,
        hasHeaderPortalLink: Boolean(headerLink),
        hasHeaderLogoOrMonogram: Boolean(headerLogoImg) || headerText.includes('V'),
        headerButtons,
        headerMuteOrHelp,
        faithlinkCount: faithlinkMatches.length,
        overflowViolations,
        darkSurfaces,
        hasScreenshotAction: Boolean(document.querySelector('[data-screenshot-click="action"]')),
        hasScreenshotInput: Boolean(document.querySelector('[data-screenshot-input]')),
        hasScreenshotResultClick: Boolean(document.querySelector('[data-screenshot-click="result"]')),
        horizontalOverflow: document.documentElement.scrollWidth > window.innerWidth,
      };
    });

    assert.ok(lobbyAudit.startRect, 'Lobby [출차 작전 시작] button must be rendered');
    assert.ok(
      lobbyAudit.startRect.bottom <= 680,
      `Primary CTA bottom (${lobbyAudit.startRect.bottom}px) must fit within <= 680px above-the-fold`
    );
    assert.equal(lobbyAudit.bodyBg, 'rgb(250, 248, 245)', 'Body must use #FAF8F5 warm beige');
    assert.equal(lobbyAudit.htmlBg, 'rgb(250, 248, 245)', 'HTML must use #FAF8F5 warm beige');
    assert.equal(lobbyAudit.darkSurfaces.length, 0, `No dark backgrounds allowed: ${JSON.stringify(lobbyAudit.darkSurfaces)}`);
    assert.ok(lobbyAudit.headerText.includes('VERANEX'), 'Header must contain VERANEX');
    assert.ok(lobbyAudit.headerText.includes('PORTAL HOME'), 'Header must contain PORTAL HOME');
    assert.ok(lobbyAudit.hasHeaderPortalLink, 'Header must link to https://veranex.app');
    assert.ok(lobbyAudit.hasHeaderLogoOrMonogram, 'Header must render VeraNex logo');
    assert.equal(lobbyAudit.headerButtons, 0, 'Header must contain zero mute/help buttons');
    assert.equal(lobbyAudit.headerMuteOrHelp, 0, 'Header must contain zero mute/help icons');
    assert.equal(lobbyAudit.faithlinkCount, 0, 'Zero FaithLink references allowed in DOM');
    assert.equal(
      lobbyAudit.overflowViolations.length,
      0,
      `Zero overflow-y-auto/overflow-auto allowed: ${JSON.stringify(lobbyAudit.overflowViolations)}`
    );
    assert.equal(lobbyAudit.horizontalOverflow, false, 'Zero horizontal overflow on 450px mobile');
    assert.ok(lobbyAudit.hasScreenshotAction, 'Missing data-screenshot-click="action"');
    assert.ok(lobbyAudit.hasScreenshotInput, 'Missing data-screenshot-input');
    assert.ok(lobbyAudit.hasScreenshotResultClick, 'Missing data-screenshot-click="result"');

    // Click report trigger and verify data-screenshot-point="result"
    await mobilePage.click('[data-screenshot-click="result"]');
    await mobilePage.waitForSelector('[data-screenshot-point="result"]', { visible: true, timeout: 3000 });
    const reportText = await mobilePage.$eval('[data-screenshot-point="result"]', (el) => el.textContent || '');
    assert.ok(
      reportText.includes('아직 등록된 공식 랭킹 기록이 없습니다'),
      'Empty leaderboard in report modal must render honest empty state'
    );
    await mobilePage.click('[aria-label="리포트 닫기"]');
    await sleep(200);

    // =========================================================================
    // 2. HTML5 Canvas Gameplay (Guest / Unauthenticated): Win + Fail + Retry
    // =========================================================================
    console.log('[E2E] 2. Testing guest HTML5 Canvas gameplay (win + station overflow fail + retry)...');
    const stage1Level = generateLevel('veranex-shuttle-infinite-s1', {
      mode: 'infinite',
      stageNumber: 1,
    });
    const stage1Solution = verifySolvable(stage1Level);
    assert.equal(stage1Solution.solvable, true, 'Stage 1 oracle must be solvable');
    const stage1Fail = findFailSequence(stage1Level);

    await mobilePage.click('[data-testid="start-game-btn"]');
    await mobilePage.waitForSelector('[data-shuttle-stage="true"][data-immersive="true"]', {
      timeout: 3000,
    });
    await mobilePage.waitForFunction(
      () => {
        const c = document.querySelector('[data-testid="shuttle-canvas"]');
        return Boolean(c && c.dataset.gridGeom);
      },
      { timeout: 3000 }
    );
    await sleep(200);

    const readHud = () =>
      mobilePage.evaluate(() => ({
        movesCount: Number(document.querySelector('[data-testid="moves-count"]')?.textContent || '-1'),
        queueCount: Number(document.querySelector('[data-testid="queue-count"]')?.textContent || '-1'),
        remainingSlots: document.querySelector('[data-testid="remaining-slots"]')?.textContent?.trim() || '',
        gameStatus: document.querySelector('[data-testid="game-status"]')?.textContent?.trim() || '',
      }));

    const initialHud = await readHud();
    assert.equal(initialHud.movesCount, 0, 'Initial moves-count must be 0');
    assert.equal(initialHud.queueCount, stage1Level.queue.length, 'Initial queue-count must match level');
    assert.equal(initialHud.remainingSlots, '4.0 / 4.0', 'Initial remaining-slots must be 4.0 / 4.0');
    assert.equal(initialHud.gameStatus, 'playing', 'Initial game-status must be playing');

    // Execute winning clicks directly on HTML5 <canvas>
    let observedQueueDrop = false;
    for (let i = 0; i < stage1Solution.solutionMoves.length; i += 1) {
      const vid = stage1Solution.solutionMoves[i];
      const coord = getVehicleClickCoord(stage1Level, vid);
      await clickGridCellOnCanvas(mobilePage, coord.row, coord.col);
      await sleep(140);
      const hud = await readHud();
      assert.equal(hud.movesCount, i + 1, `moves-count should be ${i + 1} after clicking ${vid}`);
      if (hud.queueCount < initialHud.queueCount) {
        observedQueueDrop = true;
      }
    }

    assert.ok(observedQueueDrop, 'queue-count must decrease as matching passengers board');
    await mobilePage.waitForSelector('[data-testid="result-modal"]', { visible: true, timeout: 3000 });
    const winHud = await readHud();
    assert.equal(winHud.gameStatus, 'won', 'game-status must reach won on Stage 1 clear');
    assert.equal(winHud.queueCount, 0, 'queue-count must be 0 on win');

    // Restart via retry-btn and test Station Slot Overflow / Failure flow
    await mobilePage.click('[data-testid="retry-btn"]');
    await mobilePage.waitForFunction(
      () =>
        !document.querySelector('[data-testid="result-modal"]') &&
        document.querySelector('[data-testid="game-status"]')?.textContent?.trim() === 'playing',
      { timeout: 3000 }
    );
    await sleep(200);

    for (let i = 0; i < stage1Fail.moves.length; i += 1) {
      const vid = stage1Fail.moves[i];
      const coord = getVehicleClickCoord(stage1Level, vid);
      await clickGridCellOnCanvas(mobilePage, coord.row, coord.col);
      await sleep(140);
    }

    await mobilePage.waitForSelector('[data-testid="result-modal"]', { visible: true, timeout: 3000 });
    const failModalText = await mobilePage.$eval('[data-testid="result-modal"]', (el) => el.textContent || '');
    const failHud = await readHud();
    assert.equal(failHud.gameStatus, 'failed', 'game-status must become failed on station overflow');
    assert.ok(failModalText.includes('배차 작전 중단'), 'Fail modal must render failure heading');

    // Verify restart recovery from failed modal
    await mobilePage.click('[data-testid="retry-btn"]');
    await mobilePage.waitForFunction(
      () => !document.querySelector('[data-testid="result-modal"]'),
      { timeout: 3000 }
    );
    const recoveredHud = await readHud();
    assert.equal(recoveredHud.gameStatus, 'playing');
    assert.equal(recoveredHud.movesCount, 0);
    assert.equal(recoveredHud.remainingSlots, '4.0 / 4.0');

    await mobilePage.close();

    // =========================================================================
    // 3. 1280x800 Desktop Viewport (/app/shuttle/?nosplash=true)
    // =========================================================================
    console.log('[E2E] 3. Testing 1280x800 desktop 2-column responsive layout...');
    const desktopPage = await browser.newPage();
    attachErrorListeners(desktopPage, errors);
    await desktopPage.setViewport({ width: 1280, height: 800, deviceScaleFactor: 1 });

    await desktopPage.goto(`${baseAppHost}/app/shuttle/?nosplash=true`, {
      waitUntil: 'domcontentloaded',
      timeout: 30000,
    });
    await desktopPage.waitForSelector('[data-shuttle-stage="true"]', { timeout: 5000 });
    await sleep(300);

    const desktopAudit = await desktopPage.evaluate(() => {
      const splash = document.querySelector('[data-testid="splash-screen"]');
      const stage = document.querySelector('[data-shuttle-stage="true"]');
      const sidebar = document.querySelector('main aside');
      const stageRect = stage ? stage.getBoundingClientRect() : null;
      const sidebarRect = sidebar ? sidebar.getBoundingClientRect() : null;
      return {
        hasSplash: Boolean(splash),
        bodyBg: window.getComputedStyle(document.body).backgroundColor,
        horizontalOverflow: document.documentElement.scrollWidth > window.innerWidth,
        stageRect: stageRect
          ? { x: stageRect.x, y: stageRect.y, width: stageRect.width, height: stageRect.height }
          : null,
        sidebarRect: sidebarRect
          ? { x: sidebarRect.x, y: sidebarRect.y, width: sidebarRect.width, height: sidebarRect.height }
          : null,
      };
    });

    assert.equal(desktopAudit.hasSplash, false, '?nosplash=true must skip splash immediately');
    assert.equal(desktopAudit.bodyBg, 'rgb(250, 248, 245)', 'Desktop must use #FAF8F5 background');
    assert.equal(desktopAudit.horizontalOverflow, false, 'Zero horizontal overflow on 1280x800 desktop');
    assert.ok(desktopAudit.stageRect && desktopAudit.sidebarRect, 'Both canvas stage and sidebar must exist');
    assert.ok(
      desktopAudit.sidebarRect.x > desktopAudit.stageRect.x + 200,
      `Desktop must expand to 2 columns (stage.x=${desktopAudit.stageRect.x}, sidebar.x=${desktopAudit.sidebarRect.x})`
    );
    assert.ok(
      Math.abs(desktopAudit.sidebarRect.y - desktopAudit.stageRect.y) < 120,
      `Sidebar and canvas stage must sit side-by-side (stage.y=${desktopAudit.stageRect.y}, sidebar.y=${desktopAudit.sidebarRect.y})`
    );

    await desktopPage.close();

    // =========================================================================
    // 4. Portal 2-Step Launch Flow (/game -> /game/shuttle -> /app/shuttle/)
    // =========================================================================
    if (!MINIAPP_ONLY) {
      console.log('[E2E] 4. Testing Portal 2-step launch flow (/game -> /game/shuttle -> /app/shuttle/)...');
      const portalPage = await browser.newPage();
      attachErrorListeners(portalPage, errors);
      await portalPage.setViewport({ width: 1280, height: 800, deviceScaleFactor: 1 });

      await portalPage.goto(`${baseAppHost}/game`, {
        waitUntil: 'networkidle2',
        timeout: 30000,
      });

      const gameHubInfo = await portalPage.evaluate(() => {
        const text = document.body.innerText;
        const has12Games = text.includes('12 GAMES') || text.includes('무설치 12종');
        const hasShuttleCard = text.includes('Vera Shuttle (베라 셔틀)');
        return { has12Games, hasShuttleCard };
      });
      assert.ok(gameHubInfo.has12Games, '/game must show 12 GAMES');
      assert.ok(gameHubInfo.hasShuttleCard, '/game must render Vera Shuttle card');

      const popupsOpenedOnCardClick = [];
      const onCardPopup = (popup) => popupsOpenedOnCardClick.push(popup);
      portalPage.on('popup', onCardPopup);

      await Promise.all([
        portalPage.waitForNavigation({ waitUntil: 'networkidle2', timeout: 15000 }),
        portalPage.evaluate(() => {
          const cards = Array.from(document.querySelectorAll('[role="button"]'));
          const shuttleCard = cards.find((el) =>
            (el.textContent || '').includes('Vera Shuttle (베라 셔틀)')
          );
          if (!shuttleCard) throw new Error('Vera Shuttle card not found');
          shuttleCard.click();
        }),
      ]);
      portalPage.off('popup', onCardPopup);

      assert.ok(
        portalPage.url().endsWith('/game/shuttle'),
        `Clicking Vera Shuttle card must navigate to /game/shuttle (got ${portalPage.url()})`
      );
      assert.equal(
        popupsOpenedOnCardClick.length,
        0,
        'Clicking Vera Shuttle card must NOT open a popup directly'
      );

      // Verify Schema.org JSON-LD on /game/shuttle
      const schemaTypes = await portalPage.evaluate(() => {
        const scripts = Array.from(document.querySelectorAll('script[type="application/ld+json"]'));
        const types = new Set();
        for (const s of scripts) {
          try {
            const parsed = JSON.parse(s.textContent || '{}');
            const items = Array.isArray(parsed['@graph']) ? parsed['@graph'] : [parsed];
            for (const item of items) {
              if (item && item['@type']) types.add(item['@type']);
            }
          } catch {
            // ignore
          }
        }
        return Array.from(types);
      });

      for (const requiredType of ['SoftwareApplication', 'FAQPage', 'HowTo', 'BreadcrumbList']) {
        assert.ok(
          schemaTypes.includes(requiredType),
          `/game/shuttle JSON-LD must include ${requiredType} (found: ${schemaTypes.join(', ')})`
        );
      }

      // Verify GameLeaderboard renders Shuttle header & honest empty state
      await portalPage.waitForFunction(
        () => (document.body.innerText || '').includes('일일 챌린지 · 효율 랭킹') &&
          (document.body.innerText || '').includes('아직 기록이 없습니다'),
        { timeout: 10000 }
      );
      const lbInitialText = await portalPage.evaluate(() => document.body.innerText || '');
      assert.ok(lbInitialText.includes('잔여 슬롯·최단 시간 순'), 'GameLeaderboard badge must match shuttle contract');

      // Seed an authenticated user + session into temp DB, submit a real clear record, and verify GameLeaderboard row rendering without duplication
      const seedDb = new Database(tempDbPath);
      const futureExp = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
      seedDb.prepare("INSERT OR IGNORE INTO users (id, email, name, status) VALUES (101, 'shuttle_e2e@veranex.app', '셔틀테스터', 'active')").run();
      seedDb.prepare('INSERT OR REPLACE INTO sessions (session_id, user_id, expires_at) VALUES (?, ?, ?)').run('sess_e2e_101', 101, futureExp);
      seedDb.close();

      const dailyRes = await fetch(`http://127.0.0.1:${apiPort}/api/games/shuttle/daily`);
      assert.equal(dailyRes.status, 200);
      const dailyBody = await dailyRes.json();
      const postRecRes = await fetch(`http://127.0.0.1:${apiPort}/api/games/shuttle/record`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: 'session_id=sess_e2e_101',
        },
        body: JSON.stringify({
          mode: 'daily',
          stageNumber: 1,
          challengeDate: dailyBody.challengeDate,
          remainingHalfSlots: 7,
          clearTimeMs: 18400,
          movesCount: 11,
        }),
      });
      assert.equal(postRecRes.status, 200);

      await portalPage.reload({ waitUntil: 'networkidle2', timeout: 15000 });
      await portalPage.waitForFunction(
        () => (document.body.innerText || '').includes('남은 슬롯 3.5/4.0'),
        { timeout: 10000 }
      );
      const lbRowAudit = await portalPage.evaluate(() => {
        const text = document.body.innerText || '';
        const slotMatches = text.match(/남은 슬롯 3\.5\/4\.0/g) || [];
        return {
          hasMaskedEmail: text.includes('shu***'),
          hasMetrics: text.includes('18.4초 · 11회'),
          slotCount: slotMatches.length,
        };
      });
      assert.ok(lbRowAudit.hasMaskedEmail, 'GameLeaderboard must display masked email shu***');
      assert.ok(lbRowAudit.hasMetrics, 'GameLeaderboard must display 18.4초 · 11회');
      assert.equal(lbRowAudit.slotCount, 1, 'GameLeaderboard shuttle row must not duplicate metric block');

      // Click [지금 바로 게임 시작] and verify popup launches /app/shuttle/
      const popupTargetPromise = browser.waitForTarget(
        (target) => target.url().includes('/app/shuttle/'),
        { timeout: 10000 }
      );

      await portalPage.evaluate(() => {
        const btns = Array.from(document.querySelectorAll('button'));
        const startBtn = btns.find((b) => (b.textContent || '').includes('지금 바로 게임 시작'));
        if (!startBtn) throw new Error('지금 바로 게임 시작 button not found');
        startBtn.click();
      });

      const popupTarget = await popupTargetPromise;
      assert.ok(
        popupTarget.url().includes('/app/shuttle/'),
        `Launch button must invoke /app/shuttle/ (got ${popupTarget.url()})`
      );
      const popupPage = await popupTarget.page();
      if (popupPage) await popupPage.close();
      await portalPage.close();
    } else {
      console.log('[E2E] 4. Skipped portal 2-step launch flow (--miniapp-only active)');
    }

    assert.equal(
      errors.pageErrors.length,
      0,
      `Uncaught pageerrors occurred: ${JSON.stringify(errors.pageErrors)}`
    );
    assert.equal(
      errors.consoleErrors.length,
      0,
      `Console errors occurred: ${JSON.stringify(errors.consoleErrors)}`
    );

    console.log('[E2E] ALL VERIFICATIONS PASSED!');
  } catch (err) {
    console.error('[E2E] FAILED:', err);
    if (apiLogs.length > 0) {
      console.error('[E2E] Recent api-server logs:\n', apiLogs.slice(-15).join(''));
    }
    if (nextLogs.length > 0) {
      console.error('[E2E] Recent next-portal logs:\n', nextLogs.slice(-15).join(''));
    }
    throw err;
  } finally {
    if (browser) {
      await browser.close().catch(() => {});
    }
    if (gatewayServer) {
      await new Promise((resolve) => gatewayServer.close(() => resolve())).catch(() => {});
    }
    killProcessTree(nextPortalProc);
    killProcessTree(apiServerProc);
    await sleep(300);
    try {
      fs.rmSync(tempDir, { recursive: true, force: true });
    } catch {
      // retry once after short wait on Windows SQLite WAL lock release
      await sleep(500);
      fs.rmSync(tempDir, { recursive: true, force: true });
    }
  }
}

runTests().catch((err) => {
  console.error('[E2E] FATAL:', err instanceof Error ? err.message : err);
  process.exit(1);
});
