import type { MatchConfig } from '../shared/gameTypes.ts';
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

const VALID_SCALES = new Set<MatchConfig['mazeScale']>(['compact', 'standard', 'large']);
const VALID_SCORES = new Set<number>([3, 5, 10, 15]);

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
    throw new Error('Trình duyệt không hỗ trợ giải nén mã P2P offline.');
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
  const isCompressed = clean.startsWith('MT1Z:');
  const isPlain = clean.startsWith('MT1P:');
  if (!isCompressed && !isPlain) {
    throw new Error('Mã mời không đúng định dạng (phải bắt đầu bằng MT1...).');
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
    throw new Error('Nội dung mã mời P2P bị lỗi hoặc không tương thích.');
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
  const isCompressed = clean.startsWith('MT2Z:');
  const isPlain = clean.startsWith('MT2P:');
  if (!isCompressed && !isPlain) {
    throw new Error('Mã phản hồi không đúng định dạng (phải bắt đầu bằng MT2...).');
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
    throw new Error('Nội dung mã phản hồi P2P bị lỗi hoặc không tương thích.');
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
