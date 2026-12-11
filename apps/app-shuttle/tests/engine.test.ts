import test from 'node:test';
import assert from 'node:assert/strict';

import {
  MAX_STATION_HALF_SLOTS,
  VEHICLE_SPECS,
  type GridVehicle,
  type Passenger,
  type ShuttleColor,
  type ShuttleLevel,
  type TileCell,
} from '../src/engine/types.js';
import {
  createInitialState,
  dispatchVehicle,
  findExitPath,
  getRemainingHalfSlots,
  inspectVehicleExit,
} from '../src/engine/simulator.js';
import { verifySolvable } from '../src/engine/solver.js';
import { generateLevel, verifyNoBlindGuess } from '../src/engine/generator.js';

function makeEmptyGrid(rows: number, cols: number): TileCell[][] {
  return Array.from({ length: rows }, () =>
    Array.from({ length: cols }, (): TileCell => ({ type: 'empty' }))
  );
}

function makePassengers(colors: readonly ShuttleColor[], mysteryIndices: readonly number[] = []): Passenger[] {
  const mysterySet = new Set(mysteryIndices);
  return colors.map((color, idx) => ({
    id: `p_${idx + 1}`,
    color,
    isMystery: mysterySet.has(idx),
    revealed: idx === 0 ? true : !mysterySet.has(idx),
  }));
}

function replaySolution(level: ShuttleLevel, moves: readonly string[]) {
  let state = createInitialState(level);
  for (let i = 0; i < moves.length; i += 1) {
    const res = dispatchVehicle(state, moves[i]);
    assert.equal(res.accepted, true, `Move ${moves[i]} at step ${i} should be accepted`);
    state = res.state;
  }
  return state;
}

test('standard 4-seat shuttle boards 4 matching passengers, honors deterministic tie-breaker, and departs', () => {
  const grid = makeEmptyGrid(3, 3);
  const vehicles: GridVehicle[] = [
    { id: 'v1', type: 'standard', color: 'cyan', row: 0, col: 0, ...VEHICLE_SPECS.standard, capacity: 4, halfSlots: 2 },
    { id: 'v2', type: 'standard', color: 'cyan', row: 0, col: 2, ...VEHICLE_SPECS.standard, capacity: 4, halfSlots: 2 },
    { id: 'v3', type: 'standard', color: 'purple', row: 2, col: 0, ...VEHICLE_SPECS.standard, capacity: 4, halfSlots: 2 },
    { id: 'v4', type: 'micro', color: 'emerald', row: 2, col: 2, ...VEHICLE_SPECS.micro, capacity: 2, halfSlots: 1 },
  ];

  // Queue starts with purple (so both cyan shuttles dock before boarding begins), then 5 cyan, then 3 purple, then emerald blocker
  const queue = makePassengers([
    'purple',
    'cyan', 'cyan', 'cyan', 'cyan', 'cyan',
    'purple', 'purple', 'purple',
    'emerald', 'emerald',
    'cyan', 'cyan', 'cyan',
  ]);

  const level: ShuttleLevel = {
    id: 'test-standard',
    seed: 'test-standard',
    mode: 'practice',
    stageNumber: 1,
    rows: 3,
    cols: 3,
    grid,
    vehicles,
    queue,
  };

  let state = createInitialState(level);
  // Dock v1 (cyan) and v2 (cyan) while purple is at front
  let res = dispatchVehicle(state, 'v1');
  assert.equal(res.accepted, true);
  state = res.state;
  assert.equal(state.stationVehicles.length, 1);
  assert.equal(getRemainingHalfSlots(state), MAX_STATION_HALF_SLOTS - 2);

  res = dispatchVehicle(state, 'v2');
  assert.equal(res.accepted, true);
  state = res.state;
  assert.equal(state.stationVehicles.length, 2);
  assert.equal(getRemainingHalfSlots(state), MAX_STATION_HALF_SLOTS - 4);

  // Now dispatch v3 (purple) -> purple[0] boards v3, then 5 cyans board:
  // First 4 cyans fill v1 (earliest docked index when tied at 0 boarded), v1 departs!
  // 5th cyan boards v2, then remaining 3 purples fill v3 -> v3 departs!
  res = dispatchVehicle(state, 'v3');
  assert.equal(res.accepted, true);
  state = res.state;

  assert.equal(res.departedVehicles.length, 2);
  assert.deepEqual(res.departedVehicles.map((d) => d.id), ['v1', 'v3']);
  assert.equal(state.stationVehicles.length, 1);
  assert.equal(state.stationVehicles[0].id, 'v2');
  assert.equal(state.stationVehicles[0].boarded, 1);
  assert.equal(state.queue.length, 5);
  assert.equal(getRemainingHalfSlots(state), 6);

  // Dispatch v4 (emerald) -> boards 2 emerald, then remaining 3 cyans finish v2 -> won!
  const finalRes = dispatchVehicle(state, 'v4');
  assert.equal(finalRes.accepted, true);
  assert.equal(finalRes.state.status, 'won');
});

