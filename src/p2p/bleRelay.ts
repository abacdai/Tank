import type { MatchConfig } from '../shared/gameTypes.ts';

export const BLE_SERVICE_UUID = '7b4d0001-9c2a-4f10-b3d8-2a7e5c1f0901';
export const BLE_RX_CHAR_UUID = '7b4d0002-9c2a-4f10-b3d8-2a7e5c1f0901'; // Phone -> ESP32 (Write)
export const BLE_TX_CHAR_UUID = '7b4d0003-9c2a-4f10-b3d8-2a7e5c1f0901'; // ESP32 -> Phone (Notify)

const HEADER_BYTES = 4; // [senderHash, msgId, seq, total]
const DEFAULT_CHUNK_PAYLOAD = 100;
const FALLBACK_CHUNK_PAYLOAD = 16; // Fits default BLE MTU 23 (4 + 16 = 20 bytes)
const REASSEMBLY_TTL_MS = 12000;
const ROOM_TTL_MS = 6500;

export interface BleRoomAdvertisement {
  roomId: string;
  hostName: string;
  memberCount: number;
  maxPlayers: number;
  targetScore: number;
  mazeScale: MatchConfig['mazeScale'];
  open: boolean;
  lastSeen: number;
}

export type BleSignalMessage =
  | {
      type: 'room';
      roomId: string;
      hostName: string;
      memberCount: number;
      maxPlayers: number;
      targetScore: number;
      mazeScale: MatchConfig['mazeScale'];
      open: boolean;
    }
  | { type: 'close'; roomId: string }
  | { type: 'join'; roomId: string; guestId: string; guestName: string }
  | { type: 'offer'; roomId: string; guestId: string; token: string }
  | { type: 'answer'; roomId: string; guestId: string; token: string };

// Minimal Web Bluetooth interfaces so we don't require @types/web-bluetooth
interface BleCharacteristicLike {
  addEventListener(type: 'characteristicvaluechanged', listener: (ev: Event) => void): void;
  removeEventListener(type: 'characteristicvaluechanged', listener: (ev: Event) => void): void;
  startNotifications(): Promise<BleCharacteristicLike>;
  writeValueWithResponse?(value: BufferSource): Promise<void>;
  writeValue?(value: BufferSource): Promise<void>;
  value?: DataView;
}

interface BleServiceLike {
  getCharacteristic(uuid: string): Promise<BleCharacteristicLike>;
}

interface BleGattServerLike {
  connected: boolean;
  connect(): Promise<BleGattServerLike>;
  disconnect(): void;
  getPrimaryService(uuid: string): Promise<BleServiceLike>;
}

interface BleDeviceLike {
  name?: string;
  gatt?: BleGattServerLike;
  addEventListener(type: 'gattserverdisconnected', listener: () => void): void;
  removeEventListener(type: 'gattserverdisconnected', listener: () => void): void;
}

interface NavigatorWithBluetooth {
  bluetooth?: {
    requestDevice(options: {
      filters: Array<{ services: string[] }>;
      optionalServices?: string[];
    }): Promise<BleDeviceLike>;
  };
}

export function isWebBluetoothSupported(): boolean {
  return (
    typeof navigator !== 'undefined' &&
    typeof (navigator as NavigatorWithBluetooth).bluetooth?.requestDevice === 'function'
  );
}

function sanitizeField(s: string, maxLen = 24): string {
  return s.replace(/\|/g, ' ').replace(/[\r\n]/g, ' ').trim().slice(0, maxLen) || 'Người chơi';
}

export function serializeBleMessage(msg: BleSignalMessage): string {
  switch (msg.type) {
    case 'room':
      return [
        'R',
        msg.roomId,
        sanitizeField(msg.hostName, 20),
        msg.memberCount,
        msg.maxPlayers,
        msg.targetScore,
        msg.mazeScale,
        msg.open ? '1' : '0',
      ].join('|');
    case 'close':
      return `X|${msg.roomId}`;
    case 'join':
      return `J|${msg.roomId}|${msg.guestId}|${sanitizeField(msg.guestName, 20)}`;
    case 'offer':
      return `O|${msg.roomId}|${msg.guestId}|${msg.token}`;
    case 'answer':
      return `A|${msg.roomId}|${msg.guestId}|${msg.token}`;
  }
}

