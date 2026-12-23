import assert from 'node:assert/strict';
import type { ClientInputState, GameWorldState, TankState } from '../src/shared/gameTypes.ts';
import {
  BULLET_SPEED,
  MAX_STANDARD_BULLETS,
  TANK_RADIUS,
  TANK_SPEED,
  createWorld,
  getOrganicZonePoints,
  getTerrainZoneAt,
  startNextRound,
  stepTankMovement,
  stepWorld,
} from '../src/shared/tankEngine.ts';
import {
  MAX_EXTRAPOLATION_MS,
  MAX_INTERP_DELAY_MS,
  MIN_INTERP_DELAY_MS,
  SNAPSHOT_BUFFER_SIZE,
  SnapshotBuffer,
  lerpAngle,
  shortestAngleDiff,
} from '../src/net/snapshotBuffer.ts';
import {
  FIXED_SIM_DT,
  SNAP_THRESHOLD_PX,
  TankPredictor,
} from '../src/net/prediction.ts';
import { NetImpairmentSimulator, parseNetSimConfig } from '../src/net/netSim.ts';

function makeBaseWorld(roundNumber = 1): GameWorldState {
  return createWorld(
    [
      { id: 'p1', name: 'P1', color: 'crimson', isBot: false },
      { id: 'p2', name: 'P2', color: 'cobalt', isBot: false },
    ],
    {
      targetScore: 5,
      powerUpsEnabled: false,
      friendlyFire: true,
      mazeScale: 'compact',
      gameMode: 'classic',
    },
    roundNumber
  );
}

function testShortestAngleInterpolation(): void {
  const diffCW = shortestAngleDiff(3.0, -3.0);
  assert.ok(diffCW > 0 && diffCW < 0.4, `Expected small positive wrap diff, got ${diffCW}`);
  const midCW = lerpAngle(3.0, -3.0, 0.5);
  assert.ok(Math.abs(Math.abs(midCW) - Math.PI) < 0.05, `Expected ~±π midpoint, got ${midCW}`);

  const diffCCW = shortestAngleDiff(-3.0, 3.0);
  assert.ok(diffCCW < 0 && diffCCW > -0.4, `Expected small negative wrap diff, got ${diffCCW}`);
  const midCCW = lerpAngle(-3.0, 3.0, 0.5);
  assert.ok(Math.abs(Math.abs(midCCW) - Math.PI) < 0.05, `Expected ~±π midpoint, got ${midCCW}`);
}

