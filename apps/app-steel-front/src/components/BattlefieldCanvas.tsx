import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { isDeployableTile } from '../data/maps';
import { SUPPORT_MAP } from '../data/supports';
import { UNIT_MAP } from '../data/units';
import type { SupportTargetInput } from '../engine/simulator';
import {
  GRID_COLS,
  GRID_ROWS,
  type AllyUnitId,
  type OutpostUpgrades,
  type SteelFrontGameState,
  type SupportSkillId,
} from '../types/steelFront';
import {
  renderBattlefieldCanvas,
  type AirstrikeLinePreview,
  type PlacementGhostPreview,
  type PointTargetPreview,
} from '../utils/vectorRenderer';
import { preloadSteelFrontAssets } from '../utils/steelFrontAssets';

const CANVAS_WIDTH = 432;
const CANVAS_HEIGHT = 576;
export const DRAG_Y_OFFSET_PX = 44;

export interface DragPlacementState {
  readonly unitId: AllyUnitId;
  readonly clientX: number;
  readonly clientY: number;
}

interface BattlefieldCanvasProps {
  readonly gameState: SteelFrontGameState;
  readonly outpost: OutpostUpgrades;
  readonly selectedDeployUnitId: AllyUnitId | null;
  readonly selectedSupportId: SupportSkillId | null;
  readonly selectedUnitInstanceId: string | null;
  readonly dragPlacement: DragPlacementState | null;
  readonly onPlaceUnit: (unitId: AllyUnitId, col: number, row: number) => boolean;
  readonly onSelectPlacedUnit: (instanceId: string | null) => void;
  readonly onTriggerSupport: (supportId: SupportSkillId, target: SupportTargetInput) => boolean;
  readonly onClearDragPlacement: () => void;
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function BattlefieldCanvas({
  gameState,
  outpost,
  selectedDeployUnitId,
  selectedSupportId,
  selectedUnitInstanceId,
  dragPlacement,
  onPlaceUnit,
  onSelectPlacedUnit,
  onTriggerSupport,
  onClearDragPlacement,
}: BattlefieldCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [hoverTile, setHoverTile] = useState<{ col: number; row: number } | null>(null);
  const [hoverGridCoord, setHoverGridCoord] = useState<{ x: number; y: number } | null>(null);
  const [airstrikeDraft, setAirstrikeDraft] = useState<AirstrikeLinePreview | null>(null);
  const [assetVersion, setAssetVersion] = useState(0);
  const [animTimeSec, setAnimTimeSec] = useState<number>(0);
  const isDrawingAirstrikeRef = useRef<boolean>(false);
  const isPlacingUnit = Boolean(selectedDeployUnitId || dragPlacement);

  useEffect(() => {
    if (!isPlacingUnit) return;
    let rafId = 0;
    const tick = (now: number) => {
      setAnimTimeSec(now / 1000);
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [isPlacingUnit]);

  // PNG 에셋 프리로드 완료 시 ready 상태에서도 즉시 캔버스 재렌더
  useEffect(() => {
    let cancelled = false;
    void preloadSteelFrontAssets().then(() => {
      if (!cancelled) {
        setAssetVersion((v) => v + 1);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const clientToGrid = useCallback(
    (clientX: number, clientY: number, applyDragOffset: boolean) => {
      const canvas = canvasRef.current;
      if (!canvas) return null;
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;

      const targetY = applyDragOffset ? clientY - DRAG_Y_OFFSET_PX : clientY;
      const inside =
        clientX >= rect.left &&
        clientX <= rect.right &&
        targetY >= rect.top &&
        targetY <= rect.bottom;

      const nx = ((clientX - rect.left) / rect.width) * GRID_COLS;
      const ny = ((targetY - rect.top) / rect.height) * GRID_ROWS;
      const x = clamp(nx, 0.05, GRID_COLS - 0.05);
      const y = clamp(ny, 0.05, GRID_ROWS - 0.05);
      const col = clamp(Math.floor(x), 0, GRID_COLS - 1);
      const row = clamp(Math.floor(y), 0, GRID_ROWS - 1);

      return { inside, x, y, col, row };
    },
    []
  );

  // Global pointerup handler while dragging a unit card from ThumbDeckTray
  useEffect(() => {
    if (!dragPlacement) return;

    const handleGlobalPointerUp = (e: PointerEvent) => {
      const mapped = clientToGrid(e.clientX, e.clientY, true);
      if (mapped && mapped.inside) {
        onPlaceUnit(dragPlacement.unitId, mapped.col, mapped.row);
      }
      onClearDragPlacement();
    };

    const handleGlobalPointerCancel = () => {
      onClearDragPlacement();
    };

    window.addEventListener('pointerup', handleGlobalPointerUp);
    window.addEventListener('pointercancel', handleGlobalPointerCancel);
    return () => {
      window.removeEventListener('pointerup', handleGlobalPointerUp);
      window.removeEventListener('pointercancel', handleGlobalPointerCancel);
    };
  }, [clientToGrid, dragPlacement, onClearDragPlacement, onPlaceUnit]);

  const computeCanPlace = useCallback(
    (unitId: AllyUnitId, col: number, row: number): boolean => {
      if (!isDeployableTile(gameState.mapId, col, row)) return false;
      if (gameState.units.some((u) => u.col === col && u.row === row)) return false;
      return gameState.funds >= UNIT_MAP[unitId].deployCost;
    },
    [gameState.funds, gameState.mapId, gameState.units]
  );

  // Build placementGhost (either from +44px drag OR 2-tap hover)
  let placementGhost: PlacementGhostPreview | null = null;
  if (dragPlacement) {
    const mapped = clientToGrid(dragPlacement.clientX, dragPlacement.clientY, true);
    if (mapped && mapped.inside) {
      placementGhost = {
        unitId: dragPlacement.unitId,
        col: mapped.col,
        row: mapped.row,
        canPlace: computeCanPlace(dragPlacement.unitId, mapped.col, mapped.row),
      };
    }
  } else if (selectedDeployUnitId && hoverTile) {
    placementGhost = {
      unitId: selectedDeployUnitId,
      col: hoverTile.col,
      row: hoverTile.row,
      canPlace: computeCanPlace(selectedDeployUnitId, hoverTile.col, hoverTile.row),
    };
  }

  let pointTargetPreview: PointTargetPreview | null = null;
  if (
    selectedSupportId &&
    (selectedSupportId === 'drop-pod' || selectedSupportId === 'ac90-loitering') &&
    hoverGridCoord
  ) {
    pointTargetPreview = {
      supportId: selectedSupportId,
      x: hoverGridCoord.x,
      y: hoverGridCoord.y,
      radiusCells: SUPPORT_MAP[selectedSupportId].radiusCells,
    };
  }

  // Render canvas frame whenever state or overlays change
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    renderBattlefieldCanvas(ctx, CANVAS_WIDTH, CANVAS_HEIGHT, gameState, {
      outpost,
      selectedUnitInstanceId,
      placementGhost,
      airstrikePreview: airstrikeDraft,
      pointTargetPreview,
      isPlacingUnit,
      animTimeSec,
    });
  }, [
    airstrikeDraft,
    animTimeSec,
    assetVersion,
    gameState,
    isPlacingUnit,
    outpost,
    placementGhost,
    pointTargetPreview,
    selectedUnitInstanceId,
  ]);

  const handlePointerDown = useCallback(
    (e: ReactPointerEvent<HTMLCanvasElement>) => {
      const mapped = clientToGrid(e.clientX, e.clientY, false);
      if (!mapped) return;

      if (selectedSupportId === 'fx22-airstrike') {
        isDrawingAirstrikeRef.current = true;
        e.currentTarget.setPointerCapture(e.pointerId);
        setAirstrikeDraft({
          startX: mapped.x,
          startY: mapped.y,
          endX: mapped.x,
          endY: mapped.y,
        });
        return;
      }

      if (selectedSupportId === 'drop-pod' || selectedSupportId === 'ac90-loitering') {
        onTriggerSupport(selectedSupportId, { x: mapped.x, y: mapped.y });
        return;
      }

      if (selectedDeployUnitId) {
        onPlaceUnit(selectedDeployUnitId, mapped.col, mapped.row);
        return;
      }

      // Inspect placed unit or deselect
      const hitUnit = gameState.units.find(
        (u) => u.col === mapped.col && u.row === mapped.row
      );
      if (hitUnit) {
        onSelectPlacedUnit(
          hitUnit.instanceId === selectedUnitInstanceId ? null : hitUnit.instanceId
        );
      } else {
        onSelectPlacedUnit(null);
      }
    },
    [
      clientToGrid,
      gameState.units,
      onPlaceUnit,
      onSelectPlacedUnit,
      onTriggerSupport,
      selectedDeployUnitId,
      selectedSupportId,
      selectedUnitInstanceId,
    ]
  );

  const handlePointerMove = useCallback(
    (e: ReactPointerEvent<HTMLCanvasElement>) => {
      const mapped = clientToGrid(e.clientX, e.clientY, false);
      if (!mapped) return;

      if (mapped.inside) {
        setHoverTile({ col: mapped.col, row: mapped.row });
        setHoverGridCoord({ x: mapped.x, y: mapped.y });
      } else {
        setHoverTile(null);
        setHoverGridCoord(null);
      }

      if (isDrawingAirstrikeRef.current) {
        setAirstrikeDraft((prev) =>
          prev
            ? {
                ...prev,
                endX: mapped.x,
                endY: mapped.y,
              }
            : null
        );
      }
    },
    [clientToGrid]
  );

  const handlePointerUp = useCallback(
    (e: ReactPointerEvent<HTMLCanvasElement>) => {
      if (!isDrawingAirstrikeRef.current) return;
      isDrawingAirstrikeRef.current = false;
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }

      const draft = airstrikeDraft;
      setAirstrikeDraft(null);
      if (!draft) return;

      const dragDist = Math.hypot(draft.endX - draft.startX, draft.endY - draft.startY);
      if (dragDist < 0.35) {
        // 2-tap fallback: sweep horizontally around tapped point
        onTriggerSupport('fx22-airstrike', {
          x: clamp(draft.startX - 1.15, 0.2, GRID_COLS - 0.2),
          y: draft.startY,
          endX: clamp(draft.startX + 1.15, 0.2, GRID_COLS - 0.2),
          endY: draft.startY,
        });
      } else {
        onTriggerSupport('fx22-airstrike', {
          x: draft.startX,
          y: draft.startY,
          endX: draft.endX,
          endY: draft.endY,
        });
      }
    },
    [airstrikeDraft, onTriggerSupport]
  );

  const handlePointerLeave = useCallback(() => {
    setHoverTile(null);
    setHoverGridCoord(null);
  }, []);

  const showBossBanner =
    Boolean(gameState.bossBannerText) && gameState.bossBannerUntilSec > gameState.simTimeSec;
  const showWaveBanner =
    Boolean(gameState.waveBannerText) && gameState.waveBannerUntilSec > gameState.simTimeSec;
  const showCountdownChip =
    !gameState.waveActive &&
    gameState.nextWaveCountdownSec > 0 &&
    gameState.status !== 'victory' &&
    gameState.status !== 'defeat';
  const waveLabel = gameState.isEndless
    ? `Wave ${gameState.wave} ∞`
    : `Wave ${gameState.wave}`;
  const countdownSecs = Math.max(1, Math.ceil(gameState.nextWaveCountdownSec));
  const hasActionHint = Boolean(selectedDeployUnitId || selectedSupportId || dragPlacement);

  return (
    <div className="w-full h-full flex flex-col items-center justify-center">
      <div className="relative aspect-[3/4] battle-canvas-box rounded-2xl border-2 border-[#EBE6DD] bg-[#F7F4EE] shadow-sm overflow-hidden">
        <canvas
          ref={canvasRef}
          width={CANVAS_WIDTH}
          height={CANVAS_HEIGHT}
          data-placing-unit={isPlacingUnit ? 'true' : 'false'}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={handlePointerLeave}
          aria-label="6×8 전술 전장 캔버스"
          className="w-full h-full block touch-none cursor-crosshair"
        />

        {/* 상단 중앙 통합 오버레이 스택 (보스 경보 · 웨이브 시작 · 카운트다운 · 배치 안내) */}
        {(showBossBanner || showWaveBanner || showCountdownChip || hasActionHint) && (
          <div className="absolute top-2 left-1/2 -translate-x-1/2 z-20 w-[94%] max-w-[380px] flex flex-col items-center gap-1 pointer-events-none">
            {showBossBanner && gameState.bossBannerText && (
              <div
                role="alert"
                aria-live="assertive"
                className="w-full px-3 py-1.5 rounded-xl bg-rose-600/95 border-2 border-amber-300 text-white shadow-md flex items-center justify-center gap-1.5 animate-softPulse"
              >
                <span className="inline-block w-2 h-2 rounded-full bg-amber-300 shrink-0" />
                <span className="text-[11px] sm:text-xs font-black tracking-wide text-center truncate">
                  {gameState.bossBannerText.includes('WARNING!')
                    ? gameState.bossBannerText
                    : `WARNING! BOSS APPROACHING · ${gameState.bossBannerText}`}
                </span>
              </div>
            )}

            {showWaveBanner && !showBossBanner && gameState.waveBannerText && (
              <div
                data-testid="wave-start-banner"
                role="status"
                aria-live="polite"
                className="px-4 py-1.5 rounded-2xl bg-white/95 border-2 border-indigo-400 text-[#2D2A26] shadow-md flex items-center justify-center gap-2 animate-softPulse"
              >
                <span className="inline-block w-2 h-2 rounded-full bg-amber-500 shrink-0" />
                <span className="font-mono-num text-sm sm:text-base font-black tracking-wide text-indigo-700 whitespace-nowrap">
                  {gameState.waveBannerText}
                </span>
              </div>
            )}

            {showCountdownChip && (
              <div
                data-testid="wave-countdown-chip"
                className="bg-white/95 border border-emerald-400 text-[#2D2A26] rounded-full px-3 py-0.5 text-[10px] font-black shadow-xs whitespace-nowrap"
              >
                {waveLabel} 시작까지 {countdownSecs}초 · 유닛을 배치하세요
              </div>
            )}

            {hasActionHint && (
              <div className="px-2.5 py-0.5 rounded-full bg-white/95 border border-indigo-300 text-[10px] font-black text-indigo-800 shadow-xs whitespace-nowrap">
                {dragPlacement
                  ? `${UNIT_MAP[dragPlacement.unitId].name} 배치 위치로 드롭`
                  : selectedDeployUnitId
                    ? `${UNIT_MAP[selectedDeployUnitId].name} — 거점 타일 탭`
                    : selectedSupportId === 'fx22-airstrike'
                      ? 'FX-22 공습 — 드래그 또는 탭으로 폭격'
                      : selectedSupportId
                        ? `${SUPPORT_MAP[selectedSupportId].name} — 목표 지점 탭`
                        : ''}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
