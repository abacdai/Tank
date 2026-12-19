# Mr Thank — game xe tăng mê cung

Game đấu xe tăng, chơi 1 người với bot, 2 người cùng máy, hoặc **chơi Local/Online nhiều người** qua phòng chơi.

## Đấu LAN P2P — WebRTC (2–4 người, chế độ Cổ điển)

### Thử với hai điện thoại, không Internet

Dùng Node.js 22.18+ tại thư mục chứa `server.ts`. Cài và build khi còn Internet. `npm ci` không dùng được với lockfile hiện tại của upstream; lệnh dưới không ghi đè lockfile.

```bash
npm install --legacy-peer-deps --no-package-lock
npm run build
node server.ts --prod
```

1. Dùng Wi-Fi/hotspot cho phép các máy giao tiếp trực tiếp. Rút WAN, tắt dữ liệu di động và VPN trên hai điện thoại. Giữ kết nối Wi-Fi khi hệ điều hành báo không Internet. Chỉ mở TCP 3000 cho mạng LAN tin cậy; cho phép UDP trực tiếp giữa hai máy. Không bật AP/client isolation.
2. Cả hai máy mở **cùng** URL LAN được in ra, ví dụ `http://192.168.1.23:3000` (không dùng `localhost` trên điện thoại). Hoàn tất nhập tên. Giữ trang ở phía trước và màn hình sáng. Máy chạy Node vẫn phải hoạt động suốt trận.
3. Máy A → **Đấu LAN P2P → Tạo phòng P2P**. Chọn điểm thắng và kích thước bản đồ trước khi tạo. Đọc hoặc sao chép mã 6 ký tự. Máy B → **Đấu LAN P2P**, nhập mã → **Vào phòng P2P**. Máy A chọn **Duyệt**, chờ **Sẵn sàng**, rồi **Bắt đầu trận**.
4. Xoay, di chuyển, bắn từ cả hai máy. Kiểm tra điểm, bản đồ mới mỗi hiệp, kết quả và nút thoát. Chạm chỉ báo P2P để xem tick, tốc độ snapshot/input (tổng trên host), RTT, ICE, buffer, số gói bỏ qua và khoảng thời gian vòng lặp. Thử với máy C rồi ngắt B: A và C tiếp tục. Nếu chỉ còn host, trận dừng.
5. Thử lại khi A đóng tab hoặc ngắt Wi-Fi: người còn lại phải thấy thông báo mất host và trở về sảnh; mã cũ không còn hợp lệ. Không chuyển quyền host. Thử lại với **Chơi Online / Local** để kiểm tra đường WebSocket cũ, không phải cơ chế tự chuyển dự phòng.

### Mạng, vòng đời và giới hạn

- HTTP phục vụ game, font và tài nguyên tại chỗ. `ws(s)://<cùng-origin>/p2p` chỉ dùng cho phiên bản 1: `create/join`, `room/list`, `accept/remove`, `signal` (offer/answer/trickle ICE), `ready`, `lock/locked`, `beat`, `error`. Không có danh sách phòng P2P công khai. Node vẫn mô phỏng riêng các phòng `/ws` cũ; không nhận input hoặc snapshot của P2P.
- Mỗi socket nhận UUID riêng. Tên hiển thị không phải định danh. Mã ngẫu nhiên bảo mật 6 ký tự (không O/0/I/1), token host 256 bit chỉ gửi đến socket tạo phòng. Giới hạn 30 lần tạo/vào mỗi phút trên một IP, 100 tin/giây/socket, 32 KiB/tin báo hiệu. Người chờ duyệt chiếm chỗ tối đa 45 giây; sảnh hết hạn sau 1 giờ, phòng đã khóa sau 4 giờ. Không vào giữa trận. Tạo phòng mới cho trận tiếp theo.
- Host tạo một `RTCPeerConnection` cho mỗi khách, `iceServers: []`, không STUN/TURN công cộng. ICE đến sớm được xếp hàng. Kênh ordered reliable: người chơi, map/config/trạng thái đầu hiệp, nhấn/nhả bắn theo số thứ tự, sự kiện, kết quả và ping/pong. Kênh realtime unordered không truyền lại: input khoảng 20 Hz, snapshot mục tiêu 20 Hz không lặp maze. Khi tắc, bỏ bản realtime cũ, không xếp hàng vô hạn. Không có đường dự phòng qua cloud.
- `HostSimulation` chạy `createWorld` và `stepWorld` trong trình duyệt host với bước 1/60 giây, giới hạn bù 100 ms. Mỗi người có input riêng; sau 500 ms không cập nhật thì dùng input trung tính. Mỗi frame chứa tick, thời gian mô phỏng, ack và trạng thái của engine (tăng sống/chết, không thêm thanh HP). `TankCanvas` dùng đường remote cho cả hai; chỉ khách dùng `TankPredictor` và `SnapshotBuffer`. Khách không quyết định sát thương. **Host được tin cậy và có thể gian lận.**
- Mất kết nối ngắn: chờ ICE tự khôi phục; không tự tạo phiên mới. Kênh đóng/failed hoặc peer im lặng khoảng 9 giây thì dọn peer. Báo hiệu có heartbeat riêng (client 11 giây, server 12 giây + chu kỳ quét 2 giây). Mất host hoặc dịch vụ báo hiệu kết thúc trận. Thời gian thực có thể dài hơn khi hệ điều hành treo tab.
- Trang mở được không có nghĩa là WebSocket hoặc ICE nối được. Nếu chờ máy chủ, kiểm tra URL/cổng và WebSocket Upgrade. Nếu ICE lỗi, kiểm tra cách ly Wi-Fi, UDP, chính sách LAN/mDNS của trình duyệt và quyền truy cập mạng nội bộ. Một số môi trường cần HTTPS tin cậy. Không suy diễn Internet từ trạng thái LAN.