test('limousine 2-cell 8-seat shuttle enforces directional straight-line exit and boards 8 passengers', () => {
  const grid = makeEmptyGrid(4, 4);
  const vehicles: GridVehicle[] = [
    // Limousine at rear(1,0), front(1,1) facing East -> blocked by blocker at (1,2)
    { id: 'limo', type: 'limousine', color: 'emerald', row: 1, col: 0, dir: 'E', capacity: 8, halfSlots: 2 },
    { id: 'blocker', type: 'micro', color: 'amber', row: 1, col: 2, capacity: 2, halfSlots: 1 },
  ];
  const queue = makePassengers([
    'amber', 'amber',
    'emerald', 'emerald', 'emerald', 'emerald', 'emerald', 'emerald', 'emerald', 'emerald',
  ]);

  const level: ShuttleLevel = {
    id: 'test-limo',
    seed: 'test-limo',
    mode: 'practice',
    stageNumber: 2,
    rows: 4,
    cols: 4,
    grid,
    vehicles,
    queue,
  };

  let state = createInitialState(level);
  assert.equal(findExitPath(state, 'limo'), null);
  const blockedRes = dispatchVehicle(state, 'limo');
  assert.equal(blockedRes.accepted, false);
  assert.equal(blockedRes.rejectReason, 'BLOCKED');
  assert.equal(blockedRes.state.movesCount, 0);

  // Dispatch blocker first -> amber boards & departs
  const unblockRes = dispatchVehicle(state, 'blocker');
  assert.equal(unblockRes.accepted, true);
  state = unblockRes.state;
  assert.equal(state.stationVehicles.length, 0);

  // Now limo has straight-line exit path [(1,1), (1,2), (1,3)]
  const limoPath = findExitPath(state, 'limo');
  assert.deepEqual(limoPath, [
    { row: 1, col: 1 },
    { row: 1, col: 2 },
    { row: 1, col: 3 },
  ]);

  const limoRes = dispatchVehicle(state, 'limo');
  assert.equal(limoRes.accepted, true);
  assert.equal(limoRes.boardingEvents.length, 8);
  assert.equal(limoRes.departedVehicles.length, 1);
  assert.equal(limoRes.departedVehicles[0].id, 'limo');
  assert.equal(limoRes.state.status, 'won');
});

