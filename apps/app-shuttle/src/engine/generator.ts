import { createPrng, type Prng } from './prng.js';
import {
  createInitialState,
  dispatchVehicle,
  findExitPath,
  getLimousineFrontRear,
  getRemainingHalfSlots,
  getVehicleCells,
} from './simulator.js';
import { verifySolvable } from './solver.js';
import {
  DIR_DELTA,
  DIRECTIONS,
  MAX_GEN_ATTEMPTS,
  SHUTTLE_COLORS,
  VEHICLE_SPECS,
  type Direction,
  type GenerationConfig,
  type GridCoord,
  type GridVehicle,
  type Passenger,
  type ShuttleColor,
  type ShuttleGameState,
  type ShuttleLevel,
  type TileCell,
  type VehicleType,
} from './types.js';

interface StageProfile {
  readonly size: number;
  readonly limoCount: number;
  readonly microCount: number;
  readonly standardCount: number;
  readonly obstacleCount: number;
  readonly oneWayCount: number;
  readonly gatePairCount: number;
  readonly minMystery: number;
  readonly maxMystery: number;
}

function getStageProfile(config: GenerationConfig, prng: Prng): StageProfile {
  if (config.mode === 'daily') {
    return {
      size: 12,
      limoCount: prng.int(2, 3),
      microCount: prng.int(6, 8),
      standardCount: prng.int(9, 11),
      obstacleCount: prng.int(8, 12),
      oneWayCount: prng.int(4, 6),
      gatePairCount: prng.int(1, 2),
      minMystery: 4,
      maxMystery: 6,
    };
  }

  const stage = Math.max(1, Math.floor(config.stageNumber));
  if (stage === 1) {
    return {
      size: 12,
      limoCount: 1,
      microCount: 5,
      standardCount: 8,
      obstacleCount: 6,
      oneWayCount: 0,
      gatePairCount: 0,
      minMystery: 2,
      maxMystery: 4,
    };
  }

  if (stage === 2) {
    return {
      size: 12,
      limoCount: 2,
      microCount: 6,
      standardCount: 8,
      obstacleCount: 8,
      oneWayCount: prng.int(2, 4),
      gatePairCount: 0,
      minMystery: 3,
      maxMystery: 5,
    };
  }

  const extraStd = Math.min(4, Math.floor((stage - 3) / 2));
  return {
    size: 12,
    limoCount: prng.int(2, 3),
    microCount: prng.int(6, 8),
    standardCount: 8 + extraStd,
    obstacleCount: prng.int(8, 12),
    oneWayCount: prng.int(3, 6),
    gatePairCount: prng.int(1, 2),
    minMystery: 3,
    maxMystery: 6,
  };
}

function createEmptyGrid(rows: number, cols: number): TileCell[][] {
  const grid: TileCell[][] = [];
  for (let r = 0; r < rows; r += 1) {
    const row: TileCell[] = [];
    for (let c = 0; c < cols; c += 1) {
      row.push({ type: 'empty' });
    }
    grid.push(row);
  }
  return grid;
}

function isInBounds(r: number, c: number, rows: number, cols: number): boolean {
  return r >= 0 && r < rows && c >= 0 && c < cols;
}

function outDirTowardNearestEdge(
  r: number,
  c: number,
  rows: number,
  cols: number,
  prng: Prng
): Direction {
  const candidates: Direction[] = [];
  if (r <= Math.floor(rows / 2)) {
    candidates.push('N');
  }
  if (r >= Math.floor(rows / 2)) {
    candidates.push('S');
  }
  if (c <= Math.floor(cols / 2)) {
    candidates.push('W');
  }
  if (c >= Math.floor(cols / 2)) {
    candidates.push('E');
  }
  return candidates.length > 0 ? prng.pick(candidates) : prng.pick(DIRECTIONS);
}

function canPlaceLimousine(
  grid: readonly (readonly TileCell[])[],
  occupied: ReadonlySet<string>,
  rearRow: number,
  rearCol: number,
  dir: Direction,
  rows: number,
  cols: number
): boolean {
  const delta = DIR_DELTA[dir];
  const frontRow = rearRow + delta.dr;
  const frontCol = rearCol + delta.dc;

  if (!isInBounds(rearRow, rearCol, rows, cols) || !isInBounds(frontRow, frontCol, rows, cols)) {
    return false;
  }

  const rearKey = `${rearRow},${rearCol}`;
  const frontKey = `${frontRow},${frontCol}`;
  if (occupied.has(rearKey) || occupied.has(frontKey)) {
    return false;
  }

  const rearTile = grid[rearRow][rearCol];
  const frontTile = grid[frontRow][frontCol];

  // Spawn invariant: never spawn on button, gate, or obstacle
  if (
    rearTile.type === 'button' ||
    rearTile.type === 'gate' ||
    rearTile.type === 'obstacle' ||
    frontTile.type === 'button' ||
    frontTile.type === 'gate' ||
    frontTile.type === 'obstacle'
  ) {
    return false;
  }

  if (rearTile.type === 'one_way' && rearTile.arrowDir !== dir) {
    return false;
  }
  if (frontTile.type === 'one_way' && frontTile.arrowDir !== dir) {
    return false;
  }

  // Straight-line scan to border must not hit obstacle or conflicting one_way
  let cr = frontRow + delta.dr;
  let cc = frontCol + delta.dc;
  while (isInBounds(cr, cc, rows, cols)) {
    const t = grid[cr][cc];
    if (t.type === 'obstacle') {
      return false;
    }
    if (t.type === 'one_way' && t.arrowDir !== dir) {
      return false;
    }
    cr += delta.dr;
    cc += delta.dc;
  }

  return true;
}

