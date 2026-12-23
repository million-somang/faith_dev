#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const APP_DIR = path.join(ROOT_DIR, 'apps', 'app-steel-front');
const DEFAULT_SOURCE_DIR = path.join(APP_DIR, 'raw-assets');
const TARGET_DIR = path.join(APP_DIR, 'public', 'assets');

export const ASSET_MANIFEST = [
  // Backgrounds (3) -> 720x960 opaque PNG
  { key: 'bg-grassland', kind: 'bg', width: 720, height: 960, label: 'Grassland Front' },
  { key: 'bg-snowfield', kind: 'bg', width: 720, height: 960, label: 'Snowfield Front' },
  { key: 'bg-riftland', kind: 'bg', width: 720, height: 960, label: 'Crystal Rift Front' },

  // Ally Units (10) -> 256x256 transparent PNG (facing North)
  { key: 'unit-alpha-squad', kind: 'sprite', width: 256, height: 256, label: 'Alpha Squad' },
  { key: 'unit-iron-fang', kind: 'sprite', width: 256, height: 256, label: 'Iron Fang MG' },
  { key: 'unit-mk4-sentinel', kind: 'sprite', width: 256, height: 256, label: 'MK-4 Sentinel Tank' },
  { key: 'unit-pyro-breacher', kind: 'sprite', width: 256, height: 256, label: 'Pyro Breacher' },
  { key: 'unit-vanguard-sniper', kind: 'sprite', width: 256, height: 256, label: 'Vanguard Sniper' },
  { key: 'unit-aegis-radar', kind: 'sprite', width: 256, height: 256, label: 'Aegis Radar' },
  { key: 'unit-rail-valkyrie', kind: 'sprite', width: 256, height: 256, label: 'Rail Valkyrie' },
  { key: 'unit-cryo-warden', kind: 'sprite', width: 256, height: 256, label: 'Cryo Warden' },
  { key: 'unit-siege-mortar', kind: 'sprite', width: 256, height: 256, label: 'Siege Mortar' },
  { key: 'unit-arc-plasma', kind: 'sprite', width: 256, height: 256, label: 'Arc Plasma' },

  // Tactical Supports (4) -> 256x256 transparent PNG
  { key: 'support-fx22-airstrike', kind: 'sprite', width: 256, height: 256, label: 'FX-22 Airstrike' },
  { key: 'support-drop-pod', kind: 'sprite', width: 256, height: 256, label: 'Orbital Drop Pod' },
  { key: 'support-ac90-loitering', kind: 'sprite', width: 256, height: 256, label: 'AC-90 Gunship' },
  { key: 'support-satellite-emp', kind: 'sprite', width: 256, height: 256, label: 'Satellite EMP' },

  // Chrysalis Enemies (9) -> 256x256 transparent PNG (facing South)
  { key: 'enemy-skitterling', kind: 'sprite', width: 256, height: 256, label: 'Skitterling' },
  { key: 'enemy-spitter', kind: 'sprite', width: 256, height: 256, label: 'Acid Spitter' },
  { key: 'enemy-carapace-brute', kind: 'sprite', width: 256, height: 256, label: 'Carapace Brute' },
  { key: 'enemy-burrower', kind: 'sprite', width: 256, height: 256, label: 'Drill Burrower' },
  { key: 'enemy-shield-weaver', kind: 'sprite', width: 256, height: 256, label: 'Shield Weaver' },
  { key: 'enemy-brood-carrier', kind: 'sprite', width: 256, height: 256, label: 'Brood Carrier' },
  { key: 'enemy-void-stalker', kind: 'sprite', width: 256, height: 256, label: 'Void Stalker' },
  { key: 'enemy-avalanche-titan', kind: 'sprite', width: 256, height: 256, label: 'Avalanche Titan' },
  { key: 'enemy-omega-spire', kind: 'sprite', width: 256, height: 256, label: 'Omega Spire' },
];

const SUPPORTED_EXTS = ['.png', '.jpg', '.jpeg', '.webp'];

function parseCliArgs(argv) {
  const args = {
    seedCartoon: false,
    forceSeed: false,
    verifyOnly: false,
    sourceDir: DEFAULT_SOURCE_DIR,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === '--seed-cartoon') args.seedCartoon = true;
    else if (token === '--force-seed') args.forceSeed = true;
    else if (token === '--verify') args.verifyOnly = true;
    else if (token === '--source' && argv[i + 1]) {
      args.sourceDir = path.resolve(process.cwd(), argv[i + 1]);
      i += 1;
    }
  }
  return args;
}

function findRawAsset(sourceDir, key) {
  if (!fs.existsSync(sourceDir)) return null;
  for (const ext of SUPPORTED_EXTS) {
    const candidate = path.join(sourceDir, `${key}${ext}`);
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }
  return null;
}

function mimeFromExt(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === '.jpg' || ext === '.jpeg') return 'image/jpeg';
  if (ext === '.webp') return 'image/webp';
  return 'image/png';
}

// Pure-Node PNG chunk & alpha verification helper (no external dependencies)
function decodePngMetadataAndAlpha(filePath) {
  const buf = fs.readFileSync(filePath);
  const PNG_SIG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const validSignature = buf.length >= 33 && buf.subarray(0, 8).equals(PNG_SIG);
  if (!validSignature) {
    return { validSignature: false, width: 0, height: 0, colorType: -1, hasAlphaChannel: false, transparentPixels: 0, opaquePixels: 0 };
  }

  let offset = 8;
  let width = 0;
  let height = 0;
  let bitDepth = 0;
  let colorType = 0;
  const idatChunks = [];

  while (offset + 8 <= buf.length) {
    const length = buf.readUInt32BE(offset);
    const chunkType = buf.subarray(offset + 4, offset + 8).toString('ascii');
    const dataStart = offset + 8;
    const dataEnd = dataStart + length;
    if (dataEnd + 4 > buf.length) break;
    const chunkData = buf.subarray(dataStart, dataEnd);

    if (chunkType === 'IHDR' && chunkData.length >= 13) {
      width = chunkData.readUInt32BE(0);
      height = chunkData.readUInt32BE(4);
      bitDepth = chunkData[8];
      colorType = chunkData[9];
    } else if (chunkType === 'IDAT') {
      idatChunks.push(chunkData);
    } else if (chunkType === 'IEND') {
      break;
    }
    offset = dataEnd + 4;
  }

  const hasAlphaChannel = colorType === 6 || colorType === 4;
  let transparentPixels = 0;
  let opaquePixels = 0;

  if (bitDepth === 8 && (colorType === 6 || colorType === 2 || colorType === 4) && idatChunks.length > 0) {
    const bpp = colorType === 6 ? 4 : colorType === 2 ? 3 : 2;
    const raw = zlib.inflateSync(Buffer.concat(idatChunks));
    const stride = width * bpp;
    const recon = Buffer.alloc(height * stride);

    for (let y = 0; y < height; y += 1) {
      const rowInStart = y * (stride + 1);
      const filterType = raw[rowInStart];
      const rowOutStart = y * stride;

      for (let x = 0; x < stride; x += 1) {
        const val = raw[rowInStart + 1 + x];
        const left = x >= bpp ? recon[rowOutStart + x - bpp] : 0;
        const up = y > 0 ? recon[rowOutStart - stride + x] : 0;
        const upLeft = x >= bpp && y > 0 ? recon[rowOutStart - stride + x - bpp] : 0;

        let out = val;
        if (filterType === 1) out = (val + left) & 0xff;
        else if (filterType === 2) out = (val + up) & 0xff;
        else if (filterType === 3) out = (val + ((left + up) >> 1)) & 0xff;
        else if (filterType === 4) {
          const p = left + up - upLeft;
          const pa = Math.abs(p - left);
          const pb = Math.abs(p - up);
          const pc = Math.abs(p - upLeft);
          const pred = pa <= pb && pa <= pc ? left : pb <= pc ? up : upLeft;
          out = (val + pred) & 0xff;
        }
        recon[rowOutStart + x] = out;
      }

      if (hasAlphaChannel) {
        const alphaOffset = bpp - 1;
        for (let px = 0; px < width; px += 1) {
          const a = recon[rowOutStart + px * bpp + alphaOffset];
          if (a <= 10) transparentPixels += 1;
          else if (a >= 200) opaquePixels += 1;
        }
      } else {
        opaquePixels += width;
      }
    }
  }

  return {
    validSignature,
    width,
    height,
    colorType,
    hasAlphaChannel,
    transparentPixels,
    opaquePixels,
  };
}

