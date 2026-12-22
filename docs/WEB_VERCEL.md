# Bản web của MacroRunner trên Vercel

Bản web dành cho bạn bè và người thân dùng thử, nhất là người dùng iPhone
(người dùng Android cài APK ở mục Releases trên GitHub). Host miễn phí trên
Vercel, gói Hobby.

## 1. Cách hoạt động
- App Flutter build thành web tĩnh (`flutter build web`), Vercel phục vụ thư
  mục `build/web`.
- Nút Quét gửi ảnh tới hàm `api/scan.js`, chạy trên cùng site. Hàm này giữ
  khoá Claude trong biến môi trường của Vercel, kiểm tra mã
  mời và số lần quét trong ngày, dựng đúng request mà app Android gửi, rồi
  chỉ trả về danh sách món (lớp, tên, số gam). Logic nằm ở
  `web_relay/relay.js`, có test chạy bằng `npm test`.
- Prompt và schema đọc từ `assets/models/online_classes.json` và
  `detector_classes.txt`, giống app. Test so với
  `test/fixtures/gemini_request.json` để server và app luôn gửi cùng một
  câu lệnh.
- kcal và macro vẫn lấy từ CSV có nguồn của app. AI chỉ cho biết món gì và
  đoán số gam.

## 2. Khác với bản Android
| | Android | Web |
|---|---|---|
| Nhận diện trên máy (3 model TFLite) | Có | Không: `tflite_flutter` cần `dart:ffi`, web không có |
| Quét bằng AI | Bản dev test, tự dán khoá | Qua `/api/scan`, nhập mã mời |
| Model AI | 5 model | Claude Haiku 5.5 |
| Nhắc ăn, nhắc uống nước | Có | Không: trình duyệt không hiện được thông báo đã hẹn khi trang đóng |
| Widget màn hình chính, thu ảnh để train | Có | Không |
| Dữ liệu | SQLite trên máy | SQLite (WebAssembly) lưu trong IndexedDB của trình duyệt |

Dữ liệu web nằm trong trình duyệt của từng người. Xoá dữ liệu trình duyệt
hay đổi máy là mất, nên dặn mọi người dùng **Sao lưu** trong Cài đặt.

Muốn có biểu tượng như app: trên iPhone mở link bằng Safari → Chia sẻ →
"Thêm vào Màn hình chính"; trên Android mở bằng Chrome → menu → "Thêm vào màn
hình chính".

## 3. Deploy lần đầu (người dùng tự làm, khoảng 10 phút)
1. Vào <https://vercel.com/signup>, chọn **Continue with GitHub**, chọn gói
   **Hobby** (miễn phí, không cần thẻ).
2. **Add New → Project**, chọn repo `JimeaVV/nlcn`, bấm **Import**.
   - Vercel tự nhận nhầm repo là FastAPI vì có thư mục `backend/`. Phải sửa
     **Root Directory** về thư mục gốc và **Application Preset** thành
     **Other**. Các lệnh build đã có trong `vercel.json`.
   - Trang Import chỉ deploy được nhánh `main`. Muốn chạy nhánh khác thì ở
     cuối trang **New Project** chọn **Create an empty project**, vào
     **Settings → Git** nối repo, vào **Settings → Environments →
     Production** đổi nhánh, rồi **Deployments → ⋯ → Create Deployment**.
     Ngày 22/12/2026 project `macrorunner` được tạo theo cách này với nhánh
     `feature/web-vercel`.
   - Mỗi lần push lên nhánh Production, Vercel tự build lại bản chính.
3. Trước khi bấm Deploy, mở **Environment Variables** và thêm:

   | Tên | Bắt buộc | Giá trị |
   |---|---|---|
   | `INVITE_CODES` | Có | Các mã mời, cách nhau bằng dấu phẩy, ví dụ `nha-minh,ban-be-lop`. Mỗi nhóm người một mã để dễ khoá riêng. |
   | `ANTHROPIC_API_KEY` | Có | Khoá lấy từ Claude Console. |
   | `DAILY_LIMIT` | Không | Số lần quét mỗi mã mỗi ngày, mặc định 30. Chỉ có tác dụng khi có Upstash (bước 5). |
   | `ALLOWED_MODELS` | Không | Mặc định `haiku`. |

   Chỉ dán khoá vào trang của Vercel, không gửi vào chat và không đưa vào
   code. Vercel giữ khoá phía server, trình duyệt không bao giờ thấy.
