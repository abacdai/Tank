import assert from 'node:assert/strict';
import { spawn, type ChildProcess } from 'node:child_process';
import net from 'node:net';
import WebSocket from 'ws';
import {
  CAMERA_PITCH_MAX,
  CAMERA_PITCH_MIN,
  createWorld,
  sampleTerrainHeight,
  stepWorld,
  trace3DShot,
} from '../src/shared/tankEngine.ts';
import { SnapshotBuffer } from '../src/net/snapshotBuffer.ts';
import { TankPredictor } from '../src/net/prediction.ts';
import type { ClientInputState, ClientMessage, ServerMessage } from '../src/shared/gameTypes.ts';

const EMPTY_INPUT: ClientInputState = {
  up: false,
  down: false,
  left: false,
  right: false,
  fire: false,
  joyX: 0,
  joyY: 0,
};

function getFreePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address();
      if (!addr || typeof addr === 'string') {
        reject(new Error('Failed to acquire free port'));
        return;
      }
      const port = addr.port;
      srv.close((err) => (err ? reject(err) : resolve(port)));
    });
    srv.on('error', reject);
  });
}

class TestClient {
  ws: WebSocket;
  queue: ServerMessage[] = [];
  waiters: Array<(msg: ServerMessage) => void> = [];

  constructor(url: string) {
    this.ws = new WebSocket(url);
    this.ws.on('message', (data) => {
      const msg = JSON.parse(String(data)) as ServerMessage;
      const waiter = this.waiters.shift();
      if (waiter) {
        waiter(msg);
      } else {
        this.queue.push(msg);
      }
    });
  }

  waitOpen(): Promise<void> {
    if (this.ws.readyState === WebSocket.OPEN) return Promise.resolve();
    return new Promise((resolve, reject) => {
      this.ws.once('open', () => resolve());
      this.ws.once('error', (err) => reject(err));
    });
  }

  send(msg: ClientMessage): void {
    this.ws.send(JSON.stringify(msg));
  }

  async waitFor<T extends ServerMessage['type']>(
    predicate: (msg: ServerMessage) => boolean,
    label: string,
    timeoutMs = 5000
  ): Promise<Extract<ServerMessage, { type: T }>> {
    const idx = this.queue.findIndex(predicate);
    if (idx !== -1) {
      return this.queue.splice(idx, 1)[0] as Extract<ServerMessage, { type: T }>;
    }
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      const remaining = deadline - Date.now();
      const next = await new Promise<ServerMessage>((resolve, reject) => {
        const timer = setTimeout(() => {
          const pos = this.waiters.indexOf(onMsg);
          if (pos !== -1) this.waiters.splice(pos, 1);
          const seen = this.queue.slice(-5).map((m) => m.type).join(',');
          reject(new Error(`Timeout waiting for ${label} (last queued: ${seen})`));
        }, remaining);
        const onMsg = (msg: ServerMessage) => {
          clearTimeout(timer);
          resolve(msg);
        };
        this.waiters.push(onMsg);
      });
      if (predicate(next)) {
        return next as Extract<ServerMessage, { type: T }>;
      }
      this.queue.push(next);
    }
    throw new Error(`Timeout waiting for ${label}`);
  }

  close(): Promise<void> {
    if (this.ws.readyState === WebSocket.CLOSED) return Promise.resolve();
    return new Promise((resolve) => {
      this.ws.once('close', () => resolve());
      this.ws.close();
    });
  }
}

async function waitForServer(url: string, timeoutMs = 15000): Promise<void> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(`${url}/api/health`);
      if (res.ok) return;
    } catch {
      // Retry until server binds
    }
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error('Server failed to start within timeout');
}

