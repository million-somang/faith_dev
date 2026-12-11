export type ShuttleColor = 'cyan' | 'purple' | 'emerald' | 'amber';

export const SHUTTLE_COLORS: readonly ShuttleColor[] = [
  'cyan',
  'purple',
  'emerald',
  'amber',
] as const;

export type ColorSymbol = 'circle' | 'diamond' | 'triangle' | 'square';

export interface ColorToken {
  readonly color: ShuttleColor;
  readonly labelKo: string;
  readonly labelEn: string;
  readonly body: string;
  readonly light: string;
  readonly stroke: string;
  readonly symbol: ColorSymbol;
  readonly glyph: string;
}

export const COLOR_TOKENS: Readonly<Record<ShuttleColor, ColorToken>> = {
  cyan: {
    color: 'cyan',
    labelKo: '스카이 시안',
    labelEn: 'Sky Cyan',
    body: '#0891B2',
    light: '#CFFAFE',
    stroke: '#0E7490',
    symbol: 'circle',
    glyph: '●',
  },
  purple: {
    color: 'purple',
    labelKo: '로열 퍼플',
    labelEn: 'Royal Purple',
    body: '#7C3AED',
    light: '#EDE9FE',
    stroke: '#5B21B6',
    symbol: 'diamond',
    glyph: '◆',
  },
  emerald: {
    color: 'emerald',
    labelKo: '에코 에메랄드',
    labelEn: 'Eco Emerald',
    body: '#059669',
    light: '#D1FAE5',
    stroke: '#047857',
    symbol: 'triangle',
    glyph: '▲',
  },
  amber: {
    color: 'amber',
    labelKo: '선샤인 앰버',
    labelEn: 'Sunshine Amber',
    body: '#D97706',
    light: '#FEF3C7',
    stroke: '#B45309',
    symbol: 'square',
    glyph: '■',
  },
};

export type Direction = 'N' | 'S' | 'E' | 'W';

export const DIRECTIONS: readonly Direction[] = ['N', 'S', 'E', 'W'] as const;

export const DIR_DELTA: Readonly<Record<Direction, Readonly<{ dr: number; dc: number }>>> = {
  N: { dr: -1, dc: 0 },
  S: { dr: 1, dc: 0 },
  E: { dr: 0, dc: 1 },
  W: { dr: 0, dc: -1 },
};

export const OPPOSITE_DIR: Readonly<Record<Direction, Direction>> = {
  N: 'S',
  S: 'N',
  E: 'W',
  W: 'E',
};

export type VehicleType = 'standard' | 'limousine' | 'micro';

export interface VehicleSpec {
  readonly type: VehicleType;
  readonly capacity: number;
  readonly halfSlots: number;
  readonly length: 1 | 2;
  readonly labelKo: string;
}

export const VEHICLE_SPECS: Readonly<Record<VehicleType, VehicleSpec>> = {
  standard: {
    type: 'standard',
    capacity: 4,
    halfSlots: 2,
    length: 1,
    labelKo: '일반 셔틀',
  },
  limousine: {
    type: 'limousine',
    capacity: 8,
    halfSlots: 2,
    length: 2,
    labelKo: '대형 리무진',
  },
  micro: {
    type: 'micro',
    capacity: 2,
    halfSlots: 1,
    length: 1,
    labelKo: '마이크로 카',
  },
};

export const MAX_STATION_HALF_SLOTS = 8;
export const MAX_SOLVER_STATES = 12000;
export const MAX_GEN_ATTEMPTS = 80;

export interface GridCoord {
  readonly row: number;
  readonly col: number;
}

export type TileType = 'empty' | 'obstacle' | 'one_way' | 'button' | 'gate';

export interface TileCell {
  readonly type: TileType;
  readonly arrowDir?: Direction;
  readonly gateId?: string;
}

export interface GridVehicle {
  readonly id: string;
  readonly type: VehicleType;
  readonly color: ShuttleColor;
  /** For 1x1 vehicles: occupied cell. For limousine (2x1/1x2): rearCell. */
  readonly row: number;
  readonly col: number;
  /** Facing and straight-line exit direction for all vehicles (optional only for legacy payloads). */
  readonly dir?: Direction;
  readonly capacity: number;
  readonly halfSlots: number;
}

export interface StationVehicle {
  readonly id: string;
  readonly type: VehicleType;
  readonly color: ShuttleColor;
  readonly capacity: number;
  readonly halfSlots: number;
  readonly boarded: number;
}

export interface Passenger {
  readonly id: string;
  readonly color: ShuttleColor;
  readonly isMystery: boolean;
  readonly revealed: boolean;
}

export type ShuttleMode = 'infinite' | 'daily' | 'practice';

export interface ShuttleLevel {
  readonly id: string;
  readonly seed: string;
  readonly mode: ShuttleMode;
  readonly stageNumber: number;
  readonly rows: number;
  readonly cols: number;
  readonly grid: TileCell[][];
  readonly vehicles: GridVehicle[];
  readonly queue: Passenger[];
}

export type GameStatus = 'playing' | 'won' | 'failed';
export type FailReason = 'STATION_FULL' | 'GRIDLOCK';

export interface ShuttleGameState {
  readonly levelId: string;
  readonly rows: number;
  readonly cols: number;
  readonly grid: TileCell[][];
  readonly vehiclesOnGrid: GridVehicle[];
  readonly stationVehicles: StationVehicle[];
  readonly queue: Passenger[];
  readonly openGates: string[];
  readonly movesCount: number;
  readonly status: GameStatus;
  readonly failReason?: FailReason;
}

export interface BoardingEvent {
  readonly passengerId: string;
  readonly vehicleId: string;
  readonly color: ShuttleColor;
}

export type BlockerKind = 'vehicle' | 'obstacle' | 'gate' | 'one_way';

export interface BlockInfo {
  readonly kind: BlockerKind;
  readonly blockerCell: GridCoord;
  readonly blockerVehicleId?: string;
  readonly gateId?: string;
  readonly clearSteps: number;
}

export type DispatchRejectReason =
  | 'NOT_PLAYING'
  | 'VEHICLE_NOT_FOUND'
  | 'BLOCKED'
  | 'SLOT_INSUFFICIENT';

export interface DispatchResult {
  readonly state: ShuttleGameState;
  readonly accepted: boolean;
  readonly rejectReason?: DispatchRejectReason;
  readonly blockInfo?: BlockInfo;
  readonly exitPath: GridCoord[];
  readonly activatedGates: string[];
  readonly boardingEvents: BoardingEvent[];
  readonly departedVehicles: StationVehicle[];
}

export interface GenerationConfig {
  readonly mode: ShuttleMode;
  readonly stageNumber: number;
  readonly challengeDate?: string;
}

export interface SolverResult {
  readonly solvable: boolean;
  readonly solutionMoves: string[];
  readonly visitedStates: number;
  readonly truncated: boolean;
}
