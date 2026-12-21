import type {
  BulletState,
  ClientInputState,
  GameEvent,
  GameModeId,
  GameWorldState,
  LaserSegment,
  MatchConfig,
  MazeData,
  MazePoint,
  PowerUpItem,
  PowerUpType,
  TankColorId,
  TankState,
  TeamId,
  WallRect,
} from './gameTypes.ts';
import { TANK_COLOR_ORDER } from './gameTypes.ts';

export const TANK_RADIUS = 15;
export const BARREL_LENGTH = 23;
export const CELL_SIZE = 84;
export const WALL_THICKNESS = 6;
export const TANK_SPEED = 150;
export const TANK_REVERSE_MULT = 0.72;
export const TANK_TURN_SPEED = 3.45;
export const BULLET_SPEED = 215;
export const BULLET_TTL = 9.5;
export const MAX_STANDARD_BULLETS = 5;

let nextEntityCounter = 1;
function genId(prefix: string): string {
  nextEntityCounter += 1;
  return `${prefix}_${nextEntityCounter}_${Math.floor(Math.random() * 10000)}`;
}

export interface PolyEdge {
  ax: number;
  ay: number;
  bx: number;
  by: number;
  nx: number;
  ny: number;
}

export function buildPolygonEdges(poly?: MazePoint[]): PolyEdge[] {
  if (!poly || poly.length < 3) return [];
  let cx = 0;
  let cy = 0;
  for (const p of poly) {
    cx += p.x;
    cy += p.y;
  }
  cx /= poly.length;
  cy /= poly.length;

  const edges: PolyEdge[] = [];
  for (let i = 0; i < poly.length; i += 1) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    let nx = -dy / len;
    let ny = dx / len;
    if ((cx - a.x) * nx + (cy - a.y) * ny < 0) {
      nx = -nx;
      ny = -ny;
    }
    edges.push({ ax: a.x, ay: a.y, bx: b.x, by: b.y, nx, ny });
  }
  return edges;
}

function isPointInsidePolygon(px: number, py: number, edges: PolyEdge[], margin = 0): boolean {
  for (let i = 0; i < edges.length; i += 1) {
    const e = edges[i];
    const d = (px - e.ax) * e.nx + (py - e.ay) * e.ny;
    if (d < margin) return false;
  }
  return true;
}

export function getMazeDimensions(
  scale: MatchConfig['mazeScale'],
  playerCount: number,
  gameMode: GameModeId = 'classic'
): { cols: number; rows: number } {
  if (playerCount > 4) {
    const extra = playerCount - 4;
    return {
      cols: Math.min(24, 12 + Math.ceil(extra * 0.7)),
      rows: Math.min(16, 8 + Math.floor(extra * 0.5)),
    };
  }
  if (gameMode === 'ctf') {
    return scale === 'large' ? { cols: 13, rows: 8 } : { cols: 12, rows: 7 };
  }
  if (scale === 'compact') {
    return { cols: 8, rows: 6 };
  }
  if (scale === 'large' || playerCount >= 4) {
    return { cols: 12, rows: 8 };
  }
  return { cols: 10, rows: 7 };
}

export function generateMaze(
  cols: number,
  rows: number,
  options?: { clearCenterRadius?: number; ctfClear?: boolean }
): MazeData {
  const hWalls: boolean[][] = Array.from({ length: rows + 1 }, () =>
    Array.from({ length: cols }, () => true)
  );
  const vWalls: boolean[][] = Array.from({ length: rows }, () =>
    Array.from({ length: cols + 1 }, () => true)
  );

  const visited: boolean[][] = Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => false)
  );

  const stack: Array<{ c: number; r: number }> = [];
  const startC = Math.floor(Math.random() * cols);
  const startR = Math.floor(Math.random() * rows);
  visited[startR][startC] = true;
  stack.push({ c: startC, r: startR });

  const dirs = [
    { dc: 0, dr: -1, wallType: 'h', wr: 0, wc: 0 },
    { dc: 1, dr: 0, wallType: 'v', wr: 0, wc: 1 },
    { dc: 0, dr: 1, wallType: 'h', wr: 1, wc: 0 },
    { dc: -1, dr: 0, wallType: 'v', wr: 0, wc: 0 },
  ] as const;

  while (stack.length > 0) {
    const curr = stack[stack.length - 1];
    const neighbors: Array<{ nc: number; nr: number; wallType: 'h' | 'v'; wr: number; wc: number }> = [];

    for (const d of dirs) {
      const nc = curr.c + d.dc;
      const nr = curr.r + d.dr;
      if (nc >= 0 && nc < cols && nr >= 0 && nr < rows && !visited[nr][nc]) {
        neighbors.push({
          nc,
          nr,
          wallType: d.wallType,
          wr: curr.r + d.wr,
          wc: curr.c + d.wc,
        });
      }
    }

    if (neighbors.length === 0) {
      stack.pop();
    } else {
      const chosen = neighbors[Math.floor(Math.random() * neighbors.length)];
      if (chosen.wallType === 'h') {
        hWalls[chosen.wr][chosen.wc] = false;
      } else {
        vWalls[chosen.wr][chosen.wc] = false;
      }
      visited[chosen.nr][chosen.nc] = true;
      stack.push({ c: chosen.nc, r: chosen.nr });
    }
  }

  for (let r = 1; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      if (hWalls[r][c] && Math.random() < 0.25) {
        hWalls[r][c] = false;
      }
    }
  }
  for (let r = 0; r < rows; r += 1) {
    for (let c = 1; c < cols; c += 1) {
      if (vWalls[r][c] && Math.random() < 0.25) {
        vWalls[r][c] = false;
      }
    }
  }

  const width = cols * CELL_SIZE;
  const height = rows * CELL_SIZE;

  // Clear interior walls around center Control Point plaza
  if (options?.clearCenterRadius) {
    const cx = width / 2;
    const cy = height / 2;
    const clearR = options.clearCenterRadius;
    for (let r = 1; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        const wx = (c + 0.5) * CELL_SIZE;
        const wy = r * CELL_SIZE;
        if ((wx - cx) ** 2 + (wy - cy) ** 2 < clearR * clearR) {
          hWalls[r][c] = false;
        }
      }
    }
    for (let r = 0; r < rows; r += 1) {
      for (let c = 1; c < cols; c += 1) {
        const wx = c * CELL_SIZE;
        const wy = (r + 0.5) * CELL_SIZE;
        if ((wx - cx) ** 2 + (wy - cy) ** 2 < clearR * clearR) {
          vWalls[r][c] = false;
        }
      }
    }
  }

  // Clear small area immediately around Red and Blue CTF flag bases
  if (options?.ctfClear) {
    const midR = Math.floor(rows / 2);
    if (midR > 0) {
      hWalls[midR][0] = false;
      hWalls[midR][cols - 1] = false;
    }
    if (midR + 1 < rows) {
      hWalls[midR + 1][0] = false;
      hWalls[midR + 1][cols - 1] = false;
    }
    if (cols > 2) {
      vWalls[midR][1] = false;
      vWalls[midR][cols - 1] = false;
    }
  }

  const walls = buildWallRects(cols, rows, CELL_SIZE, WALL_THICKNESS, hWalls, vWalls);

  return {
    cols,
    rows,
    cellSize: CELL_SIZE,
    wallThickness: WALL_THICKNESS,
    width,
    height,
    hWalls,
    vWalls,
    walls,
  };
}

