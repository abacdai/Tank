import assert from 'node:assert/strict';
import { uniqueCode } from '../src/p2p/rooms.ts';
import { codeOK, normalize, request, capacity } from '../src/p2p/protocol.ts';
let n = 0;
assert.equal(
  uniqueCode(new Set(['AAAAAA']), () => (n++ < 6 ? 'A' : 'B')),
  'BBBBBB',
);
assert.equal(normalize('tk-7k4p9d'), '7K4P9D');
for (let i = 0; i < 500; i++) assert(codeOK(uniqueCode(new Set())));
assert(!request({ v: 1, type: 'snapshot' }));
assert(!request({ type: 'lock', token: 'fake' }));
assert.equal(capacity, 10);
console.log('Room format, collision retry and protocol checks passed');
