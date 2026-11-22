# Nhật ký bảo trì MacroRunner (Project 2)

Mỗi yêu cầu thay đổi một mục, mới nhất ở dưới. Tiêu đề dạng
`### YYYY-MM-DD · <mã CR> · <việc đã làm>`. Nội dung nêu cách tái hiện,
phân tích ảnh hưởng, cách sửa và cách kiểm thử. Kế hoạch và danh sách CR nằm
ở [KE_HOACH_BAO_TRI.md](KE_HOACH_BAO_TRI.md).

### 2026-11-22 · Lập kế hoạch bảo trì

- **Vì sao:** nhóm chọn MacroRunner làm project 2 môn Bảo trì phần mềm. Đề
  bài cho phép dùng dự án tự có.
- **Đã làm:**
  - Tạo nhánh `baotri/project2` từ `main` (`1b70f48`), đánh dấu bản gốc
    bằng tag `baotri-goc`.
  - Lập danh sách 13 CR (3 corrective, 4 adaptive, 3 perfective, 3
    preventive). Mỗi CR có căn cứ trong code, tài liệu hoặc ảnh chụp.
- **Chưa làm:** chưa tái hiện CR-C1, C2, C3 trên bản gốc; chưa chia người
  phụ trách.

### 2026-11-22 · CR-C2 · Tái hiện trên bản gốc

- **Cách tái hiện:** test `docs/bao_tri/tai_hien/cr_c2_quota_test.dart`,
  chép vào `test/` rồi chạy `flutter test --no-pub
  test/cr_c2_quota_test.dart` trên bản gốc (`baotri-goc`). Test giả lập
  Gemini luôn trả HTTP 429 ("20 requests per day") và cho người dùng quét 5
  lần liên tiếp trong cùng một ngày.
- **Kết quả:** test thất bại đúng như dự đoán. App gửi **5 request** cho 5 lần
  quét (`Expected: <1>, Actual: <5>`). Lần quét nào cũng báo hết lượt rồi mới
  chuyển sang offline, nghĩa là mỗi lần người dùng chờ thêm một lượt gọi mạng
  mà biết chắc sẽ bị từ chối.
- **Nguyên nhân trong code:** `OnlineRecognizer.recognize`
  (`lib/services/online_recognizer.dart`) chỉ ném
  `OnlineFailure.quota` khi gặp 429, không lưu lại thời điểm hết lượt.
  `docs/CHE_DO_ONLINE.md` mục 6 cũng ghi phần tạm ngừng tới nửa đêm giờ Thái
  Bình Dương là chưa làm.
- **Kết luận:** CR-C2 được xác nhận là lỗi. Test này sẽ được đưa vào `test/`
  cùng lúc với bản sửa, để kiểm tra hồi quy.
- **Ghi chú môi trường:** trong worktree, `flutter test` báo "Building with
  plugins requires symlink support" vì Windows chưa bật Developer Mode. Chạy
  với `--no-pub` thì test vẫn chạy được.

### 2026-11-22 · CR-C1, CR-C3 · Chưa tái hiện được, cần thêm dữ liệu

- **CR-C1 (detector báo nhầm dưa leo, cà chua):** cần ảnh để chạy detector.
  Trên máy chỉ có file nhãn FoodInsSeg
  (`D:\ClaudeArchive\nlcn-scratchpad-0aee7cad\foodinsseg\annotations`),
  không có 459 ảnh test. Ảnh lỗi gốc ("Cucumber, tomato 31%") là ảnh chụp
  màn hình người dùng gửi, không có trong repo. Cần một trong hai: tải lại
  ảnh test FoodInsSeg, hoặc người dùng gửi vài ảnh đĩa cơm thật bị báo nhầm.
- **CR-C3 (thông báo nhắc tới trễ, dồn một lúc):** code xác nhận cả nhắc bữa
  ăn (`reminder_service.dart`) và nhắc uống nước
  (`water_reminder_service.dart`) đều dùng
  `AndroidScheduleMode.inexactAllowWhileIdle`. Manifest không xin quyền
  báo thức chính xác. Với chế độ này Android được phép dời giờ báo khi máy
  ở chế độ Doze, và Xiaomi còn hạn chế app chạy nền thêm. Muốn tái hiện cần
  điện thoại kết nối adb để đọc `dumpsys alarm` (giờ hẹn và khung cho phép
  dời của từng thông báo), và xem giờ nhắc người dùng đã đặt trong Cài đặt.
  Lúc kiểm tra, adb không thấy điện thoại nào.