export function verifyAssets(targetDir = TARGET_DIR) {
  let passed = 0;
  const failures = [];

  for (const item of ASSET_MANIFEST) {
    const filePath = path.join(targetDir, `${item.key}.png`);
    if (!fs.existsSync(filePath)) {
      failures.push(`${item.key}.png: MISSING`);
      continue;
    }
    const stat = fs.statSync(filePath);
    if (stat.size < 512) {
      failures.push(`${item.key}.png: FILE TOO SMALL (${stat.size}B)`);
      continue;
    }

    const meta = decodePngMetadataAndAlpha(filePath);
    if (!meta.validSignature) {
      failures.push(`${item.key}.png: INVALID PNG HEADER`);
      continue;
    }
    if (meta.width !== item.width || meta.height !== item.height) {
      failures.push(`${item.key}.png: EXPECTED ${item.width}x${item.height}, GOT ${meta.width}x${meta.height}`);
      continue;
    }
    if (item.kind === 'sprite') {
      if (!meta.hasAlphaChannel) {
        failures.push(`${item.key}.png: MISSING ALPHA CHANNEL (colorType=${meta.colorType})`);
        continue;
      }
      if (meta.transparentPixels === 0) {
        failures.push(`${item.key}.png: NO TRANSPARENT BACKGROUND PIXELS`);
        continue;
      }
      if (meta.opaquePixels < 200) {
        failures.push(`${item.key}.png: SPRITE FOREGROUND TOO EMPTY (opaquePixels=${meta.opaquePixels})`);
        continue;
      }
    }
    passed += 1;
  }

  console.log(`\n[steel-front-assets] Verification: ${passed}/${ASSET_MANIFEST.length} assets passed.`);
  if (failures.length > 0) {
    console.error('[steel-front-assets] Failures:');
    for (const f of failures) console.error(`  - ${f}`);
    return false;
  }
  console.log('[steel-front-assets] All 26 PNG assets verified (header, dimensions, sprite transparency).');
  return true;
}