function generatePolygonMaze(sides: number): MazeData {
  const radius = 335 + Math.max(0, sides - 4) * 34;
  const pad = 24;
  const cols = Math.ceil(((radius + pad) * 2) / CELL_SIZE);
  const rows = cols;
  const width = cols * CELL_SIZE;
  const height = rows * CELL_SIZE;
  const cx = width / 2;
  const cy = height / 2;

  const polygonBoundary: MazePoint[] = Array.from({ length: sides }, (_, i) => {
    const theta = -Math.PI / 2 + (i * 2 * Math.PI) / sides;
    return {
      x: Number((cx + Math.cos(theta) * radius).toFixed(2)),
      y: Number((cy + Math.sin(theta) * radius).toFixed(2)),
    };
  });

  const edges = buildPolygonEdges(polygonBoundary);

  const validCell: boolean[][] = Array.from({ length: rows }, (_, r) =>
    Array.from({ length: cols }, (_, c) =>
      isPointInsidePolygon((c + 0.5) * CELL_SIZE, (r + 0.5) * CELL_SIZE, edges, 18)
    )
  );

  const hWalls: boolean[][] = Array.from({ length: rows + 1 }, () =>
    Array.from({ length: cols }, () => false)
  );
  const vWalls: boolean[][] = Array.from({ length: rows }, () =>
    Array.from({ length: cols + 1 }, () => false)
  );

  // Set interior walls between pairs of valid cells to true initially
  for (let r = 1; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      if (validCell[r - 1][c] && validCell[r][c]) {
        hWalls[r][c] = true;
      }
    }
  }
  for (let r = 0; r < rows; r += 1) {
    for (let c = 1; c < cols; c += 1) {
      if (validCell[r][c - 1] && validCell[r][c]) {
        vWalls[r][c] = true;
      }
    }
  }

  const visited: boolean[][] = Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => false)
  );
  const startC = Math.floor(cols / 2);
  const startR = Math.floor(rows / 2);
  const stack: Array<{ c: number; r: number }> = [{ c: startC, r: startR }];
  visited[startR][startC] = true;

  const dirs = [
    { dc: 0, dr: -1, wallType: 'h', wr: 0, wc: 0 },
    { dc: 1, dr: 0, wallType: 'v', wr: 0, wc: 1 },
    { dc: 0, dr: 1, wallType: 'h', wr: 1, wc: 0 },
    { dc: -1, dr: 0, wallType: 'v', wr: 0, wc: 0 },
  ] as const;

  while (stack.length > 0) {
    const curr = stack[stack.length - 1];
    const neighbors: Array<{ nc: number; nr: number; wallType: 'h' | 'v'; wr: number; wc: number }> = [];
    for (const d of dirs) {
      const nc = curr.c + d.dc;
      const nr = curr.r + d.dr;
      if (nc >= 0 && nc < cols && nr >= 0 && nr < rows && validCell[nr][nc] && !visited[nr][nc]) {
        neighbors.push({
          nc,
          nr,
          wallType: d.wallType,
          wr: curr.r + d.wr,
          wc: curr.c + d.wc,
        });
      }
    }
    if (neighbors.length === 0) {
      stack.pop();
    } else {
      const chosen = neighbors[Math.floor(Math.random() * neighbors.length)];
      if (chosen.wallType === 'h') hWalls[chosen.wr][chosen.wc] = false;
      else vWalls[chosen.wr][chosen.wc] = false;
      visited[chosen.nr][chosen.nc] = true;
      stack.push({ c: chosen.nc, r: chosen.nr });
    }
  }

  // Open ~32% of interior walls and trim walls too close to angled polygon borders
  const borderMargin = 42;
  for (let r = 1; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      if (!hWalls[r][c]) continue;
      const x1 = c * CELL_SIZE;
      const x2 = (c + 1) * CELL_SIZE;
      const wy = r * CELL_SIZE;
      const keep =
        Math.random() >= 0.32 &&
        isPointInsidePolygon(x1, wy, edges, borderMargin) &&
        isPointInsidePolygon(x2, wy, edges, borderMargin);
      if (!keep) hWalls[r][c] = false;
    }
  }
  for (let r = 0; r < rows; r += 1) {
    for (let c = 1; c < cols; c += 1) {
      if (!vWalls[r][c]) continue;
      const wx = c * CELL_SIZE;
      const y1 = r * CELL_SIZE;
      const y2 = (r + 1) * CELL_SIZE;
      const keep =
        Math.random() >= 0.32 &&
        isPointInsidePolygon(wx, y1, edges, borderMargin) &&
        isPointInsidePolygon(wx, y2, edges, borderMargin);
      if (!keep) vWalls[r][c] = false;
    }
  }

  const walls = buildWallRects(cols, rows, CELL_SIZE, WALL_THICKNESS, hWalls, vWalls);

  return {
    cols,
    rows,
    cellSize: CELL_SIZE,
    wallThickness: WALL_THICKNESS,
    width,
    height,
    hWalls,
    vWalls,
    walls,
    polygonBoundary,
  };
}

function buildWallRects(
  cols: number,
  rows: number,
  cellSize: number,
  thickness: number,
  hWalls: boolean[][],
  vWalls: boolean[][]
): WallRect[] {
  const half = thickness / 2;
  const rects: WallRect[] = [];

  for (let r = 0; r <= rows; r += 1) {
    let c = 0;
    while (c < cols) {
      if (hWalls[r][c]) {
        const startC = c;
        while (c < cols && hWalls[r][c]) {
          c += 1;
        }
        const x1 = startC * cellSize - half;
        const x2 = c * cellSize + half;
        rects.push({
          x: Math.max(0, x1),
          y: Math.max(0, r * cellSize - half),
          w: Math.min(cols * cellSize, x2) - Math.max(0, x1),
          h: thickness,
        });
      } else {
        c += 1;
      }
    }
  }

  for (let c = 0; c <= cols; c += 1) {
    let r = 0;
    while (r < rows) {
      if (vWalls[r][c]) {
        const startR = r;
        while (r < rows && vWalls[r][c]) {
          r += 1;
        }
        const y1 = startR * cellSize - half;
        const y2 = r * cellSize + half;
        rects.push({
          x: Math.max(0, c * cellSize - half),
          y: Math.max(0, y1),
          w: thickness,
          h: Math.min(rows * cellSize, y2) - Math.max(0, y1),
        });
      } else {
        r += 1;
      }
    }
  }

  return rects;
}

export interface PlayerSeed {
  id: string;
  name: string;
  color?: TankColorId;
  team?: TeamId;
  avatarId?: TankState['avatarId'];
  skinId?: TankState['skinId'];
  isBot?: boolean;
  botDifficulty?: 'normal' | 'hard';
}

interface SpawnPoint {
  x: number;
  y: number;
  angle: number;
}

function getPolygonSpawns(poly: MazePoint[], cx: number, cy: number): SpawnPoint[] {
  const n = poly.length;
  const sinHalf = Math.sin(Math.PI / n) || 0.4;
  return poly.map((v) => {
    const dx = cx - v.x;
    const dy = cy - v.y;
    const dist = Math.hypot(dx, dy) || 1;
    const pull = Math.min(dist * 0.28, 36 / sinHalf);
    const sx = v.x + (dx / dist) * pull;
    const sy = v.y + (dy / dist) * pull;
    return {
      x: sx,
      y: sy,
      angle: Math.atan2(cy - sy, cx - sx),
    };
  });
}

function getSpawnPoints(
  maze: MazeData,
  players: Array<{ team?: TeamId }>,
  gameMode: GameModeId
): SpawnPoint[] {
  if (maze.polygonBoundary && maze.polygonBoundary.length >= players.length) {
    return getPolygonSpawns(maze.polygonBoundary, maze.width / 2, maze.height / 2);
  }

  const cols = maze.cols;
  const rows = maze.rows;
  const cs = maze.cellSize;

  if (gameMode === 'ctf' || gameMode === 'tdm') {
    const redRows = [Math.floor(rows / 2), 0, rows - 1, Math.max(0, Math.floor(rows / 4)), Math.min(rows - 1, Math.floor((rows * 3) / 4))];
    const blueRows = [Math.floor(rows / 2), rows - 1, 0, Math.min(rows - 1, Math.floor((rows * 3) / 4)), Math.max(0, Math.floor(rows / 4))];
    let rIdx = 0;
    let bIdx = 0;
    return players.map((p) => {
      if (p.team === 'blue') {
        const rr = blueRows[bIdx % blueRows.length];
        const cc = Math.max(0, cols - 1 - Math.floor(bIdx / blueRows.length));
        bIdx += 1;
        return { x: (cc + 0.5) * cs, y: (rr + 0.5) * cs, angle: Math.PI };
      }
      const rr = redRows[rIdx % redRows.length];
      const cc = Math.min(cols - 1, Math.floor(rIdx / redRows.length));
      rIdx += 1;
      return { x: (cc + 0.5) * cs, y: (rr + 0.5) * cs, angle: 0 };
    });
  }

  const perimeterCandidates: Array<{ c: number; r: number; angle: number }> = [
    { c: 0, r: 0, angle: 0.45 },
    { c: cols - 1, r: rows - 1, angle: Math.PI + 0.45 },
    { c: cols - 1, r: 0, angle: Math.PI - 0.45 },
    { c: 0, r: rows - 1, angle: -0.45 },
    { c: Math.floor(cols / 2), r: 0, angle: Math.PI / 2 },
    { c: Math.floor(cols / 2), r: rows - 1, angle: -Math.PI / 2 },
    { c: 0, r: Math.floor(rows / 2), angle: 0 },
    { c: cols - 1, r: Math.floor(rows / 2), angle: Math.PI },
  ];

  if (players.length > perimeterCandidates.length) {
    const ring: Array<{ c: number; r: number }> = [];
    for (let c = 0; c < cols; c += 1) ring.push({ c, r: 0 });
    for (let r = 1; r < rows; r += 1) ring.push({ c: cols - 1, r });
    for (let c = cols - 2; c >= 0; c -= 1) ring.push({ c, r: rows - 1 });
    for (let r = rows - 2; r >= 1; r -= 1) ring.push({ c: 0, r });
    const cx = (cols * cs) / 2;
    const cy = (rows * cs) / 2;
    return players.map((_, i) => {
      const slot = ring[Math.floor((i * ring.length) / players.length) % ring.length];
      const sx = (slot.c + 0.5) * cs;
      const sy = (slot.r + 0.5) * cs;
      return { x: sx, y: sy, angle: Math.atan2(cy - sy, cx - sx) };
    });
  }

  const chosen: SpawnPoint[] = [];
  for (let i = 0; i < players.length; i += 1) {
    const slot = perimeterCandidates[i % perimeterCandidates.length];
    chosen.push({
      x: (slot.c + 0.5) * cs,
      y: (slot.r + 0.5) * cs,
      angle: slot.angle,
    });
  }
  return chosen;
}

function buildArenaMaze(config: MatchConfig, playerCount: number): MazeData {
  const mode: GameModeId = config.gameMode ?? 'classic';
  if (mode === 'classic' && playerCount > 4) {
    return generatePolygonMaze(playerCount);
  }
  const { cols, rows } = getMazeDimensions(config.mazeScale, playerCount, mode);
  return generateMaze(cols, rows, {
    clearCenterRadius: mode === 'control' ? 76 : undefined,
    ctfClear: mode === 'ctf',
  });
}