function runDisabledPhysicsUnitTests(): void {
  const world = createWorld(
    [
      { id: 'p1', name: 'P1', color: 'crimson', isBot: false },
      { id: 'p2', name: 'P2', color: 'cobalt', isBot: false },
    ],
    {
      targetScore: 5,
      powerUpsEnabled: true,
      friendlyFire: false,
      mazeScale: 'compact',
      gameMode: 'classic',
    },
    1
  );
  const t1 = world.tanks[0];
  const t2 = world.tanks[1];
  t1.disabled = true;
  t1.invulnerableTimer = 0;
  const startX = t1.x;
  const startY = t1.y;

  // Damage immunity against an incoming enemy bullet
  world.bullets.push({
    id: 'b-immune',
    ownerId: t2.id,
    color: t2.color,
    kind: 'standard',
    x: t1.x,
    y: t1.y,
    vx: 0,
    vy: 0,
    radius: 5,
    ttl: 2,
    maxTtl: 2,
    bounces: 0,
    selfGrace: 0,
  });
  stepWorld(
    world,
    { p1: { ...EMPTY_INPUT, up: true, fire: true }, p2: { ...EMPTY_INPUT } },
    1 / 60
  );
  assert.equal(t1.alive, true, 'disabled tank must be immune to damage');
  assert.equal(t1.vx, 0, 'disabled tank vx must remain 0');
  assert.equal(t1.vy, 0, 'disabled tank vy must remain 0');
  assert.equal(t1.x, startX, 'disabled tank x must not move from input');
  assert.equal(t1.y, startY, 'disabled tank y must not move from input');

  // Excluded from power-up pickup
  world.powerUps.push({
    id: 'pu-1',
    type: 'SHIELD',
    x: t1.x,
    y: t1.y,
    bobPhase: 0,
  });
  stepWorld(world, { p1: EMPTY_INPUT, p2: EMPTY_INPUT }, 1 / 60);
  assert.equal(world.powerUps.length, 1, 'disabled tank must not pick up power-ups');

  // Solid collision separation still works
  t2.x = t1.x + 4;
  t2.y = t1.y;
  const preDist = Math.hypot(t2.x - t1.x, t2.y - t1.y);
  stepWorld(world, { p1: EMPTY_INPUT, p2: EMPTY_INPUT }, 1 / 60);
  const postDist = Math.hypot(t2.x - t1.x, t2.y - t1.y);
  assert.ok(postDist > preDist, 'disabled tank must retain solid tank-vs-tank collision');

  // Excluded from classic round-end alive check (if a third tank kills p2 while p1 is disabled)
  const world2 = createWorld(
    [
      { id: 'p1', name: 'P1', color: 'crimson', isBot: false },
      { id: 'p2', name: 'P2', color: 'cobalt', isBot: false },
      { id: 'p3', name: 'P3', color: 'emerald', isBot: false },
    ],
    {
      targetScore: 5,
      powerUpsEnabled: false,
      friendlyFire: false,
      mazeScale: 'compact',
      gameMode: 'classic',
    },
    1
  );
  world2.tanks[0].disabled = true;
  world2.tanks[1].alive = false;
  for (let i = 0; i < 120; i++) {
    stepWorld(world2, { p1: EMPTY_INPUT, p2: EMPTY_INPUT, p3: EMPTY_INPUT }, 1 / 60);
    if (world2.phase === 'ROUND_END') break;
  }
  assert.equal(world2.phase, 'ROUND_END', 'disabled tank must not hold up classic round end');
  assert.equal(world2.roundWinnerId, 'p3', 'remaining active tank must win round');

  console.log('✓ disabled tank physics unit tests passed');
}

