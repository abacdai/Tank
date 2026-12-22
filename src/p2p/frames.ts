import { TANK_COLOR_ORDER, type GameWorldState, type GameEvent } from '../shared/gameTypes.ts';
import { obj, natural, text, capacity, profile, type Frame } from './protocol.ts';
const nums = (o: Record<string, unknown>, keys: string) =>
  keys.split(' ').every((k) => typeof o[k] === 'number' && Number.isFinite(o[k]) && Math.abs(o[k]) < 1e9);
const array = (a: unknown, max: number, valid: (o: Record<string, unknown>) => boolean) =>
  Array.isArray(a) && a.length <= max && a.every((x) => obj(x) && valid(x));
const one = (v: unknown, list: readonly string[]) => typeof v === 'string' && list.includes(v);
const powers = [
  'LASER',
  'TRIPLE',
  'MISSILE',
  'GATLING',
  'SHIELD',
  'MINE',
  'PHASE_BOMB',
  'SPEED',
  'EMP',
  'TELEPORT',
  'OVERDRIVE',
];
const themes = ['classic', 'desert', 'swamp', 'ice', 'factory', 'cyberpunk', 'throne', 'tribute'];
const point = (v: Record<string, unknown>) => nums(v, 'x y');
const grid = (v: unknown) =>
  Array.isArray(v) &&
  v.length <= 128 &&
  v.every((row) => Array.isArray(row) && row.length <= 128 && row.every((x) => typeof x === 'boolean'));
export function eventsOK(a: unknown): a is GameEvent[] {
  return array(
    a,
    256,
    (e) =>
      point(e) &&
      text(e.id, 128) &&
      one(e.type, [
        'shot',
        'bounce',
        'explosion',
        'laser',
        'pickup',
        'shield_break',
        'capture',
        'round_end',
        'match_end',
      ]) &&
      (e.color === undefined || one(e.color, TANK_COLOR_ORDER)) &&
      (e.message === undefined || text(e.message, 256)) &&
      (e.segments === undefined || array(e.segments, 128, (s) => nums(s, 'x1 y1 x2 y2'))),
  );
}
export function decode(
  m: Record<string, unknown>,
  prev?: GameWorldState,
): { frame: Frame; world: GameWorldState } | null {
  const w = m.world;
  if (
    !obj(w) ||
    !natural(m.tick) ||
    w.tick !== m.tick ||
    m.tick <= (prev?.tick ?? -1) ||
    !natural(w.roundNumber) ||
    !obj(m.ack) ||
    !Object.values(m.ack).every(natural) ||
    m.time !== (m.tick * 1000) / 60
  )
    return null;
  if (
    !one(m.type, ['map', 'end', 'snapshot']) ||
    !one(w.phase, ['PLAYING', 'ROUND_END', 'MATCH_END']) ||
    (m.type === 'end') !== (w.phase === 'MATCH_END') ||
    !nums(w, 'phaseTimer powerUpSpawnTimer') ||
    w.gameMode !== 'classic'
  )
    return null;
  const c = w.config;
  if (
    !obj(c) ||
    !natural(c.targetScore) ||
    c.targetScore > 100 ||
    typeof c.powerUpsEnabled !== 'boolean' ||
    typeof c.friendlyFire !== 'boolean' ||
    !one(c.mazeScale, ['compact', 'standard', 'large']) ||
    (c.mapTheme !== undefined && !one(c.mapTheme, ['random', ...themes])) ||
    c.gameMode !== 'classic'
  )
    return null;
  for (const k of ['matchWinnerId', 'matchWinnerName', 'roundWinnerId', 'roundWinnerName'])
    if (w[k] !== null && !text(w[k], 128)) return null;
  for (const k of ['throneTankId', 'pendingThroneTankId'])
    if (w[k] !== undefined && w[k] !== null && !text(w[k], 128)) return null;
  if (w.flags !== undefined || w.controlZone !== undefined || w.teamScores !== undefined) return null;
  if (
    !array(
      w.tanks,
      capacity,
      (t) =>
        text(t.id) &&
        profile({ name: t.name, avatarId: t.avatarId, skinId: t.skinId }) &&
        one(t.color, TANK_COLOR_ORDER) &&
        typeof t.alive === 'boolean' &&
        typeof t.hasShield === 'boolean' &&
        (t.activePowerUp === null || one(t.activePowerUp, powers)) &&
        (t.speedTimer === undefined || (typeof t.speedTimer === 'number' && Number.isFinite(t.speedTimer) && t.speedTimer >= 0)) &&
        (t.sandSink === undefined || (typeof t.sandSink === 'number' && Number.isFinite(t.sandSink) && t.sandSink >= 0 && t.sandSink <= 1.5)) &&
        (t.onThrone === undefined || typeof t.onThrone === 'boolean') &&
        (t.roundKills === undefined || natural(t.roundKills)) &&
        nums(t, 'x y vx vy angle score powerUpAmmo maxBullets cooldown recoil invulnerableTimer'),
    ) ||
    !Array.isArray(w.tanks) ||
    !w.tanks.length
  )
    return null;
  if (
    new Set(w.tanks.map((t) => t.id)).size !== w.tanks.length ||
    w.tanks.some((t) => !Object.hasOwn(m.ack as object, t.id))
  )
    return null;
  if (
    !array(
      w.bullets,
      256,
      (b) =>
        nums(b, 'x y vx vy radius ttl maxTtl bounces selfGrace') &&
        Number(b.radius) > 0 &&
        text(b.id, 128) &&
        text(b.ownerId) &&
        one(b.kind, ['standard', 'triple', 'gatling', 'missile', 'mine', 'phase_bomb']) &&
        one(b.color, TANK_COLOR_ORDER),
    ) ||
    !array(w.powerUps, 64, (p) => nums(p, 'x y bobPhase') && one(p.type, powers) && text(p.id, 128))
  )
    return null;
  if (m.type === 'map') {
    const a = w.maze;
    if (
      !obj(a) ||
      !natural(a.rows) ||
      !natural(a.cols) ||
      a.rows > 32 ||
      a.cols > 32 ||
      !nums(a, 'width height cellSize wallThickness rows cols') ||
      Number(a.width) <= 0 ||
      Number(a.height) <= 0 ||
      Number(a.cellSize) <= 0 ||
      !grid(a.hWalls) ||
      !grid(a.vWalls) ||
      !array(a.walls, 2048, (r) => nums(r, 'x y w h')) ||
      (a.polygonBoundary !== undefined && !array(a.polygonBoundary, 256, point)) ||
      (a.theme !== undefined && !one(a.theme, themes)) ||
      (a.zones !== undefined &&
        !array(
          a.zones,
          64,
          (z) =>
            one(z.kind, ['sand', 'water', 'ice', 'boost']) &&
            nums(z, 'x y w h') &&
            (z.radius === undefined ||
              (typeof z.radius === 'number' && Number.isFinite(z.radius) && z.radius > 0))
        )) ||
      (a.bushes !== undefined && !array(a.bushes, 512, (r) => nums(r, 'x y w h')))
    )
      return null;
  } else if (!prev || prev.roundNumber !== w.roundNumber || w.maze !== undefined) return null;
  return { frame: m as Frame, world: { ...w, maze: w.maze ?? prev?.maze } as GameWorldState };
}