export function createWorld(players: PlayerSeed[], config: MatchConfig, roundNumber = 1): GameWorldState {
  const gameMode: GameModeId = config.gameMode ?? 'classic';
  const maze = buildArenaMaze(config, players.length);

  const normalizedPlayers = players.map((p, idx) => ({
    ...p,
    team:
      gameMode === 'ctf' || gameMode === 'tdm'
        ? p.team ?? (idx % 2 === 0 ? 'red' : 'blue')
        : undefined,
  }));

  const spawns = getSpawnPoints(maze, normalizedPlayers, gameMode);

  const tanks: TankState[] = normalizedPlayers.map((p, idx) => {
    const sp = spawns[idx];
    const color =
      gameMode === 'ctf' || gameMode === 'tdm'
        ? p.team === 'blue'
          ? 'cobalt'
          : 'crimson'
        : p.color ?? TANK_COLOR_ORDER[idx % TANK_COLOR_ORDER.length];
    return {
      id: p.id,
      name: p.name,
      color,
      team: p.team,
      avatarId: p.avatarId ?? 'commander',
      skinId: p.skinId ?? 'classic',
      x: sp.x,
      y: sp.y,
      angle: sp.angle,
      vx: 0,
      vy: 0,
      alive: true,
      respawnTimer: 0,
      score: 0,
      isBot: Boolean(p.isBot),
      botDifficulty: p.botDifficulty ?? 'normal',
      activePowerUp: null,
      powerUpAmmo: 0,
      hasShield: false,
      maxBullets: MAX_STANDARD_BULLETS,
      cooldown: 0,
      recoil: 0,
      invulnerableTimer: 0.6,
      speedTimer: 0,
    };
  });

  const midRowY = (Math.floor(maze.rows / 2) + 0.5) * maze.cellSize;
  const redHomeX = 0.5 * maze.cellSize;
  const blueHomeX = (maze.cols - 0.5) * maze.cellSize;

  return {
    tick: 0,
    phase: 'PLAYING',
    phaseTimer: 0,
    roundNumber,
    gameMode,
    config: { ...config, gameMode },
    maze,
    tanks,
    bullets: [],
    powerUps: [],
    powerUpSpawnTimer: 3.5,
    teamScores: gameMode === 'ctf' || gameMode === 'tdm' ? { red: 0, blue: 0 } : undefined,
    controlZone:
      gameMode === 'control'
        ? {
            x: maze.width / 2,
            y: maze.height / 2,
            radius: 66,
            ownerId: null,
            ownerColor: null,
            capturingId: null,
            capturingColor: null,
            progress: 0,
            contested: false,
            tickAccumulator: 0,
          }
        : undefined,
    flags:
      gameMode === 'ctf'
        ? [
            {
              team: 'red',
              x: redHomeX,
              y: midRowY,
              homeX: redHomeX,
              homeY: midRowY,
              carrierId: null,
              atHome: true,
              returnTimer: 0,
            },
            {
              team: 'blue',
              x: blueHomeX,
              y: midRowY,
              homeX: blueHomeX,
              homeY: midRowY,
              carrierId: null,
              atHome: true,
              returnTimer: 0,
            },
          ]
        : undefined,
    roundWinnerId: null,
    roundWinnerName: null,
    matchWinnerId: null,
    matchWinnerName: null,
  };
}

export function startNextRound(world: GameWorldState): void {
  const maze = buildArenaMaze(world.config, world.tanks.length);
  const spawns = getSpawnPoints(maze, world.tanks, world.gameMode);

  world.maze = maze;
  world.roundNumber += 1;
  world.phase = 'PLAYING';
  world.phaseTimer = 0;
  world.bullets = [];
  world.powerUps = [];
  world.powerUpSpawnTimer = 3.5;
  world.roundWinnerId = null;
  world.roundWinnerName = null;

  world.tanks.forEach((tank, idx) => {
    const sp = spawns[idx];
    tank.x = sp.x;
    tank.y = sp.y;
    tank.angle = sp.angle;
    tank.vx = 0;
    tank.vy = 0;
    tank.alive = true;
    tank.respawnTimer = 0;
    tank.activePowerUp = null;
    tank.powerUpAmmo = 0;
    tank.hasShield = false;
    tank.cooldown = 0.25;
    tank.recoil = 0;
    tank.invulnerableTimer = 0.6;
    tank.speedTimer = 0;
  });
}

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function resolveCircleVsWall(x: number, y: number, r: number, wall: WallRect): { x: number; y: number } {
  const closestX = clamp(x, wall.x, wall.x + wall.w);
  const closestY = clamp(y, wall.y, wall.y + wall.h);
  const dx = x - closestX;
  const dy = y - closestY;
  const distSq = dx * dx + dy * dy;

  if (distSq >= r * r) {
    return { x, y };
  }

  if (distSq > 0.0001) {
    const dist = Math.sqrt(distSq);
    const overlap = r - dist;
    return {
      x: x + (dx / dist) * overlap,
      y: y + (dy / dist) * overlap,
    };
  }

  // Center inside rect fallback
  const leftPen = x - wall.x;
  const rightPen = wall.x + wall.w - x;
  const topPen = y - wall.y;
  const bottomPen = wall.y + wall.h - y;
  const minPen = Math.min(leftPen, rightPen, topPen, bottomPen);
  if (minPen === leftPen) return { x: wall.x - r, y };
  if (minPen === rightPen) return { x: wall.x + wall.w + r, y };
  if (minPen === topPen) return { x, y: wall.y - r };
  return { x, y: wall.y + wall.h + r };
}

interface RayHit {
  t: number;
  x: number;
  y: number;
  nx: number;
  ny: number;
}

// Raycast segment (x1,y1) -> (x2,y2) against expanded AABBs
function castRayAgainstWalls(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  walls: WallRect[],
  expand: number
): RayHit | null {
  const dx = x2 - x1;
  const dy = y2 - y1;
  let bestT = 1.00001;
  let bestHit: RayHit | null = null;

  for (let i = 0; i < walls.length; i += 1) {
    const w = walls[i];
    const minX = w.x - expand;
    const maxX = w.x + w.w + expand;
    const minY = w.y - expand;
    const maxY = w.y + w.h + expand;

    let tmin = 0;
    let tmax = 1;
    let hitNx = 0;
    let hitNy = 0;

    if (Math.abs(dx) < 1e-8) {
      if (x1 < minX || x1 > maxX) continue;
    } else {
      const invDx = 1 / dx;
      let t1 = (minX - x1) * invDx;
      let t2 = (maxX - x1) * invDx;
      let nx = -1;
      if (t1 > t2) {
        const tmp = t1;
        t1 = t2;
        t2 = tmp;
        nx = 1;
      }
      if (t1 > tmin) {
        tmin = t1;
        hitNx = nx;
        hitNy = 0;
      }
      if (t2 < tmax) tmax = t2;
      if (tmin > tmax) continue;
    }

    if (Math.abs(dy) < 1e-8) {
      if (y1 < minY || y1 > maxY) continue;
    } else {
      const invDy = 1 / dy;
      let t1 = (minY - y1) * invDy;
      let t2 = (maxY - y1) * invDy;
      let ny = -1;
      if (t1 > t2) {
        const tmp = t1;
        t1 = t2;
        t2 = tmp;
        ny = 1;
      }
      if (t1 > tmin) {
        tmin = t1;
        hitNx = 0;
        hitNy = ny;
      }
      if (t2 < tmax) tmax = t2;
      if (tmin > tmax) continue;
    }

    if (tmin >= 0 && tmin < bestT && (hitNx !== 0 || hitNy !== 0)) {
      bestT = tmin;
      bestHit = {
        t: tmin,
        x: x1 + dx * tmin,
        y: y1 + dy * tmin,
        nx: hitNx,
        ny: hitNy,
      };
    }
  }

  return bestHit;
}

function resolveCircleVsPolygon(
  x: number,
  y: number,
  r: number,
  edges: PolyEdge[]
): { x: number; y: number } {
  let rx = x;
  let ry = y;
  for (let i = 0; i < edges.length; i += 1) {
    const e = edges[i];
    const signedDist = (rx - e.ax) * e.nx + (ry - e.ay) * e.ny;
    if (signedDist < r) {
      const push = r - signedDist;
      rx += e.nx * push;
      ry += e.ny * push;
    }
  }
  return { x: rx, y: ry };
}

function castRayAgainstPolygon(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  edges: PolyEdge[],
  expand: number
): RayHit | null {
  if (edges.length === 0) return null;
  const dx = x2 - x1;
  const dy = y2 - y1;
  let bestT = 1.00001;
  let bestHit: RayHit | null = null;

  for (let i = 0; i < edges.length; i += 1) {
    const e = edges[i];
    const denom = dx * e.nx + dy * e.ny;
    if (denom >= -1e-8) continue;
    const dist0 = (x1 - e.ax) * e.nx + (y1 - e.ay) * e.ny;
    let t = (expand - dist0) / denom;
    if (dist0 < expand) {
      t = 0;
    }
    if (t >= 0 && t < bestT) {
      bestT = t;
      bestHit = {
        t,
        x: x1 + dx * t,
        y: y1 + dy * t,
        nx: e.nx,
        ny: e.ny,
      };
    }
  }
  return bestHit;
}