function testSnapshotBufferInterpolationAndSnap(): void {
  const buf = new SnapshotBuffer();
  const base = makeBaseWorld(1);
  // Place p2 cleanly at x=120, y=120, angle=3.0
  base.tanks[1].x = 120;
  base.tanks[1].y = 120;
  base.tanks[1].angle = 3.0;
  base.tanks[1].vx = 150;
  base.tanks[1].vy = 0;

  // Push 6 snapshots at 20ms intervals; verify ring buffer caps at 5
  for (let i = 0; i < 6; i += 1) {
    const w: GameWorldState = {
      ...base,
      tanks: base.tanks.map((t) =>
        t.id === 'p2'
          ? {
              ...t,
              x: 120 + i * 20,
              y: 120,
              angle: i < 3 ? 3.0 : -3.0,
            }
          : { ...t }
      ),
      bullets: [
        {
          id: 'b_track',
          ownerId: 'p2',
          color: 'cobalt',
          kind: 'standard',
          x: 200 + i * 10,
          y: 200,
          vx: 500,
          vy: 0,
          radius: 4.5,
          ttl: 8,
          maxTtl: 9.5,
          bounces: 0,
          selfGrace: 0,
        },
      ],
    };
    buf.push(w, 1000 + i * 20, 5000 + i * 20);
  }

  assert.equal(buf.getStats().bufferSize, SNAPSHOT_BUFFER_SIZE);

  // Sample at client time 5100 + default/adapted interpDelay (~80-100ms back -> ~serverTime 1050..1090)
  // First verify with clean 2-snapshot deterministic buffer (interpDelay starts at 100ms)
  const buf2 = new SnapshotBuffer();
  const s1 = makeBaseWorld(1);
  s1.tanks[1].x = 100;
  s1.tanks[1].y = 100;
  s1.tanks[1].angle = 3.0;
  s1.tanks[1].vx = 100;
  s1.bullets = [
    {
      id: 'b1',
      ownerId: 'p2',
      color: 'cobalt',
      kind: 'standard',
      x: 50,
      y: 80,
      vx: 200,
      vy: 0,
      radius: 4.5,
      ttl: 9,
      maxTtl: 9.5,
      bounces: 0,
      selfGrace: 0,
    },
  ];
  const s2 = makeBaseWorld(1);
  s2.tanks[1].x = 140;
  s2.tanks[1].y = 140;
  s2.tanks[1].angle = -3.0;
  s2.tanks[1].vx = 100;
  s2.bullets = [
    {
      ...s1.bullets[0],
      x: 90,
      y: 80,
    },
    {
      ...s1.bullets[0],
      id: 'b_new',
      x: 300,
      y: 300,
    },
  ];

  // serverTime 1000 -> 1040, received at client 1000 -> 1040 (offset = 0, interpDelay ~91ms)
  buf2.push(s1, 1000, 1000);
  buf2.push(s2, 1040, 1040);
  const delay = buf2.getStats().interpDelayMs;
  assert.ok(
    delay >= MIN_INTERP_DELAY_MS && delay <= MAX_INTERP_DELAY_MS,
    `interpDelay out of bounds: ${delay}`
  );

  // Pick clientNow = serverTarget (1020) + delay => midpoint alpha = 0.5
  const sampledMid = buf2.sample(1020 + delay);
  assert.ok(sampledMid !== null);
  assert.ok(Math.abs(sampledMid.tanks[1].x - 120) < 0.1, `Expected tank x ~120, got ${sampledMid.tanks[1].x}`);
  assert.ok(Math.abs(sampledMid.tanks[1].y - 120) < 0.1);
  assert.ok(Math.abs(Math.abs(sampledMid.tanks[1].angle) - Math.PI) < 0.05);
  assert.ok(Math.abs(sampledMid.bullets[0].x - 70) < 0.1, `Expected bullet x ~70, got ${sampledMid.bullets[0].x}`);
  assert.equal(sampledMid.bullets[1].x, 300, 'Newly spawned bullet should snap cleanly');

  // Verify original snapshot objects were never mutated
  assert.equal(s1.tanks[1].x, 100);
  assert.equal(s2.tanks[1].x, 140);

  // Extrapolation capped at MAX_EXTRAPOLATION_MS (65ms)
  const overTime = 1040 + delay + 250; // 250ms past latest
  const extrap = buf2.sample(overTime);
  assert.ok(extrap !== null);
  assert.equal(buf2.getStats().extrapolatingMs, MAX_EXTRAPOLATION_MS);
  const expectedExtrapX = 140 + 100 * (MAX_EXTRAPOLATION_MS / 1000);
  assert.ok(
    Math.abs(extrap.tanks[1].x - expectedExtrapX) < 0.1,
    `Expected clamped extrap x=${expectedExtrapX}, got ${extrap.tanks[1].x}`
  );

  // Death / respawn snap: if prev tank was dead and next tank is alive far away, snap immediately
  const bufDeath = new SnapshotBuffer();
  const d1 = makeBaseWorld(1);
  d1.tanks[1].alive = false;
  d1.tanks[1].x = 50;
  const d2 = makeBaseWorld(1);
  d2.tanks[1].alive = true;
  d2.tanks[1].x = 400;
  bufDeath.push(d1, 2000, 2000);
  bufDeath.push(d2, 2040, 2040);
  const dMid = bufDeath.sample(2020 + bufDeath.getStats().interpDelayMs);
  assert.ok(dMid !== null);
  assert.equal(dMid.tanks[1].x, 400, 'Dead->alive respawn must snap instead of interpolating');

  // Round transition snaps & flushes old round
  const nextRound = makeBaseWorld(2);
  nextRound.tanks[1].x = 222;
  bufDeath.push(nextRound, 2080, 2080);
  assert.equal(bufDeath.getStats().bufferSize, 1);
  const rSample = bufDeath.sample(2080);
  assert.ok(rSample !== null);
  assert.equal(rSample.roundNumber, 2);
  assert.equal(rSample.tanks[1].x, 222);

  // Adaptive interpDelay widens under high jitter within [60, 200]ms
  const jitterBuf = new SnapshotBuffer();
  let sTime = 1000;
  let cTime = 1000;
  for (let k = 0; k < 25; k += 1) {
    sTime += 20;
    cTime += k % 2 === 0 ? 60 : 5;
    jitterBuf.push(makeBaseWorld(1), sTime, cTime);
  }
  const jStats = jitterBuf.getStats();
  assert.ok(
    jStats.interpDelayMs > MIN_INTERP_DELAY_MS && jStats.interpDelayMs <= MAX_INTERP_DELAY_MS,
    `Expected widened adaptive interpDelay under jitter, got ${jStats.interpDelayMs}`
  );

  // Rematch tick reset flushes old buffer instead of dropping fresh snapshots
  const rematchBuf = new SnapshotBuffer();
  const lateWorld = makeBaseWorld(1);
  lateWorld.tanks[1].x = 111;
  rematchBuf.push(lateWorld, 5000, 5000);
  const resetWorld = makeBaseWorld(1);
  resetWorld.tanks[1].x = 333;
  rematchBuf.push(resetWorld, 16.67, 5020);
  assert.equal(rematchBuf.getStats().bufferSize, 1);
  assert.equal(rematchBuf.sample(5020)?.tanks[1].x, 333);
}