function canPlaceSingleVehicleWithDir(
  grid: readonly (readonly TileCell[])[],
  row: number,
  col: number,
  dir: Direction,
  rows: number,
  cols: number
): boolean {
  if (!isInBounds(row, col, rows, cols)) {
    return false;
  }
  const startTile = grid[row][col];
  if (
    startTile.type === 'button' ||
    startTile.type === 'gate' ||
    startTile.type === 'obstacle'
  ) {
    return false;
  }
  if (startTile.type === 'one_way' && startTile.arrowDir !== dir) {
    return false;
  }

  const delta = DIR_DELTA[dir];
  let cr = row + delta.dr;
  let cc = col + delta.dc;
  while (isInBounds(cr, cc, rows, cols)) {
    const t = grid[cr][cc];
    if (t.type === 'obstacle') {
      return false;
    }
    if (t.type === 'one_way' && t.arrowDir !== dir) {
      return false;
    }
    cr += delta.dr;
    cc += delta.dc;
  }

  return true;
}

function getValidSingleVehicleDirs(
  grid: readonly (readonly TileCell[])[],
  row: number,
  col: number,
  rows: number,
  cols: number
): Direction[] {
  const dirs: Direction[] = [];
  for (let i = 0; i < DIRECTIONS.length; i += 1) {
    const d = DIRECTIONS[i];
    if (canPlaceSingleVehicleWithDir(grid, row, col, d, rows, cols)) {
      dirs.push(d);
    }
  }
  return dirs;
}

function hasBlockerAhead(
  grid: readonly (readonly TileCell[])[],
  occupied: ReadonlySet<string>,
  startRow: number,
  startCol: number,
  dir: Direction,
  rows: number,
  cols: number
): boolean {
  const delta = DIR_DELTA[dir];
  let cr = startRow + delta.dr;
  let cc = startCol + delta.dc;
  while (isInBounds(cr, cc, rows, cols)) {
    if (occupied.has(`${cr},${cc}`) || grid[cr][cc].type === 'gate') {
      return true;
    }
    cr += delta.dr;
    cc += delta.dc;
  }
  return false;
}

function buildQueueFromExtraction(
  extractionOrder: readonly GridVehicle[],
  prng: Prng
): Passenger[] {
  interface PoolEntry {
    readonly color: ShuttleColor;
    remaining: number;
    readonly halfSlots: number;
  }

  const pool: PoolEntry[] = [];
  let idx = 0;
  const queue: Passenger[] = [];
  let pCounter = 0;

  const getPoolHalfSlots = (): number => {
    let sum = 0;
    for (let i = 0; i < pool.length; i += 1) {
      sum += pool[i].halfSlots;
    }
    return sum;
  };

  while (idx < extractionOrder.length || pool.length > 0) {
    while (
      idx < extractionOrder.length &&
      (pool.length === 0 || getPoolHalfSlots() + extractionOrder[idx].halfSlots <= 6)
    ) {
      const nextV = extractionOrder[idx];
      idx += 1;
      pool.push({
        color: nextV.color,
        remaining: nextV.capacity,
        halfSlots: nextV.halfSlots,
      });
    }

    if (pool.length === 0) {
      break;
    }

    // Bias toward earlier pool entries so docked vehicles clear steadily
    const maxPickIdx = Math.min(pool.length - 1, 2);
    const chosenIdx = prng.int(0, maxPickIdx);
    const chosen = pool[chosenIdx];
    const batch = Math.min(chosen.remaining, prng.int(1, 2));

    for (let b = 0; b < batch; b += 1) {
      pCounter += 1;
      queue.push({
        id: `p_${pCounter}`,
        color: chosen.color,
        isMystery: false,
        revealed: true,
      });
    }

    chosen.remaining -= batch;
    if (chosen.remaining <= 0) {
      pool.splice(chosenIdx, 1);
    }
  }

  return queue;
}

function applyMysteryPassengers(
  queue: readonly Passenger[],
  minMystery: number,
  maxMystery: number,
  prng: Prng
): Passenger[] {
  if (queue.length <= 2) {
    return queue.map((p) => ({ ...p, isMystery: false, revealed: true }));
  }

  const eligibleIndices: number[] = [];
  for (let i = 2; i < queue.length; i += 1) {
    eligibleIndices.push(i);
  }

  const targetCount = Math.min(
    eligibleIndices.length,
    prng.int(minMystery, maxMystery)
  );
  const chosenSet = new Set(prng.shuffle(eligibleIndices).slice(0, targetCount));

  return queue.map((p, index) => {
    const isMystery = chosenSet.has(index);
    return {
      ...p,
      isMystery,
      revealed: index === 0 ? true : !isMystery,
    };
  });
}

