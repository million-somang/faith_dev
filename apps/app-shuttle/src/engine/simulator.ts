import {
  DIR_DELTA,
  DIRECTIONS,
  MAX_STATION_HALF_SLOTS,
  OPPOSITE_DIR,
  type BlockInfo,
  type BoardingEvent,
  type Direction,
  type DispatchResult,
  type GridCoord,
  type GridVehicle,
  type Passenger,
  type ShuttleGameState,
  type ShuttleLevel,
  type StationVehicle,
  type TileCell,
} from './types.js';

export function getLimousineFrontRear(vehicle: GridVehicle): {
  front: GridCoord;
  rear: GridCoord;
} {
  const dir: Direction = vehicle.dir ?? 'E';
  const delta = DIR_DELTA[dir];
  const rear: GridCoord = { row: vehicle.row, col: vehicle.col };
  const front: GridCoord = {
    row: vehicle.row + delta.dr,
    col: vehicle.col + delta.dc,
  };
  return { front, rear };
}

export function getVehicleCells(vehicle: GridVehicle): GridCoord[] {
  if (vehicle.type === 'limousine') {
    const { rear, front } = getLimousineFrontRear(vehicle);
    return [rear, front];
  }
  return [{ row: vehicle.row, col: vehicle.col }];
}

export function getUsedHalfSlots(stationVehicles: readonly StationVehicle[]): number {
  let total = 0;
  for (let i = 0; i < stationVehicles.length; i += 1) {
    total += stationVehicles[i].halfSlots;
  }
  return total;
}

export function getRemainingHalfSlots(
  state: Pick<ShuttleGameState, 'stationVehicles'>
): number {
  return Math.max(0, MAX_STATION_HALF_SLOTS - getUsedHalfSlots(state.stationVehicles));
}

function cloneGrid(grid: readonly (readonly TileCell[])[]): TileCell[][] {
  return grid.map((row) => row.map((cell) => ({ ...cell })));
}

export function createInitialState(level: ShuttleLevel): ShuttleGameState {
  const queue: Passenger[] = level.queue.map((p, index) => ({
    ...p,
    revealed: index === 0 ? true : !p.isMystery,
  }));

  return {
    levelId: level.id,
    rows: level.rows,
    cols: level.cols,
    grid: cloneGrid(level.grid),
    vehiclesOnGrid: level.vehicles.map((v) => ({ ...v })),
    stationVehicles: [],
    queue,
    openGates: [],
    movesCount: 0,
    status: queue.length === 0 ? 'won' : 'playing',
  };
}

function isTilePassable(
  tile: TileCell,
  openGatesSet: ReadonlySet<string>
): boolean {
  if (tile.type === 'obstacle') {
    return false;
  }
  if (tile.type === 'gate') {
    return Boolean(tile.gateId && openGatesSet.has(tile.gateId));
  }
  return true;
}

function buildOccupiedByOthersWithId(
  vehiclesOnGrid: readonly GridVehicle[],
  excludedVehicleId: string,
  rows: number,
  cols: number
): Array<string | null> {
  const occupied = new Array<string | null>(rows * cols).fill(null);
  for (let i = 0; i < vehiclesOnGrid.length; i += 1) {
    const v = vehiclesOnGrid[i];
    if (v.id === excludedVehicleId) {
      continue;
    }
    const cells = getVehicleCells(v);
    for (let j = 0; j < cells.length; j += 1) {
      const { row, col } = cells[j];
      if (row >= 0 && row < rows && col >= 0 && col < cols) {
        occupied[row * cols + col] = v.id;
      }
    }
  }
  return occupied;
}

export interface ExitInspection {
  readonly exitPath: GridCoord[] | null;
  readonly blockInfo?: BlockInfo;
}