function testClientPredictionAndReconciliation(): void {
  const serverWorld = makeBaseWorld(1);
  // Clear interior walls around p1 for deterministic free movement test, keeping boundary walls
  serverWorld.maze.walls = [];
  serverWorld.tanks[0].x = 200;
  serverWorld.tanks[0].y = 200;
  serverWorld.tanks[0].angle = 0;

  const predictor = new TankPredictor();
  predictor.reconcile(serverWorld, 'p1', 0);

  const driveForward: ClientInputState = {
    up: true,
    down: false,
    left: false,
    right: false,
    fire: false,
    joyX: 0,
    joyY: 0,
  };

  // Client predicts 6 fixed steps (seq 1..3 for steps 1..6 -> 2 steps per seq)
  for (let stepIdx = 0; stepIdx < 6; stepIdx += 1) {
    const seq = Math.floor(stepIdx / 2) + 1;
    predictor.step(FIXED_SIM_DT, driveForward, seq, serverWorld.maze, true);
  }
  assert.equal(predictor.getStats().pendingCount, 6);
  const predictedBeforeAck = predictor.getRenderTank(serverWorld.tanks[0]);
  assert.ok(predictedBeforeAck.x > 214 && predictedBeforeAck.x < 216, `Expected ~215px, got ${predictedBeforeAck.x}`);

  // Server executes exact 4 steps of driveForward (acks seq=2, leaving 2 unacked steps for seq=3)
  for (let s = 0; s < 4; s += 1) {
    stepWorld(serverWorld, { p1: driveForward }, FIXED_SIM_DT);
  }

  predictor.reconcile(serverWorld, 'p1', 2);
  assert.equal(predictor.getStats().pendingCount, 2, 'Should prune seq <= 2 and keep seq=3 steps');
  assert.ok(
    predictor.getStats().lastErrorPx < 0.05,
    `Exact deterministic replay should have ~0px error, got ${predictor.getStats().lastErrorPx}`
  );

  const afterReconcile = predictor.getRenderTank(serverWorld.tanks[0]);
  assert.ok(
    Math.abs(afterReconcile.x - predictedBeforeAck.x) < 0.05,
    'Reconciled position should match continuous prediction'
  );

  // Wall collision determinism check
  const wallWorld = makeBaseWorld(1);
  wallWorld.tanks[0].x = wallWorld.maze.width - TANK_RADIUS - 4;
  wallWorld.tanks[0].y = 120;
  wallWorld.tanks[0].angle = 0;
  const wallPred = new TankPredictor();
  wallPred.reconcile(wallWorld, 'p1', 0);
  for (let i = 0; i < 10; i += 1) {
    wallPred.step(FIXED_SIM_DT, driveForward, i + 1, wallWorld.maze, true);
  }
  const wallPose = wallPred.getRenderTank(wallWorld.tanks[0]);
  assert.ok(
    wallPose.x <= wallWorld.maze.width - TANK_RADIUS,
    `Client prediction must clamp against arena walls (got x=${wallPose.x})`
  );

  // Large discrepancy (> 60px) triggers instant snap (error offset cleared)
  const snapWorld = makeBaseWorld(1);
  snapWorld.maze.walls = [];
  snapWorld.tanks[0].x = 200;
  snapWorld.tanks[0].y = 200;
  snapWorld.tanks[0].angle = 0;
  const snapPred = new TankPredictor();
  snapPred.reconcile(snapWorld, 'p1', 0);
  snapPred.step(FIXED_SIM_DT, driveForward, 1, snapWorld.maze, true);

  // Simulate server teleporting tank +100px away (> SNAP_THRESHOLD_PX)
  const teleported: GameWorldState = {
    ...snapWorld,
    tanks: snapWorld.tanks.map((t: TankState, idx) =>
      idx === 0 ? { ...t, x: 320 } : { ...t }
    ),
  };
  snapPred.reconcile(teleported, 'p1', 1);
  assert.ok(snapPred.getStats().lastErrorPx > SNAP_THRESHOLD_PX);
  assert.equal(snapPred.getRenderTank(teleported.tanks[0]).x, 320, 'Large >60px correction must snap immediately');
}

function testNetSimParsingAndLoss(): void {
  const cfg = parseNetSimConfig('?netdebug=1&lag=80&jitter=40&loss=3');
  assert.equal(cfg.debug, true);
  assert.equal(cfg.lagMs, 80);
  assert.equal(cfg.jitterMs, 40);
  assert.equal(cfg.lossPct, 3);

  const sim = new NetImpairmentSimulator({ debug: true, lagMs: 0, jitterMs: 0, lossPct: 50 });
  let ranLow = 0;
  let ranHigh = 0;
  sim.schedule(true, () => {
    ranLow += 1;
  }, () => 0.1); // 10 < 50 -> dropped
  sim.schedule(true, () => {
    ranHigh += 1;
  }, () => 0.9); // 90 >= 50 -> delivered
  assert.equal(ranLow, 0);
  assert.equal(ranHigh, 1);
  sim.dispose();
}