4. Bấm **Deploy**. Lần đầu mất khoảng 5–10 phút vì Vercel phải tải Flutter
   3.44.4. Xong sẽ có link dạng `https://<tên-project>.vercel.app`.
5. (Nên làm) Giới hạn số lần quét mỗi ngày: trong project chọn **Storage →
   Create Database → Upstash for Redis** (gói Free), nối với project. Vercel
   tự thêm `UPSTASH_REDIS_REST_URL` và `UPSTASH_REDIS_REST_TOKEN`. Bấm
   **Redeploy**. Không có bước này thì mã mời vẫn được kiểm tra nhưng không
   giới hạn số lần quét.
6. (Nên làm) Vào Claude Console → **Billing → Limits**, đặt giới hạn
   chi tiêu tháng, ví dụ 5 USD.
7. Gửi link và mã mời cho mọi người. Họ mở **Cài đặt → Nhận diện món bằng
   AI**, nhập mã, bật công tắc và đồng ý gửi ảnh.

Muốn dùng lại Gemini: thêm `OnlineModel.lite` vào `relayModels`
(`lib/services/online_recognizer.dart`), đặt `ALLOWED_MODELS=lite,haiku` và
`GEMINI_API_KEY`, rồi sửa lại lời xin đồng ý gửi ảnh cho có tên Google.

Đổi mã mời hay khoá: sửa biến môi trường trong **Settings → Environment
Variables**, rồi **Redeploy**.

## 4. Lỗi hay gặp
- **Quét báo "AI bị lỗi", log của hàm có `Claude key was refused` hoặc
  báo hết credit:** khoá Claude sai hoặc tài khoản Claude Console hết tiền.
- **(Khi dùng Gemini) log của hàm có `Gemini HTTP 402 ... prepayment
  credits are depleted`:** project Google AI Studio của khoá đã hết tín
  dụng trả trước. Vào AI Studio nạp thêm hoặc tạo khoá ở project dùng gói
  miễn phí. Ngày 12/12/2026 khoá trên máy người A đang bị lỗi này.
- **"Hôm nay đã hết lượt quét bằng AI":** mã mời đã dùng hết `DAILY_LIMIT`,
  hoặc Gemini hết lượt miễn phí trong ngày. Lượt mới tính từ nửa đêm giờ
  Thái Bình Dương (khoảng 15:00 giờ Việt Nam).
- **"Mã mời không đúng":** mã không có trong `INVITE_CODES`, hoặc đã sửa
  biến mà chưa Redeploy.
- **Build trên Vercel lỗi lúc tải Flutter:** xem log của bước Install.
  `tool/web/vercel_build.sh` tự cài `unzip` nếu thiếu. Nếu vẫn lỗi, có thể
  build web bằng GitHub Actions rồi deploy bằng Vercel CLI (cần tạo
  `VERCEL_TOKEN`); việc này chưa làm.
- Log của hàm: project trên Vercel → **Logs**. Log không bao giờ in khoá.

## 5. Thử trên máy tính
```bash
flutter build web --release
npm ci
INVITE_CODES=thu-nghiem ANTHROPIC_API_KEY=... node web_relay/dev_server.js
```
Mở <http://localhost:8787>, nhập mã `thu-nghiem` trong Cài đặt. Đặt khoá
bằng biến môi trường của máy, không ghi vào file nào trong repo.

Test của relay: `npm test`. Test của app ở chế độ relay:
`flutter test test/online_relay_test.dart`.

## 6. Bảo mật
- Khoá chỉ nằm trong biến môi trường của Vercel. `tool/check_secrets.py`
  vẫn chặn khoá lọt vào repo.
- Relay chỉ nhận model trong `ALLOWED_MODELS`, ảnh JPEG tối đa 3 MB, tự dựng
  prompt (không chuyển tiếp câu lệnh tuỳ ý), và chỉ trả lớp, tên, số gam.
- Ai có mã mời đều quét được tới giới hạn trong ngày. Lộ mã thì xoá mã đó
  khỏi `INVITE_CODES` và Redeploy.
- Số đếm trong Upstash dùng mã đã băm, không lưu mã gốc. Relay không lưu ảnh.