// Browser-side functions evaluated inside Puppeteer
function buildBrowserScript() {
  return /* js */ `
  window.__STEEL_FRONT_PROCESSOR__ = (() => {
    const INK = '#1E1B18';

    function setupInk(ctx, lw = 12) {
      ctx.strokeStyle = INK;
      ctx.lineWidth = lw;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
    }

    function rRect(ctx, x, y, w, h, r, fill, lw = 12) {
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, r);
      if (fill) {
        ctx.fillStyle = fill;
        ctx.fill();
      }
      if (lw > 0) {
        setupInk(ctx, lw);
        ctx.stroke();
      }
    }

    function circ(ctx, x, y, r, fill, lw = 12) {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      if (fill) {
        ctx.fillStyle = fill;
        ctx.fill();
      }
      if (lw > 0) {
        setupInk(ctx, lw);
        ctx.stroke();
      }
    }

    function ellip(ctx, x, y, rx, ry, rot, fill, lw = 12) {
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
      if (fill) {
        ctx.fillStyle = fill;
        ctx.fill();
      }
      if (lw > 0) {
        setupInk(ctx, lw);
        ctx.stroke();
      }
    }

    function poly(ctx, pts, fill, lw = 12) {
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
      ctx.closePath();
      if (fill) {
        ctx.fillStyle = fill;
        ctx.fill();
      }
      if (lw > 0) {
        setupInk(ctx, lw);
        ctx.stroke();
      }
    }

    function lineSeg(ctx, x1, y1, x2, y2, color, lw = 12) {
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.strokeStyle = color;
      ctx.lineWidth = lw;
      ctx.lineCap = 'round';
      ctx.stroke();
    }

    function glint(ctx, x, y, w, h, alpha = 0.45) {
      ctx.save();
      ctx.fillStyle = 'rgba(255,255,255,' + alpha + ')';
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, Math.min(w, h) / 2);
      ctx.fill();
      ctx.restore();
    }

    function drawCartoonTree(ctx, x, y, s, palette) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(s, s);
      // Ground shadow
      ctx.fillStyle = 'rgba(30,27,24,0.14)';
      ctx.beginPath();
      ctx.ellipse(6, 10, 34, 24, 0, 0, Math.PI * 2);
      ctx.fill();
      // Outer canopy
      circ(ctx, 0, 0, 32, palette.outer, 5);
      circ(ctx, -16, -10, 20, palette.mid, 4);
      circ(ctx, 16, -6, 19, palette.mid, 4);
      circ(ctx, 0, 14, 21, palette.mid, 4);
      circ(ctx, -4, -6, 16, palette.top, 4);
      glint(ctx, -14, -18, 14, 7, 0.42);
      ctx.restore();
    }

    function drawPineTree(ctx, x, y, s, snow) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(s, s);
      ctx.fillStyle = 'rgba(30,27,24,0.12)';
      ctx.beginPath();
      ctx.ellipse(6, 8, 30, 24, 0, 0, Math.PI * 2);
      ctx.fill();
      // Star-like cartoon pine crown from top view
      const drawStar = (rad, col, rot) => {
        const pts = [];
        for (let i = 0; i < 12; i++) {
          const a = rot + (i * Math.PI) / 6;
          const r = i % 2 === 0 ? rad : rad * 0.58;
          pts.push([Math.cos(a) * r, Math.sin(a) * r]);
        }
        poly(ctx, pts, col, 4.5);
      };
      drawStar(34, snow ? '#15803D' : '#16A34A', 0);
      drawStar(24, snow ? '#22C55E' : '#4ADE80', 0.25);
      if (snow) {
        drawStar(15, '#F8FAFC', 0.5);
        glint(ctx, -8, -8, 10, 5, 0.7);
      } else {
        drawStar(14, '#86EFAC', 0.5);
      }
      ctx.restore();
    }

    function drawCrystalCluster(ctx, x, y, s, cDark, cMain, cLight) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(s, s);
      ctx.fillStyle = 'rgba(30,27,24,0.14)';
      ctx.beginPath();
      ctx.ellipse(4, 8, 28, 20, 0, 0, Math.PI * 2);
      ctx.fill();
      poly(ctx, [[-24, 6], [-14, -22], [2, -8], [-4, 16]], cDark, 4.5);
      poly(ctx, [[4, -10], [22, -20], [26, 8], [8, 16]], cMain, 4.5);
      poly(ctx, [[-10, 12], [-4, -26], [12, -16], [14, 14]], cLight, 4.5);
      glint(ctx, -4, -16, 6, 12, 0.55);
      ctx.restore();
    }

    function drawBackground(ctx, key, W, H) {
      const rand = (seed) => {
        let s = seed >>> 0;
        return () => {
          s = (s * 1664525 + 1013904223) >>> 0;
          return s / 4294967296;
        };
      };

      if (key === 'bg-grassland') {
        const r = rand(101);
        const grad = ctx.createLinearGradient(0, 0, 0, H);
        grad.addColorStop(0, '#D1FAE5');
        grad.addColorStop(0.5, '#DCFCE7');
        grad.addColorStop(1, '#BBF7D0');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, W, H);

        // Organic sunlit grass islands
        const patchCols = ['#BEF264', '#A7F3D0', '#86EFAC', '#ECFCCB'];
        for (let i = 0; i < 36; i++) {
          ctx.fillStyle = patchCols[i % patchCols.length];
          ctx.globalAlpha = 0.42;
          ctx.beginPath();
          ctx.ellipse(r() * W, r() * H, 40 + r() * 75, 28 + r() * 55, r() * Math.PI, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;

        // Subtle 6x8 tactical field guidelines
        ctx.strokeStyle = 'rgba(22, 101, 52, 0.08)';
        ctx.lineWidth = 2;
        for (let c = 1; c < 6; c++) {
          ctx.beginPath(); ctx.moveTo((W / 6) * c, 0); ctx.lineTo((W / 6) * c, H); ctx.stroke();
        }
        for (let row = 1; row < 8; row++) {
          ctx.beginPath(); ctx.moveTo(0, (H / 8) * row); ctx.lineTo(W, (H / 8) * row); ctx.stroke();
        }

        // Tuft blades & pebbles
        for (let i = 0; i < 45; i++) {
          const px = 40 + r() * (W - 80);
          const py = 40 + r() * (H - 80);
          if (i % 3 === 0) {
            ellip(ctx, px, py, 8 + r() * 7, 5 + r() * 5, r() * 2, '#D6D3D1', 3);
          } else {
            ctx.strokeStyle = '#15803D';
            ctx.lineWidth = 2.5;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(px, py); ctx.lineTo(px - 4, py - 8);
            ctx.moveTo(px, py); ctx.lineTo(px + 4, py - 9);
            ctx.stroke();
          }
        }

        // Wildflowers
        for (let i = 0; i < 18; i++) {
          const fx = 30 + r() * (W - 60);
          const fy = 30 + r() * (H - 60);
          circ(ctx, fx, fy, 5, i % 2 === 0 ? '#FEF08A' : '#FBCFE8', 2.2);
          circ(ctx, fx, fy, 2, '#F59E0B', 0);
        }

        // Perimeter trees (clear of inner 6x8 battle lane)
        const treeCoords = [
          [32, 46, 1.05], [685, 58, 1.1], [24, 290, 0.9], [696, 310, 0.95],
          [28, 590, 1.0], [692, 620, 1.05], [34, 830, 0.95], [686, 840, 1.0]
        ];
        for (const [tx, ty, ts] of treeCoords) {
          drawCartoonTree(ctx, tx, ty, ts, { outer: '#16A34A', mid: '#22C55E', top: '#4ADE80' });
        }
        return;
      }

      if (key === 'bg-snowfield') {
        const r = rand(202);
        const grad = ctx.createLinearGradient(0, 0, 0, H);
        grad.addColorStop(0, '#EFF6FF');
        grad.addColorStop(0.5, '#F8FAFC');
        grad.addColorStop(1, '#E0F2FE');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, W, H);

        // Snowdrifts & icy patches
        for (let i = 0; i < 30; i++) {
          ctx.fillStyle = i % 3 === 0 ? '#BAE6FD' : '#DBEAFE';
          ctx.globalAlpha = 0.45;
          ctx.beginPath();
          ctx.ellipse(r() * W, r() * H, 45 + r() * 80, 26 + r() * 50, r() * Math.PI, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;

        // Tactical grid lines
        ctx.strokeStyle = 'rgba(3, 105, 161, 0.08)';
        ctx.lineWidth = 2;
        for (let c = 1; c < 6; c++) {
          ctx.beginPath(); ctx.moveTo((W / 6) * c, 0); ctx.lineTo((W / 6) * c, H); ctx.stroke();
        }
        for (let row = 1; row < 8; row++) {
          ctx.beginPath(); ctx.moveTo(0, (H / 8) * row); ctx.lineTo(W, (H / 8) * row); ctx.stroke();
        }

        // Cool slate stones & snow sparkles
        for (let i = 0; i < 28; i++) {
          const sx = 45 + r() * (W - 90);
          const sy = 45 + r() * (H - 90);
          ellip(ctx, sx, sy, 9 + r() * 8, 6 + r() * 5, r() * 2, '#CBD5E1', 3);
        }

        // Perimeter snowy pines & ice crystals
        const pines = [
          [32, 56, 1.05], [688, 68, 1.0], [26, 360, 0.92], [696, 390, 0.95],
          [30, 740, 1.0], [690, 760, 1.05]
        ];
        for (const [px, py, ps] of pines) drawPineTree(ctx, px, py, ps, true);

        drawCrystalCluster(ctx, 34, 190, 0.85, '#0284C7', '#38BDF8', '#BAE6FD');
        drawCrystalCluster(ctx, 686, 560, 0.9, '#0284C7', '#38BDF8', '#BAE6FD');
        drawCrystalCluster(ctx, 40, 890, 0.85, '#0284C7', '#38BDF8', '#BAE6FD');
        return;
      }

      if (key === 'bg-riftland') {
        const r = rand(303);
        const grad = ctx.createLinearGradient(0, 0, 0, H);
        grad.addColorStop(0, '#F3E8FF');
        grad.addColorStop(0.5, '#FAF5FF');
        grad.addColorStop(1, '#EDE9FE');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, W, H);

        // Sunlit lavender sandstone & mineral pools
        const cols = ['#E9D5FF', '#DDD6FE', '#F5D0FE', '#FDE68A'];
        for (let i = 0; i < 30; i++) {
          ctx.fillStyle = cols[i % cols.length];
          ctx.globalAlpha = i % 4 === 3 ? 0.25 : 0.45;
          ctx.beginPath();
          ctx.ellipse(r() * W, r() * H, 45 + r() * 75, 28 + r() * 52, r() * Math.PI, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;

        // Clean comic-style glowing rift veins (subtle, bright)
        ctx.strokeStyle = 'rgba(124, 58, 237, 0.14)';
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        for (let i = 0; i < 10; i++) {
          const sx = 40 + r() * (W - 80);
          const sy = 50 + r() * (H - 100);
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(sx + (r() - 0.5) * 90, sy + (r() - 0.5) * 90);
          ctx.lineTo(sx + (r() - 0.5) * 140, sy + (r() - 0.5) * 140);
          ctx.stroke();
        }

        // Tactical grid lines
        ctx.strokeStyle = 'rgba(91, 33, 182, 0.08)';
        ctx.lineWidth = 2;
        for (let c = 1; c < 6; c++) {
          ctx.beginPath(); ctx.moveTo((W / 6) * c, 0); ctx.lineTo((W / 6) * c, H); ctx.stroke();
        }
        for (let row = 1; row < 8; row++) {
          ctx.beginPath(); ctx.moveTo(0, (H / 8) * row); ctx.lineTo(W, (H / 8) * row); ctx.stroke();
        }

        for (let i = 0; i < 22; i++) {
          const sx = 45 + r() * (W - 90);
          const sy = 45 + r() * (H - 90);
          ellip(ctx, sx, sy, 8 + r() * 7, 6 + r() * 4, r() * 2, '#D8B4FE', 3);
        }

        // Perimeter crystal clusters
        const crystals = [
          [34, 66, 1.0], [686, 82, 1.05], [28, 340, 0.9], [692, 420, 0.95],
          [34, 680, 1.0], [686, 790, 1.05]
        ];
        for (const [cx, cy, cs] of crystals) {
          drawCrystalCluster(ctx, cx, cy, cs, '#6D28D9', '#A855F7', '#F472B6');
        }
      }
    }

    function drawSprite(ctx, key) {
      // Drawn on 512x512 white canvas -> then normalized via edge BFS flood fill + 10% pad crop to 256x256
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, 512, 512);
      ctx.save();
      ctx.translate(256, 256);

      switch (key) {
        // ==================== ALLY UNITS (FACING NORTH / UP) ====================
        case 'unit-alpha-squad': {
          const drawTrooper = (ox, oy) => {
            ctx.save();
            ctx.translate(ox, oy);
            // Carbine barrel pointing north
            rRect(ctx, -10, -130, 20, 95, 8, '#334155', 11);
            rRect(ctx, -7, -145, 14, 24, 5, '#64748B', 10);
            // Hands / arms
            circ(ctx, -28, -28, 18, '#93C5FD', 11);
            circ(ctx, 26, -42, 18, '#93C5FD', 11);
            // Shoulder armor
            rRect(ctx, -56, -26, 112, 62, 26, '#4F46E5', 12);
            // Backpack
            rRect(ctx, -38, 22, 76, 36, 14, '#1E40AF', 11);
            // Helmet
            circ(ctx, 0, -4, 38, '#F8FAFC', 12);
            // Visor strip facing north
            rRect(ctx, -22, -38, 44, 18, 8, '#38BDF8', 9);
            glint(ctx, -16, -14, 26, 12, 0.7);
            ctx.restore();
          };
          drawTrooper(-74, 24);
          drawTrooper(74, -18);
          break;
        }

        case 'unit-iron-fang': {
          // Tripod legs
          lineSeg(ctx, 0, 12, -110, 110, INK, 28);
          lineSeg(ctx, 0, 12, -110, 110, '#64748B', 10);
          lineSeg(ctx, 0, 12, 110, 110, INK, 28);
          lineSeg(ctx, 0, 12, 110, 110, '#64748B', 10);
          lineSeg(ctx, 0, 12, 0, -105, INK, 28);
          lineSeg(ctx, 0, 12, 0, -105, '#64748B', 10);
          // Ammo box side
          rRect(ctx, 48, -20, 62, 82, 14, '#F59E0B', 12);
          // Twin heavy rotary barrels pointing north
          rRect(ctx, -40, -175, 28, 130, 10, '#475569', 12);
          rRect(ctx, 12, -175, 28, 130, 10, '#475569', 12);
          rRect(ctx, -48, -118, 96, 26, 8, '#94A3B8', 11);
          // Turret body
          rRect(ctx, -68, -56, 136, 124, 34, '#0284C7', 13);
          circ(ctx, 0, 8, 44, '#E0F2FE', 11);
          circ(ctx, 0, 10, 22, '#334155', 10);
          glint(ctx, -38, -42, 48, 14, 0.5);
          break;
        }

        case 'unit-mk4-sentinel': {
          // Left & right tank treads
          rRect(ctx, -138, -118, 62, 246, 20, '#334155', 13);
          rRect(ctx, 76, -118, 62, 246, 20, '#334155', 13);
          for (let y = -88; y <= 92; y += 44) {
            lineSeg(ctx, -130, y, -84, y, '#94A3B8', 7);
            lineSeg(ctx, 84, y, 130, y, '#94A3B8', 7);
          }
          // Armored hull
          rRect(ctx, -92, -100, 184, 210, 28, '#F8FAFC', 13);
          rRect(ctx, -70, 56, 140, 34, 10, '#4F46E5', 10);
          // Main cannon barrel pointing north
          rRect(ctx, -22, -192, 44, 142, 12, '#64748B', 13);
          rRect(ctx, -30, -198, 60, 32, 10, '#334155', 12);
          // Rotating turret dome
          rRect(ctx, -64, -56, 128, 114, 32, '#4F46E5', 13);
          circ(ctx, 0, 4, 34, '#C7D2FE', 11);
          glint(ctx, -40, -40, 44, 14, 0.55);
          break;
        }

        case 'unit-pyro-breacher': {
          // Twin fuel tanks on back (south)
          rRect(ctx, -74, 26, 62, 104, 28, '#EF4444', 12);
          rRect(ctx, 12, 26, 62, 104, 28, '#EF4444', 12);
          glint(ctx, -60, 42, 14, 52, 0.5);
          glint(ctx, 26, 42, 14, 52, 0.5);
          // Flame nozzle pointing north
          rRect(ctx, -22, -162, 44, 104, 14, '#475569', 12);
          poly(ctx, [[-30, -158], [30, -158], [20, -190], [-20, -190]], '#F97316', 11);
          // Pilot flame tip
          poly(ctx, [[0, -214], [-18, -184], [18, -184]], '#FACC15', 9);
          // Armored torso
          rRect(ctx, -84, -64, 168, 116, 40, '#F97316', 13);
          // Visor helmet
          circ(ctx, 0, -12, 48, '#FEF3C7', 12);
          rRect(ctx, -30, -48, 60, 24, 10, '#EA580C', 10);
          glint(ctx, -22, -20, 34, 12, 0.65);
          break;
        }

        case 'unit-vanguard-sniper': {
          // Long anti-materiel sniper barrel
          rRect(ctx, -11, -206, 22, 178, 8, '#1E293B', 11);
          rRect(ctx, -18, -212, 36, 26, 6, '#64748B', 10);
          // Optic scope
          rRect(ctx, 10, -104, 22, 54, 8, '#0EA5E9', 10);
          // Cloak / cape
          poly(ctx, [[-86, 86], [-62, -46], [62, -46], [86, 86], [0, 116]], '#059669', 13);
          // Shoulder pad
          rRect(ctx, -64, -44, 128, 70, 28, '#10B981', 12);
          // Hooded head + cyan tactical goggle
          circ(ctx, 0, -14, 44, '#047857', 12);
          rRect(ctx, -26, -46, 52, 20, 9, '#38BDF8', 9);
          glint(ctx, -16, -22, 26, 10, 0.5);
          break;
        }

        case 'unit-aegis-radar': {
          // Base armored chassis
          rRect(ctx, -108, -96, 216, 208, 36, '#E0F2FE', 13);
          rRect(ctx, -84, -72, 168, 160, 26, '#0284C7', 11);
          // Twin corner stabilizer jacks
          circ(ctx, -104, -92, 24, '#F8FAFC', 11);
          circ(ctx, 104, -92, 24, '#F8FAFC', 11);
          circ(ctx, -104, 108, 24, '#F8FAFC', 11);
          circ(ctx, 104, 108, 24, '#F8FAFC', 11);
          // Rotating parabolic dish pointing north-east
          ellip(ctx, 0, -8, 82, 58, -0.3, '#FFFFFF', 13);
          ellip(ctx, 0, -12, 52, 34, -0.3, '#38BDF8', 9);
          // Central emitter spire
          lineSeg(ctx, 0, -12, 28, -86, INK, 16);
          lineSeg(ctx, 0, -12, 28, -86, '#F59E0B', 6);
          circ(ctx, 28, -86, 18, '#FACC15', 10);
          glint(ctx, -38, -28, 34, 14, 0.65);
          break;
        }

        case 'unit-rail-valkyrie': {
          // Rear power capacitor wing
          poly(ctx, [[-130, 88], [-90, -40], [90, -40], [130, 88]], '#312E81', 13);
          // Twin electromagnetic rails pointing north
          rRect(ctx, -56, -196, 30, 204, 10, '#F8FAFC', 12);
          rRect(ctx, 26, -196, 30, 204, 10, '#F8FAFC', 12);
          // Glowing cyan rail energy channel
          rRect(ctx, -20, -182, 40, 152, 12, '#38BDF8', 9);
          // Turret housing
          rRect(ctx, -78, -24, 156, 118, 32, '#6366F1', 13);
          circ(ctx, 0, 32, 34, '#E0E7FF', 11);
          circ(ctx, 0, 32, 16, '#0EA5E9', 9);
          glint(ctx, -48, -12, 44, 12, 0.55);
          break;
        }

        case 'unit-cryo-warden': {
          // Twin LN2 frost tanks
          circ(ctx, -74, 42, 46, '#BAE6FD', 12);
          circ(ctx, 74, 42, 46, '#BAE6FD', 12);
          // Wide cryo projector horn pointing north
          poly(ctx, [[-44, -158], [44, -158], [28, -68], [-28, -68]], '#06B6D4', 12);
          rRect(ctx, -52, -172, 104, 24, 10, '#E0F2FE', 11);
          // Main chassis
          rRect(ctx, -72, -74, 144, 146, 38, '#0284C7', 13);
          // Snowflake core icon
          for (let a = 0; a < 3; a++) {
            const ang = (a * Math.PI) / 3;
            lineSeg(ctx, -Math.cos(ang)*32, -Math.sin(ang)*32, Math.cos(ang)*32, Math.sin(ang)*32, '#FFFFFF', 10);
          }
          circ(ctx, 0, 0, 22, '#ECFEFF', 10);
          glint(ctx, -42, -58, 42, 12, 0.55);
          break;
        }

        case 'unit-siege-mortar': {
          // Quad stabilizer outriggers
          poly(ctx, [[-144, -124], [-82, -124], [-40, -52], [-110, -40]], '#78350F', 12);
          poly(ctx, [[144, -124], [82, -124], [40, -52], [110, -40]], '#78350F', 12);
          poly(ctx, [[-144, 124], [-82, 124], [-40, 52], [-110, 40]], '#78350F', 12);
          poly(ctx, [[144, 124], [82, 124], [40, 52], [110, 40]], '#78350F', 12);
          // Circular heavy turntable
          circ(ctx, 0, 8, 92, '#D97706', 13);
          circ(ctx, 0, 8, 64, '#F59E0B', 10);
          // Wide-bore thick mortar tube pointing north
          rRect(ctx, -44, -158, 88, 152, 24, '#475569', 13);
          circ(ctx, 0, -142, 34, '#1E293B', 11);
          rRect(ctx, -52, -162, 104, 26, 10, '#FDE68A', 11);
          glint(ctx, -26, -110, 16, 62, 0.45);
          break;
        }

        case 'unit-arc-plasma': {
          // Octagonal armored spire base
          rRect(ctx, -104, -104, 208, 208, 52, '#4C1D95', 13);
          rRect(ctx, -78, -78, 156, 156, 38, '#7C3AED', 11);
          // Copper Tesla coil rings
          circ(ctx, 0, 0, 62, '#F59E0B', 11);
          circ(ctx, 0, 0, 42, '#DDD6FE', 10);
          // Twin side emitter orbs
          circ(ctx, -84, -44, 30, '#38BDF8', 11);
          circ(ctx, 84, -44, 30, '#38BDF8', 11);
          // Crackling electric arc connecting north
          ctx.beginPath();
          ctx.moveTo(-84, -44);
          ctx.lineTo(-34, -126);
          ctx.lineTo(0, -96);
          ctx.lineTo(36, -138);
          ctx.lineTo(84, -44);
          setupInk(ctx, 18);
          ctx.stroke();
          ctx.strokeStyle = '#67E8F9';
          ctx.lineWidth = 8;
          ctx.stroke();
          // Central orb
          circ(ctx, 0, 0, 26, '#38BDF8', 10);
          glint(ctx, -12, -14, 16, 10, 0.8);
          break;
        }

        // ==================== TACTICAL SUPPORTS (4) ====================
        case 'support-fx22-airstrike': {
          // Afterburner flames
          poly(ctx, [[-44, 118], [-22, 118], [-33, 184]], '#F97316', 10);
          poly(ctx, [[22, 118], [44, 118], [33, 184]], '#F97316', 10);
          // Swept main delta wings
          poly(ctx, [[0, -130], [176, 48], [156, 86], [24, 52], [-24, 52], [-156, 86], [-176, 48]], '#F8FAFC', 13);
          // Wingtip missiles
          rRect(ctx, -172, 10, 22, 74, 8, '#E11D48', 10);
          rRect(ctx, 150, 10, 22, 74, 8, '#E11D48', 10);
          // Tail fins
          poly(ctx, [[-26, 56], [-86, 126], [-24, 126]], '#4F46E5', 11);
          poly(ctx, [[26, 56], [86, 126], [24, 126]], '#4F46E5', 11);
          // Fuselage
          poly(ctx, [[0, -184], [34, -44], [46, 118], [-46, 118], [-34, -44]], '#E2E8F0', 13);
          // Cockpit canopy
          ellip(ctx, 0, -78, 18, 42, 0, '#38BDF8', 11);
          glint(ctx, -7, -104, 10, 26, 0.8);
          break;
        }

        case 'support-drop-pod': {
          // 4 flared stabilizer fins (X-shape)
          const finAngles = [Math.PI * 0.25, Math.PI * 0.75, Math.PI * 1.25, Math.PI * 1.75];
          for (const a of finAngles) {
            ctx.save();
            ctx.rotate(a);
            poly(ctx, [[-26, -64], [26, -64], [38, -162], [-38, -162]], '#F59E0B', 12);
            ctx.restore();
          }
          // Hexagonal main pod hull
          const hex = [];
          for (let i = 0; i < 6; i++) {
            const a = (i * Math.PI) / 3;
            hex.push([Math.cos(a) * 108, Math.sin(a) * 108]);
          }
          poly(ctx, hex, '#4F46E5', 13);
          // Inner armored cap
          circ(ctx, 0, 0, 68, '#F8FAFC', 12);
          circ(ctx, 0, 0, 38, '#38BDF8', 10);
          circ(ctx, 0, 0, 16, '#E0F2FE', 8);
          glint(ctx, -28, -42, 34, 14, 0.65);
          break;
        }

        case 'support-ac90-loitering': {
          // Side-mounted autocannon barrels (left wing)
          rRect(ctx, -124, -18, 72, 22, 8, '#334155', 11);
          rRect(ctx, -118, 22, 66, 20, 8, '#334155', 11);
          // Broad straight cargo-gunship wings
          rRect(ctx, -188, -46, 376, 78, 24, '#64748B', 13);
          // 4 propeller discs
          for (const px of [-144, -84, 84, 144]) {
            rRect(ctx, px - 14, -76, 28, 42, 10, '#0284C7', 10);
            ellip(ctx, px, -82, 26, 8, 0, '#E0F2FE', 7);
          }
          // Tail stabilizer
          rRect(ctx, -78, 118, 156, 40, 14, '#475569', 12);
          // Heavy fuselage
          rRect(ctx, -40, -168, 80, 324, 38, '#F1F5F9', 13);
          // Cockpit windshield
          rRect(ctx, -26, -138, 52, 36, 14, '#0EA5E9', 10);
          glint(ctx, -16, -90, 16, 82, 0.55);
          break;
        }

        case 'support-satellite-emp': {
          // Golden solar wing panels
          rRect(ctx, -192, -52, 128, 104, 14, '#F59E0B', 12);
          rRect(ctx, 64, -52, 128, 104, 14, '#F59E0B', 12);
          for (const sx of [-152, -112, 104, 144]) {
            lineSeg(ctx, sx, -46, sx, 46, '#92400E', 5);
          }
          lineSeg(ctx, -186, 0, -70, 0, '#92400E', 5);
          lineSeg(ctx, 70, 0, 186, 0, '#92400E', 5);
          // Connecting struts
          rRect(ctx, -72, -16, 144, 32, 8, '#64748B', 11);
          // Octagonal white satellite core
          circ(ctx, 0, 0, 68, '#F8FAFC', 13);
          // Cyan EMP dish ring
          circ(ctx, 0, 0, 46, '#06B6D4', 10);
          circ(ctx, 0, 0, 22, '#ECFEFF', 9);
          // Sensor antenna
          lineSeg(ctx, 0, -68, 0, -118, INK, 14);
          circ(ctx, 0, -124, 16, '#38BDF8', 10);
          break;
        }

        // ==================== CHRYSALIS ENEMIES (FACING SOUTH / DOWN) ====================
        case 'enemy-skitterling': {
          // 6 sharp crimson legs
          for (const side of [-1, 1]) {
            for (const ly of [-46, 0, 46]) {
              poly(ctx, [[side * 34, ly], [side * 108, ly - 24], [side * 124, ly + 22]], '#9F1239', 11);
            }
          }
          // Twin forward mandibles pointing south
          poly(ctx, [[-34, 62], [-48, 138], [-10, 96]], '#F43F5E', 11);
          poly(ctx, [[34, 62], [48, 138], [10, 96]], '#F43F5E', 11);
          // Abdomen & thorax
          ellip(ctx, 0, -44, 54, 68, 0, '#BE123C', 13);
          ellip(ctx, 0, 26, 48, 52, 0, '#E11D48', 13);
          // Bright eyes
          circ(ctx, -20, 54, 12, '#FDE047', 8);
          circ(ctx, 20, 54, 12, '#FDE047', 8);
          glint(ctx, -22, -78, 22, 34, 0.4);
          break;
        }

        case 'enemy-spitter': {
          // 4 chunky beetle legs
          for (const side of [-1, 1]) {
            lineSeg(ctx, side * 44, -20, side * 120, -44, INK, 26);
            lineSeg(ctx, side * 44, -20, side * 120, -44, '#4D7C0F', 10);
            lineSeg(ctx, side * 44, 34, side * 116, 68, INK, 26);
            lineSeg(ctx, side * 44, 34, side * 116, 68, '#4D7C0F', 10);
          }
          // Bloated glowing acid sac (north/back)
          circ(ctx, 0, -48, 78, '#A3E635', 13);
          circ(ctx, -18, -62, 24, '#ECFCCB', 0);
          circ(ctx, 26, -34, 16, '#65A30D', 0);
          // Head & spitting nozzle pointing south
          rRect(ctx, -46, 10, 92, 74, 28, '#4D7C0F', 13);
          poly(ctx, [[-26, 74], [26, 74], [14, 132], [-14, 132]], '#84CC16', 11);
          circ(ctx, -22, 54, 12, '#FEF08A', 8);
          circ(ctx, 22, 54, 12, '#FEF08A', 8);
          break;
        }

        case 'enemy-carapace-brute': {
          // Heavy armored legs
          for (const side of [-1, 1]) {
            rRect(ctx, side > 0 ? 64 : -138, -64, 74, 42, 16, '#3B0764', 12);
            rRect(ctx, side > 0 ? 64 : -138, 12, 74, 42, 16, '#3B0764', 12);
          }
          // Ramming rhino horn pointing south
          poly(ctx, [[-28, 84], [28, 84], [0, 174]], '#F59E0B', 12);
          // Massive segmented carapace
          rRect(ctx, -96, -124, 192, 212, 58, '#5B21B6', 14);
          rRect(ctx, -78, -42, 156, 78, 28, '#7C3AED', 12);
          rRect(ctx, -64, 34, 128, 66, 28, '#4C1D95', 12);
          // Glowing visor eyes
          circ(ctx, -30, 74, 13, '#FB7185', 8);
          circ(ctx, 30, 74, 13, '#FB7185', 8);
          glint(ctx, -56, -98, 52, 22, 0.45);
          break;
        }

        case 'enemy-burrower': {
          // Segmented worm body
          ellip(ctx, 0, -104, 48, 40, 0, '#92400E', 12);
          ellip(ctx, 0, -56, 62, 46, 0, '#B45309', 12);
          ellip(ctx, 0, -2, 74, 50, 0, '#D97706', 12);
          // Digging claws
          poly(ctx, [[-68, 10], [-134, 42], [-96, 86]], '#FDE68A', 11);
          poly(ctx, [[68, 10], [134, 42], [96, 86]], '#FDE68A', 11);
          // Conical spiral drill head pointing south
          poly(ctx, [[-66, 36], [66, 36], [0, 172]], '#94A3B8', 13);
          lineSeg(ctx, -46, 68, 46, 82, INK, 11);
          lineSeg(ctx, -30, 108, 30, 120, INK, 11);
          circ(ctx, -24, 52, 10, '#FACC15', 7);
          circ(ctx, 24, 52, 10, '#FACC15', 7);
          break;
        }

        case 'enemy-shield-weaver': {
          // 4 articulated floating energy legs
          for (const side of [-1, 1]) {
            poly(ctx, [[side * 42, -32], [side * 124, -84], [side * 140, -20]], '#0F766E', 11);
            poly(ctx, [[side * 42, 32], [side * 124, 84], [side * 140, 20]], '#0F766E', 11);
          }
          // Hexagonal psionic shield ring
          const hex = [];
          for (let i = 0; i < 6; i++) {
            const a = (i * Math.PI) / 3 + Math.PI / 6;
            hex.push([Math.cos(a) * 92, Math.sin(a) * 92]);
          }
          poly(ctx, hex, '#14B8A6', 13);
          // Inner crystal weaver head facing south
          ellip(ctx, 0, 16, 48, 62, 0, '#7C3AED', 12);
          poly(ctx, [[0, -48], [32, 0], [0, 48], [-32, 0]], '#67E8F9', 10);
          circ(ctx, -18, 56, 10, '#F0FDFA', 7);
          circ(ctx, 18, 56, 10, '#F0FDFA', 7);
          break;
        }

        case 'enemy-brood-carrier': {
          // 6 thick legs
          for (const side of [-1, 1]) {
            for (const ly of [-54, 0, 54]) {
              lineSeg(ctx, side * 72, ly, side * 142, ly + 18, INK, 28);
              lineSeg(ctx, side * 72, ly, side * 142, ly + 18, '#881337', 11);
            }
          }
          // Wide bulbous hive abdomen
          ellip(ctx, 0, -24, 102, 92, 0, '#9F1239', 14);
          // Translucent glowing egg sacs
          circ(ctx, -40, -44, 30, '#FDA4AF', 10);
          circ(ctx, 40, -44, 30, '#FDA4AF', 10);
          circ(ctx, 0, -10, 34, '#FECDD3', 10);
          // Head & mandibles pointing south
          rRect(ctx, -56, 46, 112, 62, 26, '#BE123C', 13);
          poly(ctx, [[-34, 98], [-44, 148], [-12, 114]], '#FB7185', 10);
          poly(ctx, [[34, 98], [44, 148], [12, 114]], '#FB7185', 10);
          circ(ctx, -20, 88, 10, '#FEF08A', 7);
          circ(ctx, 20, 88, 10, '#FEF08A', 7);
          break;
        }

        case 'enemy-void-stalker': {
          // Twin crescent scythe foreblades pointing south
          poly(ctx, [[-44, 12], [-146, 44], [-108, 148], [-58, 72]], '#EC4899', 12);
          poly(ctx, [[44, 12], [146, 44], [108, 148], [58, 72]], '#EC4899', 12);
          // Sleek swept chitin wings
          poly(ctx, [[0, -110], [-144, -64], [-72, 20], [72, 20], [144, -64]], '#581C87', 13);
          // Razor body
          poly(ctx, [[0, -142], [44, -20], [32, 114], [-32, 114], [-44, -20]], '#7E22CE', 13);
          circ(ctx, -16, 68, 11, '#F472B6', 7);
          circ(ctx, 16, 68, 11, '#F472B6', 7);
          glint(ctx, -12, -96, 16, 48, 0.45);
          break;
        }

        case 'enemy-avalanche-titan': {
          // Massive glacier-spiked shoulder plates
          poly(ctx, [[-146, -78], [-74, -124], [-46, 36], [-134, 52]], '#38BDF8', 13);
          poly(ctx, [[146, -78], [74, -124], [46, 36], [134, 52]], '#38BDF8', 13);
          // Ice spikes
          poly(ctx, [[-126, -86], [-168, -138], [-88, -112]], '#E0F2FE', 11);
          poly(ctx, [[126, -86], [168, -138], [88, -112]], '#E0F2FE', 11);
          // Colossal core carapace
          rRect(ctx, -96, -96, 192, 198, 48, '#312E81', 14);
          rRect(ctx, -70, -68, 140, 120, 32, '#0284C7', 12);
          // Jaw crusher facing south
          poly(ctx, [[-52, 84], [-66, 152], [-18, 108]], '#BAE6FD', 11);
          poly(ctx, [[52, 84], [66, 152], [18, 108]], '#BAE6FD', 11);
          circ(ctx, -30, 62, 13, '#67E8F9', 8);
          circ(ctx, 30, 62, 13, '#67E8F9', 8);
          glint(ctx, -46, -54, 48, 22, 0.55);
          break;
        }

        case 'enemy-omega-spire': {
          // 6 radial armored leviathan mandibles/legs
          for (let i = 0; i < 6; i++) {
            const a = (i * Math.PI) / 3 + Math.PI / 6;
            ctx.save();
            ctx.rotate(a);
            poly(ctx, [[-26, 74], [26, 74], [0, 184]], i % 2 === 0 ? '#E11D48' : '#7C3AED', 12);
            ctx.restore();
          }
          // Outer crown ring
          circ(ctx, 0, 0, 114, '#4C1D95', 14);
          circ(ctx, 0, 0, 84, '#BE123C', 12);
          // Golden crest & pulsing core
          const star = [];
          for (let i = 0; i < 12; i++) {
            const a = (i * Math.PI) / 6;
            const r = i % 2 === 0 ? 72 : 38;
            star.push([Math.cos(a) * r, Math.sin(a) * r]);
          }
          poly(ctx, star, '#FACC15', 11);
          circ(ctx, 0, 0, 32, '#FB7185', 10);
          circ(ctx, 0, 0, 14, '#FEF08A', 8);
          // South-facing apex eyes
          circ(ctx, -34, 72, 13, '#FEF08A', 8);
          circ(ctx, 34, 72, 13, '#FEF08A', 8);
          break;
        }

        default: {
          circ(ctx, 0, 0, 100, '#4F46E5', 12);
        }
      }

      ctx.restore();
    }

    function normalizeSpriteCanvas(srcCanvas, targetSize = 256) {
      const w = srcCanvas.width;
      const h = srcCanvas.height;
      const sCtx = srcCanvas.getContext('2d', { willReadFrequently: true });
      const imgData = sCtx.getImageData(0, 0, w, h);
      const d = imgData.data;

      // 1. Edge-connected BFS flood fill for near-white background removal
      //    Preserves enclosed white highlights inside #1E1B18 outlines!
      const total = w * h;
      const bgMask = new Uint8Array(total);
      const queue = new Int32Array(total);
      let head = 0;
      let tail = 0;

      const isBgCandidate = (idx) => {
        const p = idx * 4;
        const r = d[p];
        const g = d[p + 1];
        const b = d[p + 2];
        const a = d[p + 3];
        if (a < 32) return true;
        const maxC = Math.max(r, g, b);
        const minC = Math.min(r, g, b);
        return minC > 224 && (maxC - minC) < 28;
      };

      const tryPush = (x, y) => {
        const idx = y * w + x;
        if (bgMask[idx]) return;
        if (isBgCandidate(idx)) {
          bgMask[idx] = 1;
          queue[tail++] = idx;
        }
      };

      for (let x = 0; x < w; x++) {
        tryPush(x, 0);
        tryPush(x, h - 1);
      }
      for (let y = 1; y < h - 1; y++) {
        tryPush(0, y);
        tryPush(w - 1, y);
      }

      while (head < tail) {
        const idx = queue[head++];
        const x = idx % w;
        const y = (idx / w) | 0;
        if (x > 0) tryPush(x - 1, y);
        if (x < w - 1) tryPush(x + 1, y);
        if (y > 0) tryPush(x, y - 1);
        if (y < h - 1) tryPush(x, y + 1);
      }

      for (let i = 0; i < total; i++) {
        if (bgMask[i]) {
          d[i * 4 + 3] = 0;
        }
      }

      // 2. 1px alpha feathering & white-halo decontamination along removed edge
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const idx = y * w + x;
          if (bgMask[idx]) continue;
          const touchesBg =
            (x > 0 && bgMask[idx - 1]) ||
            (x < w - 1 && bgMask[idx + 1]) ||
            (y > 0 && bgMask[idx - w]) ||
            (y < h - 1 && bgMask[idx + w]);
          if (!touchesBg) continue;

          const p = idx * 4;
          const r = d[p];
          const g = d[p + 1];
          const b = d[p + 2];
          const maxC = Math.max(r, g, b);
          const minC = Math.min(r, g, b);
          const lum = (r + g + b) / 3;
          // Anti-aliased grey transition between #1E1B18 outline and #FFFFFF background
          if (maxC - minC < 24 && lum > 85) {
            const cov = Math.max(0.08, Math.min(1, (240 - lum) / (240 - 30)));
            d[p] = 30;
            d[p + 1] = 27;
            d[p + 2] = 24;
            d[p + 3] = Math.round(d[p + 3] * cov);
          } else if (lum > 205) {
            d[p + 3] = Math.round(d[p + 3] * 0.55);
          }
        }
      }

      sCtx.putImageData(imgData, 0, 0);

      // 3. Tight opaque bounding-box crop + 10% padding into 256x256 transparent PNG
      let minX = w, minY = h, maxX = -1, maxY = -1;
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const a = d[(y * w + x) * 4 + 3];
          if (a > 16) {
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
          }
        }
      }

      const outCanvas = document.createElement('canvas');
      outCanvas.width = targetSize;
      outCanvas.height = targetSize;
      const oCtx = outCanvas.getContext('2d');
      oCtx.clearRect(0, 0, targetSize, targetSize);

      if (maxX >= minX && maxY >= minY) {
        const cropW = maxX - minX + 1;
        const cropH = maxY - minY + 1;
        const innerSize = targetSize * 0.80; // 10% padding per side
        const scale = Math.min(innerSize / cropW, innerSize / cropH);
        const drawW = cropW * scale;
        const drawH = cropH * scale;
        const dx = (targetSize - drawW) / 2;
        const dy = (targetSize - drawH) / 2;
        oCtx.imageSmoothingEnabled = true;
        oCtx.imageSmoothingQuality = 'high';
        oCtx.drawImage(srcCanvas, minX, minY, cropW, cropH, dx, dy, drawW, drawH);
      }

      return outCanvas.toDataURL('image/png').split(',')[1];
    }

    function normalizeBackgroundCanvas(srcCanvas, targetW = 720, targetH = 960) {
      const outCanvas = document.createElement('canvas');
      outCanvas.width = targetW;
      outCanvas.height = targetH;
      const oCtx = outCanvas.getContext('2d');
      oCtx.imageSmoothingEnabled = true;
      oCtx.imageSmoothingQuality = 'high';

      // Cover crop
      const sw = srcCanvas.width;
      const sh = srcCanvas.height;
      const scale = Math.max(targetW / sw, targetH / sh);
      const drawW = sw * scale;
      const drawH = sh * scale;
      const dx = (targetW - drawW) / 2;
      const dy = (targetH - drawH) / 2;
      oCtx.drawImage(srcCanvas, 0, 0, sw, sh, dx, dy, drawW, drawH);
      return outCanvas.toDataURL('image/png').split(',')[1];
    }

    async function processFromDataUri(dataUri, kind, width, height) {
      return new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => {
          const c = document.createElement('canvas');
          c.width = img.naturalWidth || img.width;
          c.height = img.naturalHeight || img.height;
          const ctx = c.getContext('2d');
          ctx.drawImage(img, 0, 0);
          if (kind === 'bg') {
            resolve(normalizeBackgroundCanvas(c, width, height));
          } else {
            resolve(normalizeSpriteCanvas(c, width));
          }
        };
        img.onerror = () => reject(new Error('Failed to load image data URI'));
        img.src = dataUri;
      });
    }

    function renderCartoonSeed(key, kind, width, height) {
      const c = document.createElement('canvas');
      if (kind === 'bg') {
        c.width = width;
        c.height = height;
        const ctx = c.getContext('2d');
        drawBackground(ctx, key, width, height);
        return normalizeBackgroundCanvas(c, width, height);
      } else {
        // Supersampled 512x512 render -> exact same BFS flood-fill + 10% crop pipeline -> 256x256
        c.width = 512;
        c.height = 512;
        const ctx = c.getContext('2d');
        drawSprite(ctx, key);
        return normalizeSpriteCanvas(c, width);
      }
    }

    return { processFromDataUri, renderCartoonSeed };
  })();
  `;
}