function castRayCombined(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  walls: WallRect[],
  edges: PolyEdge[],
  expand: number
): RayHit | null {
  const wHit = castRayAgainstWalls(x1, y1, x2, y2, walls, expand);
  const pHit = castRayAgainstPolygon(x1, y1, x2, y2, edges, expand);
  if (!wHit) return pHit;
  if (!pHit) return wHit;
  return wHit.t <= pHit.t ? wHit : pHit;
}

function segmentCircleDistanceSq(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  cx: number,
  cy: number
): { distSq: number; t: number; px: number; py: number } {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-8) {
    const ddx = cx - x1;
    const ddy = cy - y1;
    return { distSq: ddx * ddx + ddy * ddy, t: 0, px: x1, py: y1 };
  }
  const t = clamp(((cx - x1) * dx + (cy - y1) * dy) / lenSq, 0, 1);
  const px = x1 + dx * t;
  const py = y1 + dy * t;
  const ddx = cx - px;
  const ddy = cy - py;
  return { distSq: ddx * ddx + ddy * ddy, t, px, py };
}

// Maze BFS helper for AI and Homing Missiles
function findMazeNextCell(
  maze: MazeData,
  fromC: number,
  fromR: number,
  toC: number,
  toR: number
): { c: number; r: number; dist: number } | null {
  if (fromC === toC && fromR === toR) return { c: toC, r: toR, dist: 0 };
  const cols = maze.cols;
  const rows = maze.rows;
  const visited = new Uint8Array(cols * rows);
  const parent = new Int32Array(cols * rows).fill(-1);
  const distArr = new Int32Array(cols * rows).fill(0);

  const startIdx = fromR * cols + fromC;
  const targetIdx = toR * cols + toC;
  const queue: number[] = [startIdx];
  visited[startIdx] = 1;

  let head = 0;
  let found = false;
  while (head < queue.length) {
    const curr = queue[head];
    head += 1;
    if (curr === targetIdx) {
      found = true;
      break;
    }
    const r = Math.floor(curr / cols);
    const c = curr % cols;

    if (r > 0 && !maze.hWalls[r][c]) {
      const ni = (r - 1) * cols + c;
      if (!visited[ni]) {
        visited[ni] = 1;
        parent[ni] = curr;
        distArr[ni] = distArr[curr] + 1;
        queue.push(ni);
      }
    }
    if (r < rows - 1 && !maze.hWalls[r + 1][c]) {
      const ni = (r + 1) * cols + c;
      if (!visited[ni]) {
        visited[ni] = 1;
        parent[ni] = curr;
        distArr[ni] = distArr[curr] + 1;
        queue.push(ni);
      }
    }
    if (c > 0 && !maze.vWalls[r][c]) {
      const ni = r * cols + (c - 1);
      if (!visited[ni]) {
        visited[ni] = 1;
        parent[ni] = curr;
        distArr[ni] = distArr[curr] + 1;
        queue.push(ni);
      }
    }
    if (c < cols - 1 && !maze.vWalls[r][c + 1]) {
      const ni = r * cols + (c + 1);
      if (!visited[ni]) {
        visited[ni] = 1;
        parent[ni] = curr;
        distArr[ni] = distArr[curr] + 1;
        queue.push(ni);
      }
    }
  }

  if (!found) return null;
  let step = targetIdx;
  while (parent[step] !== -1 && parent[step] !== startIdx) {
    step = parent[step];
  }
  return {
    c: step % cols,
    r: Math.floor(step / cols),
    dist: distArr[targetIdx],
  };
}

function normalizeAngle(a: number): number {
  let res = a;
  while (res > Math.PI) res -= Math.PI * 2;
  while (res < -Math.PI) res += Math.PI * 2;
  return res;
}

function hasLineOfSight(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  walls: WallRect[],
  radius = 3,
  edges: PolyEdge[] = []
): boolean {
  const hit = castRayCombined(x1, y1, x2, y2, walls, edges, radius);
  return hit === null;
}

function areAllies(world: GameWorldState, a: TankState, b: TankState): boolean {
  if (a.id === b.id) return false;
  if (world.gameMode !== 'ctf' && world.gameMode !== 'tdm') return false;
  return Boolean(a.team && b.team && a.team === b.team);
}

// Compute smart bot input for AI tanks across all 4 modes
export function computeBotInput(
  world: GameWorldState,
  bot: TankState,
  polyEdges: PolyEdge[] = []
): ClientInputState {
  const input: ClientInputState = {
    up: false,
    down: false,
    left: false,
    right: false,
    fire: false,
  };

  if (!bot.alive) return input;

  const enemies = world.tanks.filter(
    (t) => t.alive && t.id !== bot.id && !areAllies(world, bot, t)
  );
  if (enemies.length === 0) return input;

  let nearestEnemy = enemies[0];
  let nearestDistSq = Infinity;
  for (const e of enemies) {
    const dx = e.x - bot.x;
    const dy = e.y - bot.y;
    const dSq = dx * dx + dy * dy;
    if (dSq < nearestDistSq) {
      nearestDistSq = dSq;
      nearestEnemy = e;
    }
  }

  let threatBullet: BulletState | null = null;
  let threatDistSq = 125 * 125;
  for (const b of world.bullets) {
    if (b.ownerId === bot.id && b.selfGrace > 0) continue;
    const owner = world.tanks.find((t) => t.id === b.ownerId);
    if (owner && areAllies(world, bot, owner)) continue;
    const dx = bot.x - b.x;
    const dy = bot.y - b.y;
    const dSq = dx * dx + dy * dy;
    if (b.kind === 'mine') {
      if (dSq < 68 * 68 && dSq < threatDistSq) {
        threatDistSq = dSq;
        threatBullet = b;
      }
      continue;
    }
    const approaching = dx * b.vx + dy * b.vy > 0;
    if (dSq < threatDistSq && approaching) {
      threatDistSq = dSq;
      threatBullet = b;
    }
  }

  const botC = clamp(Math.floor(bot.x / world.maze.cellSize), 0, world.maze.cols - 1);
  const botR = clamp(Math.floor(bot.y / world.maze.cellSize), 0, world.maze.rows - 1);

  let targetX = nearestEnemy.x;
  let targetY = nearestEnemy.y;

  // Mode-specific objective steering
  if (world.gameMode === 'control' && world.controlZone) {
    const cz = world.controlZone;
    const czDistSq = (cz.x - bot.x) ** 2 + (cz.y - bot.y) ** 2;
    if (cz.ownerId !== bot.id && nearestDistSq > 160 * 160) {
      targetX = cz.x;
      targetY = cz.y;
    } else if (cz.ownerId === bot.id && czDistSq > cz.radius * cz.radius * 0.7) {
      targetX = cz.x;
      targetY = cz.y;
    }
  } else if (world.gameMode === 'ctf' && world.flags && bot.team) {
    const enemyFlag = world.flags.find((f) => f.team !== bot.team);
    const ownFlag = world.flags.find((f) => f.team === bot.team);
    if (enemyFlag?.carrierId === bot.id && ownFlag) {
      targetX = ownFlag.homeX;
      targetY = ownFlag.homeY;
    } else if (ownFlag && !ownFlag.atHome && !ownFlag.carrierId) {
      targetX = ownFlag.x;
      targetY = ownFlag.y;
    } else if (enemyFlag && !enemyFlag.carrierId && nearestDistSq > 150 * 150) {
      targetX = enemyFlag.x;
      targetY = enemyFlag.y;
    }
  } else if (!bot.activePowerUp && !bot.hasShield && world.powerUps.length > 0) {
    const p = world.powerUps[0];
    const pDistSq = (p.x - bot.x) ** 2 + (p.y - bot.y) ** 2;
    if (pDistSq < nearestDistSq * 0.9) {
      targetX = p.x;
      targetY = p.y;
    }
  }

  const targetC = clamp(Math.floor(targetX / world.maze.cellSize), 0, world.maze.cols - 1);
  const targetR = clamp(Math.floor(targetY / world.maze.cellSize), 0, world.maze.rows - 1);

  const directEnemySight = hasLineOfSight(
    bot.x,
    bot.y,
    nearestEnemy.x,
    nearestEnemy.y,
    world.maze.walls,
    4,
    polyEdges
  );

  let steerAngle = bot.angle;

  if (threatBullet) {
    if (threatBullet.kind === 'mine') {
      steerAngle = Math.atan2(bot.y - threatBullet.y, bot.x - threatBullet.x);
    } else {
      const bAngle = Math.atan2(threatBullet.vy, threatBullet.vx);
      steerAngle = bAngle + Math.PI / 2;
    }
    input.up = true;
  } else if (directEnemySight && nearestDistSq < 350 * 350 && world.gameMode !== 'ctf') {
    steerAngle = Math.atan2(nearestEnemy.y - bot.y, nearestEnemy.x - bot.x);
    if (nearestDistSq > 140 * 140) {
      input.up = true;
    } else if (nearestDistSq < 85 * 85) {
      input.down = true;
    }
  } else {
    const nextStep = findMazeNextCell(world.maze, botC, botR, targetC, targetR);
    if (nextStep) {
      const destX = (nextStep.c + 0.5) * world.maze.cellSize;
      const destY = (nextStep.r + 0.5) * world.maze.cellSize;
      steerAngle = Math.atan2(destY - bot.y, destX - bot.x);
      input.up = true;
    } else {
      steerAngle = Math.atan2(targetY - bot.y, targetX - bot.x);
      input.up = true;
    }
  }

  const angleDiff = normalizeAngle(steerAngle - bot.angle);
  if (angleDiff > 0.1) input.right = true;
  else if (angleDiff < -0.1) input.left = true;

  if (bot.cooldown <= 0) {
    if (
      directEnemySight &&
      Math.abs(normalizeAngle(Math.atan2(nearestEnemy.y - bot.y, nearestEnemy.x - bot.x) - bot.angle)) < 0.25
    ) {
      input.fire = true;
    } else if (
      bot.activePowerUp === 'MISSILE' ||
      bot.activePowerUp === 'PHASE_BOMB' ||
      (bot.activePowerUp === 'MINE' && nearestDistSq < 180 * 180)
    ) {
      input.fire = true;
    } else if (bot.botDifficulty === 'hard' && Math.random() < 0.03) {
      const muzzleDist = BARREL_LENGTH + 6;
      const mx = bot.x + Math.cos(bot.angle) * muzzleDist;
      const my = bot.y + Math.sin(bot.angle) * muzzleDist;
      const hit = castRayCombined(bot.x, bot.y, mx, my, world.maze.walls, polyEdges, 4);
      if (!hit) {
        input.fire = true;
      }
    }
  }

  return input;
}