export function parseBleMessage(raw: string): BleSignalMessage | null {
  const parts = raw.split('|');
  const tag = parts[0];
  if (tag === 'R' && parts.length === 8) {
    const [, roomId, hostName, countStr, maxStr, scoreStr, scale, openStr] = parts;
    const memberCount = Number(countStr);
    const maxPlayers = Number(maxStr);
    const targetScore = Number(scoreStr);
    if (
      !roomId ||
      !Number.isInteger(memberCount) ||
      !Number.isInteger(maxPlayers) ||
      !Number.isInteger(targetScore) ||
      (scale !== 'compact' && scale !== 'standard' && scale !== 'large')
    ) {
      return null;
    }
    return {
      type: 'room',
      roomId,
      hostName: hostName || 'Chủ phòng',
      memberCount,
      maxPlayers,
      targetScore,
      mazeScale: scale,
      open: openStr === '1',
    };
  }
  if (tag === 'X' && parts.length === 2 && parts[1]) {
    return { type: 'close', roomId: parts[1] };
  }
  if (tag === 'J' && parts.length === 4 && parts[1] && parts[2]) {
    return {
      type: 'join',
      roomId: parts[1],
      guestId: parts[2],
      guestName: parts[3] || 'Người chơi',
    };
  }
  if (tag === 'O' && parts.length === 4 && parts[1] && parts[2] && parts[3]) {
    return {
      type: 'offer',
      roomId: parts[1],
      guestId: parts[2],
      token: parts[3],
    };
  }
  if (tag === 'A' && parts.length === 4 && parts[1] && parts[2] && parts[3]) {
    return {
      type: 'answer',
      roomId: parts[1],
      guestId: parts[2],
      token: parts[3],
    };
  }
  return null;
}

export function packBleFrames(
  senderByte: number,
  msgId: number,
  payload: Uint8Array,
  chunkPayloadSize = DEFAULT_CHUNK_PAYLOAD,
): Uint8Array[] {
  const safeSize = Math.max(8, Math.min(200, chunkPayloadSize));
  const total = Math.max(1, Math.ceil(payload.length / safeSize));
  if (total > 255) {
    throw new Error('Gói tin Bluetooth quá lớn.');
  }
  const frames: Uint8Array[] = [];
  for (let seq = 0; seq < total; seq += 1) {
    const start = seq * safeSize;
    const slice = payload.subarray(start, start + safeSize);
    const frame = new Uint8Array(HEADER_BYTES + slice.length);
    frame[0] = senderByte & 0xff;
    frame[1] = msgId & 0xff;
    frame[2] = seq & 0xff;
    frame[3] = total & 0xff;
    frame.set(slice, HEADER_BYTES);
    frames.push(frame);
  }
  return frames;
}

interface PendingAssembly {
  total: number;
  parts: Array<Uint8Array | undefined>;
  received: number;
  updatedAt: number;
}

export class BleFrameReassembler {
  private buffers = new Map<string, PendingAssembly>();
  constructor(private readonly selfSenderByte: number) {}

  push(frame: Uint8Array, now = Date.now()): Uint8Array | null {
    if (frame.length < HEADER_BYTES) return null;
    const sender = frame[0];
    const msgId = frame[1];
    const seq = frame[2];
    const total = frame[3];
    if (sender === (this.selfSenderByte & 0xff)) return null;
    if (total === 0 || seq >= total) return null;

    // Garbage-collect stale assemblies
    for (const [k, entry] of this.buffers) {
      if (now - entry.updatedAt > REASSEMBLY_TTL_MS) this.buffers.delete(k);
    }

    const key = `${sender}:${msgId}`;
    let entry = this.buffers.get(key);
    if (!entry || entry.total !== total) {
      entry = {
        total,
        parts: new Array<Uint8Array | undefined>(total),
        received: 0,
        updatedAt: now,
      };
      this.buffers.set(key, entry);
    }
    if (!entry.parts[seq]) {
      entry.parts[seq] = frame.slice(HEADER_BYTES);
      entry.received += 1;
    }
    entry.updatedAt = now;

    if (entry.received < entry.total) return null;
    this.buffers.delete(key);

    let len = 0;
    for (const p of entry.parts) len += p ? p.length : 0;
    const out = new Uint8Array(len);
    let offset = 0;
    for (const p of entry.parts) {
      if (p) {
        out.set(p, offset);
        offset += p.length;
      }
    }
    return out;
  }