function hasVehicleOnForbiddenTile(level: ShuttleLevel): boolean {
  for (let i = 0; i < level.vehicles.length; i += 1) {
    const cells = getVehicleCells(level.vehicles[i]);
    for (let j = 0; j < cells.length; j += 1) {
      const { row, col } = cells[j];
      const tile = level.grid[row][col];
      if (tile.type === 'button' || tile.type === 'gate' || tile.type === 'obstacle') {
        return true;
      }
    }
  }
  return false;
}

/**
 * Verifies that solving the level never requires blindly guessing an unrevealed `?`
 * passenger's color before it reaches queue[0].
 */
export function verifyNoBlindGuess(level: ShuttleLevel): boolean {
  for (let i = 0; i < level.queue.length; i += 1) {
    if (i < 2 && level.queue[i].isMystery) {
      return false;
    }
  }
  if (level.queue.length > 0 && !level.queue[0].revealed) {
    return false;
  }

  const initial = createInitialState(level);
  const visited = new Set<string>();
  const stack: ShuttleGameState[] = [initial];
  let steps = 0;
  const MAX_BLIND_CHECK_STATES = 3500;

  while (stack.length > 0 && steps < MAX_BLIND_CHECK_STATES) {
    const state = stack.pop();
    if (!state) {
      break;
    }
    if (state.status === 'won') {
      return true;
    }
    if (state.status === 'failed') {
      continue;
    }

    const sig = `${state.vehiclesOnGrid.map((v) => v.id).join(',')}|${state.queue.length}|${state.openGates.join(',')}|${state.stationVehicles.map((v) => `${v.id}:${v.boarded}`).join(',')}`;
    if (visited.has(sig)) {
      continue;
    }
    visited.add(sig);
    steps += 1;

    // Known visible colors: passengers from index 0 up to first unrevealed '?'
    const visibleColors = new Set<ShuttleColor>();
    for (let i = 0; i < state.queue.length; i += 1) {
      const p = state.queue[i];
      if (i > 0 && p.isMystery && !p.revealed) {
        break;
      }
      visibleColors.add(p.color);
    }

    const remHalfSlots = getRemainingHalfSlots(state);
    const candidates: Array<{ id: string; score: number }> = [];

    for (let i = 0; i < state.vehiclesOnGrid.length; i += 1) {
      const v = state.vehiclesOnGrid[i];
      if (v.halfSlots > remHalfSlots) {
        continue;
      }
      const path = findExitPath(state, v.id);
      if (!path) {
        continue;
      }

      const isKnownColor = visibleColors.has(v.color);
      const hitsButton = path.some(
        (c) =>
          state.grid[c.row][c.col].type === 'button' &&
          state.grid[c.row][c.col].gateId !== undefined &&
          !state.openGates.includes(state.grid[c.row][c.col].gateId as string)
      );
      const hasSafeBuffer = remHalfSlots - v.halfSlots >= 2;

      if (!isKnownColor && !hitsButton && !hasSafeBuffer) {
        continue;
      }

      const priority =
        (v.color === state.queue[0]?.color ? 100 : 0) +
        (isKnownColor ? 40 : 0) +
        (hitsButton ? 30 : 0) +
        (hasSafeBuffer ? 10 : 0);

      candidates.push({ id: v.id, score: priority });
    }

    candidates.sort((a, b) => a.score - b.score);
    for (let i = 0; i < candidates.length; i += 1) {
      const res = dispatchVehicle(state, candidates[i].id);
      if (res.accepted) {
        stack.push(res.state);
      }
    }
  }

  return false;
}