function testNewPowerUps(): void {
  const idle: ClientInputState = {
    up: false,
    down: false,
    left: false,
    right: false,
    fire: false,
    joyX: 0,
    joyY: 0,
  };

  // 1. SPEED increases movement distance identically in stepTankMovement
  const wSpeed = makeBaseWorld(1);
  wSpeed.maze.walls = [];
  const tNormal = { ...wSpeed.tanks[0], x: 100, y: 100, angle: 0, speedTimer: 0 };
  const tBoost = { ...wSpeed.tanks[0], x: 100, y: 100, angle: 0, speedTimer: 3.0 };
  const drive: ClientInputState = { ...idle, up: true };
  stepTankMovement(tNormal, drive, wSpeed.maze, FIXED_SIM_DT);
  stepTankMovement(tBoost, drive, wSpeed.maze, FIXED_SIM_DT);
  assert.ok(tBoost.x - 100 > (tNormal.x - 100) * 1.45, 'SPEED boost must move ~1.52x faster');
  assert.ok((tBoost.speedTimer ?? 0) < 3.0, 'SPEED timer must decrement each step');

  // 2. MINE drops behind tank and triggers AoE explosion on enemy contact
  const wMine = makeBaseWorld(1);
  wMine.maze.walls = [];
  wMine.tanks[0].x = 200;
  wMine.tanks[0].y = 200;
  wMine.tanks[0].angle = 0;
  wMine.tanks[0].activePowerUp = 'MINE';
  wMine.tanks[0].powerUpAmmo = 1;
  wMine.tanks[0].cooldown = 0;
  wMine.tanks[0].invulnerableTimer = 0;
  wMine.tanks[1].invulnerableTimer = 0;
  wMine.tanks[1].x = 400;
  wMine.tanks[1].y = 400;
  stepWorld(wMine, { p1: { ...idle, fire: true }, p2: idle }, FIXED_SIM_DT);
  assert.equal(wMine.bullets.length, 1);
  assert.equal(wMine.bullets[0].kind, 'mine');
  wMine.tanks[1].x = wMine.bullets[0].x;
  wMine.tanks[1].y = wMine.bullets[0].y;
  const mineEvents = stepWorld(wMine, { p1: idle, p2: idle }, FIXED_SIM_DT);
  assert.equal(wMine.bullets.length, 0, 'MINE should detonate and clear itself');
  assert.ok(mineEvents.some((e) => e.type === 'explosion'), 'MINE must emit explosion event');
  assert.equal(wMine.tanks[1].alive, false, 'Enemy inside MINE AoE must be destroyed');

  // 3. PHASE_BOMB passes straight through an interior maze wall
  const wPhase = makeBaseWorld(1);
  wPhase.maze.walls = [{ x: 250, y: 120, w: 12, h: 160 }];
  wPhase.tanks[0].x = 200;
  wPhase.tanks[0].y = 200;
  wPhase.tanks[0].angle = 0;
  wPhase.tanks[0].activePowerUp = 'PHASE_BOMB';
  wPhase.tanks[0].powerUpAmmo = 1;
  wPhase.tanks[0].cooldown = 0;
  wPhase.tanks[0].invulnerableTimer = 0;
  wPhase.tanks[1].invulnerableTimer = 0;
  wPhase.tanks[1].x = 340;
  wPhase.tanks[1].y = 200;
  stepWorld(wPhase, { p1: { ...idle, fire: true }, p2: idle }, FIXED_SIM_DT);
  assert.equal(wPhase.bullets[0]?.kind, 'phase_bomb');
  let passedWall = false;
  for (let i = 0; i < 40; i += 1) {
    stepWorld(wPhase, { p1: idle, p2: idle }, FIXED_SIM_DT);
    if (wPhase.bullets[0] && wPhase.bullets[0].x > 270) {
      passedWall = true;
    }
    if (!wPhase.tanks[1].alive) break;
  }
  assert.ok(passedWall, 'PHASE_BOMB must travel straight through the interior wall');
  assert.equal(wPhase.tanks[1].alive, false, 'PHASE_BOMB must hit enemy behind wall');
}

