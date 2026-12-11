import {
  dispatchVehicle,
  evaluateGameStatus,
  findExitPath,
  getRemainingHalfSlots,
  getUsedHalfSlots,
  createInitialState,
} from './simulator.js';
import {
  MAX_SOLVER_STATES,
  type ShuttleGameState,
  type ShuttleLevel,
  type SolverResult,
} from './types.js';

interface SearchNode {
  readonly state: ShuttleGameState;
  readonly moves: string[];
  readonly priority: number;
}

class MinHeap {
  private readonly items: SearchNode[] = [];

  public get size(): number {
    return this.items.length;
  }

  public push(node: SearchNode): void {
    this.items.push(node);
    this.bubbleUp(this.items.length - 1);
  }

  public pop(): SearchNode | undefined {
    if (this.items.length === 0) {
      return undefined;
    }
    const top = this.items[0];
    const last = this.items.pop();
    if (this.items.length > 0 && last !== undefined) {
      this.items[0] = last;
      this.sinkDown(0);
    }
    return top;
  }

  private bubbleUp(index: number): void {
    let idx = index;
    while (idx > 0) {
      const parentIdx = (idx - 1) >> 1;
      if (this.items[idx].priority >= this.items[parentIdx].priority) {
        break;
      }
      const tmp = this.items[idx];
      this.items[idx] = this.items[parentIdx];
      this.items[parentIdx] = tmp;
      idx = parentIdx;
    }
  }

  private sinkDown(index: number): void {
    let idx = index;
    const len = this.items.length;
    while (true) {
      const left = idx * 2 + 1;
      const right = idx * 2 + 2;
      let smallest = idx;

      if (left < len && this.items[left].priority < this.items[smallest].priority) {
        smallest = left;
      }
      if (right < len && this.items[right].priority < this.items[smallest].priority) {
        smallest = right;
      }
      if (smallest === idx) {
        break;
      }
      const tmp = this.items[idx];
      this.items[idx] = this.items[smallest];
      this.items[smallest] = tmp;
      idx = smallest;
    }
  }
}

export function buildVehicleIndexMap(level: ShuttleLevel): Map<string, number> {
  const map = new Map<string, number>();
  for (let i = 0; i < level.vehicles.length; i += 1) {
    map.set(level.vehicles[i].id, i);
  }
  return map;
}

export function buildGateIndexMap(level: ShuttleLevel): Map<string, number> {
  const gateIds = new Set<string>();
  for (let r = 0; r < level.rows; r += 1) {
    for (let c = 0; c < level.cols; c += 1) {
      const cell = level.grid[r][c];
      if ((cell.type === 'gate' || cell.type === 'button') && cell.gateId) {
        gateIds.add(cell.gateId);
      }
    }
  }
  const sorted = Array.from(gateIds).sort();
  const map = new Map<string, number>();
  for (let i = 0; i < sorted.length; i += 1) {
    map.set(sorted[i], i);
  }
  return map;
}

export function computeSolverStateKey(
  state: ShuttleGameState,
  vehicleIndexById: ReadonlyMap<string, number>,
  gateIndexById: ReadonlyMap<string, number>,
  totalQueueLength: number
): string {
  let remainingVehiclesMask = BigInt(0);
  for (let i = 0; i < state.vehiclesOnGrid.length; i += 1) {
    const idx = vehicleIndexById.get(state.vehiclesOnGrid[i].id);
    if (idx !== undefined) {
      remainingVehiclesMask |= BigInt(1) << BigInt(idx);
    }
  }

  let openGatesMask = BigInt(0);
  for (let i = 0; i < state.openGates.length; i += 1) {
    const idx = gateIndexById.get(state.openGates[i]);
    if (idx !== undefined) {
      openGatesMask |= BigInt(1) << BigInt(idx);
    }
  }

  const queueIndex = totalQueueLength - state.queue.length;
  const stationSig = state.stationVehicles
    .map((v) => `${v.color[0]}${v.boarded}/${v.capacity}:${v.halfSlots}`)
    .sort()
    .join(',');

  return `${remainingVehiclesMask.toString(36)}|${openGatesMask.toString(36)}|${queueIndex}|${stationSig}`;
}

function computePriority(
  state: ShuttleGameState,
  totalQueueLength: number,
  movesCount: number,
  matchedHeadOrOpenedGate: boolean
): number {
  const queueIndex = totalQueueLength - state.queue.length;
  const usedHalfSlots = getUsedHalfSlots(state.stationVehicles);
  const partialBonus = state.stationVehicles.reduce((acc, v) => acc + v.boarded, 0);
  return (
    -queueIndex * 120 -
    partialBonus * 25 +
    usedHalfSlots * 14 +
    movesCount * 6 -
    (matchedHeadOrOpenedGate ? 30 : 0)
  );
}

export function verifySolvable(
  level: ShuttleLevel,
  maxStates: number = MAX_SOLVER_STATES
): SolverResult {
  const initial = evaluateGameStatus(createInitialState(level));
  if (initial.status === 'won') {
    return {
      solvable: true,
      solutionMoves: [],
      visitedStates: 1,
      truncated: false,
    };
  }
  if (initial.status === 'failed') {
    return {
      solvable: false,
      solutionMoves: [],
      visitedStates: 1,
      truncated: false,
    };
  }

  const totalQueueLength = level.queue.length;
  const vehicleIndexById = buildVehicleIndexMap(level);
  const gateIndexById = buildGateIndexMap(level);
  const visited = new Set<string>();
  const heap = new MinHeap();

  const initialKey = computeSolverStateKey(
    initial,
    vehicleIndexById,
    gateIndexById,
    totalQueueLength
  );
  visited.add(initialKey);
  heap.push({
    state: initial,
    moves: [],
    priority: computePriority(initial, totalQueueLength, 0, false),
  });

  let visitedStates = 1;

  while (heap.size > 0) {
    const current = heap.pop();
    if (!current) {
      break;
    }

    const remHalfSlots = getRemainingHalfSlots(current.state);
    const frontColor = current.state.queue[0]?.color;

    for (let i = 0; i < current.state.vehiclesOnGrid.length; i += 1) {
      const candidate = current.state.vehiclesOnGrid[i];
      if (candidate.halfSlots > remHalfSlots) {
        continue;
      }
      if (findExitPath(current.state, candidate.id) === null) {
        continue;
      }

      const result = dispatchVehicle(current.state, candidate.id);
      if (!result.accepted) {
        continue;
      }

      const nextMoves = [...current.moves, candidate.id];
      if (result.state.status === 'won') {
        return {
          solvable: true,
          solutionMoves: nextMoves,
          visitedStates,
          truncated: false,
        };
      }

      if (result.state.status === 'failed') {
        continue;
      }

      const nextKey = computeSolverStateKey(
        result.state,
        vehicleIndexById,
        gateIndexById,
        totalQueueLength
      );
      if (visited.has(nextKey)) {
        continue;
      }

      if (visitedStates >= maxStates) {
        return {
          solvable: false,
          solutionMoves: [],
          visitedStates,
          truncated: true,
        };
      }

      visited.add(nextKey);
      visitedStates += 1;

      const matchedOrGate =
        candidate.color === frontColor || result.activatedGates.length > 0;
      heap.push({
        state: result.state,
        moves: nextMoves,
        priority: computePriority(
          result.state,
          totalQueueLength,
          nextMoves.length,
          matchedOrGate
        ),
      });
    }
  }

  return {
    solvable: false,
    solutionMoves: [],
    visitedStates,
    truncated: false,
  };
}