function meetsDailyOrStageInvariants(
  level: ShuttleLevel,
  config: GenerationConfig
): boolean {
  if (hasVehicleOnForbiddenTile(level)) {
    return false;
  }

  let limo = 0;
  let micro = 0;
  let standard = 0;
  for (let i = 0; i < level.vehicles.length; i += 1) {
    const v = level.vehicles[i];
    if (v.dir === undefined) {
      return false;
    }
    const t = v.type;
    if (t === 'limousine') limo += 1;
    else if (t === 'micro') micro += 1;
    else standard += 1;
  }

  const initState = createInitialState(level);
  let blockedCount = 0;
  let extractableCount = 0;
  for (let i = 0; i < level.vehicles.length; i += 1) {
    if (findExitPath(initState, level.vehicles[i].id) === null) {
      blockedCount += 1;
    } else {
      extractableCount += 1;
    }
  }

  let oneWays = 0;
  const buttons = new Set<string>();
  const gates = new Set<string>();
  for (let r = 0; r < level.rows; r += 1) {
    for (let c = 0; c < level.cols; c += 1) {
      const cell = level.grid[r][c];
      if (cell.type === 'one_way') oneWays += 1;
      if (cell.type === 'button' && cell.gateId) buttons.add(cell.gateId);
      if (cell.type === 'gate' && cell.gateId) gates.add(cell.gateId);
    }
  }

  let mysteryCount = 0;
  for (let i = 0; i < level.queue.length; i += 1) {
    if (level.queue[i].isMystery) {
      mysteryCount += 1;
      if (i < 2) return false;
    }
  }

  // Every gate must have a matching button
  for (const gId of gates) {
    if (!buttons.has(gId)) return false;
  }

  if (config.mode === 'daily') {
    return (
      level.rows === 12 &&
      level.cols === 12 &&
      limo >= 2 &&
      micro >= 5 &&
      standard >= 6 &&
      gates.size >= 1 &&
      oneWays >= 3 &&
      mysteryCount >= 4 &&
      blockedCount >= 6
    );
  }

  const stage = Math.max(1, Math.floor(config.stageNumber));
  if (stage === 1) {
    return (
      level.rows === 12 &&
      level.cols === 12 &&
      limo >= 1 &&
      gates.size === 0 &&
      oneWays === 0 &&
      mysteryCount >= 2 &&
      blockedCount >= 4 &&
      extractableCount >= 3
    );
  }
  if (stage === 2) {
    return (
      level.rows === 12 &&
      level.cols === 12 &&
      limo >= 2 &&
      mysteryCount >= 3 &&
      blockedCount >= 5
    );
  }
  return (
    level.rows === 12 &&
    level.cols === 12 &&
    limo >= 2 &&
    micro >= 4 &&
    standard >= 4 &&
    gates.size >= 1 &&
    oneWays >= 2 &&
    mysteryCount >= 3 &&
    blockedCount >= 6
  );
}