function fireWeapon(
  world: GameWorldState,
  tank: TankState,
  events: GameEvent[],
  polyEdges: PolyEdge[]
): void {
  const activeOwnedBullets = world.bullets.filter((b) => b.ownerId === tank.id && b.kind === 'standard').length;

  const spawnSingleBullet = (
    angle: number,
    speed: number,
    kind: BulletState['kind'],
    radius: number,
    ttl: number
  ) => {
    const targetX = tank.x + Math.cos(angle) * BARREL_LENGTH;
    const targetY = tank.y + Math.sin(angle) * BARREL_LENGTH;
    let vx = Math.cos(angle) * speed;
    let vy = Math.sin(angle) * speed;
    let sx = targetX;
    let sy = targetY;

    const wallHit = castRayCombined(tank.x, tank.y, targetX, targetY, world.maze.walls, polyEdges, radius);
    if (wallHit) {
      const safeT = Math.max(0.05, wallHit.t - 0.05);
      sx = tank.x + (targetX - tank.x) * safeT;
      sy = tank.y + (targetY - tank.y) * safeT;
      const dot = vx * wallHit.nx + vy * wallHit.ny;
      vx -= 2 * dot * wallHit.nx;
      vy -= 2 * dot * wallHit.ny;
    }

    world.bullets.push({
      id: genId('b'),
      ownerId: tank.id,
      color: tank.color,
      kind,
      x: sx,
      y: sy,
      vx,
      vy,
      radius,
      ttl,
      maxTtl: ttl,
      bounces: 0,
      selfGrace: 0.14,
      targetId: null,
    });
  };

  if (tank.activePowerUp === 'LASER') {
    tank.cooldown = 0.45;
    tank.recoil = 1;
    tank.powerUpAmmo -= 1;
    if (tank.powerUpAmmo <= 0) tank.activePowerUp = null;

    const segments = traceLaserSegments(tank, world.maze, polyEdges);

    for (let b = 0; b < segments.length; b += 1) {
      const seg = segments[b];
      for (const other of world.tanks) {
        if (!other.alive) continue;
        if (b === 0 && other.id === tank.id) continue;
        if (!world.config.friendlyFire && other.id === tank.id) continue;
        if (areAllies(world, tank, other)) continue;
        const { distSq } = segmentCircleDistanceSq(seg.x1, seg.y1, seg.x2, seg.y2, other.x, other.y);
        if (distSq <= (TANK_RADIUS + 2) ** 2) {
          damageTank(world, other, events, tank);
        }
      }
    }

    events.push({
      id: genId('ev'),
      type: 'laser',
      x: tank.x,
      y: tank.y,
      angle: tank.angle,
      color: tank.color,
      skinId: tank.skinId,
      segments,
    });
    return;
  }

  if (tank.activePowerUp === 'TRIPLE') {
    tank.cooldown = 0.42;
    tank.recoil = 1;
    tank.powerUpAmmo -= 1;
    if (tank.powerUpAmmo <= 0) tank.activePowerUp = null;

    const spreads = [-0.22, 0, 0.22];
    for (const offset of spreads) {
      spawnSingleBullet(tank.angle + offset, BULLET_SPEED * 1.05, 'triple', 4, 6.2);
    }
    events.push({
      id: genId('ev'),
      type: 'shot',
      x: tank.x + Math.cos(tank.angle) * BARREL_LENGTH,
      y: tank.y + Math.sin(tank.angle) * BARREL_LENGTH,
      angle: tank.angle,
      color: tank.color,
      skinId: tank.skinId,
    });
    return;
  }

  if (tank.activePowerUp === 'GATLING') {
    tank.cooldown = 0.11;
    tank.recoil = 0.65;
    tank.powerUpAmmo -= 1;
    if (tank.powerUpAmmo <= 0) tank.activePowerUp = null;

    const jitter = (Math.random() - 0.5) * 0.12;
    spawnSingleBullet(tank.angle + jitter, BULLET_SPEED * 1.32, 'gatling', 3, 4.5);
    events.push({
      id: genId('ev'),
      type: 'shot',
      x: tank.x + Math.cos(tank.angle) * BARREL_LENGTH,
      y: tank.y + Math.sin(tank.angle) * BARREL_LENGTH,
      angle: tank.angle,
      color: tank.color,
      skinId: tank.skinId,
    });
    return;
  }

  if (tank.activePowerUp === 'MISSILE') {
    tank.cooldown = 0.5;
    tank.recoil = 1;
    tank.powerUpAmmo -= 1;
    if (tank.powerUpAmmo <= 0) tank.activePowerUp = null;

    spawnSingleBullet(tank.angle, BULLET_SPEED * 0.92, 'missile', 5.5, 9.5);
    events.push({
      id: genId('ev'),
      type: 'shot',
      x: tank.x + Math.cos(tank.angle) * BARREL_LENGTH,
      y: tank.y + Math.sin(tank.angle) * BARREL_LENGTH,
      angle: tank.angle,
      color: tank.color,
      skinId: tank.skinId,
    });
    return;
  }

  if (tank.activePowerUp === 'MINE') {
    tank.cooldown = 0.55;
    tank.recoil = 0.4;
    tank.powerUpAmmo -= 1;
    if (tank.powerUpAmmo <= 0) tank.activePowerUp = null;

    const dropDist = 14;
    const rawX = tank.x - Math.cos(tank.angle) * dropDist;
    const rawY = tank.y - Math.sin(tank.angle) * dropDist;
    const mineRadius = 8;
    const mx = clamp(rawX, mineRadius + WALL_THICKNESS / 2 + 2, world.maze.width - mineRadius - WALL_THICKNESS / 2 - 2);
    const my = clamp(rawY, mineRadius + WALL_THICKNESS / 2 + 2, world.maze.height - mineRadius - WALL_THICKNESS / 2 - 2);

    world.bullets.push({
      id: genId('b'),
      ownerId: tank.id,
      color: tank.color,
      kind: 'mine',
      x: mx,
      y: my,
      vx: 0,
      vy: 0,
      radius: mineRadius,
      ttl: 18,
      maxTtl: 18,
      bounces: 0,
      selfGrace: 1.4,
      targetId: null,
    });
    events.push({
      id: genId('ev'),
      type: 'shot',
      x: mx,
      y: my,
      angle: tank.angle,
      color: tank.color,
      skinId: tank.skinId,
    });
    return;
  }

  if (tank.activePowerUp === 'PHASE_BOMB') {
    tank.cooldown = 0.55;
    tank.recoil = 1;
    tank.powerUpAmmo -= 1;
    if (tank.powerUpAmmo <= 0) tank.activePowerUp = null;

    const speed = BULLET_SPEED * 0.96;
    const bx = tank.x + Math.cos(tank.angle) * BARREL_LENGTH;
    const by = tank.y + Math.sin(tank.angle) * BARREL_LENGTH;
    world.bullets.push({
      id: genId('b'),
      ownerId: tank.id,
      color: tank.color,
      kind: 'phase_bomb',
      x: bx,
      y: by,
      vx: Math.cos(tank.angle) * speed,
      vy: Math.sin(tank.angle) * speed,
      radius: 6.5,
      ttl: 2.6,
      maxTtl: 2.6,
      bounces: 0,
      selfGrace: 0.22,
      targetId: null,
    });
    events.push({
      id: genId('ev'),
      type: 'shot',
      x: bx,
      y: by,
      angle: tank.angle,
      color: tank.color,
      skinId: tank.skinId,
    });
    return;
  }

  if (activeOwnedBullets >= tank.maxBullets) {
    return;
  }
  tank.cooldown = 0.22;
  tank.recoil = 1;
  spawnSingleBullet(tank.angle, BULLET_SPEED, 'standard', 4.5, BULLET_TTL);
  events.push({
    id: genId('ev'),
    type: 'shot',
    x: tank.x + Math.cos(tank.angle) * BARREL_LENGTH,
    y: tank.y + Math.sin(tank.angle) * BARREL_LENGTH,
    angle: tank.angle,
    color: tank.color,
    skinId: tank.skinId,
  });
}

