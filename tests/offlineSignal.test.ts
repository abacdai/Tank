import assert from 'node:assert/strict';
import {
  compactSdp,
  decodeOfflineAnswer,
  decodeOfflineOffer,
  encodeOfflineSignal,
} from '../src/p2p/offlineSignal.ts';

const sampleSdp = [
  'v=0',
  'o=- 4611731400430051336 2 IN IP4 127.0.0.1',
  's=-',
  't=0 0',
  'a=group:BUNDLE 0',
  'a=extmap-allow-mixed',
  'a=msid-semantic: WMS',
  'm=application 54321 UDP/DTLS/SCTP webrtc-datachannel',
  'c=IN IP4 192.168.4.2',
  'a=ice-ufrag:Ab12',
  'a=ice-pwd:supersecretpassword123456',
  'a=ice-options:trickle',
  'a=fingerprint:sha-256 AA:BB:CC:DD:EE:FF:00:11:22:33:44:55:66:77:88:99:AA:BB:CC:DD:EE:FF:00:11:22:33:44:55:66:77:88:99',
  'a=setup:actpass',
  'a=mid:0',
  'a=sctp-port:5000',
  'a=max-message-size:262144',
  'a=candidate:1 1 udp 2122260223 192.168.4.2 54321 typ host generation 0 network-cost 50',
  'a=candidate:2 1 udp 2122194687 abcdef12-3456-7890-abcd-ef1234567890.local 54322 typ host generation 0',
  '',
].join('\r\n');

const compacted = compactSdp(sampleSdp);
assert(compacted.includes('a=ice-ufrag:Ab12'));
assert(compacted.includes('a=candidate:1 1 udp 2122260223 192.168.4.2 54321 typ host'));
assert(compacted.includes('.local 54322 typ host'));
assert(!compacted.includes('a=extmap-allow-mixed'));
assert(!compacted.includes('a=msid-semantic'));

const offerToken = await encodeOfflineSignal({
  kind: 'offer',
  hostId: 'h_abc12345',
  guestId: 'g_xyz98765',
  hostProfile: { name: 'HostTank', avatarId: 'commander', skinId: 'classic' },
  config: {
    targetScore: 5,
    mazeScale: 'standard',
    gameMode: 'classic',
    powerUpsEnabled: true,
    friendlyFire: true,
  },
  sdp: sampleSdp,
});
assert(offerToken.startsWith('MT1Z:') || offerToken.startsWith('MT1P:'));
assert(offerToken.length < 1200, `Offer token too large for single QR: ${offerToken.length}`);
const decodedOffer = await decodeOfflineOffer(offerToken);
assert.equal(decodedOffer.hostId, 'h_abc12345');
assert.equal(decodedOffer.guestId, 'g_xyz98765');
assert.equal(decodedOffer.hostProfile.name, 'HostTank');
assert.equal(decodedOffer.config.targetScore, 5);
assert.equal(decodedOffer.config.mazeScale, 'standard');
assert(decodedOffer.sdp.includes('192.168.4.2 54321'));

const answerToken = await encodeOfflineSignal({
  kind: 'answer',
  guestId: 'g_xyz98765',
  guestProfile: { name: 'GuestTank', avatarId: 'racer', skinId: 'batmobile' },
  sdp: sampleSdp.replace('a=setup:actpass', 'a=setup:active'),
});
assert(answerToken.startsWith('MT2Z:') || answerToken.startsWith('MT2P:'));
const decodedAnswer = await decodeOfflineAnswer(answerToken);
assert.equal(decodedAnswer.guestId, 'g_xyz98765');
assert.equal(decodedAnswer.guestProfile.name, 'GuestTank');
assert(decodedAnswer.sdp.includes('a=setup:active'));

await assert.rejects(() => decodeOfflineOffer(answerToken));
await assert.rejects(() => decodeOfflineAnswer(offerToken));
await assert.rejects(() => decodeOfflineOffer('BAD:1234'));

console.log(`Offline QR signal tests passed (offer=${offerToken.length} chars, answer=${answerToken.length} chars)`);
