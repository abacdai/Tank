# Mr Thank — game xe tăng mê cung

Game đấu xe tăng, chơi 1 người với bot, 2 người cùng máy, hoặc **chơi Local/Online nhiều người** qua phòng chơi.

## Royale (TV + Điện thoại, tối đa 10 người qua `/ws`)

Chế độ **Royale** chạy trực tuyến hoàn toàn trên WebSocket `/ws` của máy chủ Node (`server.ts`), hỗ trợ 1 màn hình hiển thị chung (TV/laptop) và tối đa 10 điện thoại điều khiển. Chế độ `/p2p` WebRTC cũ đã được gỡ bỏ.

### Cách chơi
1. Trên **TV / laptop**, mở game và chọn **Royale (TV + Điện thoại) → Màn hình TV / Laptop** (hoặc mở trực tiếp URL `/?royale_display=1`). Màn hình tạo phòng, hiển thị mã phòng và mã QR.
2. Trên **điện thoại**, mở **Royale (TV + Điện thoại) → Điện thoại điều khiển**, nhập mã phòng hoặc quét QR (hoặc mở URL `/?royale=<MÃ_PHÒNG>`).
3. Người chơi đầu tiên vào phòng là **Chủ phòng (Host)**: có quyền chỉnh cài đặt trận, bắt đầu trận, tái đấu và đá người chơi (`kick`). Màn hình TV **không** nhận xe tăng, không có màu và không bao giờ làm Host.

### Luật kết nối & vai trò
- **Khôi phục kết nối bằng token 256-bit**: Màn hình TV và mỗi điện thoại lưu token riêng trong `localStorage` và từ chối kết nối trùng lặp đang hoạt động cho cùng token.
- **Điện thoại mất kết nối**: Xe tăng đứng yên trên bản đồ, miễn nhiễm sát thương (`disabled: true`), vẫn giữ va chạm vật lý, không ăn vật phẩm / không chiếm điểm / không bị tên lửa đuổi. Nếu không kết nối lại sau **10 phút**, xe bị xóa khỏi trận.
- **Host mất kết nối**: Quyền Host tự chuyển sang người chơi kết nối tiếp theo theo thứ tự vào phòng (không bao giờ chuyển cho TV).
- **TV mất kết nối giữa trận**: Trận đấu vẫn tiếp tục. Điện thoại có nút **Chuyển thành Màn hình (Become Display)** khi chưa có TV kết nối; người chuyển sẽ bị xóa xe ngay lập tức và bị khóa vai trò `player` trong phần còn lại của trận.
- **Phòng trống**: Khi TV vẫn kết nối nhưng không còn người chơi nào đang online, phòng tự đóng sau **5 phút**.

### Lưu ý tương thích Samsung Smart TV (Tizen WebKit)
- User-agent thực tế của **Samsung Smart TV (Tizen WebKit)** **chưa được kiểm chứng** trên thiết bị thật. Code màn hình TV đang dùng nhóm API an toàn cơ bản (Canvas 2D nhẹ, không dùng `BarcodeDetector`, không dùng Wake Lock, tự reconnect WebSocket với token trong `localStorage`). **Cần kiểm thử trực tiếp trên Samsung Smart TV thật trước khi phát hành chính thức.**

### Kiểm thử

```bash
npm run lint    # tsc --noEmit
npm test        # netcode & royale integration tests
npm run build
```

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