test('micro 2-seat 0.5-slot pods allow 8 simultaneous pods or 3 standard + 2 micro = 8 half-slots', () => {
  // Case A: 8 micro pods dock simultaneously while purple blocks queue[0]
  const gridA = makeEmptyGrid(4, 4);
  const micros: GridVehicle[] = [];
  for (let i = 0; i < 8; i += 1) {
    micros.push({
      id: `m_${i}`,
      type: 'micro',
      color: 'cyan',
      row: Math.floor(i / 4) * 3,
      col: i % 4,
      capacity: 2,
      halfSlots: 1,
    });
  }
  const extraMicro: GridVehicle = {
    id: 'm_extra',
    type: 'micro',
    color: 'purple',
    row: 1,
    col: 0,
    capacity: 2,
    halfSlots: 1,
  };

  const levelA: ShuttleLevel = {
    id: 'test-8-micro',
    seed: 'test-8-micro',
    mode: 'practice',
    stageNumber: 1,
    rows: 4,
    cols: 4,
    grid: gridA,
    vehicles: [...micros, extraMicro],
    queue: makePassengers([
      'purple', 'purple',
      ...Array<ShuttleColor>(16).fill('cyan'),
    ]),
  };

  let stateA = createInitialState(levelA);
  for (let i = 0; i < 8; i += 1) {
    const res = dispatchVehicle(stateA, `m_${i}`);
    assert.equal(res.accepted, true, `Micro pod ${i} should fit in half-slot ${i + 1}/8`);
    stateA = res.state;
  }
  assert.equal(stateA.stationVehicles.length, 8);
  assert.equal(getRemainingHalfSlots(stateA), 0);
  // All 8 half-slots full with no match for queue[0] -> immediate STATION_FULL failure
  assert.equal(stateA.status, 'failed');
  assert.equal(stateA.failReason, 'STATION_FULL');

  // Case B: 3 standard (6 half-slots) + 2 micro (2 half-slots) = 8 half-slots,
  // plus SLOT_INSUFFICIENT rejection when remainingHalfSlots === 1 and dispatching a standard shuttle (2 half-slots)
  const gridB = makeEmptyGrid(3, 3);
  const levelB: ShuttleLevel = {
    id: 'test-mixed-slots',
    seed: 'test-mixed-slots',
    mode: 'practice',
    stageNumber: 1,
    rows: 3,
    cols: 3,
    grid: gridB,
    vehicles: [
      { id: 's1', type: 'standard', color: 'cyan', row: 0, col: 0, capacity: 4, halfSlots: 2 },
      { id: 's2', type: 'standard', color: 'cyan', row: 0, col: 1, capacity: 4, halfSlots: 2 },
      { id: 's3', type: 'standard', color: 'cyan', row: 0, col: 2, capacity: 4, halfSlots: 2 },
      { id: 's_extra', type: 'standard', color: 'amber', row: 1, col: 0, capacity: 4, halfSlots: 2 },
      { id: 'm1', type: 'micro', color: 'amber', row: 2, col: 0, capacity: 2, halfSlots: 1 },
      { id: 'm2', type: 'micro', color: 'purple', row: 2, col: 2, capacity: 2, halfSlots: 1 },
    ],
    queue: makePassengers([
      'purple', 'purple',
      'amber', 'amber', 'amber', 'amber', 'amber', 'amber',
      ...Array<ShuttleColor>(12).fill('cyan'),
    ]),
  };

  let stateB = createInitialState(levelB);
  stateB = dispatchVehicle(stateB, 's1').state;
  stateB = dispatchVehicle(stateB, 's2').state;
  stateB = dispatchVehicle(stateB, 's3').state;
  stateB = dispatchVehicle(stateB, 'm1').state;
  assert.equal(getRemainingHalfSlots(stateB), 1);

  // s_extra needs 2 half-slots while only 1 remains -> rejected with SLOT_INSUFFICIENT, game stays playing (m2 fits!)
  const slotReject = dispatchVehicle(stateB, 's_extra');
  assert.equal(slotReject.accepted, false);
  assert.equal(slotReject.rejectReason, 'SLOT_INSUFFICIENT');
  assert.equal(slotReject.state.status, 'playing');
  assert.equal(slotReject.state.movesCount, 4);

  // m2 (1 half-slot) fits cleanly, boards 2 purple, triggers cascade for m1 (amber), freeing space for s_extra!
  const m2Res = dispatchVehicle(slotReject.state, 'm2');
  assert.equal(m2Res.accepted, true);
  assert.equal(m2Res.state.status, 'playing');
  const finalRes = dispatchVehicle(m2Res.state, 's_extra');
  assert.equal(finalRes.accepted, true);
  assert.equal(finalRes.state.status, 'won');
});

test('mystery (?) passenger stays hidden at index > 0 and reveals only upon reaching queue[0]', () => {
  const grid = makeEmptyGrid(3, 3);
  const level: ShuttleLevel = {
    id: 'test-mystery',
    seed: 'test-mystery',
    mode: 'practice',
    stageNumber: 1,
    rows: 3,
    cols: 3,
    grid,
    vehicles: [
      { id: 'v1', type: 'micro', color: 'cyan', row: 0, col: 0, capacity: 2, halfSlots: 1 },
      { id: 'v2', type: 'micro', color: 'amber', row: 0, col: 2, capacity: 2, halfSlots: 1 },
    ],
    queue: makePassengers(['cyan', 'cyan', 'amber', 'amber'], [2]),
  };

  let state = createInitialState(level);
  assert.equal(state.queue[0].revealed, true);
  assert.equal(state.queue[1].revealed, true);
  assert.equal(state.queue[2].isMystery, true);
  assert.equal(state.queue[2].revealed, false);

  // Dock amber first: queue[0..1] are cyan so mystery at index 2 must STILL remain hidden
  state = dispatchVehicle(state, 'v2').state;
  assert.equal(state.queue.length, 4);
  assert.equal(state.queue[2].isMystery, true);
  assert.equal(state.queue[2].revealed, false);

  // Partial step: test 1 passenger ahead of mystery staying hidden before reaching index 0
  const grid2 = makeEmptyGrid(3, 3);
  const levelPartial: ShuttleLevel = {
    id: 'test-mystery-partial',
    seed: 'test-mystery-partial',
    mode: 'practice',
    stageNumber: 1,
    rows: 3,
    cols: 3,
    grid: grid2,
    vehicles: [
      { id: 'v_cyan', type: 'micro', color: 'cyan', row: 0, col: 0, capacity: 2, halfSlots: 1 },
      { id: 'v_purple', type: 'micro', color: 'purple', row: 0, col: 2, capacity: 2, halfSlots: 1 },
      { id: 'v_amber', type: 'micro', color: 'amber', row: 2, col: 0, capacity: 2, halfSlots: 1 },
    ],
    queue: makePassengers(['cyan', 'cyan', 'purple', 'amber', 'amber', 'purple'], [3]),
  };

  let pState = createInitialState(levelPartial);
  assert.equal(pState.queue[3].isMystery, true);
  assert.equal(pState.queue[3].revealed, false);

  // Dispatch cyan: 2 cyans board, now queue[0] is purple and mystery (amber) moved to index 1 -> STILL hidden!
  pState = dispatchVehicle(pState, 'v_cyan').state;
  assert.equal(pState.queue[0].color, 'purple');
  assert.equal(pState.queue[1].isMystery, true);
  assert.equal(pState.queue[1].revealed, false);

  // Dispatch purple: purple boards, now mystery reaches queue[0] -> REVEALED!
  pState = dispatchVehicle(pState, 'v_purple').state;
  assert.equal(pState.queue[0].isMystery, true);
  assert.equal(pState.queue[0].color, 'amber');
  assert.equal(pState.queue[0].revealed, true);
});