function tryGenerateAttempt(
  seed: string,
  config: GenerationConfig,
  attemptIdx: number
): ShuttleLevel | null {
  const prng = createPrng(`${seed}#attempt=${attemptIdx}`);
  const profile = getStageProfile(config, prng);
  const rows = profile.size;
  const cols = profile.size;
  const grid = createEmptyGrid(rows, cols);

  // 1. Place obstacles in interior cells
  const interiorCoords: GridCoord[] = [];
  for (let r = 1; r < rows - 1; r += 1) {
    for (let c = 1; c < cols - 1; c += 1) {
      interiorCoords.push({ row: r, col: c });
    }
  }
  const shuffledInterior = prng.shuffle(interiorCoords);
  for (let i = 0; i < Math.min(profile.obstacleCount, shuffledInterior.length); i += 1) {
    const pos = shuffledInterior[i];
    grid[pos.row][pos.col] = { type: 'obstacle' };
  }

  // 2. Place one-way tiles on non-obstacle cells
  const allCoords: GridCoord[] = [];
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      if (grid[r][c].type === 'empty') {
        allCoords.push({ row: r, col: c });
      }
    }
  }
  const shuffledForOneWay = prng.shuffle(allCoords);
  let placedOneWay = 0;
  for (let i = 0; i < shuffledForOneWay.length && placedOneWay < profile.oneWayCount; i += 1) {
    const pos = shuffledForOneWay[i];
    const arrowDir = outDirTowardNearestEdge(pos.row, pos.col, rows, cols, prng);
    grid[pos.row][pos.col] = { type: 'one_way', arrowDir };
    placedOneWay += 1;
  }

  // 3. Place vehicles (limousine, micro, standard) on empty or aligned one-way cells
  const vehicles: GridVehicle[] = [];
  const occupied = new Set<string>();
  const shuffledColors = prng.shuffle(SHUTTLE_COLORS);
  let colorCursor = 0;
  let vehicleSeq = 0;

  const nextColor = (): ShuttleColor => {
    const c = shuffledColors[colorCursor % shuffledColors.length];
    colorCursor += 1;
    return c;
  };

  // Place limousines
  const cellPairs: Array<{ row: number; col: number; dir: Direction }> = [];
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      for (let d = 0; d < DIRECTIONS.length; d += 1) {
        cellPairs.push({ row: r, col: c, dir: DIRECTIONS[d] });
      }
    }
  }
  const shuffledLimoSlots = prng.shuffle(cellPairs);
  let placedLimo = 0;
  for (let i = 0; i < shuffledLimoSlots.length && placedLimo < profile.limoCount; i += 1) {
    const slot = shuffledLimoSlots[i];
    if (!canPlaceLimousine(grid, occupied, slot.row, slot.col, slot.dir, rows, cols)) {
      continue;
    }
    vehicleSeq += 1;
    const spec = VEHICLE_SPECS.limousine;
    const v: GridVehicle = {
      id: `v_${vehicleSeq}`,
      type: 'limousine',
      color: nextColor(),
      row: slot.row,
      col: slot.col,
      dir: slot.dir,
      capacity: spec.capacity,
      halfSlots: spec.halfSlots,
    };
    vehicles.push(v);
    const cells = getVehicleCells(v);
    for (let j = 0; j < cells.length; j += 1) {
      occupied.add(`${cells[j].row},${cells[j].col}`);
    }
    placedLimo += 1;
  }

  if (placedLimo < profile.limoCount) {
    return null;
  }

  // Track lane alignment across 12x12 grid so vehicles form realistic intersecting lanes
  const occupiedRows = new Set<number>();
  const occupiedCols = new Set<number>();
  for (let i = 0; i < vehicles.length; i += 1) {
    const cells = getVehicleCells(vehicles[i]);
    for (let j = 0; j < cells.length; j += 1) {
      occupiedRows.add(cells[j].row);
      occupiedCols.add(cells[j].col);
    }
  }

  // Place micro & standard vehicles (lane-clustered & interlocking preference on 12x12)
  const freeCells: Array<{ row: number; col: number; validDirs: Direction[] }> = [];
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const tile = grid[r][c];
      if (!occupied.has(`${r},${c}`) && (tile.type === 'empty' || tile.type === 'one_way')) {
        const validDirs = getValidSingleVehicleDirs(grid, r, c, rows, cols);
        if (validDirs.length > 0) {
          freeCells.push({ row: r, col: c, validDirs });
        }
      }
    }
  }
  const availablePool = prng.shuffle(freeCells);

  const singleTypes: VehicleType[] = [];
  for (let i = 0; i < profile.microCount; i += 1) {
    singleTypes.push('micro');
  }
  for (let i = 0; i < profile.standardCount; i += 1) {
    singleTypes.push('standard');
  }

  if (availablePool.length < singleTypes.length) {
    return null;
  }

  for (let i = 0; i < singleTypes.length; i += 1) {
    let pickIdx = 0;
    if ((occupiedRows.size > 0 || occupiedCols.size > 0) && prng.next() < 0.78) {
      const laneIdx = availablePool.findIndex(
        (c) => occupiedRows.has(c.row) || occupiedCols.has(c.col)
      );
      if (laneIdx !== -1) {
        pickIdx = laneIdx;
      }
    }
    const [cell] = availablePool.splice(pickIdx, 1);

    const vType = singleTypes[i];
    const spec = VEHICLE_SPECS[vType];
    const blockingDirs = cell.validDirs.filter((d) =>
      hasBlockerAhead(grid, occupied, cell.row, cell.col, d, rows, cols)
    );
    let chosenDir: Direction;
    if (blockingDirs.length > 0 && prng.next() < 0.72) {
      chosenDir = prng.pick(blockingDirs);
    } else if (occupied.size === 0) {
      const inwardDirs = cell.validDirs.filter((d) => {
        const nr = cell.row + DIR_DELTA[d].dr;
        const nc = cell.col + DIR_DELTA[d].dc;
        return isInBounds(nr, nc, rows, cols);
      });
      chosenDir = inwardDirs.length > 0 ? prng.pick(inwardDirs) : prng.pick(cell.validDirs);
    } else {
      chosenDir = prng.pick(cell.validDirs);
    }

    vehicleSeq += 1;
    vehicles.push({
      id: `v_${vehicleSeq}`,
      type: vType,
      color: nextColor(),
      row: cell.row,
      col: cell.col,
      dir: chosenDir,
      capacity: spec.capacity,
      halfSlots: spec.halfSlots,
    });
    occupied.add(`${cell.row},${cell.col}`);
    occupiedRows.add(cell.row);
    occupiedCols.add(cell.col);
  }

  // 4. Place button+gate pairs on remaining empty cells aligned with straight-line rays
  if (profile.gatePairCount > 0) {
    const rayVehicleIdsByKey = new Map<string, Set<string>>();
    for (let i = 0; i < vehicles.length; i += 1) {
      const v = vehicles[i];
      const vDir = v.dir ?? 'E';
      const delta = DIR_DELTA[vDir];
      const origin = v.type === 'limousine' ? getLimousineFrontRear(v).front : { row: v.row, col: v.col };
      let cr = origin.row + delta.dr;
      let cc = origin.col + delta.dc;
      while (isInBounds(cr, cc, rows, cols)) {
        const key = `${cr},${cc}`;
        if (!occupied.has(key) && grid[cr][cc].type === 'empty') {
          let set = rayVehicleIdsByKey.get(key);
          if (!set) {
            set = new Set<string>();
            rayVehicleIdsByKey.set(key, set);
          }
          set.add(v.id);
        }
        cr += delta.dr;
        cc += delta.dc;
      }
    }

    const emptyUnoccupied: GridCoord[] = [];
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        if (!occupied.has(`${r},${c}`) && grid[r][c].type === 'empty') {
          emptyUnoccupied.push({ row: r, col: c });
        }
      }
    }
    if (emptyUnoccupied.length < profile.gatePairCount * 2) {
      return null;
    }

    const rayCells = prng.shuffle(
      emptyUnoccupied.filter((c) => rayVehicleIdsByKey.has(`${c.row},${c.col}`))
    );
    const otherEmpty = prng.shuffle(
      emptyUnoccupied.filter((c) => !rayVehicleIdsByKey.has(`${c.row},${c.col}`))
    );
    const usedKeys = new Set<string>();

    for (let g = 0; g < profile.gatePairCount; g += 1) {
      const gateId = `g_${g + 1}`;
      const btnCell =
        rayCells.find((c) => !usedKeys.has(`${c.row},${c.col}`)) ??
        otherEmpty.find((c) => !usedKeys.has(`${c.row},${c.col}`));
      if (!btnCell) return null;
      usedKeys.add(`${btnCell.row},${btnCell.col}`);

      const btnVehIds = rayVehicleIdsByKey.get(`${btnCell.row},${btnCell.col}`);
      const gateCell =
        rayCells.find((c) => {
          const key = `${c.row},${c.col}`;
          if (usedKeys.has(key)) return false;
          const gateVehIds = rayVehicleIdsByKey.get(key);
          if (!gateVehIds || !btnVehIds) return true;
          for (const vid of gateVehIds) {
            if (!btnVehIds.has(vid)) return true;
          }
          return false;
        }) ??
        rayCells.find((c) => !usedKeys.has(`${c.row},${c.col}`)) ??
        otherEmpty.find((c) => !usedKeys.has(`${c.row},${c.col}`));

      if (!gateCell) return null;
      usedKeys.add(`${gateCell.row},${gateCell.col}`);

      grid[btnCell.row][btnCell.col] = { type: 'button', gateId };
      grid[gateCell.row][gateCell.col] = { type: 'gate', gateId };
    }
  }

  // 5. Simulate constructive extraction order
  let remaining = [...vehicles];
  let openGates: string[] = [];
  const extractionOrder: GridVehicle[] = [];

  while (remaining.length > 0) {
    const extractable: Array<{
      vehicle: GridVehicle;
      path: GridCoord[];
      opensNewGate: boolean;
    }> = [];

    for (let i = 0; i < remaining.length; i += 1) {
      const v = remaining[i];
      const path = findExitPath(
        { rows, cols, grid, vehiclesOnGrid: remaining, openGates },
        v.id
      );
      if (path) {
        const checkCells =
          v.type === 'limousine' ? [getLimousineFrontRear(v).rear, ...path] : path;
        const opensNewGate = checkCells.some((c) => {
          const tile = grid[c.row][c.col];
          return Boolean(
            tile.type === 'button' && tile.gateId && !openGates.includes(tile.gateId)
          );
        });
        extractable.push({ vehicle: v, path, opensNewGate });
      }
    }

    if (extractable.length === 0) {
      return null;
    }

    // Prefer vehicles that open new gates first
    const gateOpeners = extractable.filter((e) => e.opensNewGate);
    const chosen =
      gateOpeners.length > 0 ? prng.pick(gateOpeners) : prng.pick(extractable);

    extractionOrder.push(chosen.vehicle);
    remaining = remaining.filter((v) => v.id !== chosen.vehicle.id);

    const checkCells =
      chosen.vehicle.type === 'limousine'
        ? [getLimousineFrontRear(chosen.vehicle).rear, ...chosen.path]
        : chosen.path;
    const nextGates = new Set(openGates);
    for (let j = 0; j < checkCells.length; j += 1) {
      const tile = grid[checkCells[j].row][checkCells[j].col];
      if (tile.type === 'button' && tile.gateId) {
        nextGates.add(tile.gateId);
      }
    }
    openGates = Array.from(nextGates);
  }

  // Ensure every gate on the grid was actually opened by its button
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const cell = grid[r][c];
      if (cell.type === 'gate' && cell.gateId && !openGates.includes(cell.gateId)) {
        return null;
      }
    }
  }

  // 6. Build passenger queue and mystery passengers
  const baseQueue = buildQueueFromExtraction(extractionOrder, prng);
  const queueWithMystery = applyMysteryPassengers(
    baseQueue,
    profile.minMystery,
    profile.maxMystery,
    prng
  );

  const stageLabel =
    config.mode === 'daily'
      ? `daily_${config.challengeDate ?? 'today'}`
      : `stage_${config.stageNumber}`;

  const level: ShuttleLevel = {
    id: `shuttle_${stageLabel}_${attemptIdx}`,
    seed,
    mode: config.mode,
    stageNumber: config.stageNumber,
    rows,
    cols,
    grid,
    vehicles,
    queue: queueWithMystery,
  };

  if (!meetsDailyOrStageInvariants(level, config)) {
    return null;
  }

  const solverResult = verifySolvable(level);
  if (!solverResult.solvable) {
    return null;
  }

  if (!verifyNoBlindGuess(level)) {
    return null;
  }

  return level;
}

