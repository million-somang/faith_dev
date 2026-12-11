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
  type GridVehicle,
  type ShuttleGameState,
  type ShuttleMode,
  type StationVehicle,
} from '../engine/types.js';
import { findExitPath, getLimousineFrontRear, getRemainingHalfSlots } from '../engine/simulator.js';
import type { ShuttleAnimEvent } from '../hooks/useShuttleGame';
import {
  getPassengerAssetKey,
  getShuttleAsset,
  getVehicleAssetKey,
  preloadShuttleAssets,
} from '../utils/shuttleAssets';
import {
  ShuttleEffectsManager,
  easeInOutCubic,
  easeInQuad,
  easeOutBack,
  easeOutCubic,
} from '../utils/shuttleEffects';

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

interface LayoutMetrics {
  readonly contentX: number;
  readonly contentW: number;
  readonly queueY: number;
  readonly queueH: number;
  readonly pSlotSize: number;
  readonly pGap: number;
  readonly pStartX: number;
  readonly pCenterY: number;
  readonly bayY: number;
  readonly bayH: number;
  readonly bayInnerPad: number;
  readonly bayGap: number;
  readonly baysTop: number;
  readonly baysHeight: number;
  readonly bayWidth: number;
  readonly plazaAreaY: number;
  readonly plazaAreaH: number;
}

function computeLayoutMetrics(cssW: number, cssH: number): LayoutMetrics {
  const padX = Math.max(8, Math.min(18, Math.floor(cssW * 0.025)));
  const padY = Math.max(6, Math.min(14, Math.floor(cssH * 0.018)));
  const contentW = cssW - padX * 2;
  const contentX = padX;

  const queueH = Math.max(52, Math.min(80, Math.floor(cssH * 0.155)));
  const bayH = Math.max(58, Math.min(90, Math.floor(cssH * 0.175)));
  const gapY = Math.max(6, Math.min(12, Math.floor(cssH * 0.018)));

  const queueY = padY;
  const bayY = queueY + queueH + gapY;
  const plazaAreaY = bayY + bayH + gapY;
  const plazaAreaH = Math.max(120, cssH - plazaAreaY - padY);

  const pSlotSize = Math.max(24, Math.min(38, Math.floor(queueH * 0.56)));
  const pGap = 6;
  const pStartX = contentX + 14;
  const pCenterY = queueY + queueH * 0.62;

  const bayInnerPad = 10;
  const bayGap = 8;
  const baysTop = bayY + 23;
  const baysHeight = Math.max(30, bayH - 30);
  const bayWidth = (contentW - bayInnerPad * 2 - bayGap * 3) / 4;

  return {
    contentX,
    contentW,
    queueY,
    queueH,
    pSlotSize,
    pGap,
    pStartX,
    pCenterY,
    bayY,
    bayH,
    bayInnerPad,
    bayGap,
    baysTop,
    baysHeight,
    bayWidth,
    plazaAreaY,
    plazaAreaH,
  };
}