test('directional 1x1 vehicles enforce straight-line blocking by front vehicles and unblock once cleared', () => {
  const grid = makeEmptyGrid(4, 4);
  const level: ShuttleLevel = {
    id: 'test-directional-1x1',
    seed: 'test-directional-1x1',
    mode: 'practice',
    stageNumber: 1,
    rows: 4,
    cols: 4,
    grid,
    vehicles: [
      // v_front sits at (0,2) facing N; v_mid at (1,2) facing N is blocked by v_front;
      // v_side at (1,1) facing E is ALSO blocked by v_mid!
      { id: 'v_front', type: 'micro', color: 'cyan', row: 0, col: 2, dir: 'N', capacity: 2, halfSlots: 1 },
      { id: 'v_mid', type: 'standard', color: 'purple', row: 1, col: 2, dir: 'N', capacity: 4, halfSlots: 2 },
      { id: 'v_side', type: 'micro', color: 'emerald', row: 1, col: 1, dir: 'E', capacity: 2, halfSlots: 1 },
    ],
    queue: makePassengers([
      'cyan', 'cyan',
      'purple', 'purple', 'purple', 'purple',
      'emerald', 'emerald',
    ]),
  };

  let state = createInitialState(level);

  // Even though (1,0) and (2,2) are empty, directional straight-line vehicles cannot detour!
  const midInsp = inspectVehicleExit(state, 'v_mid');
  assert.equal(midInsp.exitPath, null);
  assert.equal(midInsp.blockInfo?.kind, 'vehicle');
  assert.equal(midInsp.blockInfo?.blockerVehicleId, 'v_front');
  assert.deepEqual(midInsp.blockInfo?.blockerCell, { row: 0, col: 2 });

  const blockedDispatch = dispatchVehicle(state, 'v_mid');
  assert.equal(blockedDispatch.accepted, false);
  assert.equal(blockedDispatch.rejectReason, 'BLOCKED');
  assert.equal(blockedDispatch.blockInfo?.blockerVehicleId, 'v_front');

  const sideInsp = inspectVehicleExit(state, 'v_side');
  assert.equal(sideInsp.exitPath, null);
  assert.equal(sideInsp.blockInfo?.kind, 'vehicle');
  assert.equal(sideInsp.blockInfo?.blockerVehicleId, 'v_mid');

  // Clear v_front -> now v_mid exits North cleanly (v_side still blocked by v_mid until v_mid leaves)
  state = dispatchVehicle(state, 'v_front').state;
  assert.deepEqual(findExitPath(state, 'v_mid'), [
    { row: 1, col: 2 },
    { row: 0, col: 2 },
  ]);
  assert.equal(findExitPath(state, 'v_side'), null);

  state = dispatchVehicle(state, 'v_mid').state;
  assert.deepEqual(findExitPath(state, 'v_side'), [
    { row: 1, col: 1 },
    { row: 1, col: 2 },
    { row: 1, col: 3 },
  ]);

  const winRes = dispatchVehicle(state, 'v_side');
  assert.equal(winRes.accepted, true);
  assert.equal(winRes.state.status, 'won');
});

