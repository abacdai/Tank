import { createWorld, stepWorld, type PlayerSeed } from '../shared/tankEngine.ts';
import type { GameWorldState, MatchConfig, ClientInputState } from '../shared/gameTypes.ts';
import { inputOK, natural, type Packet, type Frame } from './protocol.ts';
const neutral = { up: false, down: false, left: false, right: false, fire: false };
export class HostSimulation {
  world: GameWorldState;
  private seats = new Map<
    string,
    {
      input: ClientInputState;
      seq: number;
      pendingSeq: number;
      action: number;
      held: boolean;
      pulse: boolean;
      last: number;
    }
  >();
  private timer?: ReturnType<typeof setInterval>;
  private accumulator = 0;
  private elapsed = 0;
  private previous = 0;
  frameMs = 0;
  gaps = 0;
  inputs = 0;
  private players: PlayerSeed[];
  private config: MatchConfig;
  constructor(
    players: PlayerSeed[],
    config: MatchConfig,
    private publish: (m: Packet) => void,
    private hz = players.length >= 8 ? 20 : players.length >= 5 ? 30 : 40,
  ) {
    this.players = players.map((p) => ({ ...p }));
    this.config = { ...config };
    this.world = createWorld(this.players, this.config);
    for (const p of this.players)
      this.seats.set(p.id, {
        input: neutral,
        seq: 0,
        pendingSeq: 0,
        action: 0,
        held: false,
        pulse: false,
        last: 0,
      });
    if (!Number.isFinite(hz) || hz < 1 || hz > 60) throw RangeError('snapshot rate');
  }
  rematch() {
    clearInterval(this.timer);
    this.timer = undefined;
    const activeIds = new Set(this.world.tanks.map((t) => t.id));
    const remainingPlayers = this.players.filter((p) => activeIds.has(p.id));
    if (remainingPlayers.length < 2) return false;
    const nextTick = Math.max(this.world.tick + 1, 1);
    const nextWorld = createWorld(remainingPlayers, this.config, 1);
    nextWorld.tick = nextTick;
    this.world = nextWorld;
    this.seats.clear();
    for (const p of remainingPlayers) {
      this.seats.set(p.id, {
        input: neutral,
        seq: 0,
        pendingSeq: 0,
        action: 0,
        held: false,
        pulse: false,
        last: 0,
      });
    }
    this.accumulator = 0;
    this.elapsed = 0;
    this.start();
    return true;
  }
  accept(id: string, m: Record<string, unknown>) {
    const s = this.seats.get(id);
    if (!s || !natural(m.seq) || this.world.phase === 'MATCH_END') return false;
    if (m.type === 'fire' && typeof m.down === 'boolean' && m.seq > s.action) {
      s.action = m.seq;
      s.pulse ||= m.down && !s.held;
      s.held = m.down;
      return true;
    }
    if (m.type !== 'input' || m.seq <= s.pendingSeq || !inputOK(m.input)) return false;
    this.gaps += m.seq - s.pendingSeq - 1;
    s.pendingSeq = m.seq;
    s.input = { ...m.input };
    s.last = performance.now();
    this.inputs++;
    return true;
  }
  remove(id: string) {
    this.seats.delete(id);
    this.world.tanks = this.world.tanks.filter((t) => t.id !== id);
    this.world.bullets = this.world.bullets.filter((b) => b.ownerId !== id);
  }
  frame(type: Frame['type']): Frame {
    const { maze, ...state } = this.world;
    return {
      type,
      tick: state.tick,
      time: (state.tick * 1000) / 60,
      ack: Object.fromEntries(Array.from(this.seats, ([id, s]) => [id, s.seq])),
      world: type === 'map' ? this.world : state,
    };
  }
  start() {
    if (this.timer || !this.seats.size) return;
    this.publish(this.frame('map'));
    this.previous = performance.now();
    this.timer = setInterval(() => {
      const now = performance.now();
      this.advance(now - this.previous);
      this.previous = now;
    }, 8);
  }
  advance(ms: number) {
    this.frameMs = ms;
    this.accumulator += Math.min(100, Math.max(0, ms));
    while (this.accumulator >= 1000 / 60 && this.seats.size) {
      this.accumulator -= 1000 / 60;
      const inputs: Record<string, ClientInputState> = {};
      for (const [id, s] of this.seats) {
        const active = performance.now() - s.last < 650;
        inputs[id] = { ...(active ? s.input : neutral), fire: s.pulse || (active && s.held) };
        s.seq = s.pendingSeq;
        s.pulse = false;
      }
      const round = this.world.roundNumber;
      const events = stepWorld(this.world, inputs, 1 / 60);
      if (events.length) this.publish({ type: 'events', events, tick: this.world.tick });
      this.elapsed += this.hz;
      if (this.world.phase === 'MATCH_END') {
        this.publish(this.frame('end'));
        this.stop();
        return;
      }
      if (round !== this.world.roundNumber) {
        this.publish(this.frame('map'));
        this.elapsed = 0;
      } else if (this.elapsed >= 60) {
        this.publish(this.frame('snapshot'));
        this.elapsed -= 60;
      }
    }
  }
  stop() {
    clearInterval(this.timer);
    this.timer = undefined;
    this.seats.clear();
  }
}
