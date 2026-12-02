# BÉ VUI HỌC — Web + Mobile (PWA, TinyVoca-Vi)

Một **ứng dụng web đa nền tảng** dành cho hai bé mầm non chuẩn bị vào lớp 1. Chạy được trên Android, iPhone/iPad và Windows từ cùng **một đường link HTTPS**. Có thể thêm vào màn hình chính như app PWA. Không phải file APK hay ứng dụng phát hành trên kho ứng dụng.

## Triển khai Cloudflare Workers

- Mã nguồn chính: repository `tientranqldd-maker/be-vui-hoc`, nhánh `main`.
- `wrangler.jsonc` dùng **một Worker chính thức** `be-vui-hoc`: `main=./src/worker.js` và `assets.directory=./public`, `assets.binding=ASSETS`. Binding hợp lệ vì có Worker script. Các trang học vẫn được phục vụ như Static Assets.
- Workflow triển khai hiện hành: `.github/workflows/deploy-worker.yml` (chạy thủ công sau khi đã kiểm tra), cần GitHub Secrets Cloudflare được cấu hình riêng.
- Không nhập khóa API vào source. Phải chạy `node scripts/check-vietnamese-voices.cjs` và `node scripts/check-kidclub-vietnamese.cjs` trước khi triển khai.

## Các chức năng hiện hành

- Bài học chữ cái, số đếm, hình khối và kỹ năng tương tác; hồ sơ và tiến độ của hai bé lưu riêng ở `localStorage`.
- Kidclub Rung chuông vàng tiếng Anh (30 câu) vẫn sử dụng trình đọc tiếng Anh của Chrome/thiết bị với tốc độ dành cho bé lớp Lá.
- Kidclub Rung chuông vàng tiếng Việt (20 câu) và bài học chính sử dụng **TinyVoca-Vi v0.2.2**: tạo âm thanh tiếng Việt trực tiếp trong trình duyệt qua ONNX Runtime Web/WASM và phát PCM bằng Web Audio API.
- Có 3 giọng nữ miền Bắc: Quỳnh Anh (mặc định), Trúc Ly, Mai Anh; tốc độ Chậm/Vừa/Nhanh, lựa chọn lưu trên thiết bị.
- Không dùng `speechSynthesis` của Windows để đọc tiếng Việt, không tạo sẵn MP3, không có API tính phí cho mỗi lượt phát.
- Model ONNX ~14,3 MB được Chrome tải qua **chính tên miền của app** (`/tiny-voca/assets/tiny-voca-vi-v0.2.2.onnx`), không truy cập Hugging Face từ trình duyệt. Worker chuyển tiếp model công khai từ Hugging Face và cache tại Cloudflare khi có thể; thiết bị cũng lưu Cache Storage. ONNX Runtime Web 1.20.1 vẫn tải từ jsDelivr. **Lần tải đầu cần Internet và Worker truy cập được nguồn model**; sử dụng ngoại tuyến về sau phụ thuộc cache trên trình duyệt.
- Để kiểm tra đúng phiên bản Worker đã triển khai, mở `/tiny-voca/health`: kết quả phải báo `delivery=cloudflare-same-origin-proxy`. Đây chỉ là kiểm tra đường dẫn Worker, không xác nhận nguồn model đã tải thành công.
- Chạy `node scripts/check-tts-model-route.cjs` để kiểm tra logic proxy và cache trước triển khai. Không dùng URL model của bên thứ ba trong mã chạy tại trình duyệt.
- Nếu tải model thất bại hoặc trình duyệt không hỗ trợ WebAssembly/Web Audio, giao diện thông báo lỗi; trò chơi vẫn cho bé trả lời câu hỏi bằng hình và chữ.

## Hạn chế và kiểm định giọng

TinyVoca-Vi là mô hình AI do bên thứ ba phát hành, giọng đọc **chưa được giáo viên xác minh từng câu** và có thể phát âm sai một số tên riêng hoặc từ khó. Cần kiểm thử thực tế trên Windows X-Lite, Android và iPhone; đây không phải bộ chấm điểm phát âm của trẻ.

Tất cả suy luận AI diễn ra trong trình duyệt. Cloudflare chỉ chuyển tiếp trọng số model công khai từ Hugging Face; không gửi nội dung câu hỏi sang API suy luận. Dữ liệu thành tích học tập vẫn chỉ nằm trong bộ nhớ cục bộ của thiết bị.

**Giấy phép:** TinyVoca-Vi Apache-2.0 và các ghi chú giấy phép nằm trong `public/tiny-voca/LICENSE`, `public/tiny-voca/THIRD_PARTY_LICENSES.md`.

## Cấu trúc

```text
public/index.html             Điểm vào web
public/app.js                 Bài học tương tác, hai hồ sơ, âm thanh
public/styles.css             Giao diện responsive light
public/scene.svg              Tranh lớp học
public/teacher.svg            Nhân vật cô giáo
public/tiny-voca-client.js    Bộ phát TTS Việt PCM dùng chung trong trình duyệt
public/tiny-voca/worker.js    ONNX Runtime Web Worker (TinyVoca-Vi)
public/tiny-voca/g2p.js       Bộ phân tích chữ/dấu tiếng Việt, Apache-2.0
src/worker.js                Proxy model ONNX cùng tên miền + phục vụ Static Assets
public/icons/                 Biểu tượng PWA
public/manifest.webmanifest   PWA
public/sw.js                  Offline cache và làm mới phiên bản
.github/workflows/pages.yml   (Tùy chọn) GitHub Pages
```

## Quyền riêng tư

Chưa có tài khoản hoặc máy chủ dữ liệu. Tên và thành tích của hai bé được lưu trên thiết bị, không gửi về backend. Trẻ không cần cung cấp hình ảnh hoặc bản ghi âm. Không nhập dữ liệu nhạy cảm vào repository GitHub công khai.