test('one_way tile enforces 1x1 exit/head-on rules and limousine 2-cell directional rules', () => {
  const grid = makeEmptyGrid(3, 3);
  // Top-left (0,0) is one_way pointing South; leaving East from (0,0) is forbidden!
  grid[0][0] = { type: 'one_way', arrowDir: 'S' };
  // (1,0) is obstacle, (0,1) is one_way pointing W (head-on from (0,0) moving E is forbidden!)
  grid[1][0] = { type: 'obstacle' };
  grid[0][1] = { type: 'one_way', arrowDir: 'W' };

  const level1x1: ShuttleLevel = {
    id: 'test-oneway-1x1',
    seed: 'test-oneway-1x1',
    mode: 'practice',
    stageNumber: 3,
    rows: 3,
    cols: 3,
    grid,
    vehicles: [
      { id: 'v_trapped', type: 'micro', color: 'cyan', row: 0, col: 0, dir: 'E', capacity: 2, halfSlots: 1 },
    ],
    queue: makePassengers(['cyan', 'cyan']),
  };

  const state1x1 = createInitialState(level1x1);
  assert.equal(findExitPath(state1x1, 'v_trapped'), null);

  // Now allow (0,1) to point E: still v_trapped at (0,0) has one_way S, so moving E is forbidden!
  grid[0][1] = { type: 'one_way', arrowDir: 'E' };
  assert.equal(findExitPath(createInitialState(level1x1), 'v_trapped'), null);

  // Change (0,0) to one_way E -> now v_trapped can leave E -> (0,1) -> (0,2) -> exit!
  grid[0][0] = { type: 'one_way', arrowDir: 'E' };
  const path1x1 = findExitPath(createInitialState(level1x1), 'v_trapped');
  assert.deepEqual(path1x1, [
    { row: 0, col: 0 },
    { row: 0, col: 1 },
    { row: 0, col: 2 },
  ]);

  // Limousine 2-cell one-way rule
  const limoGrid = makeEmptyGrid(3, 4);
  limoGrid[1][0] = { type: 'one_way', arrowDir: 'N' }; // rearCell conflict!
  const limoLevel: ShuttleLevel = {
    id: 'test-oneway-limo',
    seed: 'test-oneway-limo',
    mode: 'practice',
    stageNumber: 3,
    rows: 3,
    cols: 4,
    grid: limoGrid,
    vehicles: [
      { id: 'limo', type: 'limousine', color: 'emerald', row: 1, col: 0, dir: 'E', capacity: 8, halfSlots: 2 },
    ],
    queue: makePassengers(Array<ShuttleColor>(8).fill('emerald')),
  };
  assert.equal(findExitPath(createInitialState(limoLevel), 'limo'), null);

  limoGrid[1][0] = { type: 'one_way', arrowDir: 'E' };
  limoGrid[1][2] = { type: 'one_way', arrowDir: 'S' }; // exit path conflict!
  assert.equal(findExitPath(createInitialState(limoLevel), 'limo'), null);

  limoGrid[1][2] = { type: 'one_way', arrowDir: 'E' };
  const limoPath = findExitPath(createInitialState(limoLevel), 'limo');
  assert.deepEqual(limoPath, [
    { row: 1, col: 1 },
    { row: 1, col: 2 },
    { row: 1, col: 3 },
  ]);
});

test('button tile permanently opens matching gate tiles upon vehicle crossing/exit', () => {
  const grid = makeEmptyGrid(4, 3);
  // v_gated at (2,1) is surrounded by obstacles except North (1,1) which has closed gate g_1
  grid[2][0] = { type: 'obstacle' };
  grid[2][2] = { type: 'obstacle' };
  grid[3][1] = { type: 'obstacle' };
  grid[1][1] = { type: 'gate', gateId: 'g_1' };
  // button g_1 sits on (0,1); (0,0) is one_way East so v_opener MUST cross (0,1) to exit North
  grid[0][0] = { type: 'one_way', arrowDir: 'E' };
  grid[0][1] = { type: 'button', gateId: 'g_1' };
  grid[1][0] = { type: 'obstacle' };

  const level: ShuttleLevel = {
    id: 'test-gate',
    seed: 'test-gate',
    mode: 'practice',
    stageNumber: 3,
    rows: 4,
    cols: 3,
    grid,
    vehicles: [
      { id: 'v_opener', type: 'micro', color: 'cyan', row: 0, col: 0, dir: 'E', capacity: 2, halfSlots: 1 },
      { id: 'v_gated', type: 'micro', color: 'purple', row: 2, col: 1, dir: 'N', capacity: 2, halfSlots: 1 },
    ],
    queue: makePassengers(['cyan', 'cyan', 'purple', 'purple']),
  };

  let state = createInitialState(level);
  assert.equal(findExitPath(state, 'v_gated'), null);

  const openerRes = dispatchVehicle(state, 'v_opener');
  assert.equal(openerRes.accepted, true);
  assert.deepEqual(openerRes.activatedGates, ['g_1']);
  state = openerRes.state;
  assert.deepEqual(state.openGates, ['g_1']);

  // Now v_gated can pass through (1,1) -> (0,1) and win!
  const gatedPath = findExitPath(state, 'v_gated');
  assert.ok(gatedPath !== null && gatedPath.length >= 2);

  const gatedRes = dispatchVehicle(state, 'v_gated');
  assert.equal(gatedRes.accepted, true);
  assert.equal(gatedRes.state.status, 'won');
});