function finishMatchWithWinner(
  world: GameWorldState,
  events: GameEvent[],
  winnerId: string,
  winnerName: string,
  color: TankColorId,
  x: number,
  y: number
): void {
  world.phase = 'MATCH_END';
  world.matchWinnerId = winnerId;
  world.matchWinnerName = winnerName;
  events.push({
    id: genId('ev'),
    type: 'match_end',
    x,
    y,
    winnerId,
    winnerName,
    color,
  });
}

function damageTank(
  world: GameWorldState,
  tank: TankState,
  events: GameEvent[],
  attacker?: TankState
): void {
  if (!tank.alive || tank.invulnerableTimer > 0) return;
  const killerSkinId = attacker?.skinId;

  if (tank.hasShield) {
    tank.hasShield = false;
    tank.invulnerableTimer = 0.4;
    events.push({
      id: genId('ev'),
      type: 'shield_break',
      x: tank.x,
      y: tank.y,
      color: tank.color,
      killerSkinId,
    });
    return;
  }

  tank.alive = false;
  if (world.gameMode !== 'classic') {
    tank.respawnTimer = 2.4;
  }

  // Drop carried flag in CTF
  if (world.gameMode === 'ctf' && world.flags) {
    for (const flag of world.flags) {
      if (flag.carrierId === tank.id) {
        flag.carrierId = null;
        flag.atHome = false;
        flag.x = tank.x;
        flag.y = tank.y;
        flag.returnTimer = 9.0;
      }
    }
  }

  // Team Deathmatch kill scoring
  if (
    world.gameMode === 'tdm' &&
    world.teamScores &&
    attacker &&
    attacker.id !== tank.id &&
    attacker.team &&
    attacker.team !== tank.team
  ) {
    attacker.score += 1;
    world.teamScores[attacker.team] += 1;
    if (world.teamScores[attacker.team] >= world.config.targetScore) {
      finishMatchWithWinner(
        world,
        events,
        attacker.team,
        attacker.team === 'red' ? 'Đội Đỏ' : 'Đội Xanh',
        attacker.team === 'red' ? 'crimson' : 'cobalt',
        tank.x,
        tank.y
      );
    }
  }

  events.push({
    id: genId('ev'),
    type: 'explosion',
    x: tank.x,
    y: tank.y,
    color: tank.color,
    skinId: tank.skinId,
    killerSkinId,
  });
}

function spawnPowerUp(world: GameWorldState, polyEdges: PolyEdge[]): void {
  if (!world.config.powerUpsEnabled) return;
  if (world.powerUps.length >= 4) return;

  const types: PowerUpType[] = [
    'LASER',
    'TRIPLE',
    'MISSILE',
    'GATLING',
    'SHIELD',
    'MINE',
    'PHASE_BOMB',
    'SPEED',
  ];
  const chosenType = types[Math.floor(Math.random() * types.length)];

  for (let attempt = 0; attempt < 18; attempt += 1) {
    const c = Math.floor(Math.random() * world.maze.cols);
    const r = Math.floor(Math.random() * world.maze.rows);
    const px = (c + 0.5) * world.maze.cellSize;
    const py = (r + 0.5) * world.maze.cellSize;

    if (polyEdges.length > 0 && !isPointInsidePolygon(px, py, polyEdges, 42)) continue;

    const tooClose = world.tanks.some((t) => t.alive && (t.x - px) ** 2 + (t.y - py) ** 2 < 65 * 65);
    const occupied = world.powerUps.some((p) => (p.x - px) ** 2 + (p.y - py) ** 2 < 45 * 45);
    if (!tooClose && !occupied) {
      world.powerUps.push({
        id: genId('pu'),
        type: chosenType,
        x: px,
        y: py,
        bobPhase: Math.random() * Math.PI * 2,
      });
      return;
    }
  }
}

