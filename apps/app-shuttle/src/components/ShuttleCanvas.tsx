import { useCallback, useEffect, useRef, useState, type MouseEvent } from 'react';
import {
  Maximize2,
  Minimize2,
  Play,
  RotateCcw,
  Timer,
  Volume2,
  VolumeX,
  AlertCircle,
} from 'lucide-react';
import {
  COLOR_TOKENS,
  type Direction,
  type GridCoord,
  type GridVehicle,
  type ShuttleGameState,
  type ShuttleMode,
  type StationVehicle,
} from '../engine/types.js';
import { findExitPath, getLimousineFrontRear, getRemainingHalfSlots } from '../engine/simulator.js';
import type { ShuttleAnimEvent } from '../hooks/useShuttleGame';

interface ShuttleCanvasProps {
  readonly mode: ShuttleMode;
  readonly stageNumber: number;
  readonly gameState: ShuttleGameState;
  readonly isImmersive: boolean;
  readonly elapsedMs: number;
  readonly isMuted: boolean;
  readonly animEvent: ShuttleAnimEvent | null;
  readonly isDailyLoading: boolean;
  readonly onStartImmersive: () => void;
  readonly onExitImmersive: () => void;
  readonly onReset: () => void;
  readonly onToggleMute: () => void;
  readonly onDispatchVehicle: (vehicleId: string) => void;
}

interface GridGeometry {
  readonly gridX: number;
  readonly gridY: number;
  readonly gridW: number;
  readonly gridH: number;
  readonly cellSize: number;
  readonly rows: number;
  readonly cols: number;
}

interface VisualBayPlacement {
  readonly vehicle: StationVehicle;
  readonly bayIndex: number;
  readonly halfOffset: 0 | 1;
  readonly halfSpan: 1 | 2;
}

