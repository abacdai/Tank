import assert from 'node:assert/strict';
import { HostSimulation } from '../src/p2p/HostSimulation.ts';
import { decode } from '../src/p2p/frames.ts';
import { inputOK } from '../src/p2p/protocol.ts';
let snapshots = 0;
const sim = new HostSimulation(
  [
    { id: 'a', name: 'One' },
    { id: 'b', name: 'Two' },
  ],
  { targetScore: 3, mazeScale: 'standard', powerUpsEnabled: true, friendlyFire: false },
  (m) => {
    if (m.type === 'snapshot') snapshots++;
  },
);
const input = { up: false, down: false, left: false, right: true, fire: false };
const msg = { type: 'input', seq: 2, input };
assert(!inputOK({ ...input, joyX: 2 }));
assert(!inputOK({ ...input, up: 1 }));
assert(!sim.accept('fake', msg));
assert(sim.accept('b', msg));
assert(!sim.accept('b', msg));
assert(!sim.accept('b', { ...msg, seq: 1 }));
const shot = { type: 'fire', down: true, seq: 1 };
assert(sim.accept('a', shot));
assert(!sim.accept('a', shot));
const before = sim.world.tanks[1].angle;
const map = decode(JSON.parse(JSON.stringify(sim.frame('map'))));
assert(map);
sim.advance(55);
assert.equal(sim.world.tick, 3);
assert.equal(snapshots, 1);
assert.notEqual(before, sim.world.tanks[1].angle);
const frame = JSON.parse(JSON.stringify(sim.frame('snapshot')));
assert(!frame.world.maze);
assert(!decode(frame));
const next = decode(frame, map.world);
assert(next);
assert(!decode(frame, next.world));
assert.equal(next.world.maze, map.world.maze);
frame.world.tanks[0].x = 'bad';
assert(!decode(frame, map.world));
sim.remove('b');
assert(!sim.accept('b', { ...msg, seq: 3 }));
sim.stop();
sim.advance(100);
assert.equal(sim.world.tick, 3);
console.log('Host input, fixed steps, snapshots, cleanup passed');
const received: string[] = [];
let finalPacket = '';
const match = new HostSimulation(
  [
    { id: 'a', name: 'One' },
    { id: 'b', name: 'Two' },
  ],
  { targetScore: 3, mazeScale: 'large', powerUpsEnabled: true, friendlyFire: false },
  (m) => {
    received.push(m.type);
    if (m.type === 'end') finalPacket = JSON.stringify(m);
  },
);
match.world.phase = 'ROUND_END';
match.world.phaseTimer = 0;
match.advance(17);
assert.equal(match.world.roundNumber, 2);
assert.deepEqual(received, ['map']);
const initial = decode(JSON.parse(JSON.stringify(match.frame('map'))));
assert(initial);
match.world.tanks[0].score = 3;
match.world.phase = 'ROUND_END';
match.world.phaseTimer = 0;
match.advance(10000);
assert.equal(match.world.phase, 'MATCH_END');
assert.equal(received.at(-1), 'end');
assert(decode(JSON.parse(finalPacket), initial.world));
const tick = match.world.tick;
match.advance(100);
assert.equal(match.world.tick, tick);
console.log('Round replacement, match-end delivery and stop passed');