test('gridlock detection catches empty-grid unboardable queue and blocked-grid deadlock', () => {
  // Case A: vehiclesOnGrid becomes empty while queue still has passengers
  const gridA = makeEmptyGrid(3, 3);
  const levelA: ShuttleLevel = {
    id: 'test-empty-gridlock',
    seed: 'test-empty-gridlock',
    mode: 'practice',
    stageNumber: 1,
    rows: 3,
    cols: 3,
    grid: gridA,
    vehicles: [
      { id: 'v1', type: 'micro', color: 'cyan', row: 0, col: 0, capacity: 2, halfSlots: 1 },
    ],
    queue: makePassengers(['purple', 'purple']),
  };

  const resA = dispatchVehicle(createInitialState(levelA), 'v1');
  assert.equal(resA.accepted, true);
  assert.equal(resA.state.status, 'failed');
  assert.equal(resA.state.failReason, 'GRIDLOCK');

  // Case B: remaining vehicle exists on grid with plenty of station slots, but is permanently blocked
  const gridB = makeEmptyGrid(3, 3);
  gridB[1][0] = { type: 'obstacle' };
  gridB[1][2] = { type: 'obstacle' };
  gridB[0][1] = { type: 'obstacle' };
  gridB[2][1] = { type: 'obstacle' };
  const levelB: ShuttleLevel = {
    id: 'test-blocked-gridlock',
    seed: 'test-blocked-gridlock',
    mode: 'practice',
    stageNumber: 1,
    rows: 3,
    cols: 3,
    grid: gridB,
    vehicles: [
      { id: 'v_free', type: 'micro', color: 'cyan', row: 0, col: 0, capacity: 2, halfSlots: 1 },
      { id: 'v_stuck', type: 'micro', color: 'purple', row: 1, col: 1, capacity: 2, halfSlots: 1 },
    ],
    queue: makePassengers(['cyan', 'cyan', 'purple', 'purple']),
  };

  const resB = dispatchVehicle(createInitialState(levelB), 'v_free');
  assert.equal(resB.accepted, true);
  assert.equal(resB.state.status, 'failed');
  assert.equal(resB.state.failReason, 'GRIDLOCK');
});

test('generateLevel produces valid, spawn-safe, solvable levels across stages 1 to 10', () => {
  for (let stage = 1; stage <= 10; stage += 1) {
    const seed = `veranex-shuttle-stage-${stage}`;
    const level = generateLevel(seed, { mode: 'infinite', stageNumber: stage });

    assert.equal(level.rows, 12, `Stage ${stage} should be 12x12`);
    assert.equal(level.cols, 12);

    // Spawn invariant & directionality check
    const initState = createInitialState(level);
    let initiallyBlocked = 0;
    for (const v of level.vehicles) {
      assert.ok(v.dir !== undefined, `Stage ${stage} vehicle ${v.id} must have explicit dir`);
      if (findExitPath(initState, v.id) === null) {
        initiallyBlocked += 1;
      }
      const tile = level.grid[v.row][v.col];
      assert.notEqual(tile.type, 'button');
      assert.notEqual(tile.type, 'gate');
      assert.notEqual(tile.type, 'obstacle');
    }
    const minBlocked = stage === 1 ? 4 : stage === 2 ? 5 : 6;
    assert.ok(
      initiallyBlocked >= minBlocked,
      `Stage ${stage}: expected >= ${minBlocked} initially blocked vehicles, got ${initiallyBlocked}`
    );

    // Mystery index >= 2 and blind-safe check
    for (let i = 0; i < level.queue.length; i += 1) {
      if (level.queue[i].isMystery) {
        assert.ok(i >= 2, `Stage ${stage} mystery passenger must be at index >= 2`);
      }
    }
    assert.equal(verifyNoBlindGuess(level), true, `Stage ${stage} should be blind-guess safe`);

    const solved = verifySolvable(level);
    assert.equal(solved.solvable, true, `Stage ${stage} must be solvable`);
    const endState = replaySolution(level, solved.solutionMoves);
    assert.equal(endState.status, 'won', `Stage ${stage} solution replay must win`);
  }
});

