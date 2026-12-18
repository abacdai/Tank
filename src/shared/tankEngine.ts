import type {
  BulletState,
  ClientInputState,
  GameEvent,
  GameWorldState,
  LaserSegment,
  MatchConfig,
  MazeData,
  PowerUpItem,
  PowerUpType,
  TankColorId,
  TankState,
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

export function getMazeDimensions(scale: MatchConfig['mazeScale'], playerCount: number): { cols: number; rows: number } {
  if (scale === 'compact') {
    return { cols: 8, rows: 6 };
  }
  if (scale === 'large' || playerCount >= 4) {
    return { cols: 12, rows: 8 };
  }
  return { cols: 10, rows: 7 };
}

export function generateMaze(cols: number, rows: number): MazeData {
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

  // Open ~24% of remaining interior walls to create loops and ricochet corridors
  for (let r = 1; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      if (hWalls[r][c] && Math.random() < 0.24) {
        hWalls[r][c] = false;
      }
    }
  }
  for (let r = 0; r < rows; r += 1) {
    for (let c = 1; c < cols; c += 1) {
      if (vWalls[r][c] && Math.random() < 0.24) {
        vWalls[r][c] = false;
      }
    }
  }

  const walls = buildWallRects(cols, rows, CELL_SIZE, WALL_THICKNESS, hWalls, vWalls);

  return {
    cols,
    rows,
    cellSize: CELL_SIZE,
    wallThickness: WALL_THICKNESS,
    width: cols * CELL_SIZE,
    height: rows * CELL_SIZE,
    hWalls,
    vWalls,
    walls,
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
  avatarId?: TankState['avatarId'];
  skinId?: TankState['skinId'];
  isBot?: boolean;
  botDifficulty?: 'normal' | 'hard';
}

function getSpawnCells(cols: number, rows: number, count: number): Array<{ c: number; r: number; angle: number }> {
  const candidates = [
    { c: 0, r: 0, angle: 0.45 },
    { c: cols - 1, r: rows - 1, angle: Math.PI + 0.45 },
    { c: cols - 1, r: 0, angle: Math.PI - 0.45 },
    { c: 0, r: rows - 1, angle: -0.45 },
  ];

  // Add extra spread cells if needed
  const allCells: Array<{ c: number; r: number }> = [];
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      allCells.push({ c, r });
    }
  }

  const chosen: Array<{ c: number; r: number; angle: number }> = [];
  const shuffledCandidates = [...candidates].sort(() => Math.random() - 0.5);
  for (let i = 0; i < count; i += 1) {
    if (i < shuffledCandidates.length) {
      chosen.push(shuffledCandidates[i]);
    } else {
      const rand = allCells[Math.floor(Math.random() * allCells.length)];
      chosen.push({ c: rand.c, r: rand.r, angle: Math.random() * Math.PI * 2 });
    }
  }
  return chosen;
}

export function createWorld(players: PlayerSeed[], config: MatchConfig, roundNumber = 1): GameWorldState {
  const { cols, rows } = getMazeDimensions(config.mazeScale, players.length);
  const maze = generateMaze(cols, rows);
  const spawns = getSpawnCells(cols, rows, players.length);

  const tanks: TankState[] = players.map((p, idx) => {
    const sp = spawns[idx];
    const color = p.color ?? TANK_COLOR_ORDER[idx % TANK_COLOR_ORDER.length];
    return {
      id: p.id,
      name: p.name,
      color,
      avatarId: p.avatarId ?? 'commander',
      skinId: p.skinId ?? 'classic',
      x: (sp.c + 0.5) * maze.cellSize,
      y: (sp.r + 0.5) * maze.cellSize,
      angle: sp.angle,
      vx: 0,
      vy: 0,
      alive: true,
      score: 0,
      isBot: Boolean(p.isBot),
      botDifficulty: p.botDifficulty ?? 'normal',
      activePowerUp: null,
      powerUpAmmo: 0,
      hasShield: false,
      maxBullets: MAX_STANDARD_BULLETS,
      cooldown: 0,
      recoil: 0,
      invulnerableTimer: 0.5,
    };
  });

  return {
    tick: 0,
    phase: 'PLAYING',
    phaseTimer: 0,
    roundNumber,
    config,
    maze,
    tanks,
    bullets: [],
    powerUps: [],
    powerUpSpawnTimer: 3.5,
    roundWinnerId: null,
    roundWinnerName: null,
    matchWinnerId: null,
    matchWinnerName: null,
  };
}