function testBiomeTerrainPhysics(): void {
  const idle: ClientInputState = {
    up: false,
    down: false,
    left: false,
    right: false,
    fire: false,
    joyX: 0,
    joyY: 0,
  };
  const drive: ClientInputState = { ...idle, up: true };

  const makeZoneWorld = (kind: 'sand' | 'water' | 'ice' | 'boost') => {
    const w = makeBaseWorld(1);
    w.maze.walls = [];
    w.maze.zones = [{ kind, x: 200, y: 200, w: 120, h: 120, radius: 60 }];
    return w;
  };

  const wBase = makeBaseWorld(1);
  wBase.maze.walls = [];
  wBase.maze.zones = [];
  const tBase = { ...wBase.tanks[0], x: 200, y: 200, angle: 0, vx: 0, vy: 0 };
  stepTankMovement(tBase, drive, wBase.maze, FIXED_SIM_DT);
  const baseDx = tBase.x - 200;

  const wSand = makeZoneWorld('sand');
  const tSand = { ...wSand.tanks[0], x: 200, y: 200, angle: 0, vx: 0, vy: 0 };
  stepTankMovement(tSand, drive, wSand.maze, FIXED_SIM_DT);
  assert.ok(tSand.x - 200 < baseDx * 0.7, 'Sand zone must slow tanks down');

  const wWater = makeZoneWorld('water');
  const tWater = { ...wWater.tanks[0], x: 200, y: 200, angle: 0, vx: 0, vy: 0 };
  stepTankMovement(tWater, drive, wWater.maze, FIXED_SIM_DT);
  assert.ok(tWater.x - 200 < baseDx * 0.9, 'Water zone must drag tanks slightly');

  const wBoost = makeZoneWorld('boost');
  const tBoost = { ...wBoost.tanks[0], x: 200, y: 200, angle: 0, vx: 0, vy: 0 };
  stepTankMovement(tBoost, drive, wBoost.maze, FIXED_SIM_DT);
  assert.ok(tBoost.x - 200 > baseDx * 1.4, 'Boost zone must accelerate tanks');

  const wIce = makeZoneWorld('ice');
  const tIce = { ...wIce.tanks[0], x: 200, y: 200, angle: 0, vx: 120, vy: 0 };
  stepTankMovement(tIce, idle, wIce.maze, FIXED_SIM_DT);
  assert.ok(tIce.vx > 80, 'Ice zone must preserve momentum when input stops');
}

