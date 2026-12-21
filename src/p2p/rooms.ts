import { randomBytes, randomInt, randomUUID } from 'node:crypto';
import { WebSocketServer, type WebSocket } from 'ws';
import { alphabet, capacity, request, encode, type Member, type Notice } from './protocol.ts';
export function uniqueCode(
  used: { has: (key: string) => boolean },
  draw = () => alphabet[randomInt(alphabet.length)],
) {
  for (let i = 0; i < 100; i++) {
    const code = Array.from({ length: 6 }, () => draw()).join('');
    if (!used.has(code)) return code;
  }
  throw Error('Room limit');
}
type Seat = { ws: WebSocket; member: Member; at: number };
type Room = {
  code: string;
  token: string;
  host: Seat;
  seats: Map<string, Seat>;
  locked: boolean;
  expires: number;
};
function send(ws: WebSocket, msg: Notice) {
  if (ws.bufferedAmount > 131072) ws.terminate();
  else if (ws.readyState === 1) ws.send(encode(msg));
}
function reject(ws: WebSocket, reason: string) {
  send(ws, { type: 'error', reason });
  ws.close(4000);
}
function list(r: Room) {
  const members = Array.from(r.seats.values(), (s) => s.member);
  for (const s of r.seats.values())
    send(s.ws, {
      type: 'list',
      members:
        s === r.host ? members : members.filter((m) => m.status !== 'pending' || m.id === s.member.id),
    });
}
export function signaling() {
  const rooms = new Map<string, Room>(),
    attempts = new Map<string, number[]>(),
    seen = new Map<WebSocket, number>();
  const wss = new WebSocketServer({ noServer: true, maxPayload: 32768, perMessageDeflate: false });
  wss.on('connection', (ws, req) => {
    const id = randomUUID(),
      ip = req.socket.remoteAddress || '';
    let room: Room | undefined,
      count = 0,
      start = Date.now();
    seen.set(ws, start);
    ws.on('error', () => ws.terminate());
    ws.on('close', () => {
      seen.delete(ws);
      const r = room;
      if (!r || !r.seats.delete(id)) return;
      if (r.host.ws === ws) {
        rooms.delete(r.code);
        for (const s of r.seats.values()) reject(s.ws, 'Chủ phòng đã ngắt kết nối. Trận đấu kết thúc.');
        r.seats.clear();
      } else list(r);
    });
    ws.on('message', (buf, binary) => {
      try {
        if (ws.readyState !== 1) return;
        const now = Date.now();
        if (now - start > 1000) {
          count = 0;
          start = now;
        }
        if (binary || ++count > 100) return ws.terminate();
        const m: unknown = JSON.parse(buf.toString());
        if (!request(m)) return reject(ws, 'Gói tin không hợp lệ.');
        if (m.type === 'beat') {
          if (room) seen.set(ws, now);
          return send(ws, { type: 'beat' });
        }
        if (m.type === 'create' || m.type === 'join') {
          const times = (attempts.get(ip) || []).filter((t) => now - t < 60000);
          if (room || times.length >= 30) return reject(ws, 'Vui lòng thử lại sau.');
          attempts.set(ip, [...times, now]);
          const SHARED_ROOM = 'MRTHNK';
          const isSharedJoin = m.type === 'join' && m.code === SHARED_ROOM;
          const existingShared = isSharedJoin ? rooms.get(SHARED_ROOM) : undefined;
          const host = m.type === 'create' || (isSharedJoin && !existingShared);
          const seat: Seat = {
            ws,
            at: now,
            member: { ...m.profile, id, status: host ? 'ready' : isSharedJoin ? 'accepted' : 'pending' },
          };
          if (host) {
            const code = isSharedJoin ? SHARED_ROOM : uniqueCode(rooms);
            room = {
              code,
              host: seat,
              token: randomBytes(32).toString('hex'),
              seats: new Map(),
              locked: false,
              expires: now + 3600000,
            };
            rooms.set(code, room);
          } else room = rooms.get(m.code);
          if (!room || room.locked || room.seats.size >= capacity)
            return reject(ws, 'Phòng không tồn tại, đã khóa hoặc đã đầy.');
          room.seats.set(id, seat);
          send(ws, { type: 'room', id, code: room.code, token: host ? room.token : undefined });
          return list(room);
        }
        const r = room,
          self = r?.seats.get(id);
        if (!r || !self) return ws.terminate();
        const host = r.host === self;
        if (m.type === 'signal') {
          const target = r.seats.get(m.id);
          if (!target) return;
          if (
            host === (target === r.host) ||
            target.member.status === 'pending' ||
            self.member.status === 'pending' ||
            (m.data.type !== 'ice' && m.data.type !== (host ? 'offer' : 'answer'))
          )
            return ws.terminate();
          return send(target.ws, { type: 'signal', id, data: m.data });
        }
        if (m.type === 'ready') {
          if (self.member.status !== 'accepted') return ws.terminate();
          self.member.status = 'ready';
          return list(r);
        }
        if (!host || !('token' in m) || r.token !== m.token) return reject(ws, 'Không có quyền.');
        if (m.type === 'lock') {
          // A pending request can race the host's Start click. Never admit that seat.
          for (const [key, seat] of r.seats)
            if (seat.member.status === 'pending') {
              r.seats.delete(key);
              reject(seat.ws, 'Phòng đã bắt đầu.');
            }
          list(r);
          if (
            r.locked ||
            r.seats.size < 2 ||
            Array.from(r.seats.values()).some((s) => s.member.status !== 'ready')
          )
            return reject(ws, 'Chưa đủ người sẵn sàng.');
          r.locked = true;
          r.expires = now + 4 * 3600000;
          return send(ws, { type: 'locked' });
        }
        const target = r.seats.get(m.id);
        if (!target || target === self) return;
        if (m.type === 'remove') {
          r.seats.delete(m.id);
          reject(
            target.ws,
            target.member.status === 'pending'
              ? 'Chủ phòng đã từ chối yêu cầu.'
              : 'Chủ phòng đã ngắt kết nối với bạn.',
          );
          list(r);
        } else if (!r.locked && target.member.status === 'pending') {
          target.member.status = 'accepted';
          target.at = now;
          list(r);
        }
      } catch {
        ws.terminate();
      }
    });
  });
  let pingTick = 0;
  const timer = setInterval(() => {
    const now = Date.now();
    const shouldPing = ++pingTick % 10 === 0;
    for (const [ws, t] of seen) {
      if (now - t > 45000) ws.terminate();
      else if (shouldPing && ws.readyState === 1) {
        try {
          ws.ping();
        } catch {
          // Ignore transient ping error
        }
      }
    }
    for (const [ip, t] of attempts) if (now - t[t.length - 1] > 60000) attempts.delete(ip);
    for (const r of rooms.values()) {
      if (now > r.expires) reject(r.host.ws, 'Phòng đã hết hạn.');
      for (const s of r.seats.values())
        if (s.member.status !== 'ready' && now - s.at > 120000) reject(s.ws, 'Hết thời gian kết nối LAN.');
    }
  }, 2000);
  timer.unref();
  wss.on('close', () => clearInterval(timer));
  return wss;
}
