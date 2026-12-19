import {
  AVATAR_LIST,
  TANK_SKINS,
  type AvatarId,
  type MatchConfig,
  type TankSkinId,
} from '../shared/gameTypes.ts';
import { obj, profile as isValidProfile, text, type Profile } from './protocol.ts';

export interface OfflineOfferPayload {
  kind: 'offer';
  hostId: string;
  guestId: string;
  hostProfile: Profile;
  config: MatchConfig;
  sdp: string;
}

export interface OfflineAnswerPayload {
  kind: 'answer';
  guestId: string;
  guestProfile: Profile;
  sdp: string;
}

const SCALES: MatchConfig['mazeScale'][] = ['compact', 'standard', 'large'];
const VALID_SCALES = new Set<MatchConfig['mazeScale']>(SCALES);
const VALID_SCORES = new Set<number>([3, 5, 10, 15]);
const AVATAR_IDS = AVATAR_LIST.map((a) => a.id);
const SKIN_IDS = TANK_SKINS.map((s) => s.id);

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlToBytes(b64: string): Uint8Array {
  const padded = b64.replace(/-/g, '+').replace(/_/g, '/');
  const mod = padded.length % 4;
  const full = mod === 0 ? padded : padded + '='.repeat(4 - mod);
  const binary = atob(full);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

function hexColonsToBytes(hex: string): Uint8Array {
  const parts = hex.trim().split(':');
  const out = new Uint8Array(parts.length);
  for (let i = 0; i < parts.length; i += 1) {
    out[i] = parseInt(parts[i], 16);
  }
  return out;
}

function bytesToHexColons(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).toUpperCase().padStart(2, '0')).join(':');
}

export function compactSdp(rawSdp: string): string {
  const lines = rawSdp.replace(/\r\n/g, '\n').split('\n');
  const keep: string[] = [];
  for (const line of lines) {
    const t = line.trim();
    if (!t) continue;
    if (
      t.startsWith('v=') ||
      t.startsWith('o=') ||
      t.startsWith('s=') ||
      t.startsWith('t=') ||
      t.startsWith('m=') ||
      t.startsWith('c=') ||
      t.startsWith('a=group:') ||
      t.startsWith('a=ice-ufrag:') ||
      t.startsWith('a=ice-pwd:') ||
      t.startsWith('a=ice-options:') ||
      t.startsWith('a=fingerprint:') ||
      t.startsWith('a=setup:') ||
      t.startsWith('a=mid:') ||
      t.startsWith('a=sctp-port:') ||
      t.startsWith('a=max-message-size:') ||
      t.startsWith('a=candidate:')
    ) {
      keep.push(t);
    }
  }
  return `${keep.join('\r\n')}\r\n`;
}

interface MiniSdp {
  u: string;
  p: string;
  f: string;
  c: Array<[string, number]>;
  sp?: number;
  ms?: number;
}

function extractMiniSdp(rawSdp: string): MiniSdp | null {
  const lines = rawSdp.replace(/\r\n/g, '\n').split('\n');
  let u = '';
  let p = '';
  let fpHex = '';
  let sp: number | undefined;
  let ms: number | undefined;
  const seen = new Set<string>();
  const c: Array<[string, number]> = [];

  for (const line of lines) {
    const t = line.trim();
    if (t.startsWith('a=ice-ufrag:')) u = t.slice(12).trim();
    else if (t.startsWith('a=ice-pwd:')) p = t.slice(10).trim();
    else if (t.startsWith('a=fingerprint:sha-256 ')) fpHex = t.slice(22).trim();
    else if (t.startsWith('a=sctp-port:')) {
      const n = Number(t.slice(12).trim());
      if (Number.isInteger(n) && n > 0) sp = n;
    } else if (t.startsWith('a=max-message-size:')) {
      const n = Number(t.slice(19).trim());
      if (Number.isInteger(n) && n > 0) ms = n;
    } else if (t.startsWith('a=candidate:')) {
      const parts = t.slice(12).trim().split(/\s+/);
      // candidate:<foundation> <component> <proto> <priority> <ip> <port> typ <type> ...
      if (parts.length >= 8 && parts[2].toLowerCase() === 'udp' && parts[7] === 'host') {
        const addr = parts[4];
        const port = Number(parts[5]);
        if (addr && !addr.includes(':') && Number.isInteger(port) && port > 0 && port <= 65535) {
          const key = `${addr}:${port}`;
          if (!seen.has(key) && c.length < 4) {
            seen.add(key);
            c.push([addr, port]);
          }
        }
      }
    }
  }

  if (!u || !p || !fpHex) return null;
  const fpBytes = hexColonsToBytes(fpHex);
  if (fpBytes.length !== 32 || fpBytes.some((b) => Number.isNaN(b))) return null;

  // Prefer raw LAN IPv4 candidates first for fast offline pairing
  c.sort((a, b) => Number(a[0].endsWith('.local')) - Number(b[0].endsWith('.local')));

  return {
    u,
    p,
    f: bytesToBase64Url(fpBytes),
    c,
    ...(sp && sp !== 5000 ? { sp } : {}),
    ...(ms && ms !== 262144 ? { ms } : {}),
  };
}

