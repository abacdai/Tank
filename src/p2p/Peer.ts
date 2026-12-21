import { obj, version, type Signal, type Packet } from './protocol.ts';
export const DEFAULT_ICE_SERVERS: RTCIceServer[] = [
  { urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] },
  { urls: 'stun:stun.cloudflare.com:3478' },
];
export class Peer {
  pc: RTCPeerConnection;
  private channels = new Map<string, RTCDataChannel>();
  private queue: RTCIceCandidate[] = [];
  private closed = false;
  private limit = 0;
  private epoch = 0;
  private created = performance.now();
  private last = this.created;
  private timer: ReturnType<typeof setInterval>;
  open = false;
  drops = 0;
  rtt: number | null = null;
  recovering = false;
  get buffered() {
    return Array.from(this.channels.values()).reduce((n, c) => n + c.bufferedAmount, 0);
  }
  constructor(
    readonly id: string,
    private me: string,
    host: boolean,
    private signal: (m: Signal) => void,
    private receive: (m: Record<string, unknown>, fast: boolean) => void,
    private ready: () => void,
    private lost: (reason: string) => void,
    private connectTimeoutMs = 25000,
    iceServers: RTCIceServer[] = DEFAULT_ICE_SERVERS,
  ) {
    this.pc = new RTCPeerConnection({ iceServers });
    const p = this.pc;
    p.onicecandidate = ({ candidate: c }) => {
      if (c?.candidate && !this.closed)
        this.signal({ type: 'ice', candidate: c.candidate, sdpMid: c.sdpMid ?? '0' });
    };
    p.onconnectionstatechange = () => {
      if (p.connectionState === 'failed') this.fail('ICE failed');
    };
    p.oniceconnectionstatechange = () => {
      if (p.iceConnectionState === 'failed') this.fail('ICE failed');
    };
    p.ondatachannel = (e) => this.attach(e.channel);
    this.timer = setInterval(() => {
      const now = performance.now();
      this.recovering = this.open && (now - this.last > 3500 || p.connectionState === 'disconnected');
      if (now - this.last > (this.open ? 12000 : this.connectTimeoutMs)) this.fail('ICE timeout');
      else if (this.open) this.send({ type: 'ping', time: now });
    }, 1000);
    if (host) {
      this.attach(p.createDataChannel('reliable', { ordered: true }));
      this.attach(p.createDataChannel('realtime', { ordered: false, maxRetransmits: 0 }));
      void this.describe(true).catch(() => this.fail('SDP offer'));
    }
  }
  private async describe(offer: boolean) {
    const d = await (offer ? this.pc.createOffer() : this.pc.createAnswer());
    await this.pc.setLocalDescription(d);
    if (!this.closed) this.signal({ type: offer ? 'offer' : 'answer', sdp: d.sdp! });
  }
  async apply(s: Signal) {
    try {
      if (this.closed) return;
      if (s.type === 'ice') {
        const c = new RTCIceCandidate(s);
        if (!this.pc.remoteDescription) {
          if (this.queue.length >= 64) throw Error();
          this.queue.push(c);
        } else await this.pc.addIceCandidate(c);
        return;
      }
      if (this.pc.remoteDescription) throw Error();
      await this.pc.setRemoteDescription(new RTCSessionDescription(s));
      for (const c of this.queue.splice(0)) await this.pc.addIceCandidate(c);
      if (s.type === 'offer') await this.describe(false);
    } catch {
      this.fail('SDP / ICE');
    }
  }
  resetTimeout(ms = 20000) {
    this.connectTimeoutMs = ms;
    this.last = performance.now();
  }
  private attach(c: RTCDataChannel) {
    const fast = c.label === 'realtime';
    if (
      this.channels.has(c.label) ||
      (!fast && c.label !== 'reliable') ||
      fast === c.ordered ||
      c.maxRetransmits !== (fast ? 0 : null) ||
      c.maxPacketLifeTime !== null
    )
      return this.fail('DataChannel');
    this.channels.set(c.label, c);
    c.onclose = c.onerror = () => this.fail('DataChannel closed');
    c.onopen = () => {
      if (
        !this.closed &&
        !this.open &&
        this.channels.size === 2 &&
        Array.from(this.channels.values()).every((x) => x.readyState === 'open')
      ) {
        this.open = true;
        this.last = performance.now();
        this.ready();
      }
    };
    c.onmessage = (e) => {
      if (this.closed) return;
      const now = performance.now();
      if (now - this.epoch >= 1000) {
        this.epoch = now;
        this.limit = 0;
      }
      if (++this.limit > 450 || typeof e.data !== 'string' || e.data.length > 64000)
        return this.fail('Packet limit');
      try {
        const m: unknown = JSON.parse(e.data);
        if (!obj(m) || m.v !== version || m.from !== this.id || typeof m.type !== 'string')
          return this.fail('Identity');
        this.last = now;
        if (!fast && typeof m.time === 'number' && Number.isFinite(m.time)) {
          if (m.type === 'ping') return this.send({ type: 'pong', time: m.time });
          if (m.type === 'pong') {
            this.rtt = Math.round(Math.max(0, now - m.time));
            return;
          }
        }
        this.receive(m, fast);
      } catch {
        this.fail('Packet');
      }
    };
  }
  send(m: Packet) {
    const fast = m.type === 'snapshot' || m.type === 'input';
    const c = this.channels.get(fast ? 'realtime' : 'reliable');
    if (!this.open || c?.readyState !== 'open') return;
    if (this.buffered > (fast ? 65536 : 262144)) {
      this.drops++;
      if (!fast) this.fail('Buffer full');
      return;
    }
    try {
      const data = JSON.stringify({ ...m, v: version, from: this.me });
      if (data.length > 64000) throw Error();
      c.send(data);
    } catch {
      this.fail('DataChannel send');
    }
  }
  private fail(reason: string) {
    if (!this.closed) {
      this.close();
      this.lost(reason);
    }
  }
  close() {
    this.closed = true;
    this.open = false;
    clearInterval(this.timer);
    for (const c of this.channels.values()) c.close();
    this.channels.clear();
    this.queue = [];
    this.pc.close();
  }
}