test('daily challenge generation is deterministic and meets all 12x12 gimmick invariants across multiple dates', () => {
  const dates = ['2026-12-11', '2026-12-12', '2026-12-13', '2026-12-31', '2027-01-01'];

  for (const date of dates) {
    const seed = `veranex-shuttle-daily-${date}`;
    const levelA = generateLevel(seed, {
      mode: 'daily',
      stageNumber: 1,
      challengeDate: date,
    });
    const levelB = generateLevel(seed, {
      mode: 'daily',
      stageNumber: 1,
      challengeDate: date,
    });

    assert.deepEqual(levelA, levelB, `Daily level for ${date} must be deterministic`);
    assert.equal(levelA.rows, 12);
    assert.equal(levelA.cols, 12);

    const limos = levelA.vehicles.filter((v) => v.type === 'limousine').length;
    const micros = levelA.vehicles.filter((v) => v.type === 'micro').length;
    const standards = levelA.vehicles.filter((v) => v.type === 'standard').length;
    assert.ok(limos >= 2, `${date}: expected >= 2 limousines, got ${limos}`);
    assert.ok(micros >= 5, `${date}: expected >= 5 micro, got ${micros}`);
    assert.ok(standards >= 6, `${date}: expected >= 6 standard, got ${standards}`);

    let oneWays = 0;
    const buttons = new Set<string>();
    const gates = new Set<string>();
    for (let r = 0; r < levelA.rows; r += 1) {
      for (let c = 0; c < levelA.cols; c += 1) {
        const cell = levelA.grid[r][c];
        if (cell.type === 'one_way') oneWays += 1;
        if (cell.type === 'button' && cell.gateId) buttons.add(cell.gateId);
        if (cell.type === 'gate' && cell.gateId) gates.add(cell.gateId);
      }
    }
    assert.ok(oneWays >= 3, `${date}: expected >= 3 one_way tiles, got ${oneWays}`);
    assert.ok(gates.size >= 1, `${date}: expected >= 1 button+gate pair`);
    for (const gId of gates) {
      assert.ok(buttons.has(gId), `${date}: gate ${gId} missing button`);
    }

    const mysteries = levelA.queue.filter((p) => p.isMystery).length;
    assert.ok(mysteries >= 4, `${date}: expected >= 4 mystery passengers, got ${mysteries}`);
    assert.equal(verifyNoBlindGuess(levelA), true, `${date}: daily must be blind-guess safe`);

    const solved = verifySolvable(levelA);
    assert.equal(solved.solvable, true, `${date}: daily must be solvable`);
    const endState = replaySolution(levelA, solved.solutionMoves);
    assert.equal(endState.status, 'won', `${date}: daily replay must win`);
  }
});

test('stress: 65 seeds (stages 1..30 and 35 consecutive daily KST dates) satisfy capacity, spawn, gimmick, and replay invariants', () => {
  for (let stage = 1; stage <= 30; stage += 1) {
    const level = generateLevel(`critic-stress-stage-${stage}`, { mode: 'infinite', stageNumber: stage });
    const totalCapacity = level.vehicles.reduce((acc, v) => acc + v.capacity, 0);
    assert.equal(totalCapacity, level.queue.length, `Stage ${stage}: capacity sum must equal queue length`);

    const seenCells = new Set<string>();
    const initStage = createInitialState(level);
    let stageBlocked = 0;
    for (const v of level.vehicles) {
      assert.ok(v.dir !== undefined, `Stage ${stage}: vehicle ${v.id} must have dir`);
      if (findExitPath(initStage, v.id) === null) stageBlocked += 1;
      const cells = v.type === 'limousine'
        ? [
            { row: v.row, col: v.col },
            {
              row: v.row + (v.dir === 'S' ? 1 : v.dir === 'N' ? -1 : 0),
              col: v.col + (v.dir === 'E' ? 1 : v.dir === 'W' ? -1 : 0),
            },
          ]
        : [{ row: v.row, col: v.col }];
      for (const cell of cells) {
        const key = `${cell.row},${cell.col}`;
        assert.equal(seenCells.has(key), false, `Stage ${stage}: overlapping vehicle at ${key}`);
        seenCells.add(key);
        const tile = level.grid[cell.row][cell.col];
        assert.notEqual(tile.type, 'button');
        assert.notEqual(tile.type, 'gate');
        assert.notEqual(tile.type, 'obstacle');
      }
    }
    assert.equal(level.rows, 12, `Stage ${stage}: expected 12 rows`);
    assert.equal(level.cols, 12, `Stage ${stage}: expected 12 cols`);
    assert.ok(stageBlocked >= (stage === 1 ? 4 : stage === 2 ? 5 : 6), `Stage ${stage}: expected blocked vehicles`);

    const solved = verifySolvable(level);
    assert.equal(solved.solvable, true, `Stage ${stage} must be solvable`);
    const endState = replaySolution(level, solved.solutionMoves);
    assert.equal(endState.status, 'won', `Stage ${stage} replay must transition to won`);
  }

  const startMs = Date.parse('2026-12-11T00:00:00Z');
  for (let d = 0; d < 35; d += 1) {
    const dateStr = new Date(startMs + d * 86_400_000).toISOString().slice(0, 10);
    const level = generateLevel(`veranex-shuttle-daily-${dateStr}`, {
      mode: 'daily',
      stageNumber: 1,
      challengeDate: dateStr,
    });
    const totalCapacity = level.vehicles.reduce((acc, v) => acc + v.capacity, 0);
    assert.equal(totalCapacity, level.queue.length, `Daily ${dateStr}: capacity sum must equal queue length`);
    assert.equal(level.rows, 12);
    assert.equal(level.cols, 12);
    assert.ok(level.vehicles.filter((v) => v.type === 'limousine').length >= 2);
    assert.ok(level.vehicles.filter((v) => v.type === 'micro').length >= 5);
    assert.ok(level.vehicles.filter((v) => v.type === 'standard').length >= 6);
    assert.ok(level.queue.filter((p) => p.isMystery).length >= 4);
    assert.ok(level.vehicles.every((v) => v.dir !== undefined), `Daily ${dateStr}: all vehicles must have dir`);
    const dailyInit = createInitialState(level);
    const dailyBlocked = level.vehicles.filter((v) => findExitPath(dailyInit, v.id) === null).length;
    assert.ok(dailyBlocked >= 6, `Daily ${dateStr}: expected >= 6 initially blocked vehicles, got ${dailyBlocked}`);

    const solved = verifySolvable(level);
    assert.equal(solved.solvable, true, `Daily ${dateStr} must be solvable`);
    const endState = replaySolution(level, solved.solutionMoves);
    assert.equal(endState.status, 'won', `Daily ${dateStr} replay must transition to won`);
  }
});

