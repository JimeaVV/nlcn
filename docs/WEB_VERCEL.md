# Bản web của MacroRunner trên Vercel

Bản web dành cho bạn bè và người thân dùng thử, nhất là người dùng iPhone
(người dùng Android cài APK ở mục Releases trên GitHub). Host miễn phí trên
Vercel, gói Hobby.

## 1. Cách hoạt động
- App web nằm trong `webapp/`: React, TypeScript, three.js, build bằng Vite
  (`npm run build --prefix webapp`), Vercel phục vụ thư mục `webapp/dist`.
  Đây là bản viết lại, không dùng code Flutter; app Android vẫn là Flutter.
- Thuật toán gợi ý được port sang TypeScript (`webapp/src/engine`). Test so
  với kết quả của bản Dart trong `webapp/test/fixtures/engine-parity.json`;
  sửa `lib/engine` thì chạy lại `dart run tool/web/engine_parity.dart`.
- Nút Quét gửi ảnh tới hàm `api/scan.js`, chạy trên cùng site. Hàm này giữ
  khoá Claude trong biến môi trường của Vercel, kiểm tra mã
  mời và số lần quét trong ngày, dựng đúng request mà app Android gửi, rồi
  chỉ trả về danh sách món (lớp, tên, số gam). Logic nằm ở
  `web_relay/relay.js`, có test chạy bằng `npm test`.
- App web gửi yêu cầu bản 2 (`"v": 2`): AI gọi tên bất kỳ món nào, server
  tra tên đó trong 3.066 món có nguồn (`assets/data/foods`, cách làm ở
  `docs/web_react/FOOD_DATA.md`). Yêu cầu bản 1 của app cũ vẫn chạy, prompt
  và schema đọc từ `assets/models/online_classes.json` và
  `detector_classes.txt`.
- kcal và macro luôn lấy từ CSV có nguồn. AI chỉ cho biết món gì và đoán số
  gam. Món tra không chắc thì app bắt người dùng chọn, không tự điền số.
- `vercel.json` đặt cả chính sách bảo mật của trang (CSP): trang chỉ được tải
  mã, ảnh và gọi mạng tới chính site đó.

## 2. Khác với bản Android
| | Android | Web |
|---|---|---|
| Nhận diện trên máy (3 model TFLite) | Có | Không: `tflite_flutter` cần `dart:ffi`, web không có |
| Quét bằng AI | Bản dev test, tự dán khoá | Qua `/api/scan`, nhập mã mời |
| Món nhận ra được | 91 món và 21 lớp | 3.066 món |
| Model AI | 5 model | Claude Haiku 5.5 |
| Nhắc ăn, nhắc uống nước | Có | Không: trình duyệt không hiện được thông báo đã hẹn khi trang đóng |
| Widget màn hình chính, thu ảnh để train | Có | Không |
| Dữ liệu | SQLite trên máy | IndexedDB của trình duyệt |

Dữ liệu web nằm trong trình duyệt của từng người. Xoá dữ liệu trình duyệt
hay đổi máy là mất, nên dặn mọi người dùng **Sao lưu** trong Cài đặt. File
sao lưu dùng chung được giữa app Android và web.

Ai từng dùng bản web Flutter thì lần đầu mở bản mới, dữ liệu cũ trong trình
duyệt được chuyển sang tự động; bản cũ giữ nguyên, không bị xoá.

Mở được khi không có mạng (sau lần mở đầu), trừ Quét và cảnh 3D mở đầu nếu
chưa từng xem.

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
   | `DEVICE_DAILY_LIMIT` | Không | Số ảnh mỗi máy quét được mỗi ngày, mặc định 7, đặt 0 để ngừng quét. Chạy ngay, không cần Upstash. |
   | `DAILY_LIMIT` | Không | Số lần quét mỗi mã mỗi ngày, mặc định 30, đặt 0 để ngừng quét. Chỉ có tác dụng khi có Upstash (bước 5). |
   | `ALLOWED_MODELS` | Không | Mặc định `haiku`. |

   Chỉ dán khoá vào trang của Vercel, không gửi vào chat và không đưa vào
   code. Vercel giữ khoá phía server, trình duyệt không bao giờ thấy.