  clear() {
    this.buffers.clear();
  }
}

export type BleRelayListener = (msg: BleSignalMessage) => void;
export type BleStateListener = () => void;

export class BleRelay {
  connected = false;
  connecting = false;
  deviceName = '';
  error = '';
  rooms: BleRoomAdvertisement[] = [];

  private device?: BleDeviceLike;
  private rxChar?: BleCharacteristicLike;
  private txChar?: BleCharacteristicLike;
  private senderByte = Math.floor(Math.random() * 255) + 1;
  private nextMsgId = 1;
  private chunkPayload = DEFAULT_CHUNK_PAYLOAD;
  private reassembler = new BleFrameReassembler(this.senderByte);
  private writeQueue: Promise<void> = Promise.resolve();
  private msgListeners = new Set<BleRelayListener>();
  private stateListeners = new Set<BleStateListener>();
  private pruneTimer?: ReturnType<typeof setInterval>;

  onMessage(cb: BleRelayListener): () => void {
    this.msgListeners.add(cb);
    return () => {
      this.msgListeners.delete(cb);
    };
  }

  onStateChange(cb: BleStateListener): () => void {
    this.stateListeners.add(cb);
    return () => {
      this.stateListeners.delete(cb);
    };
  }

  private emitState() {
    for (const cb of this.stateListeners) cb();
  }

  private onDisconnect = () => {
    this.connected = false;
    this.connecting = false;
    this.rxChar = undefined;
    this.txChar = undefined;
    this.rooms = [];
    this.reassembler.clear();
    if (this.pruneTimer) {
      clearInterval(this.pruneTimer);
      this.pruneTimer = undefined;
    }
    this.emitState();
  };

  private onNotify = (ev: Event) => {
    const target = ev.target as BleCharacteristicLike | null;
    const view = target?.value;
    if (!view) return;
    const bytes = new Uint8Array(view.buffer, view.byteOffset, view.byteLength);
    const assembled = this.reassembler.push(bytes);
    if (!assembled) return;
    let raw = '';
    try {
      raw = new TextDecoder().decode(assembled);
    } catch {
      return;
    }
    const msg = parseBleMessage(raw);
    if (!msg) return;

    if (msg.type === 'room') {
      const now = Date.now();
      const idx = this.rooms.findIndex((r) => r.roomId === msg.roomId);
      const next: BleRoomAdvertisement = {
        roomId: msg.roomId,
        hostName: msg.hostName,
        memberCount: msg.memberCount,
        maxPlayers: msg.maxPlayers,
        targetScore: msg.targetScore,
        mazeScale: msg.mazeScale,
        open: msg.open,
        lastSeen: now,
      };
      if (idx >= 0) this.rooms[idx] = next;
      else this.rooms = [...this.rooms, next];
      this.emitState();
    } else if (msg.type === 'close') {
      const before = this.rooms.length;
      this.rooms = this.rooms.filter((r) => r.roomId !== msg.roomId);
      if (this.rooms.length !== before) this.emitState();
    }

    for (const cb of this.msgListeners) cb(msg);
  };