test('boundary: limousine blocked by closed gate, opens button along straight path, and multi-cascade mystery reveal holds', () => {
  const grid = makeEmptyGrid(4, 5);
  grid[0][3] = { type: 'button', gateId: 'g_1' };
  grid[0][4] = { type: 'gate', gateId: 'g_1' };
  const blockedByGate: ShuttleLevel = {
    id: 'test-limo-gate-block',
    seed: 'test-limo-gate-block',
    mode: 'practice',
    stageNumber: 3,
    rows: 4,
    cols: 5,
    grid,
    vehicles: [
      { id: 'limo', type: 'limousine', color: 'cyan', row: 0, col: 0, dir: 'E', capacity: 8, halfSlots: 2 },
    ],
    queue: makePassengers(Array<ShuttleColor>(8).fill('cyan')),
  };
  assert.equal(findExitPath(createInitialState(blockedByGate), 'limo'), null);

  // Move gate to trap micro while limo activates button along its exit path
  grid[0][4] = { type: 'empty' };
  grid[1][2] = { type: 'gate', gateId: 'g_1' };
  grid[2][1] = { type: 'obstacle' };
  grid[2][3] = { type: 'obstacle' };
  grid[3][2] = { type: 'obstacle' };
  blockedByGate.vehicles.push(
    { id: 'gated', type: 'micro', color: 'purple', row: 2, col: 2, capacity: 2, halfSlots: 1 },
  );
  blockedByGate.queue.push(...makePassengers(['purple', 'purple']).map((p, idx) => ({ ...p, id: `p_extra_${idx}` })));

  let st = createInitialState(blockedByGate);
  assert.equal(findExitPath(st, 'gated'), null);
  const limoRes = dispatchVehicle(st, 'limo');
  assert.equal(limoRes.accepted, true);
  assert.deepEqual(limoRes.activatedGates, ['g_1']);
  st = limoRes.state;
  assert.notEqual(findExitPath(st, 'gated'), null);
  assert.equal(dispatchVehicle(st, 'gated').state.status, 'won');

  // Multi-cascade mystery reveal: clearing 6 passengers in one move reveals new queue[0] while keeping queue[1] hidden
  const cascadeGrid = makeEmptyGrid(3, 3);
  const cascadeLevel: ShuttleLevel = {
    id: 'test-cascade-mystery-multi',
    seed: 'test-cascade-mystery-multi',
    mode: 'practice',
    stageNumber: 1,
    rows: 3,
    cols: 3,
    grid: cascadeGrid,
    vehicles: [
      { id: 'v_cyan', type: 'standard', color: 'cyan', row: 0, col: 0, capacity: 4, halfSlots: 2 },
      { id: 'v_purple', type: 'micro', color: 'purple', row: 0, col: 2, capacity: 2, halfSlots: 1 },
      { id: 'v_amber', type: 'micro', color: 'amber', row: 2, col: 0, capacity: 2, halfSlots: 1 },
    ],
    queue: makePassengers(['cyan', 'cyan', 'purple', 'cyan', 'cyan', 'purple', 'amber', 'amber'], [2, 3, 4, 5, 6, 7]),
  };
  let cState = dispatchVehicle(createInitialState(cascadeLevel), 'v_purple').state;
  const cRes = dispatchVehicle(cState, 'v_cyan');
  assert.equal(cRes.accepted, true);
  assert.equal(cRes.boardingEvents.length, 6);
  assert.equal(cRes.state.queue.length, 2);
  assert.equal(cRes.state.queue[0].revealed, true);
  assert.equal(cRes.state.queue[1].revealed, false);
});
