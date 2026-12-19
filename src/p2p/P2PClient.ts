import { HostSimulation } from './HostSimulation.ts';
import { Peer } from './Peer.ts';
import { decode, eventsOK } from './frames.ts';
import {
  capacity,
  encode,
  notice,
  natural,
  version,
  type Request,
  type Member,
  type Profile,
  type Packet,
  type Frame,
} from './protocol.ts';
import {
  decodeOfflineAnswer,
  decodeOfflineOffer,
  encodeOfflineSignal,
  gatherLocalSdp,
} from './offlineSignal.ts';
import type { BleRelay, BleRoomAdvertisement } from './bleRelay.ts';
import type { ClientInputState, GameWorldState, GameEvent, MatchConfig } from '../shared/gameTypes.ts';
export type Phase =
  | 'DISCONNECTED'
  | 'CONNECTING'
  | 'IN_LOBBY'
  | 'WAITING'
  | 'NEGOTIATING'
  | 'CONNECTED'
  | 'STARTING'
  | 'PLAYING'
  | 'RECONNECTING'
  | 'ENDED'
  | 'ERROR';
export const idle = { up: false, down: false, left: false, right: false, fire: false };
type Hooks = {
  refresh: () => void;
  exit: (reason: string) => void;
  render: (w: GameWorldState, frame: Frame) => void;
  events: (events: GameEvent[]) => void;
  sequence: (n: number) => void;
};
export class P2PClient {
  phase: Phase = 'DISCONNECTED';
  id = '';
  code = '';
  members: Member[] = [];
  peers = new Map<string, Peer>();
  warning = '';
  tick = 0;
  gaps = 0;
  rates = '';
  private token = '';
  private ws?: WebSocket;
  private sim?: HostSimulation;
  private world?: GameWorldState;
  private last = performance.now();
  private timer?: ReturnType<typeof setInterval>;
  private beat = 0;
  private seq = 0;
  private action = 0;
  private input: ClientInputState = idle;
  private frames = 0;
  private previousInputs = 0;
  private lastEvent = -1;
  offline = false;
  bleMode = false;
  bleRoomId = '';
  pendingOfferToken = '';
  answerToken = '';
  preparingSignal = false;
  private hostProfile?: Profile;
  private pendingGuestId = '';
  private pendingPeer?: Peer;
  private bleRelay?: BleRelay;
  private bleUnsub?: () => void;
  private bleBeaconTimer?: ReturnType<typeof setInterval>;
  private bleJoinTimer?: ReturnType<typeof setTimeout>;
  private blePendingPeers = new Map<string, Peer>();
  private bleHandlingOffer = false;
  private closed = false;
  private deadline = 0;
  constructor(
    private hooks: Hooks,
    public config: MatchConfig,
  ) {}
  get host() {
    return !!this.token;
  }
  get connected() {
    return Array.from(this.peers.values()).filter((p) => p.open).length;
  }
  get blePending() {
    return this.blePendingPeers.size;
  }
  get state(): Phase {
    return Array.from(this.peers.values()).some((p) => p.recovering) ? 'RECONNECTING' : this.phase;
  }
  get canStart() {
    return (
      this.host &&
      this.phase === 'CONNECTED' &&
      this.connected === this.members.length - 1 &&
      this.connected > 0 &&
      this.members.every((m) => m.status === 'ready')
    );
  }
  get stats() {
    return {
      tick: this.tick,
      rate: this.rates,
      gaps: this.sim?.gaps ?? this.gaps,
      frameMs: this.sim?.frameMs.toFixed(1),
      players: this.members.filter((m) => m.status === 'ready').length,
      links: Array.from(this.peers.values(), (p) => ({
        ice: p.pc.iceConnectionState,
        state: p.pc.connectionState,
        buffer: p.buffered,
        drops: p.drops,
        rtt: p.rtt,
      })),
    };
  }
  private send(msg: Request) {
    if (this.offline) return;
    if (this.ws?.readyState === 1 && this.ws.bufferedAmount < 131072) this.ws.send(encode(msg));
    else this.close('Mất kết nối máy chủ LAN.');
  }
  private startLoop() {
    clearInterval(this.timer);
    this.timer = setInterval(() => {
      if (this.closed) return;
      const now = performance.now();
      if (!this.offline && (now - this.last > 11000 || (this.deadline && now > this.deadline)))
        return this.close('Máy chủ hoặc chủ phòng không phản hồi.');
      if (this.phase === 'PLAYING') this.transmit();
      if (++this.beat % 20 === 0) {
        if (!this.offline && this.ws?.readyState === 1) this.send({ type: 'beat' });
        const count = this.sim?.inputs ?? this.seq;
        this.rates = `${this.frames} snapshots/s · ${count - this.previousInputs} inputs/s`;
        this.previousInputs = count;
        this.frames = 0;
        this.hooks.refresh();
      }
    }, 50);
  }
  private makeOfflineId(prefix: string) {
    return `${prefix}${Math.random().toString(36).slice(2, 6)}`;
  }
  private createOfflinePeer(id: string, isHost: boolean): Peer {
    const peer = new Peer(
      id,
      this.id,
      isHost,
      () => {},
      (m, fast) => this.receive(id, m, fast),
      () => {
        const member = this.members.find((m) => m.id === (isHost ? id : this.id));
        if (member) member.status = 'ready';
        if (isHost) {
          this.broadcast({ type: 'players', members: this.members });
        }
        this.status();
      },
      (why) => {
        if (this.pendingPeer === peer) {
          this.pendingPeer = undefined;
          this.pendingOfferToken = '';
          this.pendingGuestId = '';
          this.warning = 'Mã mời đã hết hạn hoặc không kết nối được. Hãy tạo mã mới.';
          this.hooks.refresh();
          return;
        }
        if (this.blePendingPeers.get(id) === peer) {
          this.blePendingPeers.delete(id);
          this.hooks.refresh();
          return;
        }
        const reason = `${why} · Đảm bảo 2 máy chung mạng Wi-Fi/Hotspot.`;
        if (!this.host) return this.close('Mất kết nối chủ phòng. ' + reason);
        this.warning = reason;
        this.sim?.remove(id);
        this.peers.delete(id);
        this.members = this.members.filter((m) => m.id !== id);
        if (this.sim && this.members.length === 1 && this.phase !== 'ENDED') {
          return this.close('Người chơi cuối cùng đã rời phòng.');
        }
        this.broadcast({ type: 'players', members: this.members });
        this.status();
      },
      180000,
    );
    return peer;
  }
  async startOfflineHost(profile: Profile) {
    if (this.phase !== 'DISCONNECTED' || this.closed) return;
    if (!window.RTCPeerConnection) return this.close('Trình duyệt không hỗ trợ WebRTC.');
    this.offline = true;
    this.id = this.makeOfflineId('h');
    this.token = 'offline';
    this.code = 'OFFLINE';
    this.hostProfile = profile;
    this.members = [{ ...profile, id: this.id, status: 'ready' }];
    this.phase = 'IN_LOBBY';
    this.startLoop();
    this.hooks.refresh();
    await this.createOfflineInvite();
  }
  private publishBleRoom(open: boolean) {
    if (!this.bleRelay || !this.bleMode || !this.host || !this.hostProfile || !this.bleRoomId) return;
    void this.bleRelay.send({
      type: 'room',
      roomId: this.bleRoomId,
      hostName: this.hostProfile.name,
      memberCount: this.members.length,
      maxPlayers: capacity,
      targetScore: this.config.targetScore,
      mazeScale: this.config.mazeScale,
      open: open && this.members.length < capacity,
    });
  }
  private stopBleSignaling(sendClose: boolean) {
    if (this.bleBeaconTimer) {
      clearInterval(this.bleBeaconTimer);
      this.bleBeaconTimer = undefined;
    }
    if (this.bleJoinTimer) {
      clearTimeout(this.bleJoinTimer);
      this.bleJoinTimer = undefined;
    }
    if (this.bleUnsub) {
      this.bleUnsub();
      this.bleUnsub = undefined;
    }
    for (const p of this.blePendingPeers.values()) p.close();
    this.blePendingPeers.clear();
    if (sendClose && this.bleRelay && this.host && this.bleRoomId) {
      void this.bleRelay.send({ type: 'close', roomId: this.bleRoomId });
    }
  }
  startBleHost(profile: Profile, relay: BleRelay) {
    if (this.phase !== 'DISCONNECTED' || this.closed) return;
    if (!window.RTCPeerConnection) return this.close('Trình duyệt không hỗ trợ WebRTC.');
    if (!relay.connected) return this.close('Chưa kết nối Bluetooth ESP32.');
    this.offline = true;
    this.bleMode = true;
    this.bleRelay = relay;
    this.bleRoomId = this.makeOfflineId('r');
    this.id = this.makeOfflineId('h');
    this.token = 'offline';
    this.code = 'BLE';
    this.hostProfile = profile;
    this.members = [{ ...profile, id: this.id, status: 'ready' }];
    this.phase = 'IN_LOBBY';
    this.startLoop();

    this.bleUnsub = relay.onMessage((msg) => {
      if (this.closed || !this.host || msg.roomId !== this.bleRoomId) return;
      if (msg.type === 'join') {
        void this.handleBleJoinRequest(msg.guestId);
      } else if (msg.type === 'answer') {
        void this.acceptBleAnswer(msg.guestId, msg.token);
      }
    });

    this.publishBleRoom(true);
    this.bleBeaconTimer = setInterval(() => {
      if (this.closed || !this.host) return;
      const open = ['IN_LOBBY', 'WAITING', 'NEGOTIATING', 'CONNECTED'].includes(this.phase);
      if (open) this.publishBleRoom(true);
    }, 1500);
    this.hooks.refresh();
  }
  private async handleBleJoinRequest(guestId: string) {
    if (this.closed || !this.host || !this.hostProfile || !this.bleRelay) return;
    if (!['IN_LOBBY', 'WAITING', 'NEGOTIATING', 'CONNECTED'].includes(this.phase)) return;
    if (this.members.some((m) => m.id === guestId)) return;
    if (this.members.length + this.blePendingPeers.size >= capacity) return;

    this.blePendingPeers.get(guestId)?.close();
    const peer = this.createOfflinePeer(guestId, true);
    peer.resetTimeout(30000);
    this.blePendingPeers.set(guestId, peer);
    this.warning = '';
    this.hooks.refresh();

    try {
      const sdp = await gatherLocalSdp(peer.pc);
      if (this.closed || this.blePendingPeers.get(guestId) !== peer) {
        peer.close();
        return;
      }
      const token = await encodeOfflineSignal({
        kind: 'offer',
        hostId: this.id,
        guestId,
        hostProfile: this.hostProfile,
        config: this.config,
        sdp,
      });
      await this.bleRelay.send({
        type: 'offer',
        roomId: this.bleRoomId,
        guestId,
        token,
      });
    } catch {
      peer.close();
      if (this.blePendingPeers.get(guestId) === peer) {
        this.blePendingPeers.delete(guestId);
      }
      this.hooks.refresh();
    }
  }
  private async acceptBleAnswer(guestId: string, token: string) {
    if (this.closed || !this.host) return;
    const peer = this.blePendingPeers.get(guestId);
    if (!peer) return;
    try {
      const answer = await decodeOfflineAnswer(token);
      if (answer.guestId !== guestId) return;
      this.blePendingPeers.delete(guestId);
      peer.resetTimeout(25000);
      this.peers.set(answer.guestId, peer);
      this.members = [
        ...this.members.filter((m) => m.id !== answer.guestId),
        { ...answer.guestProfile, id: answer.guestId, status: 'accepted' },
      ];
      this.status();
      await peer.apply({ type: 'answer', sdp: answer.sdp });
      this.publishBleRoom(true);
      this.hooks.refresh();
    } catch {
      peer.close();
      this.blePendingPeers.delete(guestId);
      this.hooks.refresh();
    }
  }
  joinBleRoom(profile: Profile, room: BleRoomAdvertisement, relay: BleRelay) {
    if (this.phase !== 'DISCONNECTED' || this.closed) return;
    if (!window.RTCPeerConnection) return this.close('Trình duyệt không hỗ trợ WebRTC.');
    if (!relay.connected) return this.close('Chưa kết nối Bluetooth ESP32.');
    this.offline = true;
    this.bleMode = true;
    this.bleRelay = relay;
    this.bleRoomId = room.roomId;
    this.id = this.makeOfflineId('g');
    this.token = '';
    this.code = 'BLE';
    this.config = {
      ...this.config,
      targetScore: room.targetScore,
      mazeScale: room.mazeScale,
    };
    this.members = [{ ...profile, id: this.id, status: 'accepted' }];
    this.phase = 'NEGOTIATING';
    this.preparingSignal = true;
    this.startLoop();

    this.bleJoinTimer = setTimeout(() => {
      if (!this.closed && this.phase === 'NEGOTIATING') {
        this.close('Chủ phòng không phản hồi qua Bluetooth. Thử vào lại nhé.');
      }
    }, 15000);

    this.bleUnsub = relay.onMessage((msg) => {
      if (this.closed || msg.roomId !== this.bleRoomId) return;
      if (msg.type === 'close' && this.phase === 'NEGOTIATING') {
        this.close('Chủ phòng đã đóng hoặc bắt đầu trận.');
        return;
      }
      if (msg.type === 'offer' && msg.guestId === this.id && !this.bleHandlingOffer) {
        this.bleHandlingOffer = true;
        void (async () => {
          try {
            if (this.bleJoinTimer) {
              clearTimeout(this.bleJoinTimer);
              this.bleJoinTimer = undefined;
            }
            const offer = await decodeOfflineOffer(msg.token);
            this.config = offer.config;
            this.members = [
              { ...offer.hostProfile, id: offer.hostId, status: 'ready' },
              { ...profile, id: offer.guestId, status: 'accepted' },
            ];
            const peer = this.createOfflinePeer(offer.hostId, false);
            peer.resetTimeout(25000);
            this.peers.set(offer.hostId, peer);
            await peer.apply({ type: 'offer', sdp: offer.sdp });
            const answerSdp = await gatherLocalSdp(peer.pc);
            if (this.closed) {
              peer.close();
              return;
            }
            const answerToken = await encodeOfflineSignal({
              kind: 'answer',
              guestId: offer.guestId,
              guestProfile: profile,
              sdp: answerSdp,
            });
            await relay.send({
              type: 'answer',
              roomId: this.bleRoomId,
              guestId: this.id,
              token: answerToken,
            });
          } catch (err) {
            this.close(err instanceof Error ? err.message : 'Ghép Bluetooth thất bại.');
          } finally {
            this.preparingSignal = false;
            this.hooks.refresh();
          }
        })();
      }
    });

    void relay.send({
      type: 'join',
      roomId: room.roomId,
      guestId: this.id,
      guestName: profile.name,
    });
    this.hooks.refresh();
  }
  async createOfflineInvite() {
    if (!this.offline || !this.host || !this.hostProfile || this.closed) return;
    if (this.members.length >= capacity) {
      this.warning = `Phòng đã đủ tối đa ${capacity} người chơi.`;
      this.hooks.refresh();
      return;
    }
    this.cancelOfflineInvite();
    this.warning = '';
    this.preparingSignal = true;
    this.hooks.refresh();
    const guestId = this.makeOfflineId('g');
    const peer = this.createOfflinePeer(guestId, true);
    this.pendingPeer = peer;
    this.pendingGuestId = guestId;
    try {
      const sdp = await gatherLocalSdp(peer.pc);
      if (this.closed || this.pendingPeer !== peer) {
        peer.close();
        return;
      }
      this.pendingOfferToken = await encodeOfflineSignal({
        kind: 'offer',
        hostId: this.id,
        guestId,
        hostProfile: this.hostProfile,
        config: this.config,
        sdp,
      });
    } catch (err) {
      peer.close();
      if (this.pendingPeer === peer) {
        this.pendingPeer = undefined;
        this.pendingGuestId = '';
        this.pendingOfferToken = '';
      }
      this.warning = err instanceof Error ? err.message : 'Không tạo được mã mời offline.';
    } finally {
      this.preparingSignal = false;
      this.hooks.refresh();
    }
  }
  cancelOfflineInvite() {
    if (this.pendingPeer) {
      const p = this.pendingPeer;
      this.pendingPeer = undefined;
      p.close();
    }
    this.pendingGuestId = '';
    this.pendingOfferToken = '';
    this.hooks.refresh();
  }
  async acceptOfflineAnswer(token: string) {
    if (!this.offline || !this.host || this.closed) return;
    if (!this.pendingPeer || !this.pendingGuestId) {
      throw new Error('Chưa có mã mời nào đang chờ. Hãy bấm tạo mã mời trước.');
    }
    const answer = await decodeOfflineAnswer(token);
    if (answer.guestId !== this.pendingGuestId) {
      throw new Error('Mã phản hồi không khớp với mã mời hiện tại.');
    }
    const peer = this.pendingPeer;
    this.pendingPeer = undefined;
    this.pendingOfferToken = '';
    this.pendingGuestId = '';
    this.warning = '';
    peer.resetTimeout(25000);
    this.peers.set(answer.guestId, peer);
    this.members = [
      ...this.members.filter((m) => m.id !== answer.guestId),
      { ...answer.guestProfile, id: answer.guestId, status: 'accepted' },
    ];
    this.status();
    await peer.apply({ type: 'answer', sdp: answer.sdp });
    this.hooks.refresh();
  }
  async joinOfflineOffer(profile: Profile, offerToken: string) {
    if (this.phase !== 'DISCONNECTED' || this.closed) return;
    if (!window.RTCPeerConnection) return this.close('Trình duyệt không hỗ trợ WebRTC.');
    this.preparingSignal = true;
    this.hooks.refresh();
    try {
      const offer = await decodeOfflineOffer(offerToken);
      this.offline = true;
      this.id = offer.guestId;
      this.token = '';
      this.code = 'OFFLINE';
      this.config = offer.config;
      this.members = [
        { ...offer.hostProfile, id: offer.hostId, status: 'ready' },
        { ...profile, id: offer.guestId, status: 'accepted' },
      ];
      const peer = this.createOfflinePeer(offer.hostId, false);
      peer.resetTimeout(180000);
      this.peers.set(offer.hostId, peer);
      this.phase = 'NEGOTIATING';
      this.startLoop();
      await peer.apply({ type: 'offer', sdp: offer.sdp });
      const answerSdp = await gatherLocalSdp(peer.pc);
      if (this.closed) {
        peer.close();
        return;
      }
      this.answerToken = await encodeOfflineSignal({
        kind: 'answer',
        guestId: offer.guestId,
        guestProfile: profile,
        sdp: answerSdp,
      });
    } catch (err) {
      this.close(err instanceof Error ? err.message : 'Không đọc được mã mời P2P.');
    } finally {
      this.preparingSignal = false;
      this.hooks.refresh();
    }
  }
  connect(profile: Profile, code?: string) {
    if (this.phase !== 'DISCONNECTED' || this.closed) return;
    if (!window.RTCPeerConnection) return this.close('Trình duyệt không hỗ trợ WebRTC.');
    if (!code && typeof navigator !== 'undefined' && !navigator.onLine) {
      void this.startOfflineHost(profile);
      return;
    }
    this.phase = 'CONNECTING';
    this.hooks.refresh();
    const url = new URL('/p2p', location.href);
    url.protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = (this.ws = new WebSocket(url.toString()));
    let fellBack = false;
    let fallbackTimer: ReturnType<typeof setTimeout> | undefined;
    const clearFallback = () => {
      if (fallbackTimer) {
        clearTimeout(fallbackTimer);
        fallbackTimer = undefined;
      }
    };
    const fallbackToOffline = () => {
      if (this.closed || fellBack || code || this.phase !== 'CONNECTING') return;
      fellBack = true;
      clearFallback();
      ws.onopen = null;
      ws.onmessage = null;
      ws.onerror = null;
      ws.onclose = null;
      try {
        ws.close();
      } catch {
        // Ignore close error on failed socket
      }
      if (this.ws === ws) this.ws = undefined;
      clearInterval(this.timer);
      this.timer = undefined;
      this.phase = 'DISCONNECTED';
      void this.startOfflineHost(profile);
    };
    if (!code) {
      fallbackTimer = setTimeout(fallbackToOffline, 800);
    }
    ws.onopen = () => {
      if (fellBack) return;
      this.send(code ? { type: 'join', profile, code } : { type: 'create', profile });
    };
    ws.onerror = () => {
      if (!code && this.phase === 'CONNECTING') fallbackToOffline();
    };
    ws.onclose = () => {
      if (fellBack) return;
      clearFallback();
      if (!code && this.phase === 'CONNECTING') {
        fallbackToOffline();
        return;
      }
      this.close('Mất kết nối máy chủ LAN. Trận đấu kết thúc.');
    };
    ws.onmessage = (e) => {
      if (this.closed || fellBack) return;
      try {
        const m: unknown = JSON.parse(e.data);
        if (!notice(m)) throw Error();
        this.last = performance.now();
        switch (m.type) {
          case 'beat':
            return;
          case 'error':
            clearFallback();
            return this.close(m.reason);
          case 'room':
            if (this.phase !== 'CONNECTING') throw Error();
            clearFallback();
            this.id = m.id;
            this.code = m.code;
            this.token = m.token ?? '';
            this.phase = this.host ? 'IN_LOBBY' : 'WAITING';
            break;
          case 'list':
            this.update(m.members);
            break;
          case 'signal':
            void this.peers.get(m.id)?.apply(m.data);
            return;
          case 'locked':
            if (!this.host || this.phase !== 'STARTING') throw Error();
            this.sim = new HostSimulation(
              this.members.filter((m) => m.status === 'ready'),
              this.config,
              (m) => this.publish(m),
            );
            this.sim.start();
            break;
        }
        this.hooks.refresh();
      } catch {
        clearFallback();
        this.close('Lỗi giao thức LAN.');
      }
    };
    this.startLoop();
  }
  private update(members: Member[]) {
    const me = members.find((m) => m.id === this.id);
    if (!me) throw Error();
    this.members = members;
    for (const [id, p] of this.peers)
      if (!members.some((m) => m.id === id)) {
        p.close();
        this.peers.delete(id);
        this.sim?.remove(id);
      }
    if (this.sim) {
      if (members.length === 1 && this.phase !== 'ENDED')
        return this.close('Người chơi cuối cùng đã rời phòng.');
      this.broadcast({ type: 'players', members });
      return;
    }
    if (this.phase === 'STARTING' || this.phase === 'PLAYING' || this.phase === 'ENDED') return;
    if (me.status === 'pending') return;
    for (const member of this.host ? members.slice(1) : members.slice(0, 1)) {
      const id = member.id;
      if (member.status === 'pending' || this.peers.has(id)) continue;
      const peer = new Peer(
        id,
        this.id,
        this.host,
        (data) => this.send({ type: 'signal', id, data }),
        (m, fast) => this.receive(id, m, fast),
        () => {
          if (!this.host) this.send({ type: 'ready' });
          else peer.send({ type: 'players', members: this.members.filter((m) => m.status !== 'pending') });
          this.status();
        },
        (why) => {
          const reason = `${why} · Kiểm tra Wi-Fi và chế độ cách ly thiết bị.`;
          if (!this.host) return this.close('Mất kết nối chủ phòng. ' + reason);
          this.warning = reason;
          this.sim?.remove(id);
          this.remove(id);
          this.hooks.refresh();
        },
      );
      this.peers.set(id, peer);
    }
    this.status();
    if (this.host)
      this.broadcast({ type: 'players', members: members.filter((m) => m.status !== 'pending') });
  }
  private status() {
    if (!['IN_LOBBY', 'WAITING', 'NEGOTIATING', 'CONNECTED'].includes(this.phase)) return;
    this.phase =
      this.peers.size === 0 ? 'IN_LOBBY' : this.connected === this.peers.size ? 'CONNECTED' : 'NEGOTIATING';
    this.hooks.refresh();
  }
  accept(id: string) {
    this.send({ type: 'accept', token: this.token, id });
  }
  remove(id: string) {
    if (this.offline) {
      this.peers.get(id)?.close();
      this.peers.delete(id);
      this.sim?.remove(id);
      this.members = this.members.filter((m) => m.id !== id);
      this.broadcast({ type: 'players', members: this.members });
      if (this.bleMode && this.host) this.publishBleRoom(true);
      this.status();
      return;
    }
    this.send({ type: 'remove', token: this.token, id });
  }
  start() {
    if (!this.canStart) return;
    if (this.offline) {
      this.cancelOfflineInvite();
      if (this.bleMode) this.stopBleSignaling(true);
      this.phase = 'STARTING';
      this.sim = new HostSimulation(
        this.members.filter((m) => m.status === 'ready'),
        this.config,
        (m) => this.publish(m),
      );
      this.sim.start();
      this.hooks.refresh();
      return;
    }
    this.phase = 'STARTING';
    this.deadline = performance.now() + 10000;
    this.send({ type: 'lock', token: this.token });
    this.hooks.refresh();
  }
  private broadcast(m: Packet) {
    for (const p of this.peers.values()) p.send(m);
  }
  private publish(m: Packet) {
    this.broadcast(m);
    if (m.type === 'events') this.hooks.events(m.events);
    if (this.sim && (m.type === 'snapshot' || m.type === 'map' || m.type === 'end'))
      this.render(this.sim.world, m);
  }
  private render(world: GameWorldState, f: Frame) {
    this.world = world;
    this.tick = f.tick;
    this.frames++;
    this.phase = f.type === 'end' ? 'ENDED' : 'PLAYING';
    this.deadline = this.host || this.phase === 'ENDED' ? 0 : performance.now() + 9000;
    this.hooks.render(world, f);
  }
  private receive(id: string, m: Record<string, unknown>, fast: boolean) {
    if (this.closed || this.phase === 'ENDED') return;
    if (this.host) {
      if (this.phase === 'PLAYING' && (fast ? m.type === 'input' : m.type === 'fire'))
        this.sim?.accept(id, m);
      return;
    }
    if (!fast && m.type === 'players') {
      if (notice({ v: version, type: 'list', members: m.members }) && (this.world || this.offline)) {
        this.members = m.members as Member[];
        this.hooks.refresh();
      }
      return;
    }
    if (!fast && m.type === 'events' && natural(m.tick) && m.tick > this.lastEvent && eventsOK(m.events)) {
      this.lastEvent = m.tick;
      this.hooks.events(m.events);
      return;
    }
    if (fast !== (m.type === 'snapshot')) return;
    const decoded = decode(m, this.world);
    if (!decoded) return;
    const { frame, world } = decoded;
    if (!world.tanks.some((t) => t.id === this.id) || !world.tanks.some((t) => t.id === id)) return;
    if (frame.type === 'map') this.phase = 'STARTING';
    else this.gaps += Math.max(0, Math.floor((frame.tick - this.tick) / 3) - 1);
    this.render(world, frame);
  }
  control(input: ClientInputState) {
    if (this.phase !== 'PLAYING') return;
    if (input.fire !== this.input.fire) {
      const action = { type: 'fire' as const, seq: ++this.action, down: input.fire };
      if (this.host) this.sim?.accept(this.id, action);
      else this.broadcast(action);
    }
    this.input = input;
    if (this.host) this.transmit();
  }
  private transmit() {
    const m = { type: 'input' as const, seq: ++this.seq, input: this.input };
    this.hooks.sequence(m.seq);
    if (this.host) this.sim?.accept(this.id, m);
    else this.broadcast(m);
  }
  close(reason = '') {
    if (this.closed) return;
    this.closed = true;
    this.phase = reason ? 'ERROR' : 'DISCONNECTED';
    clearInterval(this.timer);
    this.sim?.stop();
    this.sim = undefined;
    this.world = undefined;
    this.token = '';
    this.input = idle;
    this.pendingOfferToken = '';
    this.answerToken = '';
    this.pendingPeer?.close();
    this.pendingPeer = undefined;
    this.pendingGuestId = '';
    this.stopBleSignaling(true);
    this.ws?.close();
    for (const p of this.peers.values()) p.close();
    this.peers.clear();
    this.hooks.exit(reason);
  }
}