async function runRoyaleIntegrationTests(): Promise<void> {
  const port = await getFreePort();
  const httpUrl = `http://127.0.0.1:${port}`;
  const wsUrl = `ws://127.0.0.1:${port}/ws`;

  const serverProc: ChildProcess = spawn('npx', ['tsx', 'server.ts'], {
    env: {
      ...process.env,
      PORT: String(port),
      TANK_PREVIEW: '1',
      ROYALE_PLAYER_TIMEOUT_MS: '600',
      ROYALE_EMPTY_TIMEOUT_MS: '600',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  const openClients: TestClient[] = [];
  const connect = async (): Promise<TestClient> => {
    const c = new TestClient(wsUrl);
    await c.waitOpen();
    await c.waitFor((m) => m.type === 'welcome', 'welcome');
    openClients.push(c);
    return c;
  };

  try {
    await waitForServer(httpUrl);

    // 1. Create Display
    const display = await connect();
    display.send({ type: 'royale:create_display' });
    const dj = await display.waitFor<'royale:display_joined'>(
      (m) => m.type === 'royale:display_joined',
      'royale:display_joined'
    );
    const roomCode = dj.room.code;
    const displayToken = dj.displayToken;
    assert.ok(displayToken.length >= 64, 'displayToken must be 256-bit hex');
    assert.equal(dj.room.players.length, 0, 'display must never appear in players');
    assert.equal(dj.world.tanks.length, 0, 'display must never get a tank');

    // Display cannot mutate config or start match (server ignores display mutations silently)
    display.send({ type: 'room:start' });
    display.send({ type: 'ping', ts: 1234 });
    await display.waitFor<'pong'>((m) => m.type === 'pong' && m.ts === 1234, 'display pong after rejected room:start');
    assert.equal(display.queue.some((m) => m.type === 'world:snapshot' && m.world.phase === 'PLAYING'), false);

    // Royale room is hidden from legacy rooms:list and legacy room:join
    const legacyProbe = await connect();
    legacyProbe.send({ type: 'rooms:subscribe' });
    const listMsg = await legacyProbe.waitFor<'rooms:list'>((m) => m.type === 'rooms:list', 'rooms:list');
    assert.ok(!listMsg.rooms.some((r) => r.code === roomCode), 'royale room must be excluded from legacy rooms:list');

    legacyProbe.send({ type: 'room:join', roomCode, playerName: 'Legacy' });
    const legacyJoinErr = await legacyProbe.waitFor<'room:error'>((m) => m.type === 'room:error', 'legacy join error');
    assert.ok(legacyJoinErr.message.length > 0);

    // 2. Join 10 players (first joiner is host)
    const players: Array<{ client: TestClient; id: string; token: string }> = [];
    for (let i = 1; i <= 10; i++) {
      const c = await connect();
      c.send({ type: 'royale:join', roomCode, playerName: `P${i}` });
      const pj = await c.waitFor<'royale:player_joined'>(
        (m) => m.type === 'royale:player_joined',
        `player ${i} join`
      );
      players.push({ client: c, id: pj.playerId, token: pj.playerToken });
      if (i === 1) {
        assert.equal(
          pj.room.players.find((p) => p.id === pj.playerId)?.isHost,
          true,
          'first joiner must be host'
        );
      } else {
        assert.equal(
          pj.room.players.find((p) => p.id === pj.playerId)?.isHost,
          false,
          `player ${i} must not be host`
        );
      }
    }

    // 11th player rejected
    const p11 = await connect();
    p11.send({ type: 'royale:join', roomCode, playerName: 'P11' });
    await p11.waitFor<'room:error'>((m) => m.type === 'room:error', '11th player rejected');

    // Duplicate active connection with same playerToken rejected
    const dup = await connect();
    dup.send({
      type: 'royale:join',
      roomCode,
      playerName: 'P2Dup',
      playerToken: players[1].token,
    });
    await dup.waitFor<'room:error'>((m) => m.type === 'room:error', 'duplicate playerToken rejected');

    // Non-host kick rejected
    players[1].client.send({ type: 'royale:kick', targetPlayerId: players[2].id });
    await players[1].client.waitFor<'room:error'>((m) => m.type === 'room:error', 'non-host kick rejected');

    // Host kicks player 10
    players[0].client.send({ type: 'royale:kick', targetPlayerId: players[9].id });
    await players[9].client.waitFor<'royale:kicked'>((m) => m.type === 'royale:kicked', 'player 10 kicked');

    // 3. Start match as host
    players[0].client.send({ type: 'room:start' });
    const startedSnap = await display.waitFor<'world:snapshot'>(
      (m) => m.type === 'world:snapshot' && m.world.phase === 'PLAYING',
      'match playing snapshot'
    );
    assert.equal(startedSnap.world.tanks.length, 9, 'display must not have a tank in active match');

    // 4. Become Display rejected while display IS connected
    players[1].client.send({ type: 'royale:become_display' });
    await players[1].client.waitFor<'room:error'>(
      (m) => m.type === 'room:error',
      'become_display rejected while display connected'
    );

    // 5. Host abrupt disconnect -> migrates to P2 (never display), P1 tank becomes disabled
    const p1Id = players[0].id;
    const p1Token = players[0].token;
    await players[0].client.close();

    const afterHostDrop = await display.waitFor<'room:updated'>(
      (m) =>
        m.type === 'room:updated' &&
        m.room.players.find((p) => p.id === players[1].id)?.isHost === true,
      'host migration to P2'
    );
    assert.equal(afterHostDrop.room.players.find((p) => p.id === p1Id)?.connected, false);

    const disabledSnap = await display.waitFor<'world:snapshot'>(
      (m) =>
        m.type === 'world:snapshot' &&
        m.world.tanks.find((t) => t.id === p1Id)?.disabled === true,
      'disconnected tank marked disabled'
    );
    assert.ok(disabledSnap);

    // 6. P1 reconnects within timeout -> disabled cleared
    const p1Re = await connect();
    p1Re.send({ type: 'royale:join', roomCode, playerName: 'P1', playerToken: p1Token });
    const p1ReJoined = await p1Re.waitFor<'royale:player_joined'>(
      (m) => m.type === 'royale:player_joined',
      'P1 reconnect'
    );
    assert.equal(p1ReJoined.playerId, p1Id, 'reconnected player keeps same id');
    const reSnap = await display.waitFor<'world:snapshot'>(
      (m) =>
        m.type === 'world:snapshot' &&
        m.world.tanks.find((t) => t.id === p1Id)?.disabled !== true,
      'reconnected tank no longer disabled'
    );
    assert.ok(reSnap);

    // 7. P9 disconnects and times out -> permanently removed
    const p9Id = players[8].id;
    await players[8].client.close();
    const afterP9Timeout = await display.waitFor<'room:updated'>(
      (m) => m.type === 'room:updated' && !m.room.players.some((p) => p.id === p9Id),
      'P9 removed after disconnect timeout',
      3000
    );
    assert.ok(afterP9Timeout);

    // 8. Display disconnects mid-match -> match keeps running
    await display.close();
    const p2SnapAfterDisplayDrop = await players[1].client.waitFor<'world:snapshot'>(
      (m) => m.type === 'world:snapshot' && m.world.phase === 'PLAYING',
      'match continues after display drop'
    );
    assert.ok(p2SnapAfterDisplayDrop);

    // 9. P3 switches to display -> tank removed immediately, locked out from player role
    const p3Id = players[2].id;
    const p3Token = players[2].token;
    players[2].client.send({ type: 'royale:become_display' });
    const switched = await players[2].client.waitFor<'royale:switched_to_display'>(
      (m) => m.type === 'royale:switched_to_display',
      'P3 switched to display'
    );
    assert.ok(!switched.world.tanks.some((t) => t.id === p3Id), 'switched player tank removed immediately');
    assert.ok(!switched.room.players.some((p) => p.id === p3Id), 'switched player removed from players list');

    // Attempt to rejoin as player with P3's locked token -> rejected
    const p3TryJoin = await connect();
    p3TryJoin.send({ type: 'royale:join', roomCode, playerName: 'P3Back', playerToken: p3Token });
    await p3TryJoin.waitFor<'room:error'>(
      (m) => m.type === 'room:error',
      'locked display player cannot rejoin as player'
    );

    // 10. All remaining players disconnect while display (P3) stays connected -> room closes after empty timeout
    await p1Re.close();
    for (const idx of [1, 3, 4, 5, 6, 7]) {
      await players[idx].client.close();
    }
    const closedMsg = await players[2].client.waitFor<'royale:room_closed'>(
      (m) => m.type === 'royale:room_closed',
      'royale:room_closed after empty display timeout',
      4000
    );
    assert.ok(closedMsg.message.length > 0);

    // 11. Legacy /ws room create & join still works normally
    const legacyHost = await connect();
    legacyHost.send({
      type: 'room:create',
      roomName: 'Legacy Test',
      playerName: 'Host',
      config: { targetScore: 3, powerUpsEnabled: true, friendlyFire: false, mazeScale: 'compact' },
    });
    const lr = await legacyHost.waitFor<'room:joined'>((m) => m.type === 'room:joined', 'legacy room:create');
    const legacyGuest = await connect();
    legacyGuest.send({ type: 'room:join', roomCode: lr.room.code, playerName: 'Guest' });
    await legacyGuest.waitFor<'room:joined'>((m) => m.type === 'room:joined', 'legacy room:join');

    // 12. Royale 2D default check & Royale 3D room cap + independent camera aim
    const d2Display = await connect();
    d2Display.send({ type: 'royale:create_display' });
    const d2Joined = await d2Display.waitFor<'royale:display_joined'>(
      (m) => m.type === 'royale:display_joined',
      'default 2d royale room'
    );
    assert.equal(d2Joined.room.mode, '2d', 'omitting mode must default to 2d');
    assert.equal(d2Joined.room.maxPlayers, 10, '2d room maxPlayers must remain 10');

    const d3Display = await connect();
    d3Display.send({ type: 'royale:create_display', mode: '3d' });
    const d3Joined = await d3Display.waitFor<'royale:display_joined'>(
      (m) => m.type === 'royale:display_joined',
      '3d royale room created'
    );
    assert.equal(d3Joined.room.mode, '3d', 'mode: 3d must create a 3d room');
    assert.equal(d3Joined.room.maxPlayers, 4, '3d room maxPlayers must be 4');
    const d3Code = d3Joined.room.code;

    const d3Players: Array<{ client: TestClient; id: string }> = [];
    for (let i = 1; i <= 4; i++) {
      const c = await connect();
      c.send({ type: 'royale:join', roomCode: d3Code, playerName: `T${i}` });
      const pj = await c.waitFor<'royale:player_joined'>(
        (m) => m.type === 'royale:player_joined',
        `3d player ${i} join`
      );
      d3Players.push({ client: c, id: pj.playerId });
    }
    const d3Fifth = await connect();
    d3Fifth.send({ type: 'royale:join', roomCode: d3Code, playerName: 'T5' });
    await d3Fifth.waitFor<'room:error'>(
      (m) => m.type === 'room:error',
      '5th player rejected in 3d room'
    );

    d3Players[0].client.send({ type: 'room:start' });
    const d3StartSnap = await d3Display.waitFor<'world:snapshot'>(
      (m) => m.type === 'world:snapshot' && m.world.phase === 'PLAYING',
      '3d match playing snapshot'
    );
    assert.equal(d3StartSnap.world.maze?.is3d, true, '3d snapshot maze must have is3d=true');
    assert.ok(Array.isArray(d3StartSnap.world.maze?.heightGrid), '3d maze must include heightGrid');
    const t0Start = d3StartSnap.world.tanks.find((t) => t.id === d3Players[0].id);
    assert.ok(t0Start && typeof t0Start.z === 'number' && typeof t0Start.cameraYaw === 'number');
    const initialHullAngle = t0Start.angle;
    const initialYaw = t0Start.cameraYaw ?? t0Start.angle;

    // Send camera drag delta — cameraYaw changes, hull angle must NOT rotate with camera
    d3Players[0].client.send({
      type: 'input:update',
      seq: 1,
      input: { ...EMPTY_INPUT, aimDeltaX: 0.45, aimDeltaY: 0.15 },
    });
    const d3AfterAim = await d3Display.waitFor<'world:snapshot'>(
      (m) => {
        if (m.type !== 'world:snapshot') return false;
        const tk = m.world.tanks.find((t) => t.id === d3Players[0].id);
        return Boolean(tk && Math.abs((tk.cameraYaw ?? tk.angle) - initialYaw) > 0.25);
      },
      '3d cameraYaw updated from aimDeltaX',
      3000
    );
    const t0After = d3AfterAim.world.tanks.find((t) => t.id === d3Players[0].id)!;
    assert.ok(
      Math.abs(t0After.angle - initialHullAngle) < 0.001,
      'camera drag must NOT rotate tank hull angle'
    );
    assert.ok(
      (t0After.cameraPitch ?? 0) > 0.05,
      'camera drag must update cameraPitch'
    );

    console.log('✓ Royale WebSocket integration tests passed (including 3D)');
  } finally {
    for (const c of openClients) {
      await c.close().catch(() => {});
    }
    serverProc.kill('SIGTERM');
    await Promise.race([
      new Promise((r) => serverProc.once('exit', r)),
      new Promise((r) => setTimeout(() => {
        serverProc.kill('SIGKILL');
        r(undefined);
      }, 1000)),
    ]);
  }
}

function runRoyale3DUnitTests(): void {
  // 2D world remains completely unaffected
  const w2d = createWorld(
    [
      { id: 'a', name: 'A', color: 'crimson', isBot: false },
      { id: 'b', name: 'B', color: 'cobalt', isBot: false },
    ],
    {
      targetScore: 5,
      powerUpsEnabled: false,
      friendlyFire: false,
      mazeScale: 'compact',
      gameMode: 'classic',
    },
    1
  );
  assert.equal(w2d.maze.is3d, undefined);
  assert.equal(w2d.maze.heightGrid, undefined);
  assert.equal(w2d.tanks[0].z, undefined);

  // 3D world initializes heightGrid & tank 3D pose
  const w3d = createWorld(
    [
      { id: 'p1', name: 'P1', color: 'crimson', isBot: false },
      { id: 'p2', name: 'P2', color: 'cobalt', isBot: false },
    ],
    {
      targetScore: 5,
      powerUpsEnabled: false,
      friendlyFire: false,
      mazeScale: 'compact',
      gameMode: 'classic',
      mode: '3d',
    },
    1
  );
  assert.equal(w3d.maze.is3d, true);
  assert.ok(w3d.maze.heightGrid && w3d.maze.heightGrid.length === w3d.maze.rows + 1);
  assert.ok(w3d.maze.heightGrid[0].length === w3d.maze.cols + 1);

  // Clear flat arena for exact occlusion & straight-line shot verification
  w3d.maze.walls = [];
  w3d.maze.heightGrid = Array.from({ length: w3d.maze.rows + 1 }, () =>
    Array(w3d.maze.cols + 1).fill(0)
  );
  const s = w3d.tanks[0];
  const target = w3d.tanks[1];
  s.x = w3d.maze.cellSize * 1.2;
  s.y = w3d.maze.cellSize * 2.5;
  s.z = 0;
  s.angle = 0;
  s.cameraYaw = 0;
  s.cameraPitch = 0;
  target.x = w3d.maze.cellSize * 4.2;
  target.y = w3d.maze.cellSize * 2.5;
  target.z = 0;
  target.invulnerableTimer = 0;

  // Straight-line shot hits target across flat ground (zero gravity)
  const hitRes = trace3DShot(w3d, s);
  assert.equal(hitRes.blockedBy, 'tank', 'flat clear straight-line shot must hit target tank');
  assert.equal(hitRes.hitTankId, target.id);

  // Raise terrain ridge between shooter and target -> terrain must occlude the shot
  const midCol = 3;
  for (let r = 0; r <= w3d.maze.rows; r++) {
    w3d.maze.heightGrid[r][midCol] = 55;
  }
  const blockedRes = trace3DShot(w3d, s);
  assert.equal(blockedRes.blockedBy, 'terrain', 'raised terrain hill must block 3D straight-line shot');
  assert.equal(blockedRes.hitTankId, null);

  // Hull independence: aimDeltaX/Y rotates cameraYaw/cameraPitch (clamped) without touching hull angle
  const prevAngle = s.angle;
  stepWorld(
    w3d,
    {
      p1: { ...EMPTY_INPUT, aimDeltaX: 0.8, aimDeltaY: 5 },
      p2: EMPTY_INPUT,
    },
    1 / 60
  );
  assert.equal(s.angle, prevAngle, 'aimDelta must not modify hull angle');
  assert.ok(Math.abs((s.cameraYaw ?? 0) - 0.8) < 0.001);
  assert.equal(s.cameraPitch, CAMERA_PITCH_MAX, 'cameraPitch must clamp to CAMERA_PITCH_MAX');

  stepWorld(
    w3d,
    {
      p1: { ...EMPTY_INPUT, aimDeltaY: -5 },
      p2: EMPTY_INPUT,
    },
    1 / 60
  );
  assert.equal(s.cameraPitch, CAMERA_PITCH_MIN, 'cameraPitch must clamp to CAMERA_PITCH_MIN');

  // SnapshotBuffer & TankPredictor preserve 3D fields cleanly
  const buf = new SnapshotBuffer();
  const s1 = structuredClone(w3d);
  s1.tanks[0].z = 10;
  s1.tanks[0].cameraYaw = 0.2;
  s1.tanks[0].cameraPitch = 0.1;
  const s2 = structuredClone(w3d);
  s2.tick = w3d.tick + 2;
  s2.tanks[0].z = 20;
  s2.tanks[0].cameraYaw = 0.6;
  s2.tanks[0].cameraPitch = 0.3;
  buf.push(s1, 1000, 1000);
  buf.push(s2, 1100, 1100);
  const sampled = buf.sample(1100);
  assert.ok(sampled && sampled.tanks[0].z !== undefined);
  assert.ok(sampled.tanks[0].cameraYaw !== undefined && sampled.tanks[0].cameraPitch !== undefined);

  const predictor = new TankPredictor();
  predictor.reconcile(s1, 'p1', 0);
  predictor.step(1 / 60, { ...EMPTY_INPUT, aimDeltaX: 0.25 }, 1, w3d.maze, true);
  const predicted = predictor.getRenderTank(s1.tanks[0]);
  assert.ok(
    Math.abs((predicted.cameraYaw ?? 0) - 0.45) < 0.01,
    `expected predicted cameraYaw ~0.45, got ${predicted.cameraYaw}`
  );
  assert.equal(sampleTerrainHeight(w2d.maze, 100, 100), 0, '2D terrain height must always be 0');

  // 3D left stick regression: pushing UP (joyY = -1) ALWAYS drives forward along hull angle
  // even when hull faces South (+PI/2) and cameraYaw points elsewhere
  const wDrive = createWorld(
    [
      { id: 'p1', name: 'P1', color: 'crimson', isBot: false },
      { id: 'p2', name: 'P2', color: 'cobalt', isBot: false },
    ],
    {
      targetScore: 5,
      powerUpsEnabled: false,
      friendlyFire: false,
      mazeScale: 'compact',
      gameMode: 'classic',
      mode: '3d',
    },
    1
  );
  wDrive.maze.walls = [];
  wDrive.maze.heightGrid = Array.from({ length: wDrive.maze.rows + 1 }, () =>
    Array(wDrive.maze.cols + 1).fill(0)
  );
  const d1 = wDrive.tanks[0];
  d1.x = wDrive.maze.width / 2;
  d1.y = wDrive.maze.height / 2;
  d1.angle = Math.PI / 2; // facing +Y (South)
  d1.cameraYaw = -Math.PI / 3; // unrelated camera angle
  const yStart = d1.y;
  stepWorld(wDrive, { p1: { ...EMPTY_INPUT, joyX: 0, joyY: -1 }, p2: EMPTY_INPUT }, 1 / 60);
  assert.ok(d1.y > yStart, `pushing UP (joyY=-1) facing +PI/2 must move forward (+Y), got ${d1.y} vs ${yStart}`);
  assert.ok(Math.abs(d1.angle - Math.PI / 2) < 0.001, 'pure UP must not turn hull angle');

  const yAfterFwd = d1.y;
  stepWorld(wDrive, { p1: { ...EMPTY_INPUT, joyX: 0, joyY: 1 }, p2: EMPTY_INPUT }, 1 / 60);
  assert.ok(d1.y < yAfterFwd, 'pushing DOWN (joyY=+1) must reverse along hull');

  const angBeforeTurn = d1.angle;
  stepWorld(wDrive, { p1: { ...EMPTY_INPUT, joyX: 1, joyY: 0 }, p2: EMPTY_INPUT }, 1 / 60);
  assert.ok(d1.angle > angBeforeTurn, 'pushing RIGHT (joyX=+1) must turn hull right (+angle)');
  stepWorld(wDrive, { p1: { ...EMPTY_INPUT, joyX: -1, joyY: 0 }, p2: EMPTY_INPUT }, 1 / 60);
  stepWorld(wDrive, { p1: { ...EMPTY_INPUT, joyX: -1, joyY: 0 }, p2: EMPTY_INPUT }, 1 / 60);
  assert.ok(d1.angle < angBeforeTurn, 'pushing LEFT (joyX=-1) must turn hull left (-angle)');

  // Zero-parallax check across close, mid, and far distances
  const t2 = wDrive.tanks[1];
  d1.x = 90;
  d1.y = wDrive.maze.height / 2;
  d1.z = 0;
  d1.angle = 0;
  d1.cameraYaw = 0;
  d1.cameraPitch = 0;
  t2.y = wDrive.maze.height / 2;
  t2.z = 0;
  for (const dist of [90, 240, 380]) {
    t2.x = d1.x + dist;
    const res = trace3DShot(wDrive, d1);
    assert.equal(res.blockedBy, 'tank', `expected crosshair hit at distance ${dist}, got ${res.blockedBy}`);
    assert.equal(res.hitTankId, t2.id);
  }

  console.log('✓ Royale 3D unit tests passed');
}

async function main(): Promise<void> {
  runDisabledPhysicsUnitTests();
  runRoyale3DUnitTests();
  await runRoyaleIntegrationTests();
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
