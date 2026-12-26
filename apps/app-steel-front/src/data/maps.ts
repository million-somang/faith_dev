import {
  GRID_COLS,
  GRID_ROWS,
  type BiomeTheme,
  type GridPoint,
  type MapDefinition,
  type MapId,
  type TileKind,
} from '../types/steelFront';

function buildGridFromPaths(
  paths: readonly (readonly GridPoint[])[],
  spawnPoints: readonly GridPoint[],
  wallPoint: GridPoint,
  deployPoints: readonly GridPoint[]
): { tiles: readonly (readonly TileKind[])[]; deployTileCount: number } {
  const grid: TileKind[][] = Array.from({ length: GRID_ROWS }, (_, row) =>
    Array.from({ length: GRID_COLS }, () => (row === GRID_ROWS - 1 ? 'wall' : 'blocked'))
  );

  for (const dp of deployPoints) {
    if (dp.row >= 0 && dp.row < GRID_ROWS - 1 && dp.col >= 0 && dp.col < GRID_COLS) {
      grid[dp.row][dp.col] = 'deploy';
    }
  }

  for (const path of paths) {
    for (const pt of path) {
      if (pt.row >= 0 && pt.row < GRID_ROWS && pt.col >= 0 && pt.col < GRID_COLS) {
        if (pt.row === GRID_ROWS - 1) {
          grid[pt.row][pt.col] = 'wall';
        } else {
          grid[pt.row][pt.col] = 'road';
        }
      }
    }
  }

  for (const sp of spawnPoints) {
    if (sp.row >= 0 && sp.row < GRID_ROWS && sp.col >= 0 && sp.col < GRID_COLS) {
      grid[sp.row][sp.col] = 'spawn';
    }
  }

  grid[wallPoint.row][wallPoint.col] = 'wall';

  let deployTileCount = 0;
  for (let r = 0; r < GRID_ROWS; r += 1) {
    for (let c = 0; c < GRID_COLS; c += 1) {
      if (grid[r][c] === 'deploy') deployTileCount += 1;
    }
  }

  return { tiles: grid, deployTileCount };
}

const S_CURVE_PATH: readonly GridPoint[] = [
  { col: 1, row: 0 },
  { col: 1, row: 1 },
  { col: 2, row: 1 },
  { col: 3, row: 1 },
  { col: 4, row: 1 },
  { col: 4, row: 2 },
  { col: 4, row: 3 },
  { col: 3, row: 3 },
  { col: 2, row: 3 },
  { col: 1, row: 3 },
  { col: 1, row: 4 },
  { col: 1, row: 5 },
  { col: 2, row: 5 },
  { col: 3, row: 5 },
  { col: 4, row: 5 },
  { col: 4, row: 6 },
  { col: 4, row: 7 },
];

const S_CURVE_DEPLOY_POINTS: readonly GridPoint[] = [
  { col: 0, row: 1 },
  { col: 0, row: 2 },
  { col: 0, row: 3 },
  { col: 2, row: 2 },
  { col: 3, row: 2 },
  { col: 5, row: 2 },
  { col: 5, row: 3 },
  { col: 2, row: 4 },
  { col: 3, row: 4 },
  { col: 2, row: 6 },
  { col: 3, row: 6 },
];

const S_CURVE_SPAWNS: readonly GridPoint[] = [{ col: 1, row: 0 }];
const S_CURVE_WALL: GridPoint = { col: 4, row: 7 };
const S_CURVE_BUILT = buildGridFromPaths(
  [S_CURVE_PATH],
  S_CURVE_SPAWNS,
  S_CURVE_WALL,
  S_CURVE_DEPLOY_POINTS
);

const Y_BRANCH_LEFT_PATH: readonly GridPoint[] = [
  { col: 1, row: 0 },
  { col: 1, row: 1 },
  { col: 1, row: 2 },
  { col: 2, row: 2 },
  { col: 2, row: 3 },
  { col: 3, row: 3 },
  { col: 3, row: 4 },
  { col: 3, row: 5 },
  { col: 3, row: 6 },
  { col: 3, row: 7 },
];