export function stepWorld(
  world: GameWorldState,
  inputsByTankId: Record<string, ClientInputState>,
  rawDt: number
): GameEvent[] {
  const dt = Math.min(rawDt, 0.05);
  const events: GameEvent[] = [];
  world.tick += 1;

  if (world.phase === 'WAITING' || world.phase === 'MATCH_END') {
    return events;
  }

  const polyEdges = buildPolygonEdges(world.maze.polygonBoundary);

  if (world.phase === 'ROUND_END') {
    world.phaseTimer -= dt;
    stepBulletsOnly(world, dt, events, polyEdges);
    if (world.phaseTimer <= 0) {
      const matchWinner = world.tanks.find((t) => t.score >= world.config.targetScore);
      if (matchWinner) {
        finishMatchWithWinner(
          world,
          events,
          matchWinner.id,
          matchWinner.name,
          matchWinner.color,
          world.maze.width / 2,
          world.maze.height / 2
        );
      } else {
        startNextRound(world);
      }
    }
    return events;
  }

  // 1. Powerup spawn timer
  world.powerUpSpawnTimer -= dt;
  if (world.powerUpSpawnTimer <= 0) {
    spawnPowerUp(world, polyEdges);
    world.powerUpSpawnTimer = 6.0 + Math.random() * 4;
  }

  // 2. Respawn timer for non-classic continuous modes
  if (world.gameMode !== 'classic') {
    const spawns = getSpawnPoints(world.maze, world.tanks, world.gameMode);
    for (let i = 0; i < world.tanks.length; i += 1) {
      const tank = world.tanks[i];
      if (tank.alive) continue;
      tank.respawnTimer = (tank.respawnTimer ?? 2.2) - dt;
      if (tank.respawnTimer <= 0) {
        const sp = spawns[i % spawns.length];
        tank.alive = true;
        tank.respawnTimer = 0;
        tank.x = sp.x;
        tank.y = sp.y;
        tank.angle = sp.angle;
        tank.vx = 0;
        tank.vy = 0;
        tank.activePowerUp = null;
        tank.powerUpAmmo = 0;
        tank.hasShield = false;
        tank.cooldown = 0.25;
        tank.invulnerableTimer = 1.6;
        tank.speedTimer = 0;
      }
    }
  }

  // 3. Step alive tanks
  for (const tank of world.tanks) {
    if (!tank.alive) continue;
    if (tank.cooldown > 0) tank.cooldown = Math.max(0, tank.cooldown - dt);
    if (tank.recoil > 0) tank.recoil = Math.max(0, tank.recoil - dt * 6);
    if (tank.invulnerableTimer > 0) tank.invulnerableTimer = Math.max(0, tank.invulnerableTimer - dt);

    const inp = tank.isBot
      ? computeBotInput(world, tank, polyEdges)
      : (inputsByTankId[tank.id] ?? {
          up: false,
          down: false,
          left: false,
          right: false,
          fire: false,
        });

    stepTankMovement(tank, inp, world.maze, dt, polyEdges);

    if (inp.fire && tank.cooldown <= 0) {
      fireWeapon(world, tank, events, polyEdges);
    }
  }

  // Tank vs Tank solid separation
  for (let i = 0; i < world.tanks.length; i += 1) {
    const a = world.tanks[i];
    if (!a.alive) continue;
    for (let j = i + 1; j < world.tanks.length; j += 1) {
      const b = world.tanks[j];
      if (!b.alive) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const minD = TANK_RADIUS * 2;
      const dSq = dx * dx + dy * dy;
      if (dSq < minD * minD && dSq > 0.0001) {
        const d = Math.sqrt(dSq);
        const push = (minD - d) * 0.5;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
      }
    }
  }

  // Power-up pickups
  for (let pIdx = world.powerUps.length - 1; pIdx >= 0; pIdx -= 1) {
    const pu = world.powerUps[pIdx];
    pu.bobPhase += dt * 3;
    for (const tank of world.tanks) {
      if (!tank.alive) continue;
      const dSq = (tank.x - pu.x) ** 2 + (tank.y - pu.y) ** 2;
      if (dSq <= (TANK_RADIUS + 16) ** 2) {
        if (pu.type === 'SHIELD') {
          tank.hasShield = true;
        } else if (pu.type === 'SPEED') {
          tank.speedTimer = 6.0;
        } else {
          tank.activePowerUp = pu.type;
          tank.powerUpAmmo =
            pu.type === 'GATLING' ? 14 : pu.type === 'TRIPLE' ? 3 : pu.type === 'LASER' ? 2 : 2;
        }
        events.push({
          id: genId('ev'),
          type: 'pickup',
          x: pu.x,
          y: pu.y,
          color: tank.color,
          powerUp: pu.type,
        });
        world.powerUps.splice(pIdx, 1);
        break;
      }
    }
  }

  // 4. Step bullets + ricochet + tank hits
  stepBulletsOnly(world, dt, events, polyEdges);

  // 5. Mode-specific win / objective logic
  if (world.gameMode === 'control' && world.controlZone) {
    const cz = world.controlZone;
    const inside = world.tanks.filter(
      (t) => t.alive && (t.x - cz.x) ** 2 + (t.y - cz.y) ** 2 <= cz.radius ** 2
    );

    if (inside.length >= 2) {
      cz.contested = true;
    } else if (inside.length === 0) {
      cz.contested = false;
      cz.capturingId = null;
      cz.capturingColor = null;
      if (!cz.ownerId) {
        cz.progress = Math.max(0, cz.progress - dt * 0.25);
      }
    } else {
      cz.contested = false;
      const occ = inside[0];
      if (cz.ownerId === occ.id) {
        cz.progress = 1;
        cz.capturingId = null;
        cz.tickAccumulator += dt / 2.2;
        if (cz.tickAccumulator >= 1) {
          cz.tickAccumulator -= 1;
          occ.score += 1;
          events.push({
            id: genId('ev'),
            type: 'capture',
            x: cz.x,
            y: cz.y,
            color: occ.color,
            message: '+1 Điểm!',
          });
          if (occ.score >= world.config.targetScore) {
            finishMatchWithWinner(world, events, occ.id, occ.name, occ.color, cz.x, cz.y);
          }
        }
      } else if (!cz.ownerId && (cz.capturingId === null || cz.capturingId === occ.id)) {
        cz.capturingId = occ.id;
        cz.capturingColor = occ.color;
        cz.progress = Math.min(1, cz.progress + dt / 1.7);
        if (cz.progress >= 1) {
          cz.ownerId = occ.id;
          cz.ownerColor = occ.color;
          cz.capturingId = null;
          cz.tickAccumulator = 0.25;
          events.push({
            id: genId('ev'),
            type: 'capture',
            x: cz.x,
            y: cz.y,
            color: occ.color,
            message: 'Đã Chiếm Điểm!',
          });
        }
      } else {
        cz.progress -= dt / 1.2;
        if (cz.progress <= 0) {
          cz.ownerId = null;
          cz.ownerColor = null;
          cz.capturingId = occ.id;
          cz.capturingColor = occ.color;
          cz.progress = 0.05;
          cz.tickAccumulator = 0;
        }
      }
    }
  } else if (world.gameMode === 'ctf' && world.flags && world.teamScores) {
    for (const flag of world.flags) {
      if (flag.carrierId) {
        const carrier = world.tanks.find((t) => t.id === flag.carrierId);
        if (carrier && carrier.alive) {
          flag.x = carrier.x;
          flag.y = carrier.y;
        } else {
          flag.carrierId = null;
          flag.atHome = false;
          flag.returnTimer = 9.0;
        }
      } else if (!flag.atHome) {
        flag.returnTimer -= dt;
        if (flag.returnTimer <= 0) {
          flag.x = flag.homeX;
          flag.y = flag.homeY;
          flag.atHome = true;
          events.push({
            id: genId('ev'),
            type: 'capture',
            x: flag.homeX,
            y: flag.homeY,
            color: flag.team === 'red' ? 'crimson' : 'cobalt',
            message: 'Cờ Về Căn Cứ',
          });
        }
      }

      if (!flag.carrierId) {
        for (const tank of world.tanks) {
          if (!tank.alive || !tank.team) continue;
          if ((tank.x - flag.x) ** 2 + (tank.y - flag.y) ** 2 <= (TANK_RADIUS + 14) ** 2) {
            if (tank.team === flag.team && !flag.atHome) {
              flag.x = flag.homeX;
              flag.y = flag.homeY;
              flag.atHome = true;
              events.push({
                id: genId('ev'),
                type: 'capture',
                x: flag.homeX,
                y: flag.homeY,
                color: tank.color,
                message: 'Trả Cờ!',
              });
            } else if (tank.team !== flag.team) {
              flag.carrierId = tank.id;
              flag.atHome = false;
              events.push({
                id: genId('ev'),
                type: 'capture',
                x: flag.x,
                y: flag.y,
                color: tank.color,
                message: 'Cướp Cờ!',
              });
              break;
            }
          }
        }
      } else {
        const carrier = world.tanks.find((t) => t.id === flag.carrierId);
        const ownFlag = world.flags.find((f) => f.team === carrier?.team);
        if (
          carrier &&
          carrier.alive &&
          carrier.team &&
          ownFlag &&
          ownFlag.atHome &&
          (carrier.x - ownFlag.homeX) ** 2 + (carrier.y - ownFlag.homeY) ** 2 <= 28 ** 2
        ) {
          carrier.score += 1;
          world.teamScores[carrier.team] += 1;
          flag.carrierId = null;
          flag.x = flag.homeX;
          flag.y = flag.homeY;
          flag.atHome = true;
          events.push({
            id: genId('ev'),
            type: 'capture',
            x: ownFlag.homeX,
            y: ownFlag.homeY,
            color: carrier.color,
            message: '+1 Cướp Cờ!',
          });
          if (world.teamScores[carrier.team] >= world.config.targetScore) {
            finishMatchWithWinner(
              world,
              events,
              carrier.team,
              carrier.team === 'red' ? 'Đội Đỏ' : 'Đội Xanh',
              carrier.team === 'red' ? 'crimson' : 'cobalt',
              ownFlag.homeX,
              ownFlag.homeY
            );
          }
        }
      }
    }
  } else if (world.gameMode === 'classic' && world.tanks.length >= 2) {
    const aliveTanks = world.tanks.filter((t) => t.alive);
    if (aliveTanks.length <= 1) {
      if (world.phaseTimer <= 0) {
        world.phaseTimer = 1.5;
      } else {
        world.phaseTimer -= dt;
        if (world.phaseTimer <= 0) {
          world.phase = 'ROUND_END';
          world.phaseTimer = 1.8;
          if (aliveTanks.length === 1) {
            const winner = aliveTanks[0];
            winner.score += 1;
            world.roundWinnerId = winner.id;
            world.roundWinnerName = winner.name;
            events.push({
              id: genId('ev'),
              type: 'round_end',
              x: winner.x,
              y: winner.y,
              winnerId: winner.id,
              winnerName: winner.name,
              color: winner.color,
            });
          } else {
            world.roundWinnerId = null;
            world.roundWinnerName = null;
            events.push({
              id: genId('ev'),
              type: 'round_end',
              x: world.maze.width / 2,
              y: world.maze.height / 2,
              winnerId: null,
              winnerName: null,
            });
          }
        }
      }
    } else {
      world.phaseTimer = 0;
    }
  }

  return events;
}

function detonateArea(
  world: GameWorldState,
  x: number,
  y: number,
  radius: number,
  color: TankColorId,
  ownerTank: TankState | undefined,
  events: GameEvent[]
): void {
  events.push({
    id: genId('ev'),
    type: 'explosion',
    x,
    y,
    color,
    skinId: ownerTank?.skinId,
  });
  const rSq = (radius + TANK_RADIUS) ** 2;
  for (const tank of world.tanks) {
    if (!tank.alive) continue;
    if (ownerTank && tank.id === ownerTank.id && !world.config.friendlyFire) continue;
    if (ownerTank && areAllies(world, ownerTank, tank)) continue;
    const dSq = (tank.x - x) ** 2 + (tank.y - y) ** 2;
    if (dSq <= rSq) {
      damageTank(world, tank, events, ownerTank);
    }
  }
}

