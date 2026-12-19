import {
  AVATAR_LIST,
  TANK_SKINS,
  type AvatarId,
  type TankSkinId,
  type ClientInputState,
  type GameWorldState,
  type GameEvent,
} from '../shared/gameTypes.ts';
export const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const normalize = (s: string) =>
  s
    .toUpperCase()
    .replace(/^TK[- ]/, '')
    .replace(/[^A-HJ-NP-Z2-9]/g, '')
    .slice(0, 6);
export const codeOK = (s: unknown): s is string =>
  typeof s === 'string' && s.length === 6 && normalize(s) === s;
export const capacity = 10;
export type Profile = { name: string; avatarId: AvatarId; skinId: TankSkinId };
export type Member = Profile & { id: string; status: 'pending' | 'accepted' | 'ready' };
export type Signal =
  { type: 'offer' | 'answer'; sdp: string } | { type: 'ice'; candidate: string; sdpMid: string };
export type Request =
  | { type: 'create'; profile: Profile }
  | { type: 'join'; code: string; profile: Profile }
  | { type: 'accept' | 'remove'; token: string; id: string }
  | { type: 'lock'; token: string }
  | { type: 'signal'; id: string; data: Signal }
  | { type: 'ready' | 'beat' };
export type Notice =
  | { type: 'room'; id: string; code: string; token?: string }
  | { type: 'list'; members: Member[] }
  | { type: 'signal'; id: string; data: Signal }
  | { type: 'locked' | 'beat' }
  | { type: 'error'; reason: string };
export const version = 1;
export function encode(msg: Request | Notice) {
  return JSON.stringify({ ...msg, v: version });
}
export const obj = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === 'object' && !Array.isArray(v);
export const text = (v: unknown, n = 64): v is string =>
  typeof v === 'string' && v.length > 0 && v.length <= n;
export const natural = (v: unknown): v is number =>
  typeof v === 'number' && Number.isSafeInteger(v) && v >= 0;
export function profile(p: unknown): p is Profile {
  return (
    obj(p) &&
    text(p.name, 32) &&
    !!p.name.trim() &&
    AVATAR_LIST.some((a) => a.id === p.avatarId) &&
    TANK_SKINS.some((s) => s.id === p.skinId) &&
    Object.keys(p).length === 3
  );
}
function signal(d: unknown): d is Signal {
  return (
    obj(d) &&
    (d.type === 'ice'
      ? text(d.candidate, 2048) &&
        d.candidate.startsWith('candidate:') &&
        text(d.sdpMid, 32) &&
        Object.keys(d).length === 3
      : (d.type === 'offer' || d.type === 'answer') &&
        text(d.sdp, 24576) &&
        d.sdp.startsWith('v=0') &&
        Object.keys(d).length === 2)
  );
}
export function request(v: unknown): v is Request {
  if (!obj(v) || v.v !== version) return false;
  switch (v.type) {
    case 'create':
      return profile(v.profile);
    case 'join':
      return profile(v.profile) && codeOK(v.code);
    case 'accept':
    case 'remove':
      return text(v.token) && text(v.id);
    case 'lock':
      return text(v.token);
    case 'ready':
    case 'beat':
      return true;
    case 'signal':
      return text(v.id) && signal(v.data);
    default:
      return false;
  }
}
export function notice(v: unknown): v is Notice {
  if (!obj(v) || v.v !== version) return false;
  switch (v.type) {
    case 'room':
      return text(v.id) && codeOK(v.code) && (v.token === undefined || text(v.token));
    case 'error':
      return text(v.reason, 256);
    case 'list':
      return (
        Array.isArray(v.members) &&
        v.members.length <= capacity &&
        v.members.length > 0 &&
        v.members.every(
          (m) =>
            obj(m) &&
            text(m.id) &&
            typeof m.status === 'string' &&
            ['pending', 'accepted', 'ready'].includes(m.status) &&
            profile({ name: m.name, avatarId: m.avatarId, skinId: m.skinId }),
        )
      );
    case 'locked':
    case 'beat':
      return true;
    case 'signal':
      return text(v.id) && signal(v.data);
    default:
      return false;
  }
}
export interface P2PInputMessage {
  type: 'input';
  seq: number;
  input: ClientInputState;
}
export type Frame = {
  type: 'map' | 'snapshot' | 'end';
  tick: number;
  time: number;
  ack: Record<string, number>;
  world: Omit<GameWorldState, 'maze'> & { maze?: GameWorldState['maze'] };
};
export type Packet =
  | P2PInputMessage
  | Frame
  | { type: 'fire'; seq: number; down: boolean }
  | { type: 'events'; tick: number; events: GameEvent[] }
  | { type: 'ping' | 'pong'; time: number }
  | { type: 'players'; members: Member[] };
export function inputOK(i: unknown): i is ClientInputState {
  return (
    obj(i) &&
    ['up', 'down', 'left', 'right', 'fire'].every((k) => typeof i[k] === 'boolean') &&
    Object.keys(i).every(
      (k) =>
        ['up', 'down', 'left', 'right', 'fire'].includes(k) ||
        (['joyX', 'joyY'].includes(k) && typeof i[k] === 'number' && Math.abs(i[k]) <= 1),
    )
  );
}