function formatTimer(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const m = String(Math.floor(totalSec / 60)).padStart(2, '0');
  const s = String(totalSec % 60).padStart(2, '0');
  return `${m}:${s}`;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function drawColorSymbol(
  ctx: CanvasRenderingContext2D,
  symbol: 'circle' | 'diamond' | 'triangle' | 'square',
  cx: number,
  cy: number,
  size: number,
  fill: string
) {
  ctx.save();
  ctx.fillStyle = fill;
  ctx.beginPath();
  if (symbol === 'circle') {
    ctx.arc(cx, cy, size * 0.48, 0, Math.PI * 2);
  } else if (symbol === 'diamond') {
    ctx.moveTo(cx, cy - size * 0.54);
    ctx.lineTo(cx + size * 0.54, cy);
    ctx.lineTo(cx, cy + size * 0.54);
    ctx.lineTo(cx - size * 0.54, cy);
    ctx.closePath();
  } else if (symbol === 'triangle') {
    ctx.moveTo(cx, cy - size * 0.52);
    ctx.lineTo(cx + size * 0.52, cy + size * 0.44);
    ctx.lineTo(cx - size * 0.52, cy + size * 0.44);
    ctx.closePath();
  } else {
    const half = size * 0.42;
    drawRoundedRect(ctx, cx - half, cy - half, half * 2, half * 2, size * 0.14);
  }
  ctx.fill();
  ctx.restore();
}

function drawChevronArrow(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  dir: Direction,
  size: number,
  color: string
) {
  ctx.save();
  ctx.translate(cx, cy);
  const angle =
    dir === 'N' ? -Math.PI / 2 : dir === 'S' ? Math.PI / 2 : dir === 'W' ? Math.PI : 0;
  ctx.rotate(angle);
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(2, size * 0.16);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Double chevron for clear one-way lane visibility
  for (const offset of [-size * 0.18, size * 0.18]) {
    ctx.beginPath();
    ctx.moveTo(offset - size * 0.16, -size * 0.28);
    ctx.lineTo(offset + size * 0.16, 0);
    ctx.lineTo(offset - size * 0.16, size * 0.28);
    ctx.stroke();
  }
  ctx.restore();
}

function computeBayPlacements(stationVehicles: readonly StationVehicle[]): VisualBayPlacement[] {
  const bayHalfUsed = [0, 0, 0, 0];
  const placements: VisualBayPlacement[] = [];

  // Full-bay (2 half-slots) pods first so micros neatly share remaining bays without fragmentation
  const fullPods = stationVehicles.filter((v) => v.halfSlots >= 2);
  const microPods = stationVehicles.filter((v) => v.halfSlots < 2);

  for (const v of fullPods) {
    let targetBay = bayHalfUsed.findIndex((used) => used === 0);
    if (targetBay === -1) targetBay = 3;
    bayHalfUsed[targetBay] = 2;
    placements.push({
      vehicle: v,
      bayIndex: targetBay,
      halfOffset: 0,
      halfSpan: 2,
    });
  }

  for (const v of microPods) {
    let targetBay = bayHalfUsed.findIndex((used) => used === 1);
    if (targetBay === -1) {
      targetBay = bayHalfUsed.findIndex((used) => used === 0);
    }
    if (targetBay === -1) targetBay = 3;
    const halfOffset: 0 | 1 = bayHalfUsed[targetBay] === 1 ? 1 : 0;
    bayHalfUsed[targetBay] = Math.min(2, bayHalfUsed[targetBay] + 1);
    placements.push({
      vehicle: v,
      bayIndex: targetBay,
      halfOffset,
      halfSpan: 1,
    });
  }

  return placements;
}

function getGateAccentColor(gateId?: string): string {
  if (gateId === 'g_2') return '#E11D48';
  if (gateId === 'g_3') return '#0D9488';
  return '#4F46E5';
}

export function ShuttleCanvas({
  mode,
  stageNumber,
  gameState,
  isImmersive,
  elapsedMs,
  isMuted,
  animEvent,
  isDailyLoading,
  onStartImmersive,
  onExitImmersive,
  onReset,
  onToggleMute,
  onDispatchVehicle,
}: ShuttleCanvasProps) {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const gridGeomRef = useRef<GridGeometry | null>(null);
  const canvasSizeRef = useRef<{ width: number; height: number }>({ width: 420, height: 320 });
  const hoveredVehicleIdRef = useRef<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const [rejectToast, setRejectToast] = useState<string | null>(null);

  const remainingHalfSlots = getRemainingHalfSlots(gameState);
  const remainingSlotsLabel = `${(remainingHalfSlots / 2).toFixed(1)} / 4.0`;
  const modeTitle =
    mode === 'daily'
      ? '오늘의 출근길'
      : mode === 'practice'
        ? `연습 ST.${stageNumber}`
        : `무한 ST.${stageNumber}`;

  // 몰입 모드 body/html 스크롤 잠금 (퇴장 및 언마운트 시 완전 해제)
  useEffect(() => {
    const root = document.documentElement;
    const body = document.body;
    if (isImmersive) {
      root.classList.add('shuttle-immersive-lock');
      body.classList.add('shuttle-immersive-lock');
    } else {
      root.classList.remove('shuttle-immersive-lock');
      body.classList.remove('shuttle-immersive-lock');
    }
    return () => {
      root.classList.remove('shuttle-immersive-lock');
      body.classList.remove('shuttle-immersive-lock');
    };
  }, [isImmersive]);

  // 거부 토스트 알림
  useEffect(() => {
    if (!animEvent || animEvent.type !== 'reject') return;
    const msg =
      animEvent.reason === 'SLOT_INSUFFICIENT'
        ? '정류장 슬롯이 부족합니다! 다른 색상을 비워주세요'
        : '출차 경로가 막혀 있습니다! 앞 차량이나 게이트를 먼저 열어주세요';
    setRejectToast(msg);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setRejectToast(null);
      toastTimerRef.current = null;
    }, 1800);
  }, [animEvent]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  // ESC 키로 몰입 모드 복귀 지원
  useEffect(() => {
    if (!isImmersive) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onExitImmersive();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isImmersive, onExitImmersive]);

  // ResizeObserver로 CSS 픽셀 크기 추적
  useEffect(() => {
    const wrapper = wrapperRef.current;
    if (!wrapper) return;

    const updateSize = () => {
      const rect = wrapper.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        canvasSizeRef.current = {
          width: Math.floor(rect.width),
          height: Math.floor(rect.height),
        };
      }
    };

    updateSize();
    const ro = new ResizeObserver(() => updateSize());
    ro.observe(wrapper);
    window.addEventListener('resize', updateSize);

    return () => {
      ro.disconnect();
      window.removeEventListener('resize', updateSize);
    };
  }, [isImmersive]);

  const drawScene = useCallback(
    (now: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const cssW = canvas.clientWidth || canvasSizeRef.current.width;
      const cssH = canvas.clientHeight || canvasSizeRef.current.height;
      if (cssW <= 0 || cssH <= 0) return;
      canvasSizeRef.current = { width: cssW, height: cssH };

      const dpr = Math.min(2.5, window.devicePixelRatio || 1);
      const targetW = Math.round(cssW * dpr);
      const targetH = Math.round(cssH * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // 1. 전체 웜 베이지 캔버스 배경 (#FAF8F5)
      ctx.fillStyle = '#FAF8F5';
      ctx.fillRect(0, 0, cssW, cssH);

      const padX = Math.max(8, Math.min(18, Math.floor(cssW * 0.025)));
      const padY = Math.max(6, Math.min(14, Math.floor(cssH * 0.018)));
      const contentW = cssW - padX * 2;
      const contentX = padX;

      const queueH = Math.max(48, Math.min(76, Math.floor(cssH * 0.15)));
      const bayH = Math.max(54, Math.min(84, Math.floor(cssH * 0.17)));
      const gapY = Math.max(6, Math.min(12, Math.floor(cssH * 0.018)));

      const queueY = padY;
      const bayY = queueY + queueH + gapY;
      const plazaAreaY = bayY + bayH + gapY;
      const plazaAreaH = Math.max(120, cssH - plazaAreaY - padY);

      // -----------------------------------------------------------
      // ZONE 1: 상단 승객 대기열 (Top Passenger Queue)
      // -----------------------------------------------------------
      drawRoundedRect(ctx, contentX, queueY, contentW, queueH, 14);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.strokeStyle = '#EBE6DD';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = '#7A756D';
      ctx.font = `800 ${Math.max(9, Math.min(11, Math.floor(queueH * 0.17)))}px sans-serif`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(`탑승 대기열 (${gameState.queue.length}명)`, contentX + 12, queueY + 13);

      // 대기열 타일 그리기 (우측 -> 좌측 순서로 queue[0]가 가장 왼쪽 게이트에 위치)
      const pSlotSize = Math.max(22, Math.min(34, Math.floor(queueH * 0.5)));
      const pGap = 6;
      const pStartX = contentX + 14;
      const pCenterY = queueY + queueH * 0.62;
      const maxVisiblePassengers = Math.max(
        4,
        Math.floor((contentW - 56) / (pSlotSize + pGap))
      );

      if (gameState.queue.length === 0) {
        ctx.fillStyle = '#059669';
        ctx.font = '800 12px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('모든 승객 탑승 완료! 출차 작전 성공', contentX + contentW / 2, pCenterY);
      } else {
        const visibleCount = Math.min(gameState.queue.length, maxVisiblePassengers);
        for (let i = 0; i < visibleCount; i += 1) {
          const p = gameState.queue[i];
          const px = pStartX + i * (pSlotSize + pGap);
          const py = pCenterY - pSlotSize / 2;
          const isFront = i === 0;
          const isHiddenMystery = p.isMystery && !p.revealed;

          if (isFront) {
            ctx.save();
            drawRoundedRect(ctx, px - 3, py - 3, pSlotSize + 6, pSlotSize + 6, 10);
            ctx.strokeStyle = '#4F46E5';
            ctx.lineWidth = 2;
            ctx.stroke();
            ctx.restore();
          }

          drawRoundedRect(ctx, px, py, pSlotSize, pSlotSize, 8);
          if (isHiddenMystery) {
            ctx.fillStyle = '#EAE4D8';
            ctx.fill();
            ctx.strokeStyle = '#C7BFB0';
            ctx.lineWidth = 1.5;
            ctx.stroke();

            ctx.fillStyle = '#5C564E';
            ctx.font = `900 ${Math.floor(pSlotSize * 0.56)}px sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('?', px + pSlotSize / 2, py + pSlotSize / 2 + 1);
          } else {
            const token = COLOR_TOKENS[p.color];
            ctx.fillStyle = token.body;
            ctx.fill();
            ctx.strokeStyle = token.stroke;
            ctx.lineWidth = 1.5;
            ctx.stroke();
            drawColorSymbol(
              ctx,
              token.symbol,
              px + pSlotSize / 2,
              py + pSlotSize / 2,
              pSlotSize * 0.52,
              '#FFFFFF'
            );
          }
        }

        const extraCount = gameState.queue.length - visibleCount;
        if (extraCount > 0) {
          const badgeX = pStartX + visibleCount * (pSlotSize + pGap);
          ctx.fillStyle = '#F7F4EE';
          drawRoundedRect(ctx, badgeX, pCenterY - 11, 34, 22, 8);
          ctx.fill();
          ctx.strokeStyle = '#E5DDD0';
          ctx.lineWidth = 1;
          ctx.stroke();
          ctx.fillStyle = '#7A756D';
          ctx.font = '800 10px monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(`+${extraCount}`, badgeX + 17, pCenterY);
        }
      }

      // -----------------------------------------------------------
      // ZONE 2: 중단 4-베이 정류장 도크 (4.0 슬롯 = 8 반슬롯)
      // -----------------------------------------------------------
      drawRoundedRect(ctx, contentX, bayY, contentW, bayH, 14);
      ctx.fillStyle = '#F7F4EE';
      ctx.fill();
      ctx.strokeStyle = '#E5DDD0';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = '#7A756D';
      ctx.font = `800 ${Math.max(9, Math.min(11, Math.floor(bayH * 0.16)))}px sans-serif`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(
        `정류장 도크 · 잔여 ${(remainingHalfSlots / 2).toFixed(1)} / 4.0 슬롯`,
        contentX + 12,
        bayY + 13
      );

      const bayInnerPad = 10;
      const bayGap = 8;
      const baysTop = bayY + 23;
      const baysHeight = Math.max(28, bayH - 30);
      const bayWidth = (contentW - bayInnerPad * 2 - bayGap * 3) / 4;

      for (let b = 0; b < 4; b += 1) {
        const bx = contentX + bayInnerPad + b * (bayWidth + bayGap);
        drawRoundedRect(ctx, bx, baysTop, bayWidth, baysHeight, 10);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
        ctx.strokeStyle = '#DED7C9';
        ctx.lineWidth = 1.25;
        ctx.stroke();

        // 중앙 0.5 반슬롯 점선 구분선
        ctx.save();
        ctx.setLineDash([3, 3]);
        ctx.strokeStyle = '#EAE4D8';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(bx + bayWidth / 2, baysTop + 4);
        ctx.lineTo(bx + bayWidth / 2, baysTop + baysHeight - 4);
        ctx.stroke();
        ctx.restore();
      }

      const bayPlacements = computeBayPlacements(gameState.stationVehicles);
      const recentBoardVehicleIds = new Set(
        animEvent?.type === 'dispatch' && now - animEvent.timestamp < 420
          ? animEvent.boardingEvents.map((e) => e.vehicleId)
          : []
      );

      for (const item of bayPlacements) {
        const v = item.vehicle;
        const token = COLOR_TOKENS[v.color];
        const bx = contentX + bayInnerPad + item.bayIndex * (bayWidth + bayGap);
        const podPad = 3;
        const px =
          item.halfSpan === 2
            ? bx + podPad
            : bx + (item.halfOffset === 0 ? podPad : bayWidth / 2 + 1.5);
        const pw =
          item.halfSpan === 2 ? bayWidth - podPad * 2 : bayWidth / 2 - podPad - 1.5;
        const py = baysTop + podPad;
        const ph = baysHeight - podPad * 2;

        const isPulsing = recentBoardVehicleIds.has(v.id);
        drawRoundedRect(ctx, px, py, pw, ph, 8);
        ctx.fillStyle = isPulsing ? token.light : '#FFFFFF';
        ctx.fill();
        ctx.strokeStyle = token.body;
        ctx.lineWidth = isPulsing ? 2.5 : 1.75;
        ctx.stroke();

        // 상단 컬러 헤더 바
        const headerH = Math.max(12, Math.floor(ph * 0.44));
        drawRoundedRect(ctx, px + 2, py + 2, pw - 4, headerH, 6);
        ctx.fillStyle = token.body;
        ctx.fill();

        // 기호 + 탑승 카운트
        drawColorSymbol(
          ctx,
          token.symbol,
          px + pw / 2,
          py + 2 + headerH / 2,
          Math.min(12, headerH * 0.72),
          '#FFFFFF'
        );

        ctx.fillStyle = '#2D2A26';
        ctx.font = `900 ${Math.max(9, Math.min(11, Math.floor(ph * 0.25)))}px monospace`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`${v.boarded}/${v.capacity}`, px + pw / 2, py + ph - Math.max(8, ph * 0.23));
      }

      // -----------------------------------------------------------
      // ZONE 3: 하단 출차 광장 (5x5 / 6x6 Dispatch Plaza Grid)
      // -----------------------------------------------------------
      const rows = gameState.rows;
      const cols = gameState.cols;
      const plazaMaxW = contentW - 12;
      const plazaMaxH = plazaAreaH - 10;
      const cellSize = Math.max(24, Math.floor(Math.min(plazaMaxW / cols, plazaMaxH / rows)));
      const gridW = cellSize * cols;
      const gridH = cellSize * rows;
      const gridX = Math.floor(contentX + (contentW - gridW) / 2);
      const gridY = Math.floor(plazaAreaY + (plazaAreaH - gridH) / 2);

      const prevGeom = gridGeomRef.current;
      if (
        !prevGeom ||
        prevGeom.gridX !== gridX ||
        prevGeom.gridY !== gridY ||
        prevGeom.cellSize !== cellSize ||
        prevGeom.rows !== rows ||
        prevGeom.cols !== cols
      ) {
        gridGeomRef.current = { gridX, gridY, gridW, gridH, cellSize, rows, cols };
        canvas.dataset.gridGeom = JSON.stringify(gridGeomRef.current);
      }

      // 광장 외곽 도로 테두리
      drawRoundedRect(ctx, gridX - 6, gridY - 6, gridW + 12, gridH + 12, 16);
      ctx.fillStyle = '#EFEAE1';
      ctx.fill();
      ctx.strokeStyle = '#D9D1C3';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      const openGatesSet = new Set(gameState.openGates);
      const newlyOpenedGates = new Set(
        animEvent?.type === 'dispatch' && now - animEvent.timestamp < 550
          ? animEvent.activatedGates
          : []
      );

      // 격자 타일 렌더링
      for (let r = 0; r < rows; r += 1) {
        for (let c = 0; c < cols; c += 1) {
          const tile = gameState.grid[r][c];
          const cx = gridX + c * cellSize;
          const cy = gridY + r * cellSize;
          const inset = 1.5;

          drawRoundedRect(ctx, cx + inset, cy + inset, cellSize - inset * 2, cellSize - inset * 2, 7);
          ctx.fillStyle = '#EAE4D8';
          ctx.fill();
          ctx.strokeStyle = '#DFD8CA';
          ctx.lineWidth = 1;
          ctx.stroke();

          if (tile.type === 'obstacle') {
            // 건축 플랜터/기둥 (웜 베이지 + 올리브)
            drawRoundedRect(ctx, cx + 4, cy + 4, cellSize - 8, cellSize - 8, 8);
            ctx.fillStyle = '#D6CFC2';
            ctx.fill();
            ctx.strokeStyle = '#B8AFA0';
            ctx.lineWidth = 1.25;
            ctx.stroke();

            ctx.beginPath();
            ctx.arc(cx + cellSize / 2, cy + cellSize / 2, cellSize * 0.24, 0, Math.PI * 2);
            ctx.fillStyle = '#6B8E5B';
            ctx.fill();
            ctx.strokeStyle = '#4E6B41';
            ctx.lineWidth = 1.2;
            ctx.stroke();
          } else if (tile.type === 'one_way' && tile.arrowDir) {
            drawRoundedRect(ctx, cx + 2, cy + 2, cellSize - 4, cellSize - 4, 7);
            ctx.fillStyle = '#E2ECEE';
            ctx.fill();
            ctx.strokeStyle = '#B5CFD4';
            ctx.lineWidth = 1;
            ctx.stroke();
            drawChevronArrow(
              ctx,
              cx + cellSize / 2,
              cy + cellSize / 2,
              tile.arrowDir,
              cellSize * 0.44,
              '#0E7490'
            );
          } else if (tile.type === 'button') {
            const accent = getGateAccentColor(tile.gateId);
            const isPressed = Boolean(tile.gateId && openGatesSet.has(tile.gateId));
            ctx.beginPath();
            ctx.arc(cx + cellSize / 2, cy + cellSize / 2, cellSize * 0.3, 0, Math.PI * 2);
            ctx.fillStyle = isPressed ? '#D1FAE5' : '#FFFFFF';
            ctx.fill();
            ctx.strokeStyle = isPressed ? '#059669' : accent;
            ctx.lineWidth = 2;
            ctx.stroke();

            ctx.beginPath();
            ctx.arc(cx + cellSize / 2, cy + cellSize / 2, cellSize * 0.14, 0, Math.PI * 2);
            ctx.fillStyle = isPressed ? '#059669' : accent;
            ctx.fill();
          } else if (tile.type === 'gate') {
            const isOpen = Boolean(tile.gateId && openGatesSet.has(tile.gateId));
            const isFresh = Boolean(tile.gateId && newlyOpenedGates.has(tile.gateId));
            const accent = getGateAccentColor(tile.gateId);

            if (!isOpen) {
              drawRoundedRect(ctx, cx + 3, cy + 3, cellSize - 6, cellSize - 6, 7);
              ctx.fillStyle = '#FEF3C7';
              ctx.fill();
              ctx.strokeStyle = accent;
              ctx.lineWidth = 1.8;
              ctx.stroke();

              // 차단기 바
              ctx.save();
              ctx.strokeStyle = accent;
              ctx.lineWidth = Math.max(3, cellSize * 0.11);
              ctx.lineCap = 'round';
              ctx.beginPath();
              ctx.moveTo(cx + 8, cy + cellSize / 2);
              ctx.lineTo(cx + cellSize - 8, cy + cellSize / 2);
              ctx.stroke();
              ctx.restore();
            } else {
              drawRoundedRect(ctx, cx + 3, cy + 3, cellSize - 6, cellSize - 6, 7);
              ctx.fillStyle = isFresh ? '#A7F3D0' : '#ECFDF5';
              ctx.fill();
              ctx.strokeStyle = '#10B981';
              ctx.lineWidth = 1.25;
              ctx.stroke();

              // 열린 차단기 표시 (상단으로 접힘)
              ctx.strokeStyle = '#059669';
              ctx.lineWidth = Math.max(2.5, cellSize * 0.08);
              ctx.lineCap = 'round';
              ctx.beginPath();
              ctx.moveTo(cx + 8, cy + 8);
              ctx.lineTo(cx + cellSize - 8, cy + 8);
              ctx.stroke();
            }
          }
        }
      }

      // 출차 경로 가이드 & 차량 렌더링
      const renderVehicle = (
        v: GridVehicle,
        offsetX: number,
        offsetY: number,
        alpha = 1
      ) => {
        const token = COLOR_TOKENS[v.color];
        const isHovered = hoveredVehicleIdRef.current === v.id;
        const canExtract =
          gameState.status === 'playing' &&
          v.halfSlots <= remainingHalfSlots &&
          findExitPath(gameState, v.id) !== null;

        ctx.save();
        ctx.globalAlpha = alpha;

        if (v.type === 'limousine') {
          const { rear, front } = getLimousineFrontRear(v);
          const dir: Direction = v.dir ?? 'E';
          const minR = Math.min(rear.row, front.row);
          const maxR = Math.max(rear.row, front.row);
          const minC = Math.min(rear.col, front.col);
          const maxC = Math.max(rear.col, front.col);

          const pad = Math.max(3, cellSize * 0.09);
          const vx = gridX + minC * cellSize + pad + offsetX;
          const vy = gridY + minR * cellSize + pad + offsetY;
          const vw = (maxC - minC + 1) * cellSize - pad * 2;
          const vh = (maxR - minR + 1) * cellSize - pad * 2;

          // 그림자
          drawRoundedRect(ctx, vx + 1, vy + 2.5, vw, vh, 11);
          ctx.fillStyle = 'rgba(45, 42, 38, 0.14)';
          ctx.fill();

          // 리무진 차체
          drawRoundedRect(ctx, vx, vy, vw, vh, 11);
          ctx.fillStyle = token.body;
          ctx.fill();
          ctx.strokeStyle = isHovered && canExtract ? '#FFFFFF' : token.stroke;
          ctx.lineWidth = isHovered && canExtract ? 2.5 : 1.75;
          ctx.stroke();

          // 리무진 전면 윈드실드 (방향 표시)
          const fcx = gridX + front.col * cellSize + cellSize / 2 + offsetX;
          const fcy = gridY + front.row * cellSize + cellSize / 2 + offsetY;
          const wsThick = Math.max(6, cellSize * 0.22);
          const wsSpan = cellSize * 0.56;
          ctx.fillStyle = token.light;
          if (dir === 'E') {
            drawRoundedRect(ctx, vx + vw - wsThick - 4, fcy - wsSpan / 2, wsThick, wsSpan, 4);
          } else if (dir === 'W') {
            drawRoundedRect(ctx, vx + 4, fcy - wsSpan / 2, wsThick, wsSpan, 4);
          } else if (dir === 'S') {
            drawRoundedRect(ctx, fcx - wsSpan / 2, vy + vh - wsThick - 4, wsSpan, wsThick, 4);
          } else {
            drawRoundedRect(ctx, fcx - wsSpan / 2, vy + 4, wsSpan, wsThick, 4);
          }
          ctx.fill();

          // 후면부 심볼 + 정원 8 배지
          const rcx = gridX + rear.col * cellSize + cellSize / 2 + offsetX;
          const rcy = gridY + rear.row * cellSize + cellSize / 2 + offsetY;
          drawColorSymbol(ctx, token.symbol, rcx, rcy, cellSize * 0.36, '#FFFFFF');

          // 중앙 정원 8 표시
          const midX = vx + vw / 2;
          const midY = vy + vh / 2;
          ctx.fillStyle = 'rgba(255,255,255,0.92)';
          drawRoundedRect(ctx, midX - 9, midY - 8, 18, 16, 5);
          ctx.fill();
          ctx.fillStyle = token.stroke;
          ctx.font = '900 10px monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('8', midX, midY + 0.5);
        } else {
          // 1x1 standard or micro
          const isMicro = v.type === 'micro';
          const pad = isMicro ? Math.max(5, cellSize * 0.18) : Math.max(3, cellSize * 0.1);
          const vx = gridX + v.col * cellSize + pad + offsetX;
          const vy = gridY + v.row * cellSize + pad + offsetY;
          const vw = cellSize - pad * 2;
          const vh = cellSize - pad * 2;
          const radius = isMicro ? Math.min(14, vw * 0.42) : 9;

          drawRoundedRect(ctx, vx + 1, vy + 2, vw, vh, radius);
          ctx.fillStyle = 'rgba(45, 42, 38, 0.14)';
          ctx.fill();

          drawRoundedRect(ctx, vx, vy, vw, vh, radius);
          ctx.fillStyle = token.body;
          ctx.fill();
          ctx.strokeStyle = isHovered && canExtract ? '#FFFFFF' : token.stroke;
          ctx.lineWidth = isHovered && canExtract ? 2.5 : 1.6;
          ctx.stroke();

          // 지붕 하이라이트
          drawRoundedRect(ctx, vx + 3, vy + 3, vw - 6, Math.max(4, vh * 0.2), 4);
          ctx.fillStyle = token.light;
          ctx.fill();

          // 기호
          drawColorSymbol(
            ctx,
            token.symbol,
            vx + vw / 2,
            vy + vh * 0.56,
            Math.min(vw, vh) * 0.42,
            '#FFFFFF'
          );

          // 정원 배지 (4 or 2)
          ctx.fillStyle = 'rgba(255,255,255,0.95)';
          drawRoundedRect(ctx, vx + vw - 13, vy + vh - 12, 12, 11, 4);
          ctx.fill();
          ctx.fillStyle = token.stroke;
          ctx.font = '900 8px monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(String(v.capacity), vx + vw - 7, vy + vh - 6);
        }

        // 출차 가능 포드 미세 인디케이터 점
        if (canExtract) {
          const dotX = gridX + v.col * cellSize + 7 + offsetX;
          const dotY = gridY + v.row * cellSize + 7 + offsetY;
          ctx.beginPath();
          ctx.arc(dotX, dotY, 3, 0, Math.PI * 2);
          ctx.fillStyle = '#ECFDF5';
          ctx.fill();
          ctx.strokeStyle = '#059669';
          ctx.lineWidth = 1;
          ctx.stroke();
        }

        ctx.restore();
      };

      // 진동(거부) 애니메이션 계산
      let shakeVehicleId: string | null = null;
      let shakeOffsetX = 0;
      if (animEvent?.type === 'reject') {
        const dt = now - animEvent.timestamp;
        if (dt < 280) {
          shakeVehicleId = animEvent.vehicleId;
          shakeOffsetX = Math.sin(dt * 0.06) * 4 * (1 - dt / 280);
        }
      }

      for (let i = 0; i < gameState.vehiclesOnGrid.length; i += 1) {
        const v = gameState.vehiclesOnGrid[i];
        const ox = v.id === shakeVehicleId ? shakeOffsetX : 0;
        renderVehicle(v, ox, 0, 1);
      }

      // 출차 슬라이드 고스트 애니메이션
      if (animEvent?.type === 'dispatch' && animEvent.exitPath.length > 0) {
        const dt = now - animEvent.timestamp;
        const duration = 220;
        if (dt >= 0 && dt < duration) {
          const progress = dt / duration;
          const path: readonly GridCoord[] = animEvent.exitPath;
          const maxIdx = path.length - 1;
          const floatIdx = progress * maxIdx;
          const idxA = Math.floor(floatIdx);
          const idxB = Math.min(maxIdx, idxA + 1);
          const frac = floatIdx - idxA;
          const curRow = path[idxA].row + (path[idxB].row - path[idxA].row) * frac;
          const curCol = path[idxA].col + (path[idxB].col - path[idxA].col) * frac;

          const startRef =
            animEvent.vehicle.type === 'limousine'
              ? getLimousineFrontRear(animEvent.vehicle).front
              : { row: animEvent.vehicle.row, col: animEvent.vehicle.col };
          const deltaX = (curCol - startRef.col) * cellSize;
          const deltaY = (curRow - startRef.row) * cellSize;
          renderVehicle(animEvent.vehicle, deltaX, deltaY, Math.max(0.15, 1 - progress * 0.85));
        }
      }
    },
    [animEvent, gameState, remainingHalfSlots]
  );

  // requestAnimationFrame 렌더 루프 (언마운트 시 확실히 cancelAnimationFrame)
  useEffect(() => {
    let rafId = 0;
    const renderFrame = (now: number) => {
      drawScene(now);
      rafId = window.requestAnimationFrame(renderFrame);
    };
    rafId = window.requestAnimationFrame(renderFrame);
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [drawScene]);

  const hitTestVehicleAt = useCallback(
    (clientX: number, clientY: number): GridVehicle | null => {
      const canvas = canvasRef.current;
      const geom = gridGeomRef.current;
      if (!canvas || !geom) return null;

      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;

      // CSS 좌표로 정확히 정규화
      const x = ((clientX - rect.left) / rect.width) * canvasSizeRef.current.width;
      const y = ((clientY - rect.top) / rect.height) * canvasSizeRef.current.height;

      const col = Math.floor((x - geom.gridX) / geom.cellSize);
      const row = Math.floor((y - geom.gridY) / geom.cellSize);

      if (row < 0 || row >= geom.rows || col < 0 || col >= geom.cols) {
        return null;
      }

      for (let i = 0; i < gameState.vehiclesOnGrid.length; i += 1) {
        const v = gameState.vehiclesOnGrid[i];
        if (v.type === 'limousine') {
          const { rear, front } = getLimousineFrontRear(v);
          if (
            (rear.row === row && rear.col === col) ||
            (front.row === row && front.col === col)
          ) {
            return v;
          }
        } else if (v.row === row && v.col === col) {
          return v;
        }
      }
      return null;
    },
    [gameState.vehiclesOnGrid]
  );

  const handleCanvasClick = useCallback(
    (e: MouseEvent<HTMLCanvasElement>) => {
      if (!isImmersive) {
        onStartImmersive();
        return;
      }
      const hit = hitTestVehicleAt(e.clientX, e.clientY);
      if (hit) {
        onDispatchVehicle(hit.id);
      }
    },
    [hitTestVehicleAt, isImmersive, onDispatchVehicle, onStartImmersive]
  );

  const handleCanvasMouseMove = useCallback(
    (e: MouseEvent<HTMLCanvasElement>) => {
      const hit = hitTestVehicleAt(e.clientX, e.clientY);
      hoveredVehicleIdRef.current = hit ? hit.id : null;
    },
    [hitTestVehicleAt]
  );

  return (
    <div
      data-shuttle-stage="true"
      data-immersive={isImmersive ? 'true' : 'false'}
      className={
        isImmersive
          ? 'fixed inset-0 z-40 w-screen h-[100dvh] bg-[#FAF8F5] text-[#2D2A26] flex flex-col overflow-hidden touch-none select-none'
          : 'w-full flex flex-col space-y-2 select-none'
      }
    >
      {/* 로비 상태 요약 바 (680px 컴팩트 1화면 Budget 준수) */}
      {!isImmersive && (
        <div className="w-full grid grid-cols-3 gap-1.5 shrink-0">
          <div className="bg-white rounded-xl px-2.5 py-1.5 border border-[#EBE6DD] shadow-2xs flex items-center justify-between">
            <span className="text-[10px] font-extrabold text-[#7A756D]">모드</span>
            <span className="font-mono text-[11px] font-black text-indigo-700 truncate">
              {modeTitle}
            </span>
          </div>
          <div className="bg-white rounded-xl px-2.5 py-1.5 border border-[#EBE6DD] shadow-2xs flex items-center justify-between">
            <span className="text-[10px] font-extrabold text-[#7A756D]">잔여 슬롯</span>
            <span
              data-testid="lobby-remaining-slots"
              className="font-mono text-[11px] font-black text-cyan-700"
            >
              {remainingSlotsLabel}
            </span>
          </div>
          <div className="bg-white rounded-xl px-2.5 py-1.5 border border-[#EBE6DD] shadow-2xs flex items-center justify-between">
            <span className="text-[10px] font-extrabold text-[#7A756D]">대기 승객</span>
            <span
              data-testid="lobby-queue-count"
              className="font-mono text-[11px] font-black text-emerald-700"
            >
              {gameState.queue.length}명
            </span>
          </div>
        </div>
      )}

      {/* 몰입형 전체화면 플레이 상단 미니 웜베이지 HUD */}
      {isImmersive && (
        <div className="w-full bg-white/95 border-b border-[#EBE6DD] px-2.5 sm:px-4 py-2 safe-top-inset shrink-0 shadow-2xs">
          <div className="max-w-3xl mx-auto flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0 flex-wrap">
              <span className="px-2 py-0.5 rounded-lg bg-[#F7F4EE] border border-[#E5DDD0] text-[11px] font-black text-[#2D2A26] shrink-0">
                {modeTitle}
              </span>

              <div className="flex items-center gap-1 px-2 py-0.5 rounded-lg bg-cyan-50 border border-cyan-200 text-cyan-900 text-[11px] font-black shrink-0">
                <span className="text-[10px] text-cyan-700">슬롯</span>
                <span data-testid="remaining-slots" className="font-mono">
                  {remainingSlotsLabel}
                </span>
              </div>

              <div className="flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900 text-[11px] font-black shrink-0">
                <span className="text-[10px] text-emerald-700">승객</span>
                <span data-testid="queue-count" className="font-mono">
                  {gameState.queue.length}
                </span>
              </div>

              <div className="flex items-center gap-1 text-[11px] font-mono font-bold text-[#7A756D] shrink-0">
                <Timer className="w-3.5 h-3.5 text-indigo-600" />
                <span>{formatTimer(elapsedMs)}</span>
              </div>

              <div className="text-[11px] font-mono font-bold text-[#7A756D] shrink-0">
                이동 <span data-testid="moves-count" className="text-[#2D2A26] font-black">{gameState.movesCount}</span>
              </div>

              <span data-testid="game-status" className="sr-only">
                {gameState.status}
              </span>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={onToggleMute}
                aria-label={isMuted ? '효과음 켜기' : '효과음 끄기'}
                className="w-8 h-8 rounded-xl bg-[#F7F4EE] hover:bg-[#EFEAE1] border border-[#E5DDD0] flex items-center justify-center text-[#2D2A26] cursor-pointer"
              >
                {isMuted ? (
                  <VolumeX className="w-4 h-4 text-rose-600" />
                ) : (
                  <Volume2 className="w-4 h-4 text-emerald-700" />
                )}
              </button>
              <button
                type="button"
                data-testid="reset-btn"
                onClick={onReset}
                aria-label="현재 스테이지 초기화"
                title="다시 풀기"
                className="w-8 h-8 rounded-xl bg-[#F7F4EE] hover:bg-[#EFEAE1] border border-[#E5DDD0] flex items-center justify-center text-[#2D2A26] cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
              <button
                type="button"
                data-testid="exit-immersive-btn"
                onClick={onExitImmersive}
                aria-label="로비로 돌아가기"
                title="로비로 돌아가기 (ESC)"
                className="h-8 px-2.5 rounded-xl bg-[#EFEAE1] hover:bg-[#E5DDD0] border border-[#D9D1C3] flex items-center gap-1 text-[11px] font-black text-[#2D2A26] cursor-pointer"
              >
                <Minimize2 className="w-3.5 h-3.5" />
                <span>로비</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 거부 토스트 배지 */}
      {isImmersive && rejectToast && (
        <div className="fixed top-14 inset-x-0 z-50 flex justify-center px-3 pointer-events-none animate-gesture-pop">
          <div className="bg-amber-50 border border-amber-300 text-amber-950 px-3 py-1.5 rounded-full text-xs font-black shadow-md flex items-center gap-1.5">
            <AlertCircle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
            <span>{rejectToast}</span>
          </div>
        </div>
      )}

      {/* HTML5 Canvas 컨테이너 */}
      <div
        ref={wrapperRef}
        className={
          isImmersive
            ? 'flex-1 min-h-0 w-full max-w-3xl mx-auto p-1.5 sm:p-3 relative'
            : 'relative w-full h-[270px] sm:h-[310px] md:h-[390px] bg-[#FAF8F5] rounded-2xl border-2 border-[#EBE6DD] shadow-sm overflow-clip'
        }
      >
        <canvas
          ref={canvasRef}
          data-testid="shuttle-canvas"
          onClick={handleCanvasClick}
          onMouseMove={handleCanvasMouseMove}
          className="w-full h-full block cursor-pointer touch-none"
        />

        {/* 일일 챌린지 로딩 인디케이터 */}
        {isDailyLoading && (
          <div className="absolute inset-0 bg-[#FAF8F5]/90 flex flex-col items-center justify-center gap-2 text-xs font-black text-[#2D2A26]">
            <div className="w-6 h-6 rounded-full border-2 border-indigo-600 border-t-transparent animate-spin" />
            <span>오늘의 출근길 퍼즐 불러오는 중...</span>
          </div>
        )}

        {/* 로비 미리보기 우하단 전체화면 표시 배지 */}
        {!isImmersive && (
          <button
            type="button"
            onClick={onStartImmersive}
            aria-label="전체화면 배차 시작"
            className="absolute bottom-2.5 right-2.5 px-2.5 py-1 rounded-xl bg-white/95 hover:bg-white border border-[#EBE6DD] shadow-xs text-[11px] font-black text-[#2D2A26] flex items-center gap-1 cursor-pointer transition-transform active:scale-95"
          >
            <Maximize2 className="w-3 h-3 text-indigo-600" />
            <span>전체화면 플레이</span>
          </button>
        )}
      </div>

      {/* 로비 핵심 CTA 버튼 (680px 내 100% 노출) */}
      {!isImmersive && (
        <button
          type="button"
          data-screenshot-click="action"
          data-testid="start-game-btn"
          onClick={onStartImmersive}
          className="w-full h-11 rounded-2xl bg-gradient-to-r from-cyan-700 via-indigo-600 to-violet-600 hover:brightness-105 text-white font-black text-sm shadow-sm flex items-center justify-center gap-2 transition-all active:scale-[0.99] cursor-pointer shrink-0"
        >
          <Play className="w-4 h-4 fill-current" />
          <span>출차 작전 시작</span>
        </button>
      )}
    </div>
  );
}