export function inspectVehicleExit(
  state: Pick<ShuttleGameState, 'rows' | 'cols' | 'grid' | 'vehiclesOnGrid' | 'openGates'>,
  vehicleId: string
): ExitInspection {
  const vehicle = state.vehiclesOnGrid.find((v) => v.id === vehicleId);
  if (!vehicle) {
    return { exitPath: null };
  }

  const { rows, cols, grid } = state;
  const openGatesSet = new Set(state.openGates);
  const occupiedIds = buildOccupiedByOthersWithId(state.vehiclesOnGrid, vehicleId, rows, cols);

  if (vehicle.type === 'limousine' || vehicle.dir !== undefined) {
    const dir: Direction = vehicle.dir ?? 'E';
    const delta = DIR_DELTA[dir];

    let startCell: GridCoord;
    const path: GridCoord[] = [];

    if (vehicle.type === 'limousine') {
      const { rear, front } = getLimousineFrontRear(vehicle);
      if (
        rear.row < 0 ||
        rear.row >= rows ||
        rear.col < 0 ||
        rear.col >= cols ||
        front.row < 0 ||
        front.row >= rows ||
        front.col < 0 ||
        front.col >= cols
      ) {
        return { exitPath: null };
      }

      const rearOccupant = occupiedIds[rear.row * cols + rear.col];
      if (rearOccupant !== null) {
        return {
          exitPath: null,
          blockInfo: {
            kind: 'vehicle',
            blockerCell: rear,
            blockerVehicleId: rearOccupant,
            clearSteps: 0,
          },
        };
      }
      const frontOccupant = occupiedIds[front.row * cols + front.col];
      if (frontOccupant !== null) {
        return {
          exitPath: null,
          blockInfo: {
            kind: 'vehicle',
            blockerCell: front,
            blockerVehicleId: frontOccupant,
            clearSteps: 0,
          },
        };
      }

      const checkOriginTile = (cell: GridCoord): BlockInfo | null => {
        const tile = grid[cell.row][cell.col];
        if (tile.type === 'obstacle') {
          return { kind: 'obstacle', blockerCell: cell, clearSteps: 0 };
        }
        if (tile.type === 'gate' && !(tile.gateId && openGatesSet.has(tile.gateId))) {
          return { kind: 'gate', blockerCell: cell, gateId: tile.gateId, clearSteps: 0 };
        }
        if (tile.type === 'one_way' && tile.arrowDir !== dir) {
          return { kind: 'one_way', blockerCell: cell, clearSteps: 0 };
        }
        return null;
      };

      const rearBlock = checkOriginTile(rear);
      if (rearBlock) return { exitPath: null, blockInfo: rearBlock };
      const frontBlock = checkOriginTile(front);
      if (frontBlock) return { exitPath: null, blockInfo: frontBlock };

      startCell = front;
      path.push(front);
    } else {
      startCell = { row: vehicle.row, col: vehicle.col };
      if (
        startCell.row < 0 ||
        startCell.row >= rows ||
        startCell.col < 0 ||
        startCell.col >= cols
      ) {
        return { exitPath: null };
      }

      const selfOccupant = occupiedIds[startCell.row * cols + startCell.col];
      if (selfOccupant !== null) {
        return {
          exitPath: null,
          blockInfo: {
            kind: 'vehicle',
            blockerCell: startCell,
            blockerVehicleId: selfOccupant,
            clearSteps: 0,
          },
        };
      }

      const originTile = grid[startCell.row][startCell.col];
      if (originTile.type === 'obstacle') {
        return {
          exitPath: null,
          blockInfo: { kind: 'obstacle', blockerCell: startCell, clearSteps: 0 },
        };
      }
      if (
        originTile.type === 'gate' &&
        !(originTile.gateId && openGatesSet.has(originTile.gateId))
      ) {
        return {
          exitPath: null,
          blockInfo: {
            kind: 'gate',
            blockerCell: startCell,
            gateId: originTile.gateId,
            clearSteps: 0,
          },
        };
      }
      if (originTile.type === 'one_way' && originTile.arrowDir !== dir) {
        return {
          exitPath: null,
          blockInfo: { kind: 'one_way', blockerCell: startCell, clearSteps: 0 },
        };
      }

      path.push(startCell);
    }

    let cr = startCell.row + delta.dr;
    let cc = startCell.col + delta.dc;
    let clearSteps = 0;

    while (cr >= 0 && cr < rows && cc >= 0 && cc < cols) {
      const cell: GridCoord = { row: cr, col: cc };
      const blockerVid = occupiedIds[cr * cols + cc];
      if (blockerVid !== null) {
        return {
          exitPath: null,
          blockInfo: {
            kind: 'vehicle',
            blockerCell: cell,
            blockerVehicleId: blockerVid,
            clearSteps,
          },
        };
      }

      const tile = grid[cr][cc];
      if (tile.type === 'obstacle') {
        return {
          exitPath: null,
          blockInfo: { kind: 'obstacle', blockerCell: cell, clearSteps },
        };
      }
      if (tile.type === 'gate' && !(tile.gateId && openGatesSet.has(tile.gateId))) {
        return {
          exitPath: null,
          blockInfo: {
            kind: 'gate',
            blockerCell: cell,
            gateId: tile.gateId,
            clearSteps,
          },
        };
      }
      if (tile.type === 'one_way' && tile.arrowDir !== dir) {
        return {
          exitPath: null,
          blockInfo: { kind: 'one_way', blockerCell: cell, clearSteps },
        };
      }

      path.push(cell);
      clearSteps += 1;
      cr += delta.dr;
      cc += delta.dc;
    }

    return { exitPath: path };
  }

  // Legacy fallback ONLY for 1x1 vehicles without dir (for old saved payloads)
  const startRow = vehicle.row;
  const startCol = vehicle.col;
  if (startRow < 0 || startRow >= rows || startCol < 0 || startCol >= cols) {
    return { exitPath: null };
  }
  const startOcc = occupiedIds[startRow * cols + startCol];
  if (startOcc !== null) {
    return {
      exitPath: null,
      blockInfo: {
        kind: 'vehicle',
        blockerCell: { row: startRow, col: startCol },
        blockerVehicleId: startOcc,
        clearSteps: 0,
      },
    };
  }
  if (!isTilePassable(grid[startRow][startCol], openGatesSet)) {
    return {
      exitPath: null,
      blockInfo: {
        kind: 'obstacle',
        blockerCell: { row: startRow, col: startCol },
        clearSteps: 0,
      },
    };
  }

  const totalCells = rows * cols;
  const visited = new Uint8Array(totalCells);
  const parent = new Int32Array(totalCells);
  parent.fill(-1);

  const bfsQueue: number[] = [];
  const startIdx = startRow * cols + startCol;
  visited[startIdx] = 1;
  bfsQueue.push(startIdx);

  let head = 0;
  while (head < bfsQueue.length) {
    const curIdx = bfsQueue[head];
    head += 1;

    const r = Math.floor(curIdx / cols);
    const c = curIdx % cols;
    const curTile = grid[r][c];

    for (let d = 0; d < DIRECTIONS.length; d += 1) {
      const dir = DIRECTIONS[d];
      if (curTile.type === 'one_way' && curTile.arrowDir !== dir) {
        continue;
      }

      const delta = DIR_DELTA[dir];
      const nr = r + delta.dr;
      const nc = c + delta.dc;

      if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) {
        const reversedPath: GridCoord[] = [];
        let trace = curIdx;
        while (trace !== -1) {
          reversedPath.push({
            row: Math.floor(trace / cols),
            col: trace % cols,
          });
          trace = parent[trace];
        }
        reversedPath.reverse();
        return { exitPath: reversedPath };
      }

      const nextIdx = nr * cols + nc;
      if (visited[nextIdx] === 1) {
        continue;
      }
      if (occupiedIds[nextIdx] !== null) {
        continue;
      }

      const nextTile = grid[nr][nc];
      if (!isTilePassable(nextTile, openGatesSet)) {
        continue;
      }

      if (nextTile.type === 'one_way' && nextTile.arrowDir === OPPOSITE_DIR[dir]) {
        continue;
      }

      visited[nextIdx] = 1;
      parent[nextIdx] = curIdx;
      bfsQueue.push(nextIdx);
    }
  }

  return { exitPath: null };
}