async function runPipeline(args) {
  fs.mkdirSync(TARGET_DIR, { recursive: true });

  const browser = await puppeteer.launch({ headless: true });
  try {
    const page = await browser.newPage();
    await page.setContent('<!doctype html><html><body></body></html>');
    await page.addScriptTag({ content: buildBrowserScript() });

    let normalizedFromRaw = 0;
    let seededCartoon = 0;
    let skipped = 0;

    for (const item of ASSET_MANIFEST) {
      const rawPath = findRawAsset(args.sourceDir, item.key);
      const outPath = path.join(TARGET_DIR, `${item.key}.png`);
      let base64Png = null;

      if (rawPath && !args.forceSeed) {
        const rawBytes = fs.readFileSync(rawPath);
        const dataUri = `data:${mimeFromExt(rawPath)};base64,${rawBytes.toString('base64')}`;
        base64Png = await page.evaluate(
          (uri, kind, w, h) => window.__STEEL_FRONT_PROCESSOR__.processFromDataUri(uri, kind, w, h),
          dataUri,
          item.kind,
          item.width,
          item.height
        );
        normalizedFromRaw += 1;
        console.log(`  [raw->norm] ${item.key}.png (${path.basename(rawPath)})`);
      } else if (args.seedCartoon || args.forceSeed) {
        base64Png = await page.evaluate(
          (key, kind, w, h) => window.__STEEL_FRONT_PROCESSOR__.renderCartoonSeed(key, kind, w, h),
          item.key,
          item.kind,
          item.width,
          item.height
        );
        seededCartoon += 1;
        console.log(`  [seed-cartoon] ${item.key}.png (${item.width}x${item.height})`);
      } else {
        skipped += 1;
        console.warn(`  [skip] ${item.key}: no raw file in ${args.sourceDir}`);
        continue;
      }

      fs.writeFileSync(outPath, Buffer.from(base64Png, 'base64'));
    }

    console.log(
      `\n[steel-front-assets] Done: rawNormalized=${normalizedFromRaw}, cartoonSeeded=${seededCartoon}, skipped=${skipped}`
    );
  } finally {
    await browser.close();
  }

  const ok = verifyAssets(TARGET_DIR);
  if (!ok) process.exit(1);
}

async function main() {
  const args = parseCliArgs(process.argv.slice(2));
  if (args.verifyOnly) {
    const ok = verifyAssets(TARGET_DIR);
    process.exit(ok ? 0 : 1);
  }
  await runPipeline(args);
}

main().catch((err) => {
  console.error('[steel-front-assets] Fatal error:', err);
  process.exit(1);
});