function testCyberpunkAndRarity(): void {
  const idle: ClientInputState = {
    up: false,
    down: false,
    left: false,
    right: false,
    fire: false,
    joyX: 0,
    joyY: 0,
  };

  // Explicit selection jumps straight to Cyberpunk
  const cyberWorld = createWorld(
    [
      { id: 'p1', name: 'P1', color: 'crimson', isBot: false },
      { id: 'p2', name: 'P2', color: 'cobalt', isBot: false },
    ],
    {
      targetScore: 5,
      powerUpsEnabled: true,
      friendlyFire: false,
      mazeScale: 'standard',
      mapTheme: 'cyberpunk',
    }
  );
  assert.equal(cyberWorld.maze.theme, 'cyberpunk');

  // EMP clears nearby enemy bullets & hits enemy tank
  cyberWorld.maze.walls = [];
  cyberWorld.tanks[0].x = 200;
  cyberWorld.tanks[0].y = 200;
  cyberWorld.tanks[0].activePowerUp = 'EMP';
  cyberWorld.tanks[0].powerUpAmmo = 1;
  cyberWorld.tanks[0].cooldown = 0;
  cyberWorld.tanks[0].invulnerableTimer = 0;
  cyberWorld.tanks[1].x = 290;
  cyberWorld.tanks[1].y = 200;
  cyberWorld.tanks[1].invulnerableTimer = 0;
  cyberWorld.bullets.push({
    id: 'eb1',
    ownerId: 'p2',
    color: 'cobalt',
    kind: 'standard',
    x: 240,
    y: 200,
    vx: -50,
    vy: 0,
    radius: 4.5,
    ttl: 5,
    maxTtl: 5,
    bounces: 0,
    selfGrace: 0,
  });
  stepWorld(cyberWorld, { p1: { ...idle, fire: true }, p2: idle }, FIXED_SIM_DT);
  assert.equal(cyberWorld.bullets.length, 0, 'EMP must clear nearby enemy bullets');
  assert.equal(cyberWorld.tanks[1].alive, false, 'EMP must eliminate nearby enemy tank');

  // Random roll should stay predominantly classic (85% classic / 15% across 8 special biomes)
  let classicCount = 0;
  for (let i = 0; i < 300; i += 1) {
    const rw = createWorld(
      [
        { id: 'a', name: 'A', isBot: false },
        { id: 'b', name: 'B', isBot: false },
      ],
      {
        targetScore: 3,
        powerUpsEnabled: true,
        friendlyFire: false,
        mazeScale: 'compact',
        mapTheme: 'random',
      }
    );
    if ((rw.maze.theme ?? 'classic') === 'classic') classicCount += 1;
  }
  assert.ok(
    classicCount >= 225 && classicCount <= 285,
    `Expected ~85% classic rolls with 15% special rate; classicCount=${classicCount}/300`
  );

  // Verify all 3 new nature biomes generate & enforce their distinctive physics traits
  const idleInput: ClientInputState = {
    up: false,
    down: false,
    left: false,
    right: false,
    fire: false,
    joyX: 0,
    joyY: 0,
  };

  const volcano = createWorld(
    [
      { id: 'a', name: 'A', isBot: false },
      { id: 'b', name: 'B', isBot: false },
    ],
    { targetScore: 3, powerUpsEnabled: false, friendlyFire: false, mazeScale: 'standard', mapTheme: 'volcano' }
  );
  assert.equal(volcano.maze.theme, 'volcano');
  assert.ok(volcano.maze.zones?.some((z) => z.kind === 'lava'), 'Expected lava pools on volcano map');
  volcano.maze.walls = [];
  volcano.maze.zones = [{ kind: 'lava', x: 200, y: 200, w: 120, h: 120, radius: 60 }];
  volcano.tanks[0].x = 200;
  volcano.tanks[0].y = 200;
  volcano.tanks[0].angle = 0;
  volcano.tanks[1].x = 500;
  volcano.tanks[1].y = 500;
  stepWorld(volcano, { a: { ...idleInput, up: true }, b: idleInput }, FIXED_SIM_DT);
  assert.ok(
    volcano.tanks[0].vx > 0 && volcano.tanks[0].vx < TANK_SPEED * 0.78,
    `Expected lava to drag tank to ~0.72x speed, got vx=${volcano.tanks[0].vx}`
  );
  volcano.bullets = [
    {
      id: 'lava_b1',
      ownerId: 'a',
      color: 'crimson',
      kind: 'standard',
      x: 200,
      y: 200,
      vx: BULLET_SPEED,
      vy: 0,
      radius: 4,
      ttl: 4,
      maxTtl: 4,
      selfGrace: 0.2,
      bounces: 0,
    },
  ];
  stepWorld(volcano, { a: idleInput, b: idleInput }, FIXED_SIM_DT);
  assert.equal(volcano.bullets[0].superheated, true, 'Bullet crossing lava must become superheated');
  const heatedSpeed = Math.hypot(volcano.bullets[0].vx, volcano.bullets[0].vy);
  assert.ok(
    Math.abs(heatedSpeed - BULLET_SPEED * 1.3) < 1,
    `Expected superheated speed 1.3x once (${BULLET_SPEED * 1.3}), got ${heatedSpeed}`
  );
  stepWorld(volcano, { a: idleInput, b: idleInput }, FIXED_SIM_DT);
  assert.ok(
    Math.abs(Math.hypot(volcano.bullets[0].vx, volcano.bullets[0].vy) - heatedSpeed) < 0.1,
    'Superheated speed boost must only apply once'
  );

  const theNight = createWorld(
    [
      { id: 'a', name: 'A', isBot: false },
      { id: 'b', name: 'B', isBot: false },
    ],
    { targetScore: 3, powerUpsEnabled: false, friendlyFire: false, mazeScale: 'standard', mapTheme: 'the_night' }
  );
  assert.equal(theNight.maze.theme, 'the_night');
  assert.ok(theNight.maze.cols >= 12 && theNight.maze.rows >= 8, 'Expected monumental >=12x8 layout on the_night');
  assert.equal(theNight.maze.bushes, undefined, 'the_night should not spawn jungle bushes');
  assert.equal(theNight.maze.zones?.length ?? 0, 0, 'the_night should keep pure obsidian floor without water zones');

  // Verify the_night ultra-rare 0.1% roll probability stays rare across 1500 rolls
  let nightRollCount = 0;
  for (let i = 0; i < 1500; i += 1) {
    const rw = createWorld(
      [
        { id: 'a', name: 'A', isBot: false },
        { id: 'b', name: 'B', isBot: false },
      ],
      { targetScore: 3, powerUpsEnabled: false, friendlyFire: false, mazeScale: 'compact', mapTheme: 'random' }
    );
    if (rw.maze.theme === 'the_night') nightRollCount += 1;
  }
  assert.ok(
    nightRollCount <= 12,
    `Expected the_night to be ultra-rare (0.1%); got ${nightRollCount}/1500`
  );

  const canyon = createWorld(
    [
      { id: 'a', name: 'A', isBot: false },
      { id: 'b', name: 'B', isBot: false },
    ],
    { targetScore: 3, powerUpsEnabled: false, friendlyFire: false, mazeScale: 'standard', mapTheme: 'canyon' }
  );
  assert.equal(canyon.maze.theme, 'canyon');
  assert.ok(
    canyon.maze.zones?.some((z) => z.kind === 'wind' && typeof z.flowAngle === 'number'),
    'Expected directional wind corridors on canyon map'
  );
  canyon.maze.walls = [];
  canyon.maze.zones = [{ kind: 'wind', x: 200, y: 200, w: 180, h: 180, radius: 90, flowAngle: 0 }];
  canyon.tanks[0].x = 200;
  canyon.tanks[0].y = 200;
  canyon.tanks[0].angle = 0;
  canyon.tanks[1].x = 500;
  canyon.tanks[1].y = 500;
  stepWorld(canyon, { a: idleInput, b: idleInput }, FIXED_SIM_DT);
  assert.ok(canyon.tanks[0].vx > 90, `Expected canyon wind push on idle tank, got vx=${canyon.tanks[0].vx}`);
  canyon.bullets = [
    {
      id: 'wind_b1',
      ownerId: 'a',
      color: 'crimson',
      kind: 'standard',
      x: 150,
      y: 200,
      vx: BULLET_SPEED * 1.46,
      vy: 0,
      radius: 4,
      ttl: 4,
      maxTtl: 4,
      selfGrace: 0.2,
      bounces: 0,
    },
  ];
  for (let i = 0; i < 6; i += 1) {
    stepWorld(canyon, { a: idleInput, b: idleInput }, FIXED_SIM_DT);
  }
  const windBulletSpd = Math.hypot(canyon.bullets[0].vx, canyon.bullets[0].vy);
  assert.ok(
    windBulletSpd <= BULLET_SPEED * 1.48 + 0.5,
    `Expected canyon wind bullet speed capped at 1.48x, got ${windBulletSpd}`
  );
}