export function findExitPath(
  state: Pick<ShuttleGameState, 'rows' | 'cols' | 'grid' | 'vehiclesOnGrid' | 'openGates'>,
  vehicleId: string
): GridCoord[] | null {
  return inspectVehicleExit(state, vehicleId).exitPath;
}

export interface BoardingCascadeOutput {
  readonly queue: Passenger[];
  readonly stationVehicles: StationVehicle[];
  readonly boardingEvents: BoardingEvent[];
  readonly departedVehicles: StationVehicle[];
}

export function runBoardingCascade(
  initialQueue: readonly Passenger[],
  initialStationVehicles: readonly StationVehicle[]
): BoardingCascadeOutput {
  const queue: Passenger[] = initialQueue.map((p) => ({ ...p }));
  const stationVehicles: StationVehicle[] = initialStationVehicles.map((v) => ({ ...v }));
  const boardingEvents: BoardingEvent[] = [];
  const departedVehicles: StationVehicle[] = [];

  while (queue.length > 0) {
    if (!queue[0].revealed) {
      queue[0] = { ...queue[0], revealed: true };
    }

    const frontColor = queue[0].color;
    let bestIdx = -1;

    for (let i = 0; i < stationVehicles.length; i += 1) {
      const candidate = stationVehicles[i];
      if (candidate.color !== frontColor || candidate.boarded >= candidate.capacity) {
        continue;
      }

      if (bestIdx === -1) {
        bestIdx = i;
        continue;
      }

      const currentBest = stationVehicles[bestIdx];
      const candPartiallyFilled = candidate.boarded > 0;
      const bestPartiallyFilled = currentBest.boarded > 0;

      if (candPartiallyFilled !== bestPartiallyFilled) {
        if (candPartiallyFilled) {
          bestIdx = i;
        }
        continue;
      }

      const candRemaining = candidate.capacity - candidate.boarded;
      const bestRemaining = currentBest.capacity - currentBest.boarded;
      if (candRemaining < bestRemaining) {
        bestIdx = i;
      }
    }

    if (bestIdx === -1) {
      break;
    }

    const passenger = queue.shift();
    if (!passenger) {
      break;
    }

    const target = stationVehicles[bestIdx];
    const updatedTarget: StationVehicle = {
      ...target,
      boarded: target.boarded + 1,
    };
    stationVehicles[bestIdx] = updatedTarget;

    boardingEvents.push({
      passengerId: passenger.id,
      vehicleId: updatedTarget.id,
      color: frontColor,
    });

    if (updatedTarget.boarded === updatedTarget.capacity) {
      stationVehicles.splice(bestIdx, 1);
      departedVehicles.push(updatedTarget);
    }
  }

  if (queue.length > 0 && !queue[0].revealed) {
    queue[0] = { ...queue[0], revealed: true };
  }

  return {
    queue,
    stationVehicles,
    boardingEvents,
    departedVehicles,
  };
}