export function startNextRound(world: GameWorldState): void {
  const { cols, rows } = getMazeDimensions(world.config.mazeScale, world.tanks.length);
  const maze = generateMaze(cols, rows);
  const spawns = getSpawnCells(cols, rows, world.tanks.length);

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
    tank.x = (sp.c + 0.5) * maze.cellSize;
    tank.y = (sp.r + 0.5) * maze.cellSize;
    tank.angle = sp.angle;
    tank.vx = 0;
    tank.vy = 0;
    tank.alive = true;
    tank.activePowerUp = null;
    tank.powerUpAmmo = 0;
    tank.hasShield = false;
    tank.cooldown = 0.25;
    tank.recoil = 0;
    tank.invulnerableTimer = 0.5;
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

    // Up
    if (r > 0 && !maze.hWalls[r][c]) {
      const ni = (r - 1) * cols + c;
      if (!visited[ni]) {
        visited[ni] = 1;
        parent[ni] = curr;
        distArr[ni] = distArr[curr] + 1;
        queue.push(ni);
      }
    }
    // Down
    if (r < rows - 1 && !maze.hWalls[r + 1][c]) {
      const ni = (r + 1) * cols + c;
      if (!visited[ni]) {
        visited[ni] = 1;
        parent[ni] = curr;
        distArr[ni] = distArr[curr] + 1;
        queue.push(ni);
      }
    }
    // Left
    if (c > 0 && !maze.vWalls[r][c]) {
      const ni = r * cols + (c - 1);
      if (!visited[ni]) {
        visited[ni] = 1;
        parent[ni] = curr;
        distArr[ni] = distArr[curr] + 1;
        queue.push(ni);
      }
    }
    // Right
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
  radius = 3
): boolean {
  const hit = castRayAgainstWalls(x1, y1, x2, y2, walls, radius);
  return hit === null;
}