function testFactoryDoubleAmmoAndOrganicZones(): void {
  const idle: ClientInputState = {
    up: false,
    down: false,
    left: false,
    right: false,
    fire: false,
    joyX: 0,
    joyY: 0,
  };

  // Factory map grants hidden 2x standard bullet limit
  const factoryWorld = createWorld(
    [
      { id: 'p1', name: 'P1', color: 'crimson', isBot: false },
      { id: 'p2', name: 'P2', color: 'cobalt', isBot: false },
    ],
    {
      targetScore: 5,
      powerUpsEnabled: false,
      friendlyFire: false,
      mazeScale: 'standard',
      mapTheme: 'factory',
    }
  );
  assert.equal(factoryWorld.maze.theme, 'factory');
  assert.equal(factoryWorld.tanks[0].maxBullets, MAX_STANDARD_BULLETS * 2);

  // Fire 10 standard bullets and ensure cap stops at 10 (not 5)
  factoryWorld.maze.walls = [];
  factoryWorld.tanks[0].x = 120;
  factoryWorld.tanks[0].y = 120;
  factoryWorld.tanks[0].angle = 0;
  factoryWorld.tanks[1].x = 600;
  factoryWorld.tanks[1].y = 500;
  for (let i = 0; i < 12; i += 1) {
    factoryWorld.tanks[0].cooldown = 0;
    stepWorld(factoryWorld, { p1: { ...idle, fire: true }, p2: idle }, FIXED_SIM_DT);
  }
  const ownedCount = factoryWorld.bullets.filter(
    (b) => b.ownerId === 'p1' && b.kind === 'standard'
  ).length;
  assert.equal(ownedCount, MAX_STANDARD_BULLETS * 2, 'Factory must allow 2x active standard bullets');

  // Switching next round to classic resets maxBullets back to normal
  factoryWorld.config.mapTheme = 'classic';
  startNextRound(factoryWorld);
  assert.equal(factoryWorld.tanks[0].maxBullets, MAX_STANDARD_BULLETS);

  // Organic sand and water contours are non-circular (varied radii)
  for (const kind of ['sand', 'water'] as const) {
    const z = { kind, x: 240, y: 200, w: 100, h: 100, radius: 50 };
    const pts = getOrganicZonePoints(z, 24);
    const radii = pts.map((p) => Math.hypot(p.x, p.y));
    const minR = Math.min(...radii);
    const maxR = Math.max(...radii);
    assert.ok(maxR - minR > 18, `${kind} contour must be irregular, not circular (diff=${maxR - minR})`);
    assert.equal(
      getTerrainZoneAt(
        {
          cols: 6,
          rows: 6,
          cellSize: 84,
          wallThickness: 6,
          width: 504,
          height: 504,
          hWalls: [],
          vWalls: [],
          walls: [],
          zones: [z],
        },
        z.x,
        z.y
      ),
      kind
    );
  }
}