function buildSdp(role: 'offer' | 'answer', mini: MiniSdp): string {
  const fpHex = bytesToHexColons(base64UrlToBytes(mini.f));
  const firstPort = mini.c[0]?.[1] || 9;
  const lines = [
    'v=0',
    'o=- 1 2 IN IP4 127.0.0.1',
    's=-',
    't=0 0',
    'a=group:BUNDLE 0',
    `m=application ${firstPort} UDP/DTLS/SCTP webrtc-datachannel`,
    'c=IN IP4 0.0.0.0',
    `a=ice-ufrag:${mini.u}`,
    `a=ice-pwd:${mini.p}`,
    'a=ice-options:trickle',
    `a=fingerprint:sha-256 ${fpHex}`,
    `a=setup:${role === 'offer' ? 'actpass' : 'active'}`,
    'a=mid:0',
    `a=sctp-port:${mini.sp ?? 5000}`,
    `a=max-message-size:${mini.ms ?? 262144}`,
  ];
  mini.c.forEach(([addr, port], idx) => {
    lines.push(
      `a=candidate:${idx + 1} 1 udp ${2122260223 - idx * 65536} ${addr} ${port} typ host generation 0`,
    );
  });
  return `${lines.join('\r\n')}\r\n`;
}

function packProfile(p: Profile): [string, number, number] {
  const ai = Math.max(0, AVATAR_IDS.indexOf(p.avatarId));
  const si = Math.max(0, SKIN_IDS.indexOf(p.skinId));
  return [p.name, ai, si];
}

function unpackProfile(v: unknown): Profile | null {
  if (isValidProfile(v)) return v;
  if (!Array.isArray(v) || v.length !== 3) return null;
  const [name, ai, si] = v;
  if (!text(name, 32) || !name.trim()) return null;
  const avatarId: AvatarId =
    typeof ai === 'number' && AVATAR_IDS[ai] ? AVATAR_IDS[ai] : AVATAR_IDS[0];
  const skinId: TankSkinId =
    typeof si === 'number' && SKIN_IDS[si] ? SKIN_IDS[si] : SKIN_IDS[0];
  return { name, avatarId, skinId };
}

function isValidMiniSdp(v: unknown): v is MiniSdp {
  if (!obj(v)) return false;
  if (!text(v.u, 64) || !text(v.p, 128) || !text(v.f, 64)) return false;
  if (!Array.isArray(v.c) || v.c.length > 8) return false;
  for (const item of v.c) {
    if (
      !Array.isArray(item) ||
      item.length !== 2 ||
      !text(item[0], 128) ||
      typeof item[1] !== 'number' ||
      !Number.isInteger(item[1]) ||
      item[1] <= 0 ||
      item[1] > 65535
    ) {
      return false;
    }
  }
  return true;
}