### Giữ https://wchem.io.vn khi không Internet

Cấu hình DNS nội bộ (cấp qua DHCP) để `wchem.io.vn` trỏ tới IP LAN cố định. Kiểm tra Private DNS/DoH và bản ghi IPv6 không đi ra ngoài LAN. Reverse proxy tại 443 phải dùng chứng chỉ hợp lệ cho `wchem.io.vn` cùng chuỗi tin cậy trên từng điện thoại, chuyển tiếp HTTP và WebSocket Upgrade cho `/p2p`, `/ws`, giữ nguyên `Host` và `Origin`. Chuẩn bị gia hạn chứng chỉ trước khi cô lập mạng. Không bỏ kiểm tra TLS. Không có DNS/chứng chỉ nào được cấp tự động bởi game.

### Kiểm thử

```bash
npm run lint                 # tsc --noEmit
npm test                     # prediction, interpolation, netcode upstream
npx tsx tests/rooms.test.ts
npx tsx tests/signaling.test.ts
npx tsx tests/host.test.ts
npm run build
PORT=3200 node server.ts --prod
```

Trong terminal khác, dùng Playwright có sẵn trong workspace hoặc cài riêng `npm install --no-save --no-package-lock --legacy-peer-deps playwright` và trỏ `CHROME` đến Chromium cục bộ:

```bash
CHROME=/usr/bin/chromium node tests/browser.mjs
FOUR=1 CHROME=/usr/bin/chromium node tests/browser.mjs
```

Khi không đặt `CHROME`, test dùng `@sparticuz/chromium` nếu được cài. Có thể đặt `URL` thay cho `http://127.0.0.1:3200`. Chạy thật WebRTC trong các browser context riêng, chặn HTTP ngoài origin và giả lập `navigator.onLine=false`. Không thay thế kiểm thử hai thiết bị, Android, chất lượng Wi-Fi, ngắt WAN thật, DNS hoặc TLS. Chưa hỗ trợ 8 người.

## 1. Chơi Local không cần Internet (Wi-Fi / Hotspot)

Một máy làm "máy chủ", các máy khác cùng Wi-Fi/Hotspot mở trình duyệt để vào chơi.

Yêu cầu: [Node.js](https://nodejs.org) **22.18 trở lên** (chỉ cần mạng ở bước cài đặt lần đầu).

```bash
npm install        # chỉ cần mạng lần đầu
npm run build
npm start          # chạy được cả Windows / macOS / Linux
```

1. Máy chủ in ra dòng `Local Hotspot / LAN URLs: http://192.168.x.x:3000`.
2. Máy chủ mở `http://localhost:3000` → **Chơi Local** → **Tạo Phòng Local** → (tuỳ chọn) **Thêm Bot AI** → **Bắt Đầu Trận Đấu**.
3. Máy khác (cùng Wi-Fi/Hotspot) mở địa chỉ `http://192.168.x.x:3000` hoặc quét mã QR trong phòng → bấm vào phòng, hoặc nhập mã 4 số → **Vào Phòng**.

Nếu máy khác không vào được: tắt tường lửa cho cổng 3000, hoặc đổi cổng bằng biến `PORT` (ví dụ `PORT=4000 npm start`; trên Windows PowerShell: `$env:PORT=4000; npm start`).

Điều khiển: `W A S D` + `Space` (bắn), mũi tên + `Enter`, hoặc joystick cảm ứng trên điện thoại. `Esc` tạm dừng, `M` tắt/bật âm thanh.

## 2. Đưa lên mạng bằng Render

Game cần một **Web Service** chạy Node (có WebSocket), không phải Static Site.

1. Đẩy toàn bộ code lên GitHub (không cần đẩy `node_modules/` và `dist/`, đã có trong `.gitignore`).
2. Vào [render.com](https://render.com) → **New +** → **Web Service** → chọn repo.
3. Điền:
   - **Runtime:** Node
   - **Build Command:** `npm install && npm run build`
   - **Start Command:** `npm start`
   - **Environment:** thêm `NODE_VERSION` = `22.18.0` (hoặc để mặc định, Node 24 cũng chạy được)
   - **Instance Type:** Free là đủ để thử
   
   (Hoặc dùng sẵn file `render.yaml` trong repo: **New +** → **Blueprint**.)
4. Bấm **Create Web Service**, đợi build xong. Mở link `https://<tên>.onrender.com`, vào **Chơi Local** → tạo phòng. Gửi link hoặc mã phòng cho bạn bè.

Lưu ý khi dùng Render:

- Gói **Free** tự tắt sau ~15 phút không có ai chơi; lần mở tiếp theo mất khoảng 1 phút để khởi động lại.
- Phòng chơi lưu trong bộ nhớ server: khi server khởi động lại hoặc deploy bản mới, các phòng đang mở sẽ mất.
- Tính năng tự dò phòng qua UDP chỉ hoạt động trong cùng mạng LAN, trên Render không dùng (không ảnh hưởng gì, vẫn tạo/vào phòng bình thường).

## 3. Chạy khi phát triển

```bash
npm install
npm run dev        # http://localhost:3000, tự reload giao diện
npm run lint       # kiểm tra TypeScript
```