function testQuicksandTrap(): void {
  const idle: ClientInputState = {
    up: false,
    down: false,
    left: false,
    right: false,
    fire: false,
    joyX: 0,
    joyY: 0,
  };
  const drive: ClientInputState = { ...idle, up: true };

  const w = makeBaseWorld(1);
  w.maze.walls = [];
  w.maze.zones = [{ kind: 'sand', x: 300, y: 200, w: 120, h: 120, radius: 60 }];

  // Sitting idle in sand sinks tank deeply & pulls it inward toward pocket center
  const t = { ...w.tanks[0], x: 330, y: 200, angle: 0, vx: 0, vy: 0, sandSink: 0 };
  for (let i = 0; i < 90; i += 1) {
    stepTankMovement(t, idle, w.maze, FIXED_SIM_DT);
  }
  assert.ok((t.sandSink ?? 0) > 0.7, `Tank idling in quicksand must sink deeply (sandSink=${t.sandSink})`);
  assert.ok(t.x < 320, `Quicksand must gently pull idling tank toward center (x=${t.x})`);

  // Deeply sunk tank moves much slower than fresh-sand tank
  const tFresh = { ...w.tanks[0], x: 300, y: 200, angle: 0, vx: 0, vy: 0, sandSink: 0 };
  stepTankMovement(tFresh, drive, w.maze, FIXED_SIM_DT);
  const tStuck = { ...w.tanks[0], x: 300, y: 200, angle: 0, vx: 0, vy: 0, sandSink: 0.95 };
  stepTankMovement(tStuck, drive, w.maze, FIXED_SIM_DT);
  assert.ok(
    tStuck.x - 300 < (tFresh.x - 300) * 0.45,
    'Deeply sunk tank must move significantly slower than fresh sand'
  );

  // Turning + thrusting (rocking treads) lowers sandSink slightly from full stuck
  const beforeWiggle = tStuck.sandSink ?? 0;
  for (let i = 0; i < 25; i += 1) {
    stepTankMovement(tStuck, { ...drive, left: i % 2 === 0, right: i % 2 === 1 }, w.maze, FIXED_SIM_DT);
  }
  assert.ok((tStuck.sandSink ?? 0) < beforeWiggle, 'Rocking treads must help reduce sandSink');

  // Exiting to solid ground pops tank back up quickly
  tStuck.x = 50;
  tStuck.y = 50;
  for (let i = 0; i < 30; i += 1) {
    stepTankMovement(tStuck, idle, w.maze, FIXED_SIM_DT);
  }
  assert.equal(tStuck.sandSink, 0, 'Tank on solid ground must recover from quicksand');
}

function testFullIceAndDesertSpread(): void {
  const idle: ClientInputState = {
    up: false,
    down: false,
    left: false,
    right: false,
    fire: false,
    joyX: 0,
    joyY: 0,
  };

  // Full-map ice makes tanks slide heavily anywhere on the arena
  const iceWorld = createWorld(
    [
      { id: 'p1', name: 'P1', color: 'crimson', isBot: false },
      { id: 'p2', name: 'P2', color: 'cobalt', isBot: false },
    ],
    {
      targetScore: 5,
      powerUpsEnabled: false,
      friendlyFire: false,
      mazeScale: 'standard',
      mapTheme: 'ice',
    }
  );
  assert.equal(iceWorld.maze.theme, 'ice');
  assert.equal(iceWorld.maze.zones?.length ?? 0, 0, 'Ice map covers entire arena without isolated zones');
  iceWorld.maze.walls = [];
  const tIce = { ...iceWorld.tanks[0], x: 180, y: 180, angle: 0, vx: 150, vy: 0 };
  for (let i = 0; i < 15; i += 1) {
    stepTankMovement(tIce, idle, iceWorld.maze, FIXED_SIM_DT);
  }
  assert.ok(tIce.vx > 110, `Full-map ice must carry strong slippery momentum (vx=${tIce.vx})`);

  // Desert quicksand drifts spread evenly across both halves of the map
  const desertWorld = createWorld(
    [
      { id: 'p1', name: 'P1', color: 'crimson', isBot: false },
      { id: 'p2', name: 'P2', color: 'cobalt', isBot: false },
    ],
    {
      targetScore: 5,
      powerUpsEnabled: false,
      friendlyFire: false,
      mazeScale: 'standard',
      mapTheme: 'desert',
    }
  );
  const sandZones = (desertWorld.maze.zones ?? []).filter((z) => z.kind === 'sand');
  assert.ok(sandZones.length >= 4, `Expected at least 4 desert sand drifts, got ${sandZones.length}`);
  const midX = desertWorld.maze.width / 2;
  const leftCount = sandZones.filter((z) => z.x < midX).length;
  const rightCount = sandZones.filter((z) => z.x >= midX).length;
  assert.ok(leftCount >= 1 && rightCount >= 1, `Sand drifts must spread across both halves (L=${leftCount}, R=${rightCount})`);
  for (let i = 0; i < sandZones.length; i += 1) {
    for (let j = i + 1; j < sandZones.length; j += 1) {
      const dist = Math.hypot(sandZones[i].x - sandZones[j].x, sandZones[i].y - sandZones[j].y);
      assert.ok(dist >= Math.min(desertWorld.maze.width, desertWorld.maze.height) * 0.23, `Sand drifts too clustered (dist=${dist})`);
    }
  }
}

testShortestAngleInterpolation();
testSnapshotBufferInterpolationAndSnap();
testClientPredictionAndReconciliation();
testNetSimParsingAndLoss();
testNewPowerUps();
testBiomeTerrainPhysics();
testCyberpunkAndRarity();
testFactoryDoubleAmmoAndOrganicZones();
testQuicksandTrap();
testFullIceAndDesertSpread();
console.log('ALL NETCODE UNIT TESTS PASSED');
