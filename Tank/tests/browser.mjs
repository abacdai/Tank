import { chromium } from 'playwright';
import assert from 'node:assert/strict';
const local = process.env.CHROME;
const shell = local ? null : (await import('@sparticuz/chromium')).default;
const browser = await chromium.launch({
  executablePath: local || (await shell.executablePath()),
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
});
const url = process.env.URL || 'http://127.0.0.1:3200';
async function player(name) {
  const page = await browser.newPage({ viewport: { width: 412, height: 830 } });
  page.setDefaultTimeout(12000);
  page.on('pageerror', (err) => console.error(err.message));
  await page.route('**/*', (route) =>
    new URL(route.request().url()).origin === new URL(url).origin ? route.continue() : route.abort(),
  );
  await page.addInitScript((n) => {
    localStorage.mr_thank_onboarded = '1';
    localStorage.mr_thank_player_name = n;
    Object.defineProperty(navigator, 'onLine', { value: false });
    window.signals = [];
    const wsSend = WebSocket.prototype.send;
    WebSocket.prototype.send = function (data) {
      if (this.url.endsWith('/p2p')) {
        const m = JSON.parse(data);
        signals.push(m.type === 'signal' ? m.data.type : m.type);
      }
      return wsSend.call(this, data);
    };
    window.links = [];
    window.packets = [];
    const send = RTCDataChannel.prototype.send;
    RTCDataChannel.prototype.send = function (data) {
      const m = JSON.parse(data);
      if (m.type === 'snapshot' || m.type === 'map' || m.type === 'events' || m.type === 'input')
        packets.push(m);
      return send.call(this, data);
    };
    window.RTCPeerConnection = class extends RTCPeerConnection {
      constructor(o) {
        super(o);
        links.push(this);
      }
    };
  }, name);
  await page.goto(url);
  return page;
}
try {
  const h = await player('Host'),
    c = await player('Guest');
  if (process.env.PEER_ONLY) {
    for (const [page, other, host] of [
      [c, h, false],
      [h, c, true],
    ]) {
      await page.exposeFunction('relay', (s) => other.evaluate((s) => window.peer.apply(s), s));
      await page.evaluate(async (host) => {
        const { Peer } = await import('/src/p2p/Peer.ts');
        window.peer = new Peer(
          host ? 'guest' : 'host',
          host ? 'host' : 'guest',
          host,
          window.relay,
          (m) => (window.received = m),
          () => {},
          console.error,
        );
      }, host);
    }
    await h.waitForFunction(() => peer.open);
    await c.waitForFunction(() => peer.open);
    await c.evaluate(() => peer.send({ type: 'input', seq: 1 }));
    await h.waitForFunction(() => window.received?.seq === 1);
    assert.equal(await h.evaluate(() => peer.pc.getConfiguration().iceServers.length), 0);
    console.log('Peer channels open and realtime message received');
  } else {
    const click = (p, name) => p.getByRole('button', { name, exact: true }).click();
    await h.waitForSelector('canvas');

    for (const p of [h, c]) await click(p, 'Đấu LAN P2P WebRTC');
    await click(h, 'Tạo phòng P2P');
    const code = await h.getByTestId('code').textContent();
    assert.match(code, /^[A-HJ-NP-Z2-9]{6}$/);
    await c.getByPlaceholder('MÃ PHÒNG').fill('tk-' + code.toLowerCase());
    await click(c, 'Vào phòng P2P');
    await click(h, 'Duyệt');
    await h.getByText('Sẵn sàng', { exact: true }).waitFor();
    const extras = [];
    for (const name of process.env.FOUR ? ['Blue', 'Green'] : []) {
      const p = await player(name);
      extras.push(p);
      await click(p, 'Đấu LAN P2P WebRTC');
      await p.getByPlaceholder('MÃ PHÒNG').fill(code);
      await click(p, 'Vào phòng P2P');
      await click(h, 'Duyệt');
      await p
        .getByRole('status')
        .getByText('Đã kết nối')
        .or(p.getByText('Đã kết nối', { exact: true }))
        .first()
        .waitFor();
    }
    await click(h, 'Bắt đầu trận');
    for (const p of extras) await p.waitForSelector('canvas');
    assert.equal(await h.evaluate(() => links.length), 1 + extras.length);
    if (extras.length) {
      await extras[0].close();
      await h.waitForFunction(() =>
        packets.some((m) => m.type === 'snapshot' && m.world.tanks.length === 3),
      );
      console.log('Four contexts, three peer links, client departure passed');
    }
    await c.waitForSelector('canvas');
    await c.keyboard.down('d');
    await c.keyboard.down('Space');
    await c.waitForTimeout(500);
    await c.keyboard.up('Space');
    await c.keyboard.up('d');
    await h.waitForFunction(() =>
      packets.some(
        (m) => m.type === 'snapshot' && m.world.tanks[1].angle !== packets[0].world.tanks[1].angle,
      ),
    );
    await h.waitForFunction(() => packets.some((m) => m.events?.some((e) => e.type === 'shot')));
    assert(await c.evaluate(() => packets.some((m) => m.input?.right)));
    assert(await c.evaluate(() => links.length === 1 && links[0].connectionState === 'connected'));
    await c.waitForSelector('summary');
    await c.locator('summary').click();
    await c.waitForFunction(() => document.querySelector('pre')?.textContent.match(/"tick": [1-9]/));
    console.log('Room approval, direct WebRTC, movement, fire, snapshots and HUD passed');
    for (const p of [h, c]) {
      const signals = await p.evaluate(() => window.signals);
      assert(signals.includes(p === h ? 'offer' : 'answer'));
      assert(signals.includes('ice'));
      assert(
        signals.every((t) =>
          [
            'offer',
            'answer',
            'ice',
            'create',
            'join',
            'beat',
            'accept',
            'ready',
            'lock',
            'remove',
          ].includes(t),
        ),
      );
      assert(await p.evaluate(() => links.every((pc) => !pc.getConfiguration().iceServers.length)));
    }
    await h.close();
    await c.waitForSelector('[role=alert]');
    assert.equal(await c.locator('canvas').count(), 0);
    console.log('Host exit passed');
    await click(c, 'Màn hình chính');
    await click(c, 'Đấu Với Bot');
    await c.keyboard.press('Escape');
    await click(c, 'Về Màn Hình Chính');
    await click(c, '2 Người Cùng Máy');
    await c.keyboard.press('Escape');
    await click(c, 'Về Màn Hình Chính');
    console.log('Solo and Duel menus, controls passed');
    await click(c, 'Chơi Online / Local (Wi-Fi)');
    await c.getByText('Đã kết nối', { exact: true }).first().waitFor({ state: 'attached' });
    await c.getByText('Tạo Phòng Local', { exact: true }).first().click();
    await c
      .getByText(/^Chủ phòng/)
      .first()
      .waitFor({ state: 'attached' });
    await click(c, 'Thêm Bot AI');
    await click(c, 'Bắt Đầu Trận Đấu');
    await c.waitForSelector('canvas');
    await c.keyboard.press('Space');
    console.log('Legacy socket, room and match start passed');
  }
} finally {
  await browser.close();
}