async function deflateBytes(input: Uint8Array): Promise<Uint8Array | null> {
  if (typeof CompressionStream === 'undefined') return null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const work = (async () => {
      const cs = new CompressionStream('deflate-raw');
      const readPromise = new Response(cs.readable).arrayBuffer();
      const writer = cs.writable.getWriter();
      await writer.write(input as BufferSource);
      await writer.close();
      return new Uint8Array(await readPromise);
    })();
    const timeout = new Promise<null>((resolve) => {
      timer = setTimeout(() => resolve(null), 200);
    });
    return await Promise.race([work, timeout]);
  } catch {
    return null;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function inflateBytes(input: Uint8Array): Promise<Uint8Array> {
  if (typeof DecompressionStream === 'undefined') {
    throw new Error('Trình duyệt không hỗ trợ giải nén mã.');
  }
  const ds = new DecompressionStream('deflate-raw');
  const readPromise = new Response(ds.readable).arrayBuffer();
  const writer = ds.writable.getWriter();
  await writer.write(input as BufferSource);
  await writer.close();
  return new Uint8Array(await readPromise);
}

export async function encodeOfflineSignal(
  payload: OfflineOfferPayload | OfflineAnswerPayload,
): Promise<string> {
  const mini = extractMiniSdp(payload.sdp);
  if (mini) {
    const wire =
      payload.kind === 'offer'
        ? [
            payload.hostId,
            payload.guestId,
            packProfile(payload.hostProfile),
            [payload.config.targetScore, Math.max(0, SCALES.indexOf(payload.config.mazeScale))],
            mini.u,
            mini.p,
            mini.f,
            mini.c,
          ]
        : [
            payload.guestId,
            packProfile(payload.guestProfile),
            mini.u,
            mini.p,
            mini.f,
            mini.c,
          ];
    const raw = new TextEncoder().encode(JSON.stringify(wire));
    const compressed = await deflateBytes(raw);
    const shortTag = payload.kind === 'offer' ? 'M1' : 'M2';
    if (compressed && compressed.length < raw.length) {
      return `${shortTag}Z${bytesToBase64Url(compressed)}`;
    }
    return `${shortTag}${bytesToBase64Url(raw)}`;
  }

  // Safe fallback for unusual browser SDPs
  const tag = payload.kind === 'offer' ? 'MT1' : 'MT2';
  const wire =
    payload.kind === 'offer'
      ? {
          h: payload.hostId,
          g: payload.guestId,
          p: payload.hostProfile,
          c: {
            t: payload.config.targetScore,
            m: payload.config.mazeScale,
            u: payload.config.powerUpsEnabled,
            f: payload.config.friendlyFire,
          },
          s: compactSdp(payload.sdp),
        }
      : {
          g: payload.guestId,
          p: payload.guestProfile,
          s: compactSdp(payload.sdp),
        };
  const raw = new TextEncoder().encode(JSON.stringify(wire));
  const compressed = await deflateBytes(raw);
  if (compressed && compressed.length < raw.length) {
    return `${tag}Z:${bytesToBase64Url(compressed)}`;
  }
  return `${tag}P:${bytesToBase64Url(raw)}`;
}

export async function decodeOfflineOffer(token: string): Promise<OfflineOfferPayload> {
  const clean = token.trim().replace(/\s+/g, '');

  // Compact M1 format
  if (clean.startsWith('M1')) {
    const isCompressed = clean.startsWith('M1Z');
    const body = clean.slice(isCompressed ? 3 : 2);
    if (!body || body.length > 8192) throw new Error('Mã mời không hợp lệ.');
    const rawBytes = isCompressed
      ? await inflateBytes(base64UrlToBytes(body))
      : base64UrlToBytes(body);
    const arr: unknown = JSON.parse(new TextDecoder().decode(rawBytes));
    if (!Array.isArray(arr) || arr.length !== 8) throw new Error('Mã mời bị lỗi.');
    const [hostId, guestId, rawProf, rawCfg, u, p, f, c] = arr;
    const hostProfile = unpackProfile(rawProf);
    if (
      !text(hostId, 64) ||
      !text(guestId, 64) ||
      !hostProfile ||
      !Array.isArray(rawCfg) ||
      rawCfg.length !== 2 ||
      typeof rawCfg[0] !== 'number' ||
      !VALID_SCORES.has(rawCfg[0]) ||
      typeof rawCfg[1] !== 'number' ||
      !SCALES[rawCfg[1]] ||
      !isValidMiniSdp({ u, p, f, c })
    ) {
      throw new Error('Nội dung mã mời không hợp lệ.');
    }
    return {
      kind: 'offer',
      hostId,
      guestId,
      hostProfile,
      config: {
        targetScore: rawCfg[0],
        mazeScale: SCALES[rawCfg[1]],
        gameMode: 'classic',
        powerUpsEnabled: true,
        friendlyFire: true,
      },
      sdp: buildSdp('offer', { u, p, f, c }),
    };
  }

  // Legacy MT1Z:/MT1P: format
  const isCompressed = clean.startsWith('MT1Z:');
  const isPlain = clean.startsWith('MT1P:');
  if (!isCompressed && !isPlain) {
    throw new Error('Mã mời phải bắt đầu bằng M1…');
  }
  const body = clean.slice(5);
  if (!body || body.length > 32768) {
    throw new Error('Mã mời không hợp lệ hoặc bị cắt thiếu.');
  }
  const rawBytes = isCompressed
    ? await inflateBytes(base64UrlToBytes(body))
    : base64UrlToBytes(body);
  const data: unknown = JSON.parse(new TextDecoder().decode(rawBytes));
  if (
    !obj(data) ||
    !text(data.h, 64) ||
    !text(data.g, 64) ||
    !isValidProfile(data.p) ||
    !obj(data.c) ||
    typeof data.c.t !== 'number' ||
    !VALID_SCORES.has(data.c.t) ||
    typeof data.c.m !== 'string' ||
    !VALID_SCALES.has(data.c.m as MatchConfig['mazeScale']) ||
    !text(data.s, 24576) ||
    !data.s.startsWith('v=0')
  ) {
    throw new Error('Nội dung mã mời không hợp lệ.');
  }
  return {
    kind: 'offer',
    hostId: data.h,
    guestId: data.g,
    hostProfile: data.p,
    config: {
      targetScore: data.c.t,
      mazeScale: data.c.m as MatchConfig['mazeScale'],
      gameMode: 'classic',
      powerUpsEnabled: Boolean(data.c.u ?? true),
      friendlyFire: Boolean(data.c.f ?? true),
    },
    sdp: data.s,
  };
}

export async function decodeOfflineAnswer(token: string): Promise<OfflineAnswerPayload> {
  const clean = token.trim().replace(/\s+/g, '');

  // Compact M2 format
  if (clean.startsWith('M2')) {
    const isCompressed = clean.startsWith('M2Z');
    const body = clean.slice(isCompressed ? 3 : 2);
    if (!body || body.length > 8192) throw new Error('Mã phản hồi không hợp lệ.');
    const rawBytes = isCompressed
      ? await inflateBytes(base64UrlToBytes(body))
      : base64UrlToBytes(body);
    const arr: unknown = JSON.parse(new TextDecoder().decode(rawBytes));
    if (!Array.isArray(arr) || arr.length !== 6) throw new Error('Mã phản hồi bị lỗi.');
    const [guestId, rawProf, u, p, f, c] = arr;
    const guestProfile = unpackProfile(rawProf);
    if (!text(guestId, 64) || !guestProfile || !isValidMiniSdp({ u, p, f, c })) {
      throw new Error('Nội dung mã phản hồi không hợp lệ.');
    }
    return {
      kind: 'answer',
      guestId,
      guestProfile,
      sdp: buildSdp('answer', { u, p, f, c }),
    };
  }

  // Legacy MT2Z:/MT2P: format
  const isCompressed = clean.startsWith('MT2Z:');
  const isPlain = clean.startsWith('MT2P:');
  if (!isCompressed && !isPlain) {
    throw new Error('Mã phản hồi phải bắt đầu bằng M2…');
  }
  const body = clean.slice(5);
  if (!body || body.length > 32768) {
    throw new Error('Mã phản hồi không hợp lệ hoặc bị cắt thiếu.');
  }
  const rawBytes = isCompressed
    ? await inflateBytes(base64UrlToBytes(body))
    : base64UrlToBytes(body);
  const data: unknown = JSON.parse(new TextDecoder().decode(rawBytes));
  if (
    !obj(data) ||
    !text(data.g, 64) ||
    !isValidProfile(data.p) ||
    !text(data.s, 24576) ||
    !data.s.startsWith('v=0')
  ) {
    throw new Error('Nội dung mã phản hồi không hợp lệ.');
  }
  return {
    kind: 'answer',
    guestId: data.g,
    guestProfile: data.p,
    sdp: data.s,
  };
}

function isLanIpv4Candidate(candidate: string): boolean {
  return /\s(10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(?:1[6-9]|2\d|3[01])\.\d+\.\d+)\s/.test(
    candidate,
  );
}

export function gatherLocalSdp(
  pc: RTCPeerConnection,
  maxWaitMs = 650,
  afterCandidateMs = 140,
): Promise<string> {
  return new Promise((resolve, reject) => {
    let done = false;
    let candidateTimer: ReturnType<typeof setTimeout> | undefined;
    let maxTimer: ReturnType<typeof setTimeout> | undefined;

    const cleanup = () => {
      if (candidateTimer) clearTimeout(candidateTimer);
      if (maxTimer) clearTimeout(maxTimer);
      pc.removeEventListener('icegatheringstatechange', onState);
      pc.removeEventListener('icecandidate', onCandidate);
    };

    const finish = () => {
      if (done) return;
      done = true;
      cleanup();
      const sdp = pc.localDescription?.sdp;
      if (!sdp) reject(new Error('Không thể tạo địa chỉ kết nối WebRTC nội bộ.'));
      else resolve(sdp);
    };

    const onState = () => {
      if (pc.iceGatheringState === 'complete') finish();
    };

    const onCandidate = (ev: RTCPeerConnectionIceEvent) => {
      if (!ev.candidate) {
        finish();
        return;
      }
      if (isLanIpv4Candidate(ev.candidate.candidate)) {
        if (candidateTimer) clearTimeout(candidateTimer);
        candidateTimer = setTimeout(finish, 50);
      } else if (!candidateTimer) {
        candidateTimer = setTimeout(finish, afterCandidateMs);
      }
    };

    if (pc.iceGatheringState === 'complete') {
      finish();
      return;
    }

    pc.addEventListener('icegatheringstatechange', onState);
    pc.addEventListener('icecandidate', onCandidate);
    maxTimer = setTimeout(finish, maxWaitMs);
  });
}
