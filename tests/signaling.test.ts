import assert from 'node:assert/strict';
import http from 'node:http';
import { WebSocket } from 'ws';
import { once } from 'node:events';
import { signaling } from '../src/p2p/rooms.ts';
import { encode, type Request, type Notice } from '../src/p2p/protocol.ts';
const svc = signaling(),
  httpd = http.createServer();
httpd.on('upgrade', (req, s, h) => svc.handleUpgrade(req, s, h, (ws) => svc.emit('connection', ws, req)));
httpd.listen(0, '127.0.0.1');
await once(httpd, 'listening');
const addr = httpd.address();
assert(addr && typeof addr === 'object');
const profile = { name: 'Player', avatarId: 'commander', skinId: 'classic' } as const;
async function connect(code?: string) {
  const ws = new WebSocket(`ws://127.0.0.1:${addr && typeof addr === 'object' ? addr.port : 0}/p2p`);
  const inbox: Notice[] = [];
  ws.on('message', (d) => inbox.push(JSON.parse(d.toString())));
  await once(ws, 'open');
  const send = (m: Request) => ws.send(encode(m));
  send(code ? { type: 'join', profile, code } : { type: 'create', profile });
  return {
    ws,
    send,
    async next<T extends Notice['type']>(type: T) {
      for (let i = 0; i < 100; i++) {
        const n = inbox.findIndex((m) => m.type === type);
        if (n >= 0) return inbox.splice(n, 1)[0] as Extract<Notice, { type: T }>;
        await new Promise((r) => setTimeout(r, 10));
      }
      throw Error(type);
    },
  };
}
try {
  const host = await connect(),
    { token, code } = await host.next('room');
  assert(token);
  await host.next('list');
  const bad = await connect(code);
  assert(!(await bad.next('room')).token);
  bad.send({ type: 'lock', token: 'fake' });
  await bad.next('error');
  if (bad.ws.readyState !== 3) await once(bad.ws, 'close');
  const outsider = await connect(code);
  await outsider.next('room');
  const closed = once(outsider.ws, 'close');
  outsider.send({
    type: 'signal',
    id: (await outsider.next('list')).members[0].id,
    data: { type: 'ice', sdpMid: '0', candidate: 'candidate:unauthorized' },
  });
  await closed;
  const clients = [];
  for (let i = 0; i < 3; i++) {
    const c = await connect(code);
    const { id } = await c.next('room');
    clients.push(c);
    host.send({ type: 'accept', id, token });
    await c.next('list');
    await c.next('list');
    c.send({ type: 'ready' });
    await c.next('list');
  }
  const extra = await connect(code);
  await extra.next('error');
  host.send({ type: 'lock', token });
  await host.next('locked');
  clients[0].ws.close();
  await new Promise((r) => setTimeout(r, 50));
  const late = await connect(code);
  await late.next('error');
  host.ws.close();
  await clients[1].next('error');
  await clients[2].next('error');
  const stale = await connect(code);
  await stale.next('error');
  console.log('Authorization, admission, capacity, lock and host close passed');
} finally {
  for (const c of svc.clients) c.terminate();
  svc.close();
  httpd.close();
}