// Compute smart bot input for AI tanks
export function computeBotInput(world: GameWorldState, bot: TankState): ClientInputState {
  const input: ClientInputState = {
    up: false,
    down: false,
    left: false,
    right: false,
    fire: false,
  };

  if (!bot.alive) return input;

  const enemies = world.tanks.filter((t) => t.alive && t.id !== bot.id);
  if (enemies.length === 0) return input;

  // Find nearest enemy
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

  // Danger check: look for nearby incoming bullets
  let threatBullet: BulletState | null = null;
  let threatDistSq = 125 * 125;
  for (const b of world.bullets) {
    if (b.ownerId === bot.id && b.selfGrace > 0) continue;
    const dx = bot.x - b.x;
    const dy = bot.y - b.y;
    const dSq = dx * dx + dy * dy;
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

  // Seek powerup if close and bot has none
  if (!bot.activePowerUp && !bot.hasShield && world.powerUps.length > 0) {
    const p = world.powerUps[0];
    const pDistSq = (p.x - bot.x) ** 2 + (p.y - bot.y) ** 2;
    if (pDistSq < nearestDistSq * 0.9) {
      targetX = p.x;
      targetY = p.y;
    }
  }

  const targetC = clamp(Math.floor(targetX / world.maze.cellSize), 0, world.maze.cols - 1);
  const targetR = clamp(Math.floor(targetY / world.maze.cellSize), 0, world.maze.rows - 1);

  const directEnemySight = hasLineOfSight(bot.x, bot.y, nearestEnemy.x, nearestEnemy.y, world.maze.walls, 4);

  let steerAngle = bot.angle;

  if (threatBullet) {
    // Dodge perpendicular to bullet velocity
    const bAngle = Math.atan2(threatBullet.vy, threatBullet.vx);
    const dodgeA = bAngle + Math.PI / 2;
    steerAngle = dodgeA;
    input.up = true;
  } else if (directEnemySight && nearestDistSq < 360 * 360) {
    // Aim directly at enemy!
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

  // Firing logic: fire when aimed at enemy or bouncing shot threatens enemy (avoid suicide!)
  if (bot.cooldown <= 0) {
    if (directEnemySight && Math.abs(normalizeAngle(Math.atan2(nearestEnemy.y - bot.y, nearestEnemy.x - bot.x) - bot.angle)) < 0.24) {
      input.fire = true;
    } else if (bot.activePowerUp === 'MISSILE') {
      input.fire = true;
    } else if (bot.botDifficulty === 'hard' && Math.random() < 0.03) {
      // Check 1-bounce bank shot opportunity without immediate wall bounce back into self
      const muzzleDist = BARREL_LENGTH + 6;
      const mx = bot.x + Math.cos(bot.angle) * muzzleDist;
      const my = bot.y + Math.sin(bot.angle) * muzzleDist;
      const hit = castRayAgainstWalls(bot.x, bot.y, mx, my, world.maze.walls, 4);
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
  events: GameEvent[]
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

    // Prevent shooting through walls when barrel touches a wall
    const wallHit = castRayAgainstWalls(tank.x, tank.y, targetX, targetY, world.maze.walls, radius);
    if (wallHit) {
      const safeT = Math.max(0.05, wallHit.t - 0.05);
      sx = tank.x + (targetX - tank.x) * safeT;
      sy = tank.y + (targetY - tank.y) * safeT;
      if (wallHit.nx !== 0) vx = -vx;
      if (wallHit.ny !== 0) vy = -vy;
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

    // Raycast bouncing laser beam up to 4 bounces
    const segments: LaserSegment[] = [];
    let rx = tank.x + Math.cos(tank.angle) * (TANK_RADIUS + 2);
    let ry = tank.y + Math.sin(tank.angle) * (TANK_RADIUS + 2);
    // Guard against barrel inside wall
    const barrelCheck = castRayAgainstWalls(tank.x, tank.y, rx, ry, world.maze.walls, 2);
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
      const hit = castRayAgainstWalls(rx, ry, endX, endY, world.maze.walls, 2);
      const segEndX = hit ? hit.x : endX;
      const segEndY = hit ? hit.y : endY;

      segments.push({ x1: rx, y1: ry, x2: segEndX, y2: segEndY });

      // Check tank hits along segment
      for (const other of world.tanks) {
        if (!other.alive) continue;
        if (b === 0 && other.id === tank.id) continue;
        if (!world.config.friendlyFire && other.id === tank.id) continue;
        const { distSq } = segmentCircleDistanceSq(rx, ry, segEndX, segEndY, other.x, other.y);
        if (distSq <= (TANK_RADIUS + 2) ** 2) {
          damageTank(world, other, events);
        }
      }

      if (!hit) break;
      const segLen = Math.hypot(segEndX - rx, segEndY - ry);
      remainingLen -= segLen;
      rx = segEndX + hit.nx * 1.5;
      ry = segEndY + hit.ny * 1.5;
      if (hit.nx !== 0) dx = -dx;
      if (hit.ny !== 0) dy = -dy;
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

  // Standard shell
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

function damageTank(world: GameWorldState, tank: TankState, events: GameEvent[]): void {
  if (!tank.alive || tank.invulnerableTimer > 0) return;

  if (tank.hasShield) {
    tank.hasShield = false;
    tank.invulnerableTimer = 0.4;
    events.push({
      id: genId('ev'),
      type: 'shield_break',
      x: tank.x,
      y: tank.y,
      color: tank.color,
    });
    return;
  }

  tank.alive = false;
  events.push({
    id: genId('ev'),
    type: 'explosion',
    x: tank.x,
    y: tank.y,
    color: tank.color,
  });
}

function spawnPowerUp(world: GameWorldState): void {
  if (!world.config.powerUpsEnabled) return;
  if (world.powerUps.length >= 3) return;

  const types: PowerUpType[] = ['LASER', 'TRIPLE', 'MISSILE', 'GATLING', 'SHIELD'];
  const chosenType = types[Math.floor(Math.random() * types.length)];

  // Pick a cell away from tanks
  for (let attempt = 0; attempt < 12; attempt += 1) {
    const c = Math.floor(Math.random() * world.maze.cols);
    const r = Math.floor(Math.random() * world.maze.rows);
    const px = (c + 0.5) * world.maze.cellSize;
    const py = (r + 0.5) * world.maze.cellSize;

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

  if (world.phase === 'ROUND_END') {
    world.phaseTimer -= dt;
    // Let surviving bullets keep bouncing cleanly for visual continuity
    stepBulletsOnly(world, dt, events);
    if (world.phaseTimer <= 0) {
      // Check if someone reached target score
      const matchWinner = world.tanks.find((t) => t.score >= world.config.targetScore);
      if (matchWinner) {
        world.phase = 'MATCH_END';
        world.matchWinnerId = matchWinner.id;
        world.matchWinnerName = matchWinner.name;
        events.push({
          id: genId('ev'),
          type: 'match_end',
          x: world.maze.width / 2,
          y: world.maze.height / 2,
          winnerId: matchWinner.id,
          winnerName: matchWinner.name,
          color: matchWinner.color,
        });
      } else {
        startNextRound(world);
      }
    }
    return events;
  }

  // PLAYING phase
  // 1. Powerup spawn timer
  world.powerUpSpawnTimer -= dt;
  if (world.powerUpSpawnTimer <= 0) {
    spawnPowerUp(world);
    world.powerUpSpawnTimer = 6.5 + Math.random() * 4;
  }

  // 2. Step tanks
  for (const tank of world.tanks) {
    if (!tank.alive) continue;
    if (tank.cooldown > 0) tank.cooldown = Math.max(0, tank.cooldown - dt);
    if (tank.recoil > 0) tank.recoil = Math.max(0, tank.recoil - dt * 6);
    if (tank.invulnerableTimer > 0) tank.invulnerableTimer = Math.max(0, tank.invulnerableTimer - dt);

    const inp = tank.isBot ? computeBotInput(world, tank) : (inputsByTankId[tank.id] ?? {
      up: false,
      down: false,
      left: false,
      right: false,
      fire: false,
    });

    const joyX = inp.joyX ?? 0;
    const joyY = inp.joyY ?? 0;
    const joyMag = Math.hypot(joyX, joyY);

    let thrust = 0;
    if (joyMag > 0.14) {
      const targetAngle = Math.atan2(joyY, joyX);
      const angleDiff = normalizeAngle(targetAngle - tank.angle);
      const maxTurn = TANK_TURN_SPEED * 1.85 * dt;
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
      tank.angle = normalizeAngle(tank.angle + turn * TANK_TURN_SPEED * dt);

      if (inp.up) thrust += 1;
      if (inp.down) thrust -= TANK_REVERSE_MULT;
    }

    tank.vx = Math.cos(tank.angle) * TANK_SPEED * thrust;
    tank.vy = Math.sin(tank.angle) * TANK_SPEED * thrust;

    tank.x += tank.vx * dt;
    tank.y += tank.vy * dt;

    // Resolve tank vs walls (3 passes for rock-solid corner sliding)
    for (let pass = 0; pass < 3; pass += 1) {
      for (let wIdx = 0; wIdx < world.maze.walls.length; wIdx += 1) {
        const res = resolveCircleVsWall(tank.x, tank.y, TANK_RADIUS, world.maze.walls[wIdx]);
        tank.x = res.x;
        tank.y = res.y;
      }
      tank.x = clamp(tank.x, TANK_RADIUS + WALL_THICKNESS / 2, world.maze.width - TANK_RADIUS - WALL_THICKNESS / 2);
      tank.y = clamp(tank.y, TANK_RADIUS + WALL_THICKNESS / 2, world.maze.height - TANK_RADIUS - WALL_THICKNESS / 2);
    }

    if (inp.fire && tank.cooldown <= 0) {
      fireWeapon(world, tank, events);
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
      if (dSq <= (TANK_RADIUS + 13) ** 2) {
        if (pu.type === 'SHIELD') {
          tank.hasShield = true;
        } else {
          tank.activePowerUp = pu.type;
          tank.powerUpAmmo = pu.type === 'GATLING' ? 14 : pu.type === 'TRIPLE' ? 3 : pu.type === 'LASER' ? 2 : 2;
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

  // 3. Step bullets + ricochet + tank hits
  stepBulletsOnly(world, dt, events);

  // 4. Check round over condition (<= 1 tank alive in a 2+ tank match)
  if (world.tanks.length >= 2) {
    const aliveTanks = world.tanks.filter((t) => t.alive);
    if (aliveTanks.length <= 1) {
      // Wait 1.5s before awarding round so trailing ricochet mutual kills can happen (Mr Thank suspense!)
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

function stepBulletsOnly(world: GameWorldState, dt: number, events: GameEvent[]): void {
  for (let i = world.bullets.length - 1; i >= 0; i -= 1) {
    const b = world.bullets[i];
    b.ttl -= dt;
    if (b.selfGrace > 0) b.selfGrace = Math.max(0, b.selfGrace - dt);

    if (b.ttl <= 0) {
      world.bullets.splice(i, 1);
      continue;
    }

    // Homing missile steering around maze
    if (b.kind === 'missile' && b.ttl < b.maxTtl - 0.35) {
      const enemies = world.tanks.filter((t) => t.alive && t.id !== b.ownerId);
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
        if (!hasLineOfSight(b.x, b.y, bestEnemy.x, bestEnemy.y, world.maze.walls, b.radius + 1)) {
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

    // Swept bounce movement (up to 3 bounces per frame)
    let remainingDt = dt;
    let bulletRemoved = false;

    for (let sub = 0; sub < 3 && remainingDt > 1e-6; sub += 1) {
      const nx = b.x + b.vx * remainingDt;
      const ny = b.y + b.vy * remainingDt;

      // Check tank hits along segment first or wall first
      const wallHit = castRayAgainstWalls(b.x, b.y, nx, ny, world.maze.walls, b.radius);

      let hitTank: TankState | null = null;
      let hitTankT = wallHit ? wallHit.t : 1.0001;

      for (const tank of world.tanks) {
        if (!tank.alive) continue;
        if (tank.id === b.ownerId && b.selfGrace > 0) continue;
        if (tank.id === b.ownerId && !world.config.friendlyFire) continue;
        const segRes = segmentCircleDistanceSq(b.x, b.y, nx, ny, tank.x, tank.y);
        if (segRes.distSq <= (TANK_RADIUS + b.radius) ** 2 && segRes.t < hitTankT) {
          hitTankT = segRes.t;
          hitTank = tank;
        }
      }

      if (hitTank) {
        damageTank(world, hitTank, events);
        world.bullets.splice(i, 1);
        bulletRemoved = true;
        break;
      }

      if (wallHit) {
        b.x = wallHit.x + wallHit.nx * 0.4;
        b.y = wallHit.y + wallHit.ny * 0.4;
        if (wallHit.nx !== 0) b.vx = -b.vx;
        if (wallHit.ny !== 0) b.vy = -b.vy;
        b.bounces += 1;
        b.selfGrace = 0; // Once bounced off a wall, it can hit owner too (Mr Thank rule!)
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
