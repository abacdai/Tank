import assert from 'node:assert/strict';
import {
  BleFrameReassembler,
  packBleFrames,
  parseBleMessage,
  serializeBleMessage,
  type BleSignalMessage,
} from '../src/p2p/bleRelay.ts';

// 1. Round-trip serialize/parse for all message types
const samples: BleSignalMessage[] = [
  {
    type: 'room',
    roomId: 'r1ab',
    hostName: 'Triết|Test',
    memberCount: 1,
    maxPlayers: 4,
    targetScore: 5,
    mazeScale: 'standard',
    open: true,
  },
  { type: 'close', roomId: 'r1ab' },
  { type: 'join', roomId: 'r1ab', guestId: 'g9xy', guestName: 'Minh' },
  { type: 'offer', roomId: 'r1ab', guestId: 'g9xy', token: 'M1Z' + 'a'.repeat(240) },
  { type: 'answer', roomId: 'r1ab', guestId: 'g9xy', token: 'M2Z' + 'b'.repeat(220) },
];

for (const msg of samples) {
  const wire = serializeBleMessage(msg);
  const parsed = parseBleMessage(wire);
  assert.ok(parsed, `Failed to parse: ${wire}`);
  assert.equal(parsed.type, msg.type);
  if (msg.type === 'room' && parsed.type === 'room') {
    assert.equal(parsed.hostName, 'Triết Test'); // sanitized pipe
    assert.equal(parsed.open, true);
  }
  if (msg.type === 'offer' && parsed.type === 'offer') {
    assert.equal(parsed.token, msg.token);
  }
}

assert.equal(parseBleMessage('INVALID|DATA'), null);
assert.equal(parseBleMessage('R|r1|Name|1|4|5|huge|1'), null);

// 2. Multi-chunk pack & out-of-order reassembly + self-echo ignore
const offerMsg = samples[3];
const payload = new TextEncoder().encode(serializeBleMessage(offerMsg));
const frames = packBleFrames(42, 7, payload, 16);
assert.ok(frames.length > 10, 'Should split long offer into MTU-23 safe chunks');
assert.ok(frames.every((f) => f.length <= 20), 'Every frame must fit default MTU 23');

const selfReassembler = new BleFrameReassembler(42);
for (const f of frames) {
  assert.equal(selfReassembler.push(f), null, 'Self-echoed frames must be ignored');
}

const peerReassembler = new BleFrameReassembler(99);
// Deliver interleaved out-of-order chunks
const reordered = [...frames].reverse();
let result: Uint8Array | null = null;
for (const f of reordered) {
  const out = peerReassembler.push(f);
  if (out) result = out;
}
assert.ok(result, 'Should assemble complete payload');
assert.equal(new TextDecoder().decode(result), serializeBleMessage(offerMsg));

// 3. Concurrent interleaved messages from two different senders
const msgA = new TextEncoder().encode(serializeBleMessage(samples[3]));
const msgB = new TextEncoder().encode(serializeBleMessage(samples[4]));
const framesA = packBleFrames(10, 1, msgA, 16);
const framesB = packBleFrames(20, 1, msgB, 16);
const maxLen = Math.max(framesA.length, framesB.length);
const multiReassembler = new BleFrameReassembler(1);
const done: string[] = [];
for (let i = 0; i < maxLen; i += 1) {
  if (framesA[i]) {
    const out = multiReassembler.push(framesA[i]);
    if (out) done.push(new TextDecoder().decode(out));
  }
  if (framesB[i]) {
    const out = multiReassembler.push(framesB[i]);
    if (out) done.push(new TextDecoder().decode(out));
  }
}
assert.equal(done.length, 2, 'Both interleaved messages should decode cleanly');
assert.ok(done.includes(serializeBleMessage(samples[3])));
assert.ok(done.includes(serializeBleMessage(samples[4])));

console.log(`bleRelay.test.ts PASSED (offer chunks=${framesA.length}, answer chunks=${framesB.length})`);