export function evaluateGameStatus(state: ShuttleGameState): ShuttleGameState {
  if (state.queue.length === 0) {
    return {
      ...state,
      status: 'won',
      failReason: undefined,
    };
  }

  if (state.vehiclesOnGrid.length === 0) {
    return {
      ...state,
      status: 'failed',
      failReason: 'GRIDLOCK',
    };
  }

  const remainingHalfSlots = getRemainingHalfSlots(state);
  let hasMovableAndDockable = false;

  for (let i = 0; i < state.vehiclesOnGrid.length; i += 1) {
    const v = state.vehiclesOnGrid[i];
    if (v.halfSlots > remainingHalfSlots) {
      continue;
    }
    if (findExitPath(state, v.id) !== null) {
      hasMovableAndDockable = true;
      break;
    }
  }

  if (!hasMovableAndDockable) {
    return {
      ...state,
      status: 'failed',
      failReason: remainingHalfSlots < 2 ? 'STATION_FULL' : 'GRIDLOCK',
    };
  }

  return {
    ...state,
    status: 'playing',
    failReason: undefined,
  };
}

export function dispatchVehicle(
  state: ShuttleGameState,
  vehicleId: string
): DispatchResult {
  if (state.status !== 'playing') {
    return {
      state,
      accepted: false,
      rejectReason: 'NOT_PLAYING',
      exitPath: [],
      activatedGates: [],
      boardingEvents: [],
      departedVehicles: [],
    };
  }

  const vehicleIndex = state.vehiclesOnGrid.findIndex((v) => v.id === vehicleId);
  if (vehicleIndex === -1) {
    return {
      state,
      accepted: false,
      rejectReason: 'VEHICLE_NOT_FOUND',
      exitPath: [],
      activatedGates: [],
      boardingEvents: [],
      departedVehicles: [],
    };
  }

  const vehicle = state.vehiclesOnGrid[vehicleIndex];
  const inspection = inspectVehicleExit(state, vehicleId);
  const exitPath = inspection.exitPath;
  if (exitPath === null) {
    return {
      state,
      accepted: false,
      rejectReason: 'BLOCKED',
      blockInfo: inspection.blockInfo,
      exitPath: [],
      activatedGates: [],
      boardingEvents: [],
      departedVehicles: [],
    };
  }

  const remainingHalfSlots = getRemainingHalfSlots(state);
  if (vehicle.halfSlots > remainingHalfSlots) {
    const reevaluated = evaluateGameStatus(state);
    return {
      state: reevaluated,
      accepted: false,
      rejectReason: 'SLOT_INSUFFICIENT',
      exitPath,
      activatedGates: [],
      boardingEvents: [],
      departedVehicles: [],
    };
  }

  const nextVehiclesOnGrid = [
    ...state.vehiclesOnGrid.slice(0, vehicleIndex),
    ...state.vehiclesOnGrid.slice(vehicleIndex + 1),
  ];

  const openGatesSet = new Set(state.openGates);
  const activatedGates: string[] = [];

  const cellsToCheckButtons: GridCoord[] =
    vehicle.type === 'limousine'
      ? [getLimousineFrontRear(vehicle).rear, ...exitPath]
      : exitPath;

  for (let i = 0; i < cellsToCheckButtons.length; i += 1) {
    const { row, col } = cellsToCheckButtons[i];
    const tile = state.grid[row][col];
    if (tile.type === 'button' && tile.gateId && !openGatesSet.has(tile.gateId)) {
      openGatesSet.add(tile.gateId);
      activatedGates.push(tile.gateId);
    }
  }

  const dockedVehicle: StationVehicle = {
    id: vehicle.id,
    type: vehicle.type,
    color: vehicle.color,
    capacity: vehicle.capacity,
    halfSlots: vehicle.halfSlots,
    boarded: 0,
  };

  const cascade = runBoardingCascade(state.queue, [
    ...state.stationVehicles,
    dockedVehicle,
  ]);

  const nextStatePreEval: ShuttleGameState = {
    ...state,
    vehiclesOnGrid: nextVehiclesOnGrid,
    stationVehicles: cascade.stationVehicles,
    queue: cascade.queue,
    openGates: Array.from(openGatesSet).sort(),
    movesCount: state.movesCount + 1,
    status: 'playing',
    failReason: undefined,
  };

  const finalState = evaluateGameStatus(nextStatePreEval);

  return {
    state: finalState,
    accepted: true,
    exitPath,
    activatedGates,
    boardingEvents: cascade.boardingEvents,
    departedVehicles: cascade.departedVehicles,
  };
}