const Y_BRANCH_RIGHT_PATH: readonly GridPoint[] = [
  { col: 4, row: 0 },
  { col: 4, row: 1 },
  { col: 4, row: 2 },
  { col: 3, row: 2 },
  { col: 3, row: 3 },
  { col: 3, row: 4 },
  { col: 3, row: 5 },
  { col: 3, row: 6 },
  { col: 3, row: 7 },
];

const Y_BRANCH_DEPLOY_POINTS: readonly GridPoint[] = [
  { col: 0, row: 1 },
  { col: 0, row: 2 },
  { col: 2, row: 1 },
  { col: 3, row: 1 },
  { col: 5, row: 1 },
  { col: 5, row: 2 },
  { col: 1, row: 3 },
  { col: 1, row: 4 },
  { col: 4, row: 3 },
  { col: 4, row: 4 },
  { col: 2, row: 5 },
  { col: 2, row: 6 },
];

const Y_BRANCH_SPAWNS: readonly GridPoint[] = [
  { col: 1, row: 0 },
  { col: 4, row: 0 },
];
const Y_BRANCH_WALL: GridPoint = { col: 3, row: 7 };
const Y_BRANCH_BUILT = buildGridFromPaths(
  [Y_BRANCH_LEFT_PATH, Y_BRANCH_RIGHT_PATH],
  Y_BRANCH_SPAWNS,
  Y_BRANCH_WALL,
  Y_BRANCH_DEPLOY_POINTS
);

export const MAPS: Record<MapId, MapDefinition> = {
  's-curve': {
    id: 's-curve',
    name: 'S-커브 협곡 전선',
    subtitle: '단일 우회로 · 11개 전략 거점',
    description:
      '북서쪽 (1,0) 균열에서 진입해 3번의 급커브를 도는 표준 전선입니다. 교차 사격과 열충격 링크 시너지를 극대화하기 좋습니다.',
    spawnPoints: S_CURVE_SPAWNS,
    wallPoint: S_CURVE_WALL,
    paths: [S_CURVE_PATH],
    tiles: S_CURVE_BUILT.tiles,
    deployTileCount: S_CURVE_BUILT.deployTileCount,
  },
  'y-branch': {
    id: 'y-branch',
    name: 'Y-분기 합류 전선',
    subtitle: '양면 협공 · 12개 전략 거점',
    description:
      '좌측 (1,0)과 우측 (4,0) 두 균열에서 동시에 진격해 중앙 합류 지점을 거쳐 방벽으로 쇄도하는 고난도 전술 전선입니다.',
    spawnPoints: Y_BRANCH_SPAWNS,
    wallPoint: Y_BRANCH_WALL,
    paths: [Y_BRANCH_LEFT_PATH, Y_BRANCH_RIGHT_PATH],
    tiles: Y_BRANCH_BUILT.tiles,
    deployTileCount: Y_BRANCH_BUILT.deployTileCount,
  },
};

export const MAP_LIST: readonly MapDefinition[] = [MAPS['s-curve'], MAPS['y-branch']];

export function getMapDefinition(mapId: MapId): MapDefinition {
  return MAPS[mapId];
}

export function getBiomeForWave(wave: number): BiomeTheme {
  if (wave <= 4) return 'grassland';
  if (wave <= 7) return 'snowfield';
  return 'riftland';
}

export function getBiomeLabel(biome: BiomeTheme): string {
  switch (biome) {
    case 'grassland':
      return '초원 전선 (W1~4)';
    case 'snowfield':
      return '설원 전선 (W5~7)';
    case 'riftland':
      return '수정 균열 전선 (W8+)';
  }
}

export function isDeployableTile(mapId: MapId, col: number, row: number): boolean {
  if (
    !Number.isInteger(col) ||
    !Number.isInteger(row) ||
    col < 0 ||
    col >= GRID_COLS ||
    row < 0 ||
    row >= GRID_ROWS
  ) {
    return false;
  }
  return MAPS[mapId].tiles[row][col] === 'deploy';
}