  async connect(): Promise<void> {
    if (this.connected || this.connecting) return;
    const bt = (navigator as NavigatorWithBluetooth).bluetooth;
    if (!bt) {
      this.error = 'Bluetooth web chỉ hỗ trợ trên Android Chrome / Brave.';
      this.emitState();
      throw new Error(this.error);
    }
    this.error = '';
    this.connecting = true;
    this.emitState();
    try {
      const device = await bt.requestDevice({
        filters: [{ services: [BLE_SERVICE_UUID] }],
        optionalServices: [BLE_SERVICE_UUID],
      });
      this.device = device;
      this.deviceName = device.name || 'ESP32';
      device.addEventListener('gattserverdisconnected', this.onDisconnect);

      const server = await device.gatt?.connect();
      if (!server) throw new Error('Không kết nối được GATT của ESP32.');
      const service = await server.getPrimaryService(BLE_SERVICE_UUID);
      const rxChar = await service.getCharacteristic(BLE_RX_CHAR_UUID);
      const txChar = await service.getCharacteristic(BLE_TX_CHAR_UUID);

      txChar.addEventListener('characteristicvaluechanged', this.onNotify);
      await txChar.startNotifications();

      this.rxChar = rxChar;
      this.txChar = txChar;
      this.connected = true;
      this.connecting = false;
      this.chunkPayload = DEFAULT_CHUNK_PAYLOAD;
      this.reassembler.clear();

      if (this.pruneTimer) clearInterval(this.pruneTimer);
      this.pruneTimer = setInterval(() => {
        const now = Date.now();
        const filtered = this.rooms.filter((r) => now - r.lastSeen <= ROOM_TTL_MS);
        if (filtered.length !== this.rooms.length) {
          this.rooms = filtered;
          this.emitState();
        }
      }, 2000);

      this.emitState();
    } catch (err) {
      this.connecting = false;
      const msg = err instanceof Error ? err.message : '';
      // Ignore user cancel silently
      if (!msg.toLowerCase().includes('cancel')) {
        this.error = msg || 'Không kết nối được ESP32 Bluetooth.';
      }
      this.emitState();
      throw err;
    }
  }

  disconnect() {
    if (this.pruneTimer) {
      clearInterval(this.pruneTimer);
      this.pruneTimer = undefined;
    }
    if (this.txChar) {
      this.txChar.removeEventListener('characteristicvaluechanged', this.onNotify);
    }
    if (this.device) {
      this.device.removeEventListener('gattserverdisconnected', this.onDisconnect);
      try {
        this.device.gatt?.disconnect();
      } catch {
        // Ignore disconnect errors
      }
    }
    this.device = undefined;
    this.rxChar = undefined;
    this.txChar = undefined;
    this.connected = false;
    this.connecting = false;
    this.rooms = [];
    this.reassembler.clear();
    this.emitState();
  }

  private async writeFrame(char: BleCharacteristicLike, frame: Uint8Array): Promise<void> {
    const buf = frame.buffer.slice(frame.byteOffset, frame.byteOffset + frame.byteLength) as ArrayBuffer;
    if (typeof char.writeValueWithResponse === 'function') {
      await char.writeValueWithResponse(buf);
    } else if (typeof char.writeValue === 'function') {
      await char.writeValue(buf);
    } else {
      throw new Error('Đặc tính Bluetooth không hỗ trợ ghi.');
    }
  }

  send(msg: BleSignalMessage): Promise<void> {
    if (!this.connected || !this.rxChar) return Promise.resolve();
    const raw = serializeBleMessage(msg);
    const payload = new TextEncoder().encode(raw);
    const msgId = this.nextMsgId;
    this.nextMsgId = (this.nextMsgId % 255) + 1;

    this.writeQueue = this.writeQueue.then(async () => {
      const char = this.rxChar;
      if (!this.connected || !char) return;
      try {
        const frames = packBleFrames(this.senderByte, msgId, payload, this.chunkPayload);
        for (const frame of frames) {
          await this.writeFrame(char, frame);
        }
      } catch {
        // Fallback to guaranteed MTU-23 packet size on first failure
        if (this.chunkPayload > FALLBACK_CHUNK_PAYLOAD && this.connected && this.rxChar) {
          this.chunkPayload = FALLBACK_CHUNK_PAYLOAD;
          try {
            const retryMsgId = this.nextMsgId;
            this.nextMsgId = (this.nextMsgId % 255) + 1;
            const frames = packBleFrames(
              this.senderByte,
              retryMsgId,
              payload,
              FALLBACK_CHUNK_PAYLOAD,
            );
            for (const frame of frames) {
              await this.writeFrame(this.rxChar, frame);
            }
          } catch {
            // Connection dropped or rejected; disconnect event handles cleanup
          }
        }
      }
    });
    return this.writeQueue;
  }
}

export const sharedBleRelay = new BleRelay();