4. Bấm **Deploy**. Build không còn phải tải Flutter. Xong sẽ có link dạng `https://<tên-project>.vercel.app`.
5. (Nên làm) Giới hạn số lần quét mỗi ngày: trong project chọn **Storage →
   Create Database → Upstash for Redis** (gói Free), nối với project. Vercel
   tự thêm `KV_REST_API_URL` và `KV_REST_API_TOKEN` (hoặc hai biến
   `UPSTASH_REDIS_REST_...`; server nhận cả hai kiểu). Bấm
   **Redeploy**. Không có bước này thì mã mời vẫn được kiểm tra và
   mỗi máy vẫn chỉ quét được 7 ảnh một ngày, nhưng tổng số lần quét của một
   mã thì không giới hạn.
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
- **"Hết lượt quét hôm nay":** máy đó đã quét đủ `DEVICE_DAILY_LIMIT` ảnh,
  lượt mới tính từ 0 giờ Việt Nam. Nếu mã mời dùng hết `DAILY_LIMIT` thì lượt
  mới tính từ nửa đêm giờ Thái Bình Dương (khoảng 15:00 giờ Việt Nam).
- **Số ảnh của mỗi máy đếm thế nào:** server gửi cho trình duyệt một cookie có
  chữ ký, ghi ngày và số ảnh đã quét. Người dùng không sửa được số, nhưng xoá
  dữ liệu trình duyệt, đổi trình duyệt hay mở tab ẩn danh thì được đếm lại từ
  đầu. Muốn chặn chắc hơn thì nối thêm Upstash (bước 5).
- **"Mã mời không đúng":** mã không có trong `INVITE_CODES`, hoặc đã sửa
  biến mà chưa Redeploy.
- **Build trên Vercel lỗi:** chạy `npm ci --prefix webapp` rồi
  `npm run build --prefix webapp` trên máy, đúng hai lệnh Vercel chạy.
- **Muốn quay về bản cũ:** trên Vercel mở **Deployments**, chọn bản trước đó
  → **Instant Rollback**. Dữ liệu người dùng ghi trong bản mới không hiện ở
  bản cũ.
- **Log của hàm có `No daily limit per invite code`:** chưa nối Upstash (bước
  5), nên chỉ còn giới hạn theo từng máy.
- Log của hàm: project trên Vercel → **Logs**. Log không bao giờ in khoá.

## 5. Thử trên máy tính
```bash
npm ci
npm ci --prefix webapp
npm run build --prefix webapp
INVITE_CODES=thu-nghiem ANTHROPIC_API_KEY=... node web_relay/dev_server.js
```
Mở <http://localhost:8787>, nhập mã `thu-nghiem` trong Cài đặt. Đặt khoá
bằng biến môi trường của máy, không ghi vào file nào trong repo.

Sửa giao diện thì chạy `npm run dev --prefix webapp` (cổng 5173, sửa là
thấy ngay).

Test của relay: `npm test`. Test của app web: `npm test --prefix webapp`.

## 6. Bảo mật
- Khoá chỉ nằm trong biến môi trường của Vercel. `tool/check_secrets.py`
  vẫn chặn khoá lọt vào repo.
- Relay chỉ nhận model trong `ALLOWED_MODELS`, ảnh JPEG tối đa 3 MB, tự dựng
  prompt (không chuyển tiếp câu lệnh tuỳ ý), và chỉ trả lớp, tên, số gam.
- Ai có mã mời đều quét được tới giới hạn trong ngày. Lộ mã thì xoá mã đó
  khỏi `INVITE_CODES` và Redeploy.
- Số đếm trong Upstash dùng mã đã băm, không lưu mã gốc. Relay không lưu ảnh.