function stepBulletsOnly(
  world: GameWorldState,
  dt: number,
  events: GameEvent[],
  polyEdges: PolyEdge[]
): void {
  for (let i = world.bullets.length - 1; i >= 0; i -= 1) {
    const b = world.bullets[i];
    b.ttl -= dt;
    if (b.selfGrace > 0) b.selfGrace = Math.max(0, b.selfGrace - dt);

    const ownerTank = world.tanks.find((t) => t.id === b.ownerId);

    if (b.ttl <= 0) {
      if (b.kind === 'phase_bomb') {
        detonateArea(world, b.x, b.y, 46, b.color, ownerTank, events);
      }
      world.bullets.splice(i, 1);
      continue;
    }

    if (b.kind === 'mine') {
      let triggered = false;
      for (const tank of world.tanks) {
        if (!tank.alive) continue;
        if (tank.id === b.ownerId && b.selfGrace > 0) continue;
        if (tank.id === b.ownerId && !world.config.friendlyFire) continue;
        if (ownerTank && areAllies(world, ownerTank, tank)) continue;
        const dSq = (tank.x - b.x) ** 2 + (tank.y - b.y) ** 2;
        if (dSq <= (TANK_RADIUS + b.radius) ** 2) {
          triggered = true;
          break;
        }
      }
      if (triggered) {
        detonateArea(world, b.x, b.y, 54, b.color, ownerTank, events);
        world.bullets.splice(i, 1);
      }
      continue;
    }

    if (b.kind === 'phase_bomb') {
      const nx = b.x + b.vx * dt;
      const ny = b.y + b.vy * dt;
      let hitTank = false;
      for (const tank of world.tanks) {
        if (!tank.alive) continue;
        if (tank.id === b.ownerId && b.selfGrace > 0) continue;
        if (tank.id === b.ownerId && !world.config.friendlyFire) continue;
        if (ownerTank && areAllies(world, ownerTank, tank)) continue;
        const segRes = segmentCircleDistanceSq(b.x, b.y, nx, ny, tank.x, tank.y);
        if (segRes.distSq <= (TANK_RADIUS + b.radius) ** 2) {
          hitTank = true;
          break;
        }
      }
      const hitOuterRect =
        nx <= b.radius + 1 ||
        nx >= world.maze.width - b.radius - 1 ||
        ny <= b.radius + 1 ||
        ny >= world.maze.height - b.radius - 1;
      const hitOuterPoly = polyEdges.length > 0 && !isPointInsidePolygon(nx, ny, polyEdges, b.radius + 1);
      if (hitTank || hitOuterRect || hitOuterPoly) {
        const bx = clamp(nx, b.radius + 1, world.maze.width - b.radius - 1);
        const by = clamp(ny, b.radius + 1, world.maze.height - b.radius - 1);
        detonateArea(world, bx, by, 46, b.color, ownerTank, events);
        world.bullets.splice(i, 1);
      } else {
        b.x = nx;
        b.y = ny;
      }
      continue;
    }

    if (b.kind === 'missile' && b.ttl < b.maxTtl - 0.35) {
      const enemies = world.tanks.filter(
        (t) => t.alive && t.id !== b.ownerId && (!ownerTank || !areAllies(world, ownerTank, t))
      );
      if (enemies.length > 0) {
        let bestEnemy = enemies[0];
        let bestD = Infinity;
        for (const e of enemies) {
          const d = (e.x - b.x) ** 2 + (e.y - b.y) ** 2;
          if (d < bestD) {
            bestD = d;
            bestEnemy = e;
          }
        }
        const bC = clamp(Math.floor(b.x / world.maze.cellSize), 0, world.maze.cols - 1);
        const bR = clamp(Math.floor(b.y / world.maze.cellSize), 0, world.maze.rows - 1);
        const eC = clamp(Math.floor(bestEnemy.x / world.maze.cellSize), 0, world.maze.cols - 1);
        const eR = clamp(Math.floor(bestEnemy.y / world.maze.cellSize), 0, world.maze.rows - 1);

        let aimX = bestEnemy.x;
        let aimY = bestEnemy.y;
        if (!hasLineOfSight(b.x, b.y, bestEnemy.x, bestEnemy.y, world.maze.walls, b.radius + 1, polyEdges)) {
          const step = findMazeNextCell(world.maze, bC, bR, eC, eR);
          if (step) {
            aimX = (step.c + 0.5) * world.maze.cellSize;
            aimY = (step.r + 0.5) * world.maze.cellSize;
          }
        }
        const desiredAngle = Math.atan2(aimY - b.y, aimX - b.x);
        const currAngle = Math.atan2(b.vy, b.vx);
        const speed = Math.hypot(b.vx, b.vy);
        const diff = normalizeAngle(desiredAngle - currAngle);
        const maxTurn = 4.6 * dt;
        const newAngle = currAngle + clamp(diff, -maxTurn, maxTurn);
        b.vx = Math.cos(newAngle) * speed;
        b.vy = Math.sin(newAngle) * speed;
      }
    }

    let remainingDt = dt;
    let bulletRemoved = false;

    for (let sub = 0; sub < 3 && remainingDt > 1e-6; sub += 1) {
      const nx = b.x + b.vx * remainingDt;
      const ny = b.y + b.vy * remainingDt;

      const wallHit = castRayCombined(b.x, b.y, nx, ny, world.maze.walls, polyEdges, b.radius);

      let hitTank: TankState | null = null;
      let hitTankT = wallHit ? wallHit.t : 1.0001;

      for (const tank of world.tanks) {
        if (!tank.alive) continue;
        if (tank.id === b.ownerId && b.selfGrace > 0) continue;
        if (tank.id === b.ownerId && !world.config.friendlyFire) continue;
        if (ownerTank && areAllies(world, ownerTank, tank)) continue;
        const segRes = segmentCircleDistanceSq(b.x, b.y, nx, ny, tank.x, tank.y);
        if (segRes.distSq <= (TANK_RADIUS + b.radius) ** 2 && segRes.t < hitTankT) {
          hitTankT = segRes.t;
          hitTank = tank;
        }
      }

      if (hitTank) {
        damageTank(world, hitTank, events, ownerTank);
        world.bullets.splice(i, 1);
        bulletRemoved = true;
        break;
      }

      if (wallHit) {
        b.x = wallHit.x + wallHit.nx * 0.4;
        b.y = wallHit.y + wallHit.ny * 0.4;
        const dot = b.vx * wallHit.nx + b.vy * wallHit.ny;
        b.vx -= 2 * dot * wallHit.nx;
        b.vy -= 2 * dot * wallHit.ny;
        b.bounces += 1;
        b.selfGrace = 0;
        remainingDt *= 1 - wallHit.t;
        events.push({
          id: genId('ev'),
          type: 'bounce',
          x: wallHit.x,
          y: wallHit.y,
          color: b.color,
        });
      } else {
        b.x = clamp(nx, b.radius + 1, world.maze.width - b.radius - 1);
        b.y = clamp(ny, b.radius + 1, world.maze.height - b.radius - 1);
        remainingDt = 0;
      }
    }

    if (bulletRemoved) continue;
  }
}

export function stepTankMovement(
  tank: TankState,
  inp: ClientInputState,
  maze: MazeData,
  dt: number,
  polyEdges: PolyEdge[] = buildPolygonEdges(maze.polygonBoundary)
): void {
  if ((tank.speedTimer ?? 0) > 0) {
    tank.speedTimer = Math.max(0, (tank.speedTimer ?? 0) - dt);
  }
  const boostActive = (tank.speedTimer ?? 0) > 0;
  const speedMult = boostActive ? 1.52 : 1;
  const turnMult = boostActive ? 1.28 : 1;

  const joyX = inp.joyX ?? 0;
  const joyY = inp.joyY ?? 0;
  const joyMag = Math.hypot(joyX, joyY);

  let thrust = 0;
  if (joyMag > 0.14) {
    const targetAngle = Math.atan2(joyY, joyX);
    const angleDiff = normalizeAngle(targetAngle - tank.angle);
    const maxTurn = TANK_TURN_SPEED * turnMult * 1.85 * dt;
    if (Math.abs(angleDiff) <= maxTurn) {
      tank.angle = targetAngle;
    } else {
      tank.angle = normalizeAngle(tank.angle + Math.sign(angleDiff) * maxTurn);
    }
    const clampedMag = clamp(joyMag, 0, 1);
    thrust = clampedMag * Math.max(0.12, Math.cos(angleDiff));
  } else {
    let turn = 0;
    if (inp.left) turn -= 1;
    if (inp.right) turn += 1;
    tank.angle = normalizeAngle(tank.angle + turn * TANK_TURN_SPEED * turnMult * dt);

    if (inp.up) thrust += 1;
    if (inp.down) thrust -= TANK_REVERSE_MULT;
  }

  tank.vx = Math.cos(tank.angle) * TANK_SPEED * speedMult * thrust;
  tank.vy = Math.sin(tank.angle) * TANK_SPEED * speedMult * thrust;

  tank.x += tank.vx * dt;
  tank.y += tank.vy * dt;

  for (let pass = 0; pass < 3; pass += 1) {
    for (let wIdx = 0; wIdx < maze.walls.length; wIdx += 1) {
      const res = resolveCircleVsWall(tank.x, tank.y, TANK_RADIUS, maze.walls[wIdx]);
      tank.x = res.x;
      tank.y = res.y;
    }
    if (polyEdges.length > 0) {
      const pRes = resolveCircleVsPolygon(tank.x, tank.y, TANK_RADIUS, polyEdges);
      tank.x = pRes.x;
      tank.y = pRes.y;
    } else {
      tank.x = clamp(tank.x, TANK_RADIUS + WALL_THICKNESS / 2, maze.width - TANK_RADIUS - WALL_THICKNESS / 2);
      tank.y = clamp(tank.y, TANK_RADIUS + WALL_THICKNESS / 2, maze.height - TANK_RADIUS - WALL_THICKNESS / 2);
    }
  }
}

export function traceLaserSegments(
  tank: Pick<TankState, 'x' | 'y' | 'angle'>,
  maze: MazeData,
  polyEdges: PolyEdge[] = buildPolygonEdges(maze.polygonBoundary)
): LaserSegment[] {
  const segments: LaserSegment[] = [];
  let rx = tank.x + Math.cos(tank.angle) * (TANK_RADIUS + 2);
  let ry = tank.y + Math.sin(tank.angle) * (TANK_RADIUS + 2);
  const barrelCheck = castRayCombined(tank.x, tank.y, rx, ry, maze.walls, polyEdges, 2);
  if (barrelCheck) {
    rx = tank.x + (rx - tank.x) * Math.max(0.1, barrelCheck.t - 0.05);
    ry = tank.y + (ry - tank.y) * Math.max(0.1, barrelCheck.t - 0.05);
  }

  let dx = Math.cos(tank.angle);
  let dy = Math.sin(tank.angle);
  let remainingLen = 960;

  for (let b = 0; b < 5 && remainingLen > 10; b += 1) {
    const endX = rx + dx * remainingLen;
    const endY = ry + dy * remainingLen;
    const hit = castRayCombined(rx, ry, endX, endY, maze.walls, polyEdges, 2);
    const segEndX = hit ? hit.x : endX;
    const segEndY = hit ? hit.y : endY;

    segments.push({ x1: rx, y1: ry, x2: segEndX, y2: segEndY });

    if (!hit) break;
    const segLen = Math.hypot(segEndX - rx, segEndY - ry);
    remainingLen -= segLen;
    rx = segEndX + hit.nx * 1.5;
    ry = segEndY + hit.ny * 1.5;
    const dot = dx * hit.nx + dy * hit.ny;
    dx -= 2 * dot * hit.nx;
    dy -= 2 * dot * hit.ny;
  }

  return segments;
}