function getBaySlotRect(
  metrics: LayoutMetrics,
  bayIndex: number,
  halfOffset: 0 | 1,
  halfSpan: 1 | 2
) {
  const bx = metrics.contentX + metrics.bayInnerPad + bayIndex * (metrics.bayWidth + metrics.bayGap);
  const podPad = 3;
  const px =
    halfSpan === 2
      ? bx + podPad
      : bx + (halfOffset === 0 ? podPad : metrics.bayWidth / 2 + 1.5);
  const pw =
    halfSpan === 2 ? metrics.bayWidth - podPad * 2 : metrics.bayWidth / 2 - podPad - 1.5;
  const py = metrics.baysTop + podPad;
  const ph = metrics.baysHeight - podPad * 2;
  return { px, py, pw, ph, cx: px + pw / 2, cy: py + ph / 2 };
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

function drawFlowingChevrons(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  dir: Direction,
  size: number,
  color: string,
  nowMs: number
) {
  ctx.save();
  ctx.translate(cx, cy);
  const angle =
    dir === 'N' ? -Math.PI / 2 : dir === 'S' ? Math.PI / 2 : dir === 'W' ? Math.PI : 0;
  ctx.rotate(angle);
  ctx.lineWidth = Math.max(2, size * 0.15);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const phase = ((nowMs * 0.004) % 1 + 1) % 1;
  const offsets = [-size * 0.24, 0, size * 0.24];
  offsets.forEach((baseOffset, idx) => {
    const dist = Math.abs(((phase - idx / 3 + 1.5) % 1) - 0.5);
    const alpha = Math.max(0.28, 1 - dist * 1.4);
    ctx.strokeStyle = color;
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    ctx.moveTo(baseOffset - size * 0.14, -size * 0.24);
    ctx.lineTo(baseOffset + size * 0.14, 0);
    ctx.lineTo(baseOffset - size * 0.14, size * 0.24);
    ctx.stroke();
  });
  ctx.restore();
}

function drawImageCover(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number
) {
  const imgRatio = img.width / img.height;
  const boxRatio = w / h;
  let sx = 0;
  let sy = 0;
  let sw = img.width;
  let sh = img.height;

  if (imgRatio > boxRatio) {
    sw = img.height * boxRatio;
    sx = (img.width - sw) / 2;
  } else {
    sh = img.width / boxRatio;
    sy = (img.height - sh) / 2;
  }
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
}

function drawSpriteContained(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  cx: number,
  cy: number,
  boxW: number,
  boxH: number,
  angleRad = 0,
  scaleX = 1,
  scaleY = 1
) {
  ctx.save();
  ctx.translate(cx, cy);
  if (angleRad !== 0) {
    ctx.rotate(angleRad);
  }
  if (scaleX !== 1 || scaleY !== 1) {
    ctx.scale(scaleX, scaleY);
  }
  // When rotated +/- 90 degrees, swap available target dimensions for clean fit
  const absSin = Math.abs(Math.sin(angleRad));
  const absCos = Math.abs(Math.cos(angleRad));
  const effW = boxW * absCos + boxH * absSin;
  const effH = boxW * absSin + boxH * absCos;
  const fit = Math.min(effW / img.width, effH / img.height);
  const dw = img.width * fit;
  const dh = img.height * fit;
  ctx.drawImage(img, -dw / 2, -dh / 2, dw, dh);
  ctx.restore();
}

function directionToAngle(dir: Direction): number {
  if (dir === 'E') return Math.PI / 2;
  if (dir === 'S') return Math.PI;
  if (dir === 'W') return -Math.PI / 2;
  return 0;
}

function computeBayPlacements(stationVehicles: readonly StationVehicle[]): VisualBayPlacement[] {
  const bayHalfUsed = [0, 0, 0, 0];
  const placements: VisualBayPlacement[] = [];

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

function findFirstAvailableBaySlot(
  placements: readonly VisualBayPlacement[],
  halfSlots: 1 | 2
): { bayIndex: number; halfOffset: 0 | 1; halfSpan: 1 | 2 } {
  const used = [0, 0, 0, 0];
  for (const p of placements) {
    used[p.bayIndex] = Math.min(2, used[p.bayIndex] + p.halfSpan);
  }
  if (halfSlots === 1) {
    let idx = used.findIndex((u) => u === 1);
    if (idx === -1) idx = used.findIndex((u) => u === 0);
    if (idx === -1) idx = 0;
    return { bayIndex: idx, halfOffset: used[idx] === 1 ? 1 : 0, halfSpan: 1 };
  }
  let idx = used.findIndex((u) => u === 0);
  if (idx === -1) idx = 0;
  return { bayIndex: idx, halfOffset: 0, halfSpan: 2 };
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
  const effectsRef = useRef<ShuttleEffectsManager>(new ShuttleEffectsManager());
  const prevNowRef = useRef<number>(0);
  const lastProcessedAnimIdRef = useRef<number>(0);
  const lastStatusRef = useRef<string>('playing');
  const prevStationPlacementsRef = useRef<VisualBayPlacement[]>([]);

  const [rejectToast, setRejectToast] = useState<string | null>(null);

  const remainingHalfSlots = getRemainingHalfSlots(gameState);
  const remainingSlotsLabel = `${(remainingHalfSlots / 2).toFixed(1)} / 4.0`;
  const usedHalfSlots = Math.max(0, Math.min(8, 8 - remainingHalfSlots));
  const modeTitle =
    mode === 'daily'
      ? '오늘의 출근길'
      : mode === 'practice'
        ? `연습 ST.${stageNumber}`
        : `무한 ST.${stageNumber}`;

  useEffect(() => {
    void preloadShuttleAssets();
  }, []);

  // 몰입 모드 body/html 스크롤 잠금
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

  // animEvent / 게임 상태 변화에 따른 60fps 파티클·주행·탑승 애니메이션 트리거
  useEffect(() => {
    const effects = effectsRef.current;
    const now = performance.now();
    const currentPlacements = computeBayPlacements(gameState.stationVehicles);

    if (gameState.movesCount === 0 && !animEvent) {
      effects.reset();
      prevStationPlacementsRef.current = currentPlacements;
      lastStatusRef.current = gameState.status;
      return;
    }

    if (animEvent && animEvent.id !== lastProcessedAnimIdRef.current) {
      lastProcessedAnimIdRef.current = animEvent.id;
      const cssW = canvasSizeRef.current.width;
      const cssH = canvasSizeRef.current.height;
      const metrics = computeLayoutMetrics(cssW, cssH);
      const geom = gridGeomRef.current;

      if (animEvent.type === 'reject') {
        if (geom) {
          const v = gameState.vehiclesOnGrid.find((item) => item.id === animEvent.vehicleId);
          if (v) {
            const cx = geom.gridX + (v.col + 0.5) * geom.cellSize;
            const cy = geom.gridY + (v.row + 0.5) * geom.cellSize;
            effects.spawnShockwave(cx, cy, geom.cellSize * 0.72, '#E11D48', now, 340);
          }
        }
      } else if (animEvent.type === 'dispatch') {
        // 1) 출차 차량 목표 도크 베이 결정
        const existingPlacement = currentPlacements.find(
          (p) => p.vehicle.id === animEvent.vehicle.id
        );
        const fallbackSpan: 1 | 2 = animEvent.vehicle.halfSlots === 1 ? 1 : 2;
        const fallbackSlot = findFirstAvailableBaySlot(
          prevStationPlacementsRef.current,
          fallbackSpan
        );
        const targetPlacement = existingPlacement
          ? {
              bayIndex: existingPlacement.bayIndex,
              halfOffset: existingPlacement.halfOffset,
              halfSpan: existingPlacement.halfSpan,
            }
          : fallbackSlot;

        const pathLen = Math.max(1, animEvent.exitPath.length);
        const driveDurationMs = Math.min(480, Math.max(300, 220 + pathLen * 32));

        effects.activeDrives.push({
          vehicle: animEvent.vehicle,
          path: animEvent.exitPath,
          startMs: now,
          durationMs: driveDurationMs,
          targetBayIndex: targetPlacement.bayIndex,
          targetHalfOffset: targetPlacement.halfOffset,
          targetHalfSpan: targetPlacement.halfSpan,
        });

        // 2) 버튼-게이트 개방 충격파 & 파티클
        if (animEvent.activatedGates.length > 0 && geom) {
          for (const gateId of animEvent.activatedGates) {
            effects.gateAnims.set(gateId, { gateId, startMs: now, durationMs: 360 });
            for (let r = 0; r < gameState.rows; r += 1) {
              for (let c = 0; c < gameState.cols; c += 1) {
                const tile = gameState.grid[r]?.[c];
                if (tile && tile.gateId === gateId && (tile.type === 'button' || tile.type === 'gate')) {
                  const tx = geom.gridX + (c + 0.5) * geom.cellSize;
                  const ty = geom.gridY + (r + 0.5) * geom.cellSize;
                  const accent = getGateAccentColor(gateId);
                  effects.spawnShockwave(tx, ty, geom.cellSize * 0.9, accent, now, 420);
                  effects.spawnBurst(tx, ty, '#10B981', 8, now, 'star', 0.9);
                  if (tile.type === 'gate') {
                    effects.spawnFloatingText('OPEN!', tx, ty - 8, '#059669', now, 620);
                  }
                }
              }
            }
          }
        }

        // 3) 승객 탑승 호프(Hop) 아크 애니메이션
        const baseBoardDelay = Math.max(120, driveDurationMs - 140);
        animEvent.boardingEvents.forEach((bEvt, idx) => {
          const isToNewBus = bEvt.vehicleId === animEvent.vehicle.id;
          const startAt = now + (isToNewBus ? baseBoardDelay : 40) + idx * 65;
          effects.boardingArcs.push({
            vehicleId: bEvt.vehicleId,
            color: bEvt.color,
            queueSlotIndex: Math.min(idx, 3),
            startMs: startAt,
            durationMs: 250,
            spawnedImpact: false,
          });
        });

        // 4) 만석 셔틀 출발 애니메이션
        if (animEvent.departedVehicles.length > 0) {
          const lastBoardEnd =
            now +
            (animEvent.departedVehicles.some((dv) => dv.id === animEvent.vehicle.id)
              ? baseBoardDelay
              : 40) +
            Math.max(1, animEvent.boardingEvents.length) * 65 +
            200;

          animEvent.departedVehicles.forEach((dv) => {
            const prevPlace = prevStationPlacementsRef.current.find((p) => p.vehicle.id === dv.id);
            const dvSpan: 1 | 2 = dv.halfSlots === 1 ? 1 : 2;
            const bayInfo =
              dv.id === animEvent.vehicle.id
                ? targetPlacement
                : prevPlace
                  ? {
                      bayIndex: prevPlace.bayIndex,
                      halfOffset: prevPlace.halfOffset,
                      halfSpan: prevPlace.halfSpan,
                    }
                  : { bayIndex: 0, halfOffset: 0 as const, halfSpan: dvSpan };

            effects.departingBuses.push({
              vehicle: dv,
              bayIndex: bayInfo.bayIndex,
              halfOffset: bayInfo.halfOffset,
              halfSpan: bayInfo.halfSpan,
              startMs: lastBoardEnd,
              durationMs: 420,
            });
            const rect = getBaySlotRect(
              metrics,
              bayInfo.bayIndex,
              bayInfo.halfOffset,
              bayInfo.halfSpan
            );
            effects.spawnFloatingText(
              'FULL! 출발',
              rect.cx,
              rect.cy - 10,
              COLOR_TOKENS[dv.color].stroke,
              lastBoardEnd,
              760
            );
          });
        }

        // 5) 미스터리 승객 공개 플립 & 별빛 버스트
        if (animEvent.revealedMystery) {
          effects.mysteryReveal = { startMs: now + 120, durationMs: 420 };
          effects.spawnBurst(
            metrics.pStartX + metrics.pSlotSize / 2,
            metrics.pCenterY,
            '#F59E0B',
            10,
            now + 140,
            'star',
            0.9
          );
          effects.spawnFloatingText(
            '정체 공개!',
            metrics.pStartX + metrics.pSlotSize / 2,
            metrics.pCenterY - 14,
            '#D97706',
            now + 140,
            720
          );
        }
      }
    }

    if (gameState.status === 'won' && lastStatusRef.current !== 'won') {
      effects.spawnWinConfetti(
        canvasSizeRef.current.width,
        Math.max(50, canvasSizeRef.current.height * 0.25),
        now
      );
    }
    lastStatusRef.current = gameState.status;
    prevStationPlacementsRef.current = currentPlacements;
  }, [animEvent, gameState]);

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

      const prevNow = prevNowRef.current || now;
      prevNowRef.current = now;
      const effects = effectsRef.current;
      effects.prune(now);

      // 1. 배경 광장 이미지 + 밝은 웜 베이지(#FAF8F5) 톤 조화 오버레이
      ctx.fillStyle = '#FAF8F5';
      ctx.fillRect(0, 0, cssW, cssH);

      const bgPlazaImg = getShuttleAsset('bg-plaza');
      if (bgPlazaImg) {
        ctx.save();
        drawImageCover(ctx, bgPlazaImg, 0, 0, cssW, cssH);
        ctx.fillStyle = 'rgba(250, 248, 245, 0.28)';
        ctx.fillRect(0, 0, cssW, cssH);
        ctx.restore();
      }

      const metrics = computeLayoutMetrics(cssW, cssH);
      const {
        contentX,
        contentW,
        queueY,
        queueH,
        pSlotSize,
        pGap,
        pStartX,
        pCenterY,
        bayY,
        bayH,
        bayInnerPad,
        bayGap,
        baysTop,
        baysHeight,
        bayWidth,
        plazaAreaY,
        plazaAreaH,
      } = metrics;

      // -----------------------------------------------------------
      // ZONE 1: 상단 승객 대기열 (Top Boarding Promenade)
      // -----------------------------------------------------------
      ctx.save();
      drawRoundedRect(ctx, contentX, queueY + 2, contentW, queueH, 14);
      ctx.fillStyle = 'rgba(45, 42, 38, 0.08)';
      ctx.fill();
      drawRoundedRect(ctx, contentX, queueY, contentW, queueH, 14);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
      ctx.fill();
      ctx.strokeStyle = '#DED5C6';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = '#6A6359';
      ctx.font = `800 ${Math.max(9, Math.min(11, Math.floor(queueH * 0.16)))}px sans-serif`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(`탑승 대기열 (${gameState.queue.length}명)`, contentX + 12, queueY + 13);

      // 우측 승객 게이트 횡단보도 표시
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
          const bobOffset = Math.sin(now * 0.005 + i * 0.72) * 1.6;
          const py = pCenterY - pSlotSize / 2 + bobOffset;
          const cx = px + pSlotSize / 2;
          const cy = py + pSlotSize / 2;
          const isFront = i === 0;
          const isHiddenMystery = p.isMystery && !p.revealed;

          // 맨 앞 승객 탑승 대기 펄스 링
          if (isFront) {
            const pulse = 0.5 + 0.5 * Math.sin(now * 0.008);
            ctx.save();
            drawRoundedRect(ctx, px - 3, py - 3, pSlotSize + 6, pSlotSize + 6, 11);
            ctx.fillStyle = `rgba(79, 70, 229, ${0.08 + pulse * 0.1})`;
            ctx.fill();
            ctx.strokeStyle = `rgba(79, 70, 229, ${0.65 + pulse * 0.35})`;
            ctx.lineWidth = 2;
            ctx.stroke();
            ctx.restore();
          }

          // 바닥 미세 그림자
          ctx.save();
          ctx.fillStyle = 'rgba(45, 42, 38, 0.14)';
          ctx.beginPath();
          ctx.ellipse(cx, py + pSlotSize - 2, pSlotSize * 0.32, pSlotSize * 0.1, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();

          // 미스터리 승객 공개 3D 플립 스케일
          let flipScaleX = 1;
          if (isFront && effects.mysteryReveal) {
            const mAge = now - effects.mysteryReveal.startMs;
            if (mAge >= 0 && mAge < effects.mysteryReveal.durationMs) {
              const mp = mAge / effects.mysteryReveal.durationMs;
              flipScaleX = Math.max(0.12, Math.abs(Math.cos(mp * Math.PI)));
            }
          }

          const pImg = getShuttleAsset(getPassengerAssetKey(p.color, isHiddenMystery));
          if (pImg) {
            drawSpriteContained(ctx, pImg, cx, cy - 1, pSlotSize * 0.96, pSlotSize * 0.96, 0, flipScaleX, 1);
          } else {
            // 로딩 폴백
            drawRoundedRect(ctx, px, py, pSlotSize, pSlotSize, 8);
            if (isHiddenMystery) {
              ctx.fillStyle = '#EAE4D8';
              ctx.fill();
              ctx.fillStyle = '#5C564E';
              ctx.font = `900 ${Math.floor(pSlotSize * 0.56)}px sans-serif`;
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              ctx.fillText('?', cx, cy + 1);
            } else {
              const token = COLOR_TOKENS[p.color];
              ctx.fillStyle = token.body;
              ctx.fill();
              drawColorSymbol(ctx, token.symbol, cx, cy, pSlotSize * 0.52, '#FFFFFF');
            }
          }

          // 색약 친화 미니 기호 배지 (우하단)
          if (!isHiddenMystery) {
            const token = COLOR_TOKENS[p.color];
            const badgeR = Math.max(4.5, pSlotSize * 0.17);
            const bx = px + pSlotSize - badgeR + 1;
            const by = py + pSlotSize - badgeR + 1;
            ctx.save();
            ctx.beginPath();
            ctx.arc(bx, by, badgeR + 1, 0, Math.PI * 2);
            ctx.fillStyle = '#FFFFFF';
            ctx.fill();
            ctx.beginPath();
            ctx.arc(bx, by, badgeR, 0, Math.PI * 2);
            ctx.fillStyle = token.body;
            ctx.fill();
            drawColorSymbol(ctx, token.symbol, bx, by, badgeR * 1.15, '#FFFFFF');
            ctx.restore();
          }
        }

        const extraCount = gameState.queue.length - visibleCount;
        if (extraCount > 0) {
          const badgeX = pStartX + visibleCount * (pSlotSize + pGap);
          ctx.fillStyle = '#F7F4EE';
          drawRoundedRect(ctx, badgeX, pCenterY - 11, 34, 22, 8);
          ctx.fill();
          ctx.strokeStyle = '#DED5C6';
          ctx.lineWidth = 1;
          ctx.stroke();
          ctx.fillStyle = '#6A6359';
          ctx.font = '800 10px monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(`+${extraCount}`, badgeX + 17, pCenterY);
        }
      }

      // -----------------------------------------------------------
      // ZONE 2: 중단 4-베이 정류장 도크 (4.0 슬롯 = 8 반슬롯)
      // -----------------------------------------------------------
      ctx.save();
      drawRoundedRect(ctx, contentX, bayY + 2, contentW, bayH, 14);
      ctx.fillStyle = 'rgba(45, 42, 38, 0.08)';
      ctx.fill();
      drawRoundedRect(ctx, contentX, bayY, contentW, bayH, 14);
      ctx.fillStyle = 'rgba(247, 244, 238, 0.94)';
      ctx.fill();
      ctx.strokeStyle = '#DED5C6';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = '#6A6359';
      ctx.font = `800 ${Math.max(9, Math.min(11, Math.floor(bayH * 0.15)))}px sans-serif`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(
        `정류장 도크 · 잔여 ${(remainingHalfSlots / 2).toFixed(1)} / 4.0 슬롯`,
        contentX + 12,
        bayY + 13
      );

      for (let b = 0; b < 4; b += 1) {
        const bx = contentX + bayInnerPad + b * (bayWidth + bayGap);
        drawRoundedRect(ctx, bx, baysTop, bayWidth, baysHeight, 10);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
        ctx.strokeStyle = '#DDD5C5';
        ctx.lineWidth = 1.25;
        ctx.stroke();

        // 바닥 베이 번호 워터마크
        ctx.fillStyle = '#E8E1D3';
        ctx.font = '900 10px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`BAY ${b + 1}`, bx + bayWidth / 2, baysTop + baysHeight / 2);

        // 중앙 0.5 반슬롯 점선 구분선
        ctx.save();
        ctx.setLineDash([3, 3]);
        ctx.strokeStyle = '#E6DFD1';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(bx + bayWidth / 2, baysTop + 4);
        ctx.lineTo(bx + bayWidth / 2, baysTop + baysHeight - 4);
        ctx.stroke();
        ctx.restore();
      }

      const bayPlacements = computeBayPlacements(gameState.stationVehicles);
      const driveHiddenIds = effects.getDriveHiddenVehicleIds(now);

      const renderStationPod = (
        v: StationVehicle,
        cx: number,
        cy: number,
        pw: number,
        ph: number,
        alpha = 1
      ) => {
        const token = COLOR_TOKENS[v.color];
        let scaleX = 1;
        let scaleY = 1;
        const bounceAt = effects.bayBounceStart.get(v.id);
        if (bounceAt !== undefined) {
          const bAge = now - bounceAt;
          if (bAge >= 0 && bAge < 320) {
            const s = Math.sin((bAge / 320) * Math.PI);
            scaleX = 1 + 0.12 * s;
            scaleY = 1 - 0.1 * s;
          }
        }

        ctx.save();
        ctx.globalAlpha = alpha;

        // 베이 카드 윤곽 하이라이트
        drawRoundedRect(ctx, cx - pw / 2, cy - ph / 2, pw, ph, 8);
        ctx.fillStyle = token.light;
        ctx.fill();
        ctx.strokeStyle = token.body;
        ctx.lineWidth = 1.6;
        ctx.stroke();

        // 차량 스프라이트 (베이 가로 방향 배치, 90도 회전)
        const sprite = getShuttleAsset(getVehicleAssetKey(v.type, v.color));
        const spriteAreaH = ph * 0.68;
        const spriteCenterY = cy - ph * 0.12;
        if (sprite) {
          drawSpriteContained(
            ctx,
            sprite,
            cx,
            spriteCenterY,
            pw * 0.88,
            spriteAreaH,
            Math.PI / 2,
            scaleX,
            scaleY
          );
        } else {
          drawColorSymbol(ctx, token.symbol, cx, spriteCenterY, Math.min(pw, spriteAreaH) * 0.5, token.body);
        }

        // 하단 탑승 좌석 카운트 + LED 도트
        const pillW = Math.min(pw - 6, 44);
        const pillH = Math.max(11, Math.min(14, ph * 0.28));
        const pillY = cy + ph / 2 - pillH - 2;
        drawRoundedRect(ctx, cx - pillW / 2, pillY, pillW, pillH, 5);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
        ctx.fill();
        ctx.strokeStyle = token.body;
        ctx.lineWidth = 1;
        ctx.stroke();

        ctx.fillStyle = '#2D2A26';
        ctx.font = `900 ${Math.max(8, Math.min(10, Math.floor(pillH * 0.72)))}px monospace`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`${v.boarded}/${v.capacity}`, cx, pillY + pillH / 2 + 0.5);

        ctx.restore();
      };

      for (const item of bayPlacements) {
        if (driveHiddenIds.has(item.vehicle.id)) continue;
        const rect = getBaySlotRect(metrics, item.bayIndex, item.halfOffset, item.halfSpan);
        renderStationPod(item.vehicle, rect.cx, rect.cy, rect.pw, rect.ph, 1);
      }

      // 만석 출발 셔틀 애니메이션
      for (const dep of effects.departingBuses) {
        const age = now - dep.startMs;
        if (age < 0 || age > dep.durationMs) continue;
        const p = easeInQuad(age / dep.durationMs);
        const rect = getBaySlotRect(metrics, dep.bayIndex, dep.halfOffset, dep.halfSpan);
        const travelX = p * (cssW - rect.cx + 80);
        const cx = rect.cx + travelX;
        const cy = rect.cy;

        // 속도감 스피드 라인
        ctx.save();
        ctx.strokeStyle = COLOR_TOKENS[dep.vehicle.color].body;
        ctx.globalAlpha = Math.max(0, 0.45 * (1 - p));
        ctx.lineWidth = 2;
        for (let lineIdx = -1; lineIdx <= 1; lineIdx += 1) {
          ctx.beginPath();
          ctx.moveTo(cx - rect.pw * 0.65, cy + lineIdx * 7);
          ctx.lineTo(cx - rect.pw * 0.65 - 22 - p * 26, cy + lineIdx * 7);
          ctx.stroke();
        }
        ctx.restore();

        renderStationPod(dep.vehicle, cx, cy, rect.pw, rect.ph, Math.max(0.15, 1 - p * 0.85));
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

      // 광장 외곽 도로 데크
      ctx.save();
      drawRoundedRect(ctx, gridX - 8, gridY - 6, gridW + 16, gridH + 16, 18);
      ctx.fillStyle = 'rgba(45, 42, 38, 0.1)';
      ctx.fill();
      drawRoundedRect(ctx, gridX - 8, gridY - 8, gridW + 16, gridH + 16, 18);
      ctx.fillStyle = 'rgba(247, 244, 238, 0.94)';
      ctx.fill();
      ctx.strokeStyle = '#D6CDBF';
      ctx.lineWidth = 1.75;
      ctx.stroke();
      ctx.restore();

      const openGatesSet = new Set(gameState.openGates);
      const planterImg = getShuttleAsset('prop-planter');

      // 격자 타일 렌더링
      for (let r = 0; r < rows; r += 1) {
        for (let c = 0; c < cols; c += 1) {
          const tile = gameState.grid[r][c];
          const cx = gridX + c * cellSize;
          const cy = gridY + r * cellSize;
          const inset = 1.5;

          // 기본 사암 포장 타일
          drawRoundedRect(ctx, cx + inset, cy + inset, cellSize - inset * 2, cellSize - inset * 2, 7);
          ctx.fillStyle = (r + c) % 2 === 0 ? '#EAE4D8' : '#E5DFD2';
          ctx.fill();
          ctx.strokeStyle = '#D9D1C3';
          ctx.lineWidth = 1;
          ctx.stroke();

          // 상단 미세 하이라이트 베벨
          ctx.save();
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(cx + inset + 4, cy + inset + 1.2);
          ctx.lineTo(cx + cellSize - inset - 4, cy + inset + 1.2);
          ctx.stroke();
          ctx.restore();

          if (tile.type === 'obstacle') {
            if (planterImg) {
              ctx.save();
              ctx.fillStyle = 'rgba(45, 42, 38, 0.16)';
              drawRoundedRect(ctx, cx + 5, cy + 7, cellSize - 10, cellSize - 10, 8);
              ctx.fill();
              drawSpriteContained(
                ctx,
                planterImg,
                cx + cellSize / 2,
                cy + cellSize / 2,
                cellSize * 0.88,
                cellSize * 0.88
              );
              ctx.restore();
            } else {
              drawRoundedRect(ctx, cx + 4, cy + 4, cellSize - 8, cellSize - 8, 8);
              ctx.fillStyle = '#D6CFC2';
              ctx.fill();
              ctx.beginPath();
              ctx.arc(cx + cellSize / 2, cy + cellSize / 2, cellSize * 0.24, 0, Math.PI * 2);
              ctx.fillStyle = '#6B8E5B';
              ctx.fill();
            }
          } else if (tile.type === 'one_way' && tile.arrowDir) {
            drawRoundedRect(ctx, cx + 2, cy + 2, cellSize - 4, cellSize - 4, 7);
            ctx.fillStyle = '#E0EEF1';
            ctx.fill();
            ctx.strokeStyle = '#99C7D0';
            ctx.lineWidth = 1.25;
            ctx.stroke();
            drawFlowingChevrons(
              ctx,
              cx + cellSize / 2,
              cy + cellSize / 2,
              tile.arrowDir,
              cellSize * 0.48,
              '#0E7490',
              now
            );
          } else if (tile.type === 'button') {
            const accent = getGateAccentColor(tile.gateId);
            const isPressed = Boolean(tile.gateId && openGatesSet.has(tile.gateId));
            const pulse = !isPressed ? 0.5 + 0.5 * Math.sin(now * 0.006) : 0;

            ctx.save();
            drawRoundedRect(ctx, cx + 5, cy + 5, cellSize - 10, cellSize - 10, 8);
            ctx.fillStyle = '#F7F4EE';
            ctx.fill();
            ctx.strokeStyle = '#CFC7B9';
            ctx.lineWidth = 1;
            ctx.stroke();

            ctx.beginPath();
            ctx.arc(cx + cellSize / 2, cy + cellSize / 2, cellSize * (0.28 + pulse * 0.03), 0, Math.PI * 2);
            ctx.fillStyle = isPressed ? '#D1FAE5' : '#FFFFFF';
            ctx.fill();
            ctx.strokeStyle = isPressed ? '#059669' : accent;
            ctx.lineWidth = 2;
            ctx.stroke();

            ctx.beginPath();
            ctx.arc(cx + cellSize / 2, cy + cellSize / 2, cellSize * (isPressed ? 0.12 : 0.16), 0, Math.PI * 2);
            ctx.fillStyle = isPressed ? '#059669' : accent;
            ctx.fill();
            ctx.restore();
          } else if (tile.type === 'gate') {
            const isOpen = Boolean(tile.gateId && openGatesSet.has(tile.gateId));
            const accent = getGateAccentColor(tile.gateId);
            const gateAnim = tile.gateId ? effects.gateAnims.get(tile.gateId) : undefined;
            let openProgress = isOpen ? 1 : 0;
            if (isOpen && gateAnim) {
              const gAge = now - gateAnim.startMs;
              if (gAge < gateAnim.durationMs) {
                openProgress = easeOutBack(Math.max(0, gAge / gateAnim.durationMs));
              }
            }

            drawRoundedRect(ctx, cx + 3, cy + 3, cellSize - 6, cellSize - 6, 7);
            ctx.fillStyle = isOpen ? '#ECFDF5' : '#FEF3C7';
            ctx.fill();
            ctx.strokeStyle = isOpen ? '#10B981' : accent;
            ctx.lineWidth = isOpen ? 1.25 : 1.75;
            ctx.stroke();

            // 회전식 기계식 차단기 바 (pivot: 좌측 포스트)
            const pivotX = cx + 8;
            const pivotY = cy + cellSize / 2;
            const barLen = cellSize - 16;
            const barAngle = -openProgress * ((Math.PI * 82) / 180);

            ctx.save();
            ctx.translate(pivotX, pivotY);
            ctx.rotate(barAngle);
            ctx.strokeStyle = isOpen ? '#059669' : accent;
            ctx.lineWidth = Math.max(3.5, cellSize * 0.12);
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(barLen, 0);
            ctx.stroke();

            if (!isOpen) {
              ctx.strokeStyle = '#FFFFFF';
              ctx.lineWidth = Math.max(1.5, cellSize * 0.05);
              ctx.setLineDash([4, 4]);
              ctx.beginPath();
              ctx.moveTo(3, 0);
              ctx.lineTo(barLen - 3, 0);
              ctx.stroke();
            }
            ctx.restore();

            // 피벗 기둥 캡
            ctx.beginPath();
            ctx.arc(pivotX, pivotY, Math.max(3, cellSize * 0.09), 0, Math.PI * 2);
            ctx.fillStyle = isOpen ? '#059669' : accent;
            ctx.fill();
          }
        }
      }

      // 차량 렌더링 헬퍼 (그리드 & 주행 애니메이션 공용)
      const renderGridPod = (
        v: GridVehicle,
        centerX: number,
        centerY: number,
        boxW: number,
        boxH: number,
        angleRad: number,
        alpha: number,
        canExtract: boolean,
        isHovered: boolean,
        isRejected: boolean
      ) => {
        const token = COLOR_TOKENS[v.color];
        const liftY = isHovered && canExtract ? -2 : 0;
        const scale = isHovered && canExtract ? 1.05 : 1;

        ctx.save();
        ctx.globalAlpha = alpha;

        // 출차 가능 차량 미세 에메랄드 글로우 링
        if (canExtract) {
          const glowPulse = 0.5 + 0.5 * Math.sin(now * 0.007);
          ctx.save();
          ctx.translate(centerX, centerY + liftY);
          ctx.rotate(angleRad);
          drawRoundedRect(
            ctx,
            -boxW / 2 - 2,
            -boxH / 2 - 2,
            boxW + 4,
            boxH + 4,
            12
          );
          ctx.strokeStyle = `rgba(16, 185, 129, ${0.32 + glowPulse * 0.35 + (isHovered ? 0.25 : 0)})`;
          ctx.lineWidth = isHovered ? 2.8 : 1.8;
          ctx.stroke();
          ctx.restore();
        }

        // 거부 시 빨간/앰버 경계 링
        if (isRejected) {
          ctx.save();
          ctx.translate(centerX, centerY);
          ctx.rotate(angleRad);
          drawRoundedRect(ctx, -boxW / 2 - 2, -boxH / 2 - 2, boxW + 4, boxH + 4, 12);
          ctx.strokeStyle = 'rgba(225, 29, 72, 0.85)';
          ctx.lineWidth = 2.5;
          ctx.stroke();
          ctx.restore();
        }

        // 부드러운 바닥 그림자
        ctx.save();
        ctx.translate(centerX + 1.5, centerY + 3.5 + (isHovered && canExtract ? 1.5 : 0));
        ctx.rotate(angleRad);
        drawRoundedRect(ctx, -boxW * 0.42, -boxH * 0.44, boxW * 0.84, boxH * 0.88, 10);
        ctx.fillStyle = 'rgba(45, 42, 38, 0.18)';
        ctx.fill();
        ctx.restore();

        // 차량 스프라이트
        const sprite = getShuttleAsset(getVehicleAssetKey(v.type, v.color));
        if (sprite) {
          drawSpriteContained(
            ctx,
            sprite,
            centerX,
            centerY + liftY,
            boxW,
            boxH,
            angleRad,
            scale,
            scale
          );
        } else {
          // 로딩 폴백 벡터
          ctx.save();
          ctx.translate(centerX, centerY + liftY);
          ctx.rotate(angleRad);
          drawRoundedRect(ctx, -boxW * 0.44, -boxH * 0.44, boxW * 0.88, boxH * 0.88, 9);
          ctx.fillStyle = token.body;
          ctx.fill();
          ctx.strokeStyle = token.stroke;
          ctx.lineWidth = 1.6;
          ctx.stroke();
          drawColorSymbol(ctx, token.symbol, 0, 0, Math.min(boxW, boxH) * 0.42, '#FFFFFF');
          ctx.restore();
        }

        // 정원 배지 (우하단 작은 알약 + 색약 심볼)
        const badgeW = 20;
        const badgeH = 12;
        const bx = centerX + boxW / 2 - badgeW * 0.58;
        const by = centerY + liftY + boxH / 2 - badgeH * 0.65;
        drawRoundedRect(ctx, bx - badgeW / 2, by - badgeH / 2, badgeW, badgeH, 5);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
        ctx.fill();
        ctx.strokeStyle = token.body;
        ctx.lineWidth = 1;
        ctx.stroke();

        drawColorSymbol(ctx, token.symbol, bx - 4.5, by, 6.5, token.body);
        ctx.fillStyle = '#2D2A26';
        ctx.font = '900 8.5px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(v.capacity), bx + 4.5, by + 0.5);

        ctx.restore();
      };

      // 진동(거부) 애니메이션 계산
      let shakeVehicleId: string | null = null;
      let shakeOffsetX = 0;
      if (animEvent?.type === 'reject') {
        const dt = now - animEvent.timestamp;
        if (dt < 280) {
          shakeVehicleId = animEvent.vehicleId;
          shakeOffsetX = Math.sin(dt * 0.06) * 4.5 * (1 - dt / 280);
        }
      }

      // 그리드 위 정지 차량 그리기
      for (let i = 0; i < gameState.vehiclesOnGrid.length; i += 1) {
        const v = gameState.vehiclesOnGrid[i];
        const isHovered = hoveredVehicleIdRef.current === v.id;
        const canExtract =
          gameState.status === 'playing' &&
          v.halfSlots <= remainingHalfSlots &&
          findExitPath(gameState, v.id) !== null;
        const isRejected = v.id === shakeVehicleId;
        const ox = isRejected ? shakeOffsetX : 0;

        if (v.type === 'limousine') {
          const { rear, front } = getLimousineFrontRear(v);
          const dir: Direction = v.dir ?? 'E';
          const minR = Math.min(rear.row, front.row);
          const maxR = Math.max(rear.row, front.row);
          const minC = Math.min(rear.col, front.col);
          const maxC = Math.max(rear.col, front.col);
          const pad = Math.max(2, cellSize * 0.06);
          const vw = (maxC - minC + 1) * cellSize - pad * 2;
          const vh = (maxR - minR + 1) * cellSize - pad * 2;
          const cx = gridX + ((minC + maxC + 1) * cellSize) / 2 + ox;
          const cy = gridY + ((minR + maxR + 1) * cellSize) / 2;
          // sprite is vertical (1:2) facing UP; drawSpriteContained swaps bounds automatically on rotation
          const unrotatedSize = Math.min(vw, vh);
          const longSide = Math.max(vw, vh);
          renderGridPod(
            v,
            cx,
            cy,
            dir === 'N' || dir === 'S' ? unrotatedSize : longSide,
            dir === 'N' || dir === 'S' ? longSide : unrotatedSize,
            directionToAngle(dir),
            1,
            canExtract,
            isHovered,
            isRejected
          );
        } else {
          const isMicro = v.type === 'micro';
          const pad = isMicro ? Math.max(4, cellSize * 0.14) : Math.max(2, cellSize * 0.06);
          const size = cellSize - pad * 2;
          const cx = gridX + (v.col + 0.5) * cellSize + ox;
          const cy = gridY + (v.row + 0.5) * cellSize;
          const dir: Direction = v.dir ?? 'N';
          renderGridPod(
            v,
            cx,
            cy,
            size,
            size,
            directionToAngle(dir),
            1,
            canExtract,
            isHovered,
            isRejected
          );
        }
      }

      // -----------------------------------------------------------
      // ACTIVE DRIVE ANIMATIONS (그리드 경로 -> 정류장 도크 커브 주행)
      // -----------------------------------------------------------
      for (const drive of effects.activeDrives) {
        const age = now - drive.startMs;
        if (age < 0 || age > drive.durationMs) continue;
        const t = easeInOutCubic(age / drive.durationMs);

        const targetBayRect = getBaySlotRect(
          metrics,
          drive.targetBayIndex,
          drive.targetHalfOffset,
          drive.targetHalfSpan
        );

        const waypoints: Array<{ x: number; y: number }> = [];
        for (const pt of drive.path) {
          waypoints.push({
            x: gridX + (pt.col + 0.5) * cellSize,
            y: gridY + (pt.row + 0.5) * cellSize,
          });
        }
        if (waypoints.length === 0) {
          waypoints.push({
            x: gridX + (drive.vehicle.col + 0.5) * cellSize,
            y: gridY + (drive.vehicle.row + 0.5) * cellSize,
          });
        }
        // 출차 경로 마지막에서 도크 베이 중앙으로 진입
        const lastGridPt = waypoints[waypoints.length - 1];
        waypoints.push({
          x: (lastGridPt.x + targetBayRect.cx) / 2,
          y: Math.min(lastGridPt.y, gridY - 6),
        });
        waypoints.push({ x: targetBayRect.cx, y: targetBayRect.cy });

        const segMax = waypoints.length - 1;
        const floatIdx = t * segMax;
        const idxA = Math.min(segMax - 1, Math.floor(floatIdx));
        const idxB = idxA + 1;
        const frac = floatIdx - idxA;

        const curX = waypoints[idxA].x + (waypoints[idxB].x - waypoints[idxA].x) * frac;
        const curY = waypoints[idxA].y + (waypoints[idxB].y - waypoints[idxA].y) * frac;
        const dx = waypoints[idxB].x - waypoints[idxA].x;
        const dy = waypoints[idxB].y - waypoints[idxA].y;
        const moveAngle =
          Math.hypot(dx, dy) > 0.5
            ? Math.atan2(dy, dx) + Math.PI / 2
            : directionToAngle(drive.vehicle.dir ?? 'N');

        // 부드러운 배기구 연기 퍼프
        effects.spawnExhaustPuff(curX - Math.sin(moveAngle) * 10, curY + Math.cos(moveAngle) * 10, now);

        // 헤드라이트 빔 글로우
        ctx.save();
        ctx.translate(curX, curY);
        ctx.rotate(moveAngle);
        const beamGrad = ctx.createLinearGradient(0, -cellSize * 0.2, 0, -cellSize * 0.95);
        beamGrad.addColorStop(0, 'rgba(254, 243, 199, 0.5)');
        beamGrad.addColorStop(1, 'rgba(254, 243, 199, 0)');
        ctx.fillStyle = beamGrad;
        ctx.beginPath();
        ctx.moveTo(-cellSize * 0.18, -cellSize * 0.25);
        ctx.lineTo(-cellSize * 0.42, -cellSize * 0.95);
        ctx.lineTo(cellSize * 0.42, -cellSize * 0.95);
        ctx.lineTo(cellSize * 0.18, -cellSize * 0.25);
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        const isLimo = drive.vehicle.type === 'limousine';
        const isMicro = drive.vehicle.type === 'micro';
        const baseSize = isMicro ? cellSize * 0.72 : cellSize * 0.88;
        const sprite = getShuttleAsset(getVehicleAssetKey(drive.vehicle.type, drive.vehicle.color));
        if (sprite) {
          drawSpriteContained(
            ctx,
            sprite,
            curX,
            curY,
            baseSize,
            isLimo ? baseSize * 1.9 : baseSize,
            moveAngle
          );
        }

        // 도착 직전 도크 바운스 트리거
        if (t > 0.92 && !effects.bayBounceStart.has(drive.vehicle.id)) {
          effects.bayBounceStart.set(drive.vehicle.id, now);
        }
      }

      // -----------------------------------------------------------
      // BOARDING PASSENGER HOP ARCS (대기열 -> 정류장 도크 점프 탑승)
      // -----------------------------------------------------------
      for (const arc of effects.boardingArcs) {
        const age = now - arc.startMs;
        if (age < 0 || age > arc.durationMs) continue;
        const t = easeOutCubic(age / arc.durationMs);

        const targetPlacement =
          bayPlacements.find((p) => p.vehicle.id === arc.vehicleId) ??
          effects.departingBuses.find((d) => d.vehicle.id === arc.vehicleId);

        const bayTarget = targetPlacement
          ? getBaySlotRect(
              metrics,
              targetPlacement.bayIndex,
              targetPlacement.halfOffset,
              targetPlacement.halfSpan
            )
          : { cx: contentX + contentW / 2, cy: baysTop + baysHeight / 2 };

        const startX = pStartX + arc.queueSlotIndex * (pSlotSize + pGap) + pSlotSize / 2;
        const startY = pCenterY;

        const curX = startX + (bayTarget.cx - startX) * t;
        const hopHeight = Math.sin(t * Math.PI) * 26;
        const curY = startY + (bayTarget.cy - startY) * t - hopHeight;
        const scale = 1 - t * 0.22 + Math.sin(t * Math.PI) * 0.16;

        const pSprite = getShuttleAsset(getPassengerAssetKey(arc.color, false));
        if (pSprite) {
          drawSpriteContained(ctx, pSprite, curX, curY, pSlotSize * 0.9, pSlotSize * 0.9, 0, scale, scale);
        } else {
          const token = COLOR_TOKENS[arc.color];
          ctx.save();
          ctx.beginPath();
          ctx.arc(curX, curY, pSlotSize * 0.36 * scale, 0, Math.PI * 2);
          ctx.fillStyle = token.body;
          ctx.fill();
          ctx.restore();
        }

        if (t > 0.88 && !arc.spawnedImpact) {
          (arc as { spawnedImpact: boolean }).spawnedImpact = true;
          effects.bayBounceStart.set(arc.vehicleId, now);
          effects.spawnBurst(bayTarget.cx, bayTarget.cy, COLOR_TOKENS[arc.color].body, 6, now, 'star', 0.75);
          effects.spawnFloatingText('+1', bayTarget.cx, bayTarget.cy - 10, COLOR_TOKENS[arc.color].stroke, now, 540);
        }
      }

      // -----------------------------------------------------------
      // TOP FX LAYER: 충격파, 스파클, 컨페티, 플로팅 텍스트
      // -----------------------------------------------------------
      effects.renderParticlesAndPopups(ctx, now, prevNow);
    },
    [animEvent, gameState, remainingHalfSlots]
  );

  // requestAnimationFrame 렌더 루프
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

              <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-lg bg-cyan-50 border border-cyan-200 text-cyan-900 text-[11px] font-black shrink-0">
                <span className="text-[10px] text-cyan-700">슬롯</span>
                <span data-testid="remaining-slots" className="font-mono">
                  {remainingSlotsLabel}
                </span>
                <div className="hidden sm:flex items-center gap-0.5">
                  {Array.from({ length: 8 }).map((_, idx) => (
                    <span
                      key={idx}
                      className={`w-1.5 h-2 rounded-xs transition-colors ${
                        idx < usedHalfSlots ? 'bg-cyan-600' : 'bg-cyan-200'
                      }`}
                    />
                  ))}
                </div>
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
                이동{' '}
                <span data-testid="moves-count" className="text-[#2D2A26] font-black">
                  {gameState.movesCount}
                </span>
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