function createParametricFallbackLevel(
  seed: string,
  config: GenerationConfig
): ShuttleLevel {
  const prng = createPrng(`${seed}#fallback`);
  const colors = prng.shuffle(SHUTTLE_COLORS);
  const c0 = colors[0];
  const c1 = colors[1];
  const c2 = colors[2];
  const c3 = colors[3];

  const size = 12;
  const grid = createEmptyGrid(size, size);
  const vehicles: GridVehicle[] = [];
  let extractionOrder: GridVehicle[] = [];

  if (config.mode !== 'daily' && config.stageNumber === 1) {
    // Stage 1 (12x12): 1 limo, 5 micro, 8 standard, obstacles, >=4 blocked, >=2 mystery
    grid[5][5] = { type: 'obstacle' };
    grid[5][6] = { type: 'obstacle' };
    grid[6][5] = { type: 'obstacle' };
    grid[6][6] = { type: 'obstacle' };
    grid[4][10] = { type: 'obstacle' };
    grid[11][10] = { type: 'obstacle' };
    vehicles.push(
      { id: 'v_1', type: 'limousine', color: c0, row: 1, col: 3, dir: 'E', capacity: 8, halfSlots: 2 },
      { id: 'v_2', type: 'standard', color: c1, row: 0, col: 2, dir: 'N', capacity: 4, halfSlots: 2 },
      { id: 'v_3', type: 'micro', color: c2, row: 0, col: 5, dir: 'E', capacity: 2, halfSlots: 1 },
      { id: 'v_4', type: 'standard', color: c3, row: 0, col: 9, dir: 'E', capacity: 4, halfSlots: 2 },
      { id: 'v_5', type: 'standard', color: c0, row: 2, col: 2, dir: 'N', capacity: 4, halfSlots: 2 },
      { id: 'v_6', type: 'micro', color: c1, row: 2, col: 3, dir: 'N', capacity: 2, halfSlots: 1 },
      { id: 'v_7', type: 'micro', color: c2, row: 2, col: 4, dir: 'N', capacity: 2, halfSlots: 1 },
      { id: 'v_8', type: 'standard', color: c3, row: 3, col: 2, dir: 'N', capacity: 4, halfSlots: 2 },
      { id: 'v_9', type: 'standard', color: c0, row: 3, col: 3, dir: 'N', capacity: 4, halfSlots: 2 },
      { id: 'v_10', type: 'standard', color: c1, row: 8, col: 2, dir: 'W', capacity: 4, halfSlots: 2 },
      { id: 'v_11', type: 'standard', color: c2, row: 8, col: 5, dir: 'W', capacity: 4, halfSlots: 2 },
      { id: 'v_12', type: 'standard', color: c3, row: 8, col: 8, dir: 'W', capacity: 4, halfSlots: 2 },
      { id: 'v_13', type: 'micro', color: c0, row: 10, col: 3, dir: 'S', capacity: 2, halfSlots: 1 },
      { id: 'v_14', type: 'micro', color: c1, row: 9, col: 3, dir: 'S', capacity: 2, halfSlots: 1 }
    );
    extractionOrder = [...vehicles];
  } else if (config.mode !== 'daily' && config.stageNumber === 2) {
    // Stage 2 (12x12): 2 limo, 6 micro, 8 standard, one_way, >=5 blocked, >=3 mystery
    grid[5][5] = { type: 'obstacle' };
    grid[5][6] = { type: 'obstacle' };
    grid[6][5] = { type: 'obstacle' };
    grid[6][6] = { type: 'obstacle' };
    grid[0][11] = { type: 'one_way', arrowDir: 'E' };
    grid[1][11] = { type: 'one_way', arrowDir: 'E' };
    grid[10][11] = { type: 'one_way', arrowDir: 'E' };
    vehicles.push(
      { id: 'v_1', type: 'limousine', color: c0, row: 1, col: 3, dir: 'E', capacity: 8, halfSlots: 2 },
      { id: 'v_2', type: 'limousine', color: c1, row: 10, col: 5, dir: 'E', capacity: 8, halfSlots: 2 },
      { id: 'v_3', type: 'standard', color: c2, row: 0, col: 2, dir: 'N', capacity: 4, halfSlots: 2 },
      { id: 'v_4', type: 'micro', color: c3, row: 0, col: 5, dir: 'E', capacity: 2, halfSlots: 1 },
      { id: 'v_5', type: 'standard', color: c0, row: 2, col: 2, dir: 'N', capacity: 4, halfSlots: 2 },
      { id: 'v_6', type: 'micro', color: c1, row: 2, col: 3, dir: 'N', capacity: 2, halfSlots: 1 },
      { id: 'v_7', type: 'micro', color: c2, row: 2, col: 4, dir: 'N', capacity: 2, halfSlots: 1 },
      { id: 'v_8', type: 'standard', color: c3, row: 3, col: 2, dir: 'N', capacity: 4, halfSlots: 2 },
      { id: 'v_9', type: 'standard', color: c0, row: 8, col: 2, dir: 'W', capacity: 4, halfSlots: 2 },
      { id: 'v_10', type: 'standard', color: c1, row: 8, col: 5, dir: 'W', capacity: 4, halfSlots: 2 },
      { id: 'v_11', type: 'standard', color: c2, row: 8, col: 8, dir: 'W', capacity: 4, halfSlots: 2 },
      { id: 'v_12', type: 'micro', color: c3, row: 9, col: 5, dir: 'S', capacity: 2, halfSlots: 1 },
      { id: 'v_13', type: 'micro', color: c0, row: 9, col: 6, dir: 'S', capacity: 2, halfSlots: 1 },
      { id: 'v_14', type: 'standard', color: c1, row: 7, col: 3, dir: 'W', capacity: 4, halfSlots: 2 },
      { id: 'v_15', type: 'standard', color: c2, row: 7, col: 7, dir: 'W', capacity: 4, halfSlots: 2 },
      { id: 'v_16', type: 'micro', color: c3, row: 11, col: 2, dir: 'S', capacity: 2, halfSlots: 1 }
    );
    extractionOrder = [...vehicles];
  } else {
    // Stage 3+ & Daily (12x12): >=2 limo, >=5 micro, >=6 standard, >=1 button+gate, >=3 one_way, >=4 mystery, >=6 blocked
    grid[5][5] = { type: 'obstacle' };
    grid[5][6] = { type: 'obstacle' };
    grid[6][5] = { type: 'obstacle' };
    grid[6][6] = { type: 'obstacle' };
    grid[3][9] = { type: 'obstacle' };
    grid[4][10] = { type: 'obstacle' };
    grid[0][11] = { type: 'one_way', arrowDir: 'E' };
    grid[1][11] = { type: 'one_way', arrowDir: 'E' };
    grid[10][11] = { type: 'one_way', arrowDir: 'E' };
    grid[11][2] = { type: 'one_way', arrowDir: 'S' };
    grid[0][2] = { type: 'button', gateId: 'g_1' };
    grid[8][1] = { type: 'gate', gateId: 'g_1' };

    vehicles.push(
      { id: 'v_1', type: 'limousine', color: c0, row: 1, col: 3, dir: 'E', capacity: 8, halfSlots: 2 },
      { id: 'v_2', type: 'standard', color: c1, row: 1, col: 2, dir: 'N', capacity: 4, halfSlots: 2 },
      { id: 'v_3', type: 'limousine', color: c2, row: 10, col: 5, dir: 'E', capacity: 8, halfSlots: 2 },
      { id: 'v_4', type: 'micro', color: c3, row: 0, col: 5, dir: 'E', capacity: 2, halfSlots: 1 },
      { id: 'v_5', type: 'standard', color: c0, row: 2, col: 2, dir: 'N', capacity: 4, halfSlots: 2 },
      { id: 'v_6', type: 'micro', color: c1, row: 2, col: 3, dir: 'N', capacity: 2, halfSlots: 1 },
      { id: 'v_7', type: 'micro', color: c2, row: 2, col: 4, dir: 'N', capacity: 2, halfSlots: 1 },
      { id: 'v_8', type: 'standard', color: c3, row: 3, col: 2, dir: 'N', capacity: 4, halfSlots: 2 },
      { id: 'v_9', type: 'standard', color: c0, row: 8, col: 2, dir: 'W', capacity: 4, halfSlots: 2 },
      { id: 'v_10', type: 'standard', color: c1, row: 8, col: 5, dir: 'W', capacity: 4, halfSlots: 2 },
      { id: 'v_11', type: 'standard', color: c2, row: 8, col: 8, dir: 'W', capacity: 4, halfSlots: 2 },
      { id: 'v_12', type: 'micro', color: c3, row: 9, col: 5, dir: 'S', capacity: 2, halfSlots: 1 },
      { id: 'v_13', type: 'micro', color: c0, row: 9, col: 6, dir: 'S', capacity: 2, halfSlots: 1 },
      { id: 'v_14', type: 'standard', color: c1, row: 7, col: 3, dir: 'W', capacity: 4, halfSlots: 2 },
      { id: 'v_15', type: 'standard', color: c2, row: 7, col: 7, dir: 'W', capacity: 4, halfSlots: 2 },
      { id: 'v_16', type: 'micro', color: c3, row: 10, col: 2, dir: 'S', capacity: 2, halfSlots: 1 }
    );
    extractionOrder = [...vehicles];
  }

  // Build deterministic queue matching extraction order with safe interleaving
  const rawQueue: Passenger[] = [];
  let pid = 0;
  for (let i = 0; i < extractionOrder.length; i += 1) {
    const v = extractionOrder[i];
    for (let k = 0; k < v.capacity; k += 1) {
      pid += 1;
      rawQueue.push({
        id: `p_${pid}`,
        color: v.color,
        isMystery: false,
        revealed: true,
      });
    }
  }

  const minMystery =
    config.mode === 'daily'
      ? 4
      : config.stageNumber === 1
        ? 2
        : config.stageNumber === 2
          ? 3
          : 3;

  const queue = applyMysteryPassengers(rawQueue, minMystery, minMystery + 1, prng);

  return {
    id: `shuttle_fallback_${config.mode}_${config.stageNumber}`,
    seed,
    mode: config.mode,
    stageNumber: config.stageNumber,
    rows: size,
    cols: size,
    grid,
    vehicles,
    queue,
  };
}

export function generateLevel(
  seed: string,
  config: GenerationConfig
): ShuttleLevel {
  for (let attempt = 0; attempt < MAX_GEN_ATTEMPTS; attempt += 1) {
    const candidate = tryGenerateAttempt(seed, config, attempt);
    if (candidate !== null) {
      return candidate;
    }
  }

  const fallback = createParametricFallbackLevel(seed, config);
  return fallback;
}
