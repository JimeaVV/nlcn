# OptiFit — Ghi chép quá trình thực hiện (NLCN)

File này ghi lại **đã làm gì, vì sao làm vậy và kết quả ra sao** qua từng giai
đoạn, để làm tư liệu viết báo cáo niên luận chuyên ngành (NLCN). Mỗi khi có
thay đổi đáng kể thì bổ sung một mục mới vào phần *Nhật ký*, ghi rõ ngày,
commit và kết quả kiểm thử.

- Repo NLCN: <https://github.com/JimeaVV/nlcn> (từ 2026-10-17; giữ toàn bộ
  lịch sử commit). Repo NLCSN cũ: <https://github.com/JimeaVV/nlcsn>, giữ
  nguyên, không cập nhật thêm.
- Nền tảng: Flutter (Android), chạy **hoàn toàn offline**: SQLite lưu dữ
  liệu, engine gợi ý viết bằng Dart thuần.
- Xuất phát điểm: sản phẩm NLCSN (OptiFit 1.0, có backend FastAPI), sau đó
  nâng cấp dần lên NLCN.

---

## 1. Nhật ký theo mốc

### 2026-10-16 · Rà soát hiện trạng trước khi nâng cấp
- **Kết quả kiểm tra:** `flutter analyze` không có lỗi, `flutter test` đạt
  76/76.
- **Điểm mạnh:** engine Dart thuần chạy trên isolate riêng, có migration
  SQLite, test đầy đủ.
- **Vấn đề phát hiện:**
  - Phần lớn code mới **chưa được commit**.
  - Repo còn file rác: file khoá Word `~$*.docx`, `render.yaml` cũ.
  - Giao diện lẫn lộn tiếng Việt và tiếng Anh; lỗi từ engine hiện thẳng
    tiếng Anh cho người dùng.
  - Dữ liệu bài tập chỉ đóng gói 96/2918 bài (7 bài Beginner, 0 bài Pro);
    thực phẩm chỉ có 9 món tinh bột, toàn tên tiếng Anh, chưa có món Việt.
  - Branch & Bound chỉ cắt nhánh theo protein; Progressive Overload chưa
    dùng lịch sử tập.
  - `applicationId` vẫn là `com.example.nlcsn`; bản release ký bằng debug key.

### 2026-10-16 · Commit phần chạy offline (`c1680a5`) và dọn repo (`a058671`)
- Chuyển engine gợi ý từ Python/FastAPI sang Dart chạy trên máy; dữ liệu
  đóng gói trong `assets/data/recommendations.json`; bỏ quyền INTERNET ở
  bản release.
- Thêm màn Hồ sơ: mục tiêu giảm/giữ/tăng cân, tự đặt calo và protein, ghi
  cân nặng theo ngày kèm biểu đồ. SQLite lên version 3 mà không mất dữ liệu cũ.
- Dọn repo: gỡ `render.yaml`, file khoá Word, tài liệu cũ (vẫn còn trong
  lịch sử git).

### 2026-10-16 · Đa ngôn ngữ Việt/Anh (`9ab611d`)
- **Làm gì:**
  - Dùng `flutter_localizations` và `gen-l10n`.
  - Chuỗi hiển thị nằm trong `lib/l10n/app_vi.arb` (file gốc) và
    `app_en.arb`.
  - Thêm mục chọn **Ngôn ngữ** trong Cài đặt; mặc định tiếng Việt, lựa chọn
    lưu bằng `shared_preferences`.
- **Quyết định kỹ thuật:**
  - Engine không sinh câu chữ hiển thị nữa, mà ném lỗi có mã:
    `NutritionTargetError`, `MealPlanUnavailableError`,
    `RecommendationErrorCode`. Giao diện dịch mã thành câu theo ngôn ngữ
    đang chọn, thay cho cách so khớp chuỗi tiếng Anh dễ vỡ trước đây.
  - Lời khuyên Progressive Overload được dựng lại từ mã `action` đã lưu, nên
    lịch sử cũ cũng hiển thị đúng ngôn ngữ.
  - Định dạng số theo locale: `1.800,5` (vi) và `1,800.5` (en).
- **Kiểm thử:** analyze sạch, 79/79 test (thêm test đổi ngôn ngữ).

### 2026-10-16 · Nhật ký ăn uống (`d4806b1`)
- **Vì sao:** muốn có tính năng quét đồ ăn bằng camera thì trước tiên app
  phải có chỗ ghi lại *những gì đã ăn*. Trước đó app chỉ gợi ý thực đơn,
  không ghi nhận lượng ăn thực tế.
- **Làm gì:**
  - Tab **Nhật ký**: ghi món theo ngày và theo bữa (sáng/trưa/tối/phụ).
    - Chọn thực phẩm có sẵn trong dữ liệu và nhập số gram; hoặc
    - tự nhập món ngoài theo calo/macro.
  - Tổng calo/protein trong ngày được so với mục tiêu trong hồ sơ.
  - Nút **"Ghi vào nhật ký hôm nay"** ghi cả thực đơn gợi ý trong một
    transaction, mỗi thực đơn chỉ ghi một lần.
  - Cài đặt chuyển thành icon bánh răng trên AppBar để nhường chỗ cho tab mới.
- **Thiết kế dữ liệu:** SQLite version 4 thêm bảng `food_log`.
  - Mỗi dòng lưu **ảnh chụp dinh dưỡng** tại lúc ghi, để cập nhật dataset sau
    này không làm đổi số liệu các ngày cũ.
  - Có cột `source` (`manual` / `mealPlan` / `camera`) và `confidence`, chừa
    sẵn cho model nhận diện món ăn sau này.
- **Lỗi phát hiện nhờ test:** món ghi bằng `DateTime.now()` bị coi là "ngày
  tương lai" vì so sánh có kèm giờ. Đã sửa thành so sánh theo ngày.
- **Kiểm thử:** analyze sạch, 92/92 test (migration v4, model, màn Nhật ký,
  nút ghi thực đơn).

### 2026-10-17 · Chốt hướng nhận diện, phân công nhóm và lịch 8 tuần
- **Yêu cầu làm rõ:** không chỉ nhận ra "cơm tấm", mà còn phải biết dĩa
  **có những thành phần nào** (sườn, trứng, cơm, bì…) thì mới tính calo theo
  từng phần được.
- **Quyết định:**
  - Dùng **một model hai đầu ra** (multi-task) trên cùng backbone ImageNet:
    - đầu `dish`: phân loại món (softmax);
    - đầu `components`: nhận diện nhiều nhãn thành phần (sigmoid).
  - Cách này đủ để biết có hay không có từng thành phần, mà công gán nhãn chỉ
    là tick chọn, rẻ hơn vẽ khung nhiều.
  - **YOLO** chuyển xuống tuần 5–7, chỉ dùng để **đếm số lượng** và gợi ý
    khẩu phần; có phương án bỏ YOLO nếu đến tuần 4 chậm tiến độ.
- **Phân công:**
  - Người A lo app và dữ liệu dinh dưỡng;
  - Người B lo dữ liệu ảnh và model;
  - cả hai cùng gán nhãn khung ở giai đoạn YOLO.
- **Tài liệu mới:**
  - [MODEL_CONTRACT.md](MODEL_CONTRACT.md): bản nháp 20 món, 24 thành phần,
    định dạng `labels.csv`, đầu vào/đầu ra của model, ngưỡng hiển thị;
  - [PHAN_CONG.md](PHAN_CONG.md): vai trò, lịch 19/10 – 13/12/2026, mốc an
    toàn ở tuần 4, quy trình git theo branch và Pull Request.
- `dataset/vnfood/` được thêm vào `.gitignore` để không commit ảnh.

### 2026-10-17 · Tách repo riêng cho NLCN
- Tạo repo công khai **JimeaVV/nlcn** và push toàn bộ lịch sử commit, để vẫn
  thấy được quá trình nâng cấp từ NLCSN lên NLCN.
- Trong repo trên máy: `origin` trỏ về `nlcn`; repo cũ đổi tên remote thành
  `nlcsn` và không push lên đó nữa.
- Bạn cùng nhóm clone từ repo mới:
  `git clone https://github.com/JimeaVV/nlcn.git`.

### 2026-10-17 · Chuẩn bị tuần 1: đổi Application ID, khung dữ liệu dinh dưỡng
- **Phân vai:** JimeaVV là Người A (App + dinh dưỡng), vì đã nắm code app từ
  NLCSN; bạn cùng nhóm là Người B (dữ liệu ảnh + model).
- **Application ID:** đổi từ `com.example.nlcsn` sang
  `io.github.jimeavv.optifit` (Android, iOS, macOS, Linux); `MainActivity`
  chuyển sang package mới.
  - Lưu ý: bản đã cài với ID cũ sẽ không cập nhật lên được, phải gỡ cài đặt
    trước. Lịch sử trên máy đó cũng mất theo.
- **Khung dữ liệu** `assets/data/vn_food/`:
  - `components.csv`: 24 thành phần + 16 dòng "nền" (nước dùng, nước chấm,
    vỏ bánh), đã có mã, tên Việt/Anh và đơn vị tự nhiên;
  - `dishes.csv`: 94 dòng thành phần thường gặp của 20 món;
  - mọi cột số liệu để trống, chờ điền từ nguồn chính thức.
- **Script** `tool/check_vn_food.py`: kiểm tra mã khớp contract, số liệu hợp
  lý, đủ nguồn và báo tiến độ điền. Đã thử với dữ liệu có lỗi cố ý: bắt đủ cả
  4 lỗi.
- Bắt đầu làm theo branch (`chore/week1-setup`) và Pull Request như đã thống
  nhất.

### 2026-10-17 · Cài GitHub CLI, PR đầu tiên và CI
- Cài **GitHub CLI** (`gh` 2.102.0) để mở, gộp và theo dõi Pull Request từ
  terminal. PR #1 (đổi Application ID, khung dữ liệu dinh dưỡng) được gộp
  vào `main` tại commit `bafdf42`.
- Thêm **CI bằng GitHub Actions** (`.github/workflows/ci.yml`), chạy cho mỗi
  PR vào `main` và mỗi lần push lên `main`:
  - job `flutter`:
    - kiểm tra file dịch trong `lib/l10n` khớp với `flutter gen-l10n`
      (tránh quên sinh lại);
    - chạy `flutter analyze` và `flutter test` trên máy Ubuntu sạch, cùng
      phiên bản Flutter 3.44.4 với máy phát triển;
  - job `data`: chạy `tool/check_vn_food.py` để kiểm tra bảng dinh dưỡng.
- **Lý do:**
  - nhóm 2 người cùng gộp code vào `main`;
  - CI chạy trên môi trường sạch, nên bắt được lỗi kiểu "máy tui chạy được"
    và lỗi chỉ xuất hiện khi gộp hai branch, kể cả khi ai đó quên tự chạy
    test.

### 2026-10-17 · Dọn lịch sử commit
- Bỏ dòng đồng tác giả `Co-Authored-By` (do công cụ AI tự thêm) khỏi 9
  commit trên `main` bằng `git filter-branch`, rồi force-push. Nội dung code
  không đổi: so sánh cây thư mục trước và sau không có khác biệt.
- Vì vậy mã commit đã đổi. Các mã ghi trong file này là mã mới.
- Từ nay commit không thêm dòng đồng tác giả. Việc có dùng AI hỗ trợ lập
  trình sẽ được nêu rõ trong báo cáo.

### 2026-10-17 · Sắp xếp lại điều hướng, thêm màn Hôm nay và nút Quét
- **Vấn đề khi chạy thử trên điện thoại:**
  - thanh dưới có 5 nút, mỗi nút chỉ rộng khoảng 72 px nên chữ "Tập luyện"
    bị xuống dòng;
  - nếu thêm camera thì thành 6 nút.
- **Quyết định:**
  - Thanh dưới còn **Hôm nay · Ăn uống · 📷 Quét · Tập luyện · Hồ sơ**,
    chia đều hai bên nút Quét.
  - Quét là **nút hành động nổi** ở chính giữa (tròn, nổi lên khỏi thanh,
    gradient), không phải một tab.
  - Các màn cùng nhóm gộp lại bằng **tab con ở trên**:
    - Ăn uống: *Nhật ký · Thực đơn · Đã lưu*;
    - Tập luyện: *Buổi tập · Lịch sử*.
  - Tab Lịch sử cũ được chia vào đúng nhóm; nút "Xóa toàn bộ lịch sử" chuyển
    sang Cài đặt (mục Dữ liệu).
- **Màn Hôm nay mới:** calo và protein đã ăn so với mục tiêu, cân nặng mới
  nhất và thay đổi 7 ngày, số bài đã tập trong ngày, buổi tập gần nhất, kèm
  các nút đi nhanh (Mở nhật ký, Quét, Ghi cân nặng, Tạo buổi tập).
- **Màn Quét tạm thời:** trong lúc chưa có model, cho ghi món thủ công vào
  nhật ký hôm nay. Sau này đây cũng là đường dự phòng khi model nhận sai.
- **Chi tiết kỹ thuật:**
  - Tab con giữ trạng thái khi lướt qua lại (`AutomaticKeepAliveClientMixin`),
    nên thực đơn vừa tạo không bị mất.
  - Chữ trên thanh dưới luôn một dòng, tự thu nhỏ khi hẹp; cỡ chữ hệ thống
    được giới hạn ở 1,3 lần bên trong thanh.
  - Test phát hiện thanh dưới bị tràn 9 px khi bật chữ cỡ lớn; đã sửa.
- **Kiểm thử:** analyze sạch, 98/98 test (thêm test thanh điều hướng, tab
  con, Hôm nay, Quét, Lịch sử tách đôi, xóa lịch sử trong Cài đặt).

### 2026-10-17 · Khóa ký phát hành và tự đăng APK lên GitHub Release
- **Vì sao:**
  - Android chỉ cho cài đè một bản cập nhật khi nó được ký bằng **cùng một
    khóa**.
  - Trước đây bản release ký bằng khóa debug, mà mỗi máy tính lại sinh một
    khóa riêng. Nên APK build ở máy này không cài đè được lên bản build ở
    máy khác hay trên CI, buộc phải gỡ app và mất dữ liệu.
- **Khóa ký:**
  - Tạo khóa RSA 2048, hiệu lực 10.000 ngày, alias `optifit`, chứng chỉ
    `CN=OptiFit, OU=NLCN, O=JimeaVV, C=VN`, SHA-256
    `e3b83ac4…7c7efb`.
  - Khóa và mật khẩu lưu **ngoài repo** (`D:\project\nlcn-keys\`, có
    README hướng dẫn sao lưu); `android/key.properties` bị git bỏ qua.
  - Gradle dùng khóa này khi có `key.properties`. Máy không có khóa (ví dụ
    máy bạn cùng nhóm) vẫn build được bằng khóa debug.
- **GitHub Actions** (`.github/workflows/release.yml`), chạy mỗi lần `main`
  thay đổi:
  - lấy khóa từ **GitHub Secrets** và build APK cho từng loại chip;
  - **kiểm tra chữ ký đúng khóa OptiFit**, sai thì dừng;
  - đăng lên bản phát hành `latest`, để bạn cùng nhóm và giảng viên tải
    thẳng về điện thoại;
  - số hiệu bản (build number) = 100 + số lần chạy, nên bản sau luôn cài
    đè được bản trước.
- **Lưu ý:** app cài bằng khóa debug trên điện thoại phải gỡ một lần để
  chuyển sang khóa mới. Từ đó trở đi, mọi bản đều cài đè được và giữ dữ liệu.

### 2026-10-17 · Nút Quét đổi kiểu theo giao diện
- **Yêu cầu:** đổi giao diện trong Cài đặt thì nút Quét cũng đổi kiểu,
  không chỉ đổi màu.
- **Bốn kiểu** (`lib/widgets/scan_button_face.dart`):

  | Giao diện | Kiểu nút Quét |
  |---|---|
  | Cyberpunk | tròn, gradient xanh neon → hồng, phát sáng hai màu |
  | Minimal Light | tròn, một màu phẳng, bóng đổ nhẹ |
  | Forest | vuông bo góc kiểu chiếc lá, gradient xanh lá → ngọc |
  | Sunset | tròn, dải vàng → cam → tím, vầng sáng như mặt trời |

- Bấm vào thì nút **nhún xuống** (thu nhỏ còn 90%).
- Trong Cài đặt, mỗi ô giao diện hiện **xem trước nút Quét** của giao diện
  đó.
- Kiểu Sunset ban đầu đặt tâm màu vàng ngay dưới icon trắng nên icon bị
  chìm. Đã đổi thành dải màu từ trên xuống, để icon nằm trên nền cam.
- **Kiểm thử:** 101/101 test (thêm test hình dạng từng kiểu, thanh dưới đổi
  theo giao diện, hiệu ứng nhún, ô xem trước trong Cài đặt).

### 2026-10-17 · Luồng quét món bằng camera (chưa có model)
- **Mục tiêu:** dựng xong toàn bộ luồng *chụp ảnh → nhận diện → xác nhận →
  ghi nhật ký* trước khi có model. Khi Người B train xong, chỉ cần cài đặt
  interface nhận diện, giao diện không phải sửa.
- **Thành phần:**
  - `image_picker`: chụp ảnh hoặc chọn từ thư viện, ảnh thu nhỏ còn tối đa
    1280 px.
  - `FoodRecognizer` (`lib/services/food_recognizer.dart`): interface theo
    contract, gồm xác suất món (softmax) và xác suất từng thành phần
    (sigmoid). Tạm dùng `NoModelRecognizer` (chưa đoán gì).
  - `VnFoodRepository` + `parseVnFoodData`: đọc `components.csv`,
    `dishes.csv` và file mới `dish_names.csv` (tên Việt/Anh của 20 món). Bộ
    đọc CSV tự viết, xử lý được ô có ngoặc kép, dấu phẩy, xuống dòng, BOM.
  - `ScanPlate`: áp ngưỡng của contract:
    - ≥ 0,6: tick sẵn;
    - 0,3–0,6: gắn nhãn "Có thể có", chờ người dùng xác nhận;
    - thành phần ngoài công thức mà model thấy chắc thì tự thêm vào;
    - phần nền (nước chấm, nước dùng) luôn được giữ.
- **Màn kết quả:**
  - Model chắc chắn (≥ 0,5) thì mở thẳng món; nếu không thì hiện top-3,
    hoặc cho chọn trong 20 món.
  - Mỗi thành phần có ô tick, nút −/+ (đơn vị tự nhiên như quả, miếng, hoặc
    gram), calo; có thể thêm thành phần khác.
  - Ghi vào nhật ký mỗi thành phần một dòng, tên dạng "Sườn nướng (Cơm
    tấm)", `source = camera`, kèm `confidence`.
- **Ràng buộc dữ liệu:** thành phần chưa có số liệu dinh dưỡng thì hiện
  "chưa có số liệu" và chặn nút ghi, cho tới khi bỏ chọn hoặc điền số liệu.
  App không bao giờ tự đoán số liệu.
- **Kiểm thử:** 111/111 test, trong đó:
  - CSV: ngoặc kép, CRLF, BOM; dữ liệu thật có đủ 20 món;
  - ngưỡng tick và câu hỏi;
  - quy đổi đơn vị sang gram;
  - luồng có model và không có model;
  - huỷ chụp ảnh;
  - đường đi từ màn Quét tới khi ghi nhật ký.

### 2026-10-17 · Camera ngay trong app, theo phong cách giao diện
- **Yêu cầu:** bấm Quét là mở camera ngay trong app (không nhảy sang app
  camera của máy). Nút thư viện ảnh nằm bên trái nút chụp, nút ghi thủ công
  bên phải, tất cả đổi kiểu theo giao diện.
- **Làm gì:**
  - Dùng plugin `camera` chính thức (CameraX trên Android), camera sau,
    độ phân giải cao, chỉ chụp ảnh nên không bật âm thanh.
  - Bố cục màn camera:
    - camera chiếm toàn màn hình;
    - **khung ngắm** dạng 4 góc, màu theo giao diện; Forest bo góc mềm,
      Cyberpunk/Sunset có phát sáng;
    - nút đóng và đèn flash ở trên;
    - dòng nhắc "Đặt dĩa hoặc tô vào giữa khung";
    - hàng dưới gồm **Thư viện · nút chụp · Ghi tay**.
  - Nút chụp là nút Quét của giao diện đang chọn, thêm vòng trắng như camera
    thật. Hai nút bên (`StyledCameraButton`) cũng đổi hình dạng và màu theo
    giao diện.
  - Lớp `ScanCamera` tách camera ra khỏi giao diện, để test dùng camera giả.
  - Camera được giải phóng khi app chạy nền và mở lại khi quay về. Có cờ
    chặn mở hai lần, vì hộp thoại xin quyền cũng làm app tạm dừng.
  - Xem ảnh xong mà không ghi thì camera chạy tiếp; ghi xong thì đóng màn
    Quét.
  - **Dự phòng:** bị từ chối quyền, máy không có camera, hoặc lệnh liệt kê
    camera bị treo quá 10 giây thì chuyển sang màn có *Chọn ảnh · Ghi thủ
    công · Thử mở camera lại*.
- **Quyền Android:**
  - Gỡ quyền **ghi âm** (`RECORD_AUDIO`) mà plugin tự thêm, vì app không
    dùng micro.
  - Camera đặt là *không bắt buộc*, để máy không có camera vẫn cài được.
  - App vẫn không có quyền INTERNET.
- **Kiểm thử:** 113/113 test, thêm các trường hợp:
  - chụp → xem kết quả → ghi → đóng camera;
  - vị trí ba nút, đèn flash, quay lại thì camera chạy tiếp;
  - huỷ chọn ảnh, nút đóng;
  - bị từ chối quyền thì sang màn dự phòng.
- Đã cài lên điện thoại thật (Xiaomi, HyperOS 4).

### 2026-10-17 · Bảo vệ nhánh main bằng CI bắt buộc
- PR #6 (luồng quét và camera trong app) đã gộp vào `main`.
- Bật **Allow auto-merge** cho repo, và đặt **branch protection** cho `main`:
  - hai job `Flutter analyze and test` và `Nutrition data check` là điều
    kiện bắt buộc trước khi gộp;
  - không bắt buộc nhánh phải cập nhật theo `main` mới nhất (`strict: false`)
    để nhóm 2 người đỡ phải gộp lại nhiều lần; job CI chạy khi push lên
    `main` vẫn bắt lỗi phát sinh sau khi gộp.
- **Lý do:** tự gộp chỉ chờ những check *bắt buộc*. Không đặt điều kiện thì
  bật tự gộp sẽ gộp ngay cả khi CI chưa chạy xong.

### 2026-10-17 · Làm gọn màn Hồ sơ
- **Vấn đề khi dùng thật:** màn Hồ sơ quá nhiều chữ.
  - Đoạn công thức BMR/TDEE và ghi chú luôn hiện.
  - Hai ô "calo/protein tự đặt" kèm nút "Dùng … ước tính" nằm giữa form.
  - Kết quả quan trọng nhất (calo, protein mỗi ngày) lại nằm cuối form.
  - Thẻ cân nặng có đoạn ghi chú 4 dòng.
- **Nguyên tắc áp dụng:** số liệu chính to và đặt lên đầu; giải thích để sau
  nút ⓘ; tùy chọn nâng cao thì ẩn cho tới khi bật.
- **Thay đổi:**
  - Thẻ **Mục tiêu mỗi ngày** ở trên cùng:
    - hai ô số lớn (kcal, protein), mỗi ô có nhãn "ước tính" hoặc "tự đặt";
    - nút ⓘ mở bảng **Cách tính** gồm công thức, BMR/TDEE và lưu ý dành cho
      người trưởng thành.
  - Form gọn hơn:
    - Tuổi, chiều cao, cân nặng trên **một hàng**;
    - giới tính và mục tiêu chọn bằng **nút bấm** thay cho danh sách thả
      xuống.
  - **Công tắc "Tự đặt calo" và "Tự đặt protein"** (theo góp ý):
    - tắt thì dùng số ước tính và ẩn ô nhập;
    - bật thì hiện ô nhập, điền sẵn số ước tính hiện tại;
    - tắt lại thì quay về ước tính.
  - Thẻ cân nặng:
    - ghi chú chuyển vào ⓘ;
    - danh sách chỉ hiện 5 lần ghi gần nhất, có nút "Xem tất cả (n)".
  - Bỏ 11 chuỗi không còn dùng.
- **Lỗi phát hiện khi test:** `SwitchListTile` đặt trong thẻ có nền màu làm
  hiệu ứng chạm không hiện được. Đã đổi sang hàng chữ cộng `Switch`.
- **Kiểm thử:** 114/114 test, gồm:
  - bật công tắc thì điền sẵn đúng số ước tính (2.625 kcal, 126 g);
  - tắt công tắc thì quay về ước tính;
  - ⓘ hiện công thức và BMR/TDEE;
  - danh sách cân nặng gập ở 5 lần ghi.

### 2026-10-17 · Điền dữ liệu dinh dưỡng cho các thành phần món ăn
- **Mục tiêu:** model chỉ nhận ra trong dĩa có gì; muốn ra calo thì app cần
  dinh dưỡng trên 100 g của từng thành phần trong `components.csv`.
- **Nguồn dữ liệu (theo thứ tự ưu tiên):**
  1. **Viện Dinh dưỡng Quốc gia**, công cụ "Tra cứu giá trị dinh dưỡng thực
     phẩm" (https://viendinhduong.vn/vi/cong-cu-va-tien-ich/gia-tri-dinh-duong-thuc-pham):
     853 thực phẩm, mã số theo Bảng thành phần thực phẩm Việt Nam. Ưu tiên vì
     là số liệu của thực phẩm Việt Nam.
  2. **USDA FoodData Central** (https://fdc.nal.usda.gov), bộ FNDDS và SR
     Legacy: dùng cho món đã nấu mà bảng Việt Nam không có (cơm, trứng ốp la,
     hủ tiếu, cháo, sườn nướng).
  - Công cụ "Tra cứu giá trị dinh dưỡng của món ăn" của Viện cho số liệu
    **theo suất**, không ghi khối lượng, nên không quy ra 100 g được; chỉ
    dùng để tham khảo.
- **Kết quả:** 24/40 thành phần đã có số. Cột `source` ghi mã của từng số
  liệu; dòng nào là **gần đúng** thì ghi rõ lý do. Ví dụ "Thịt kho" lấy theo
  thịt luộc, chưa tính nước kho.
  - Đơn vị có nguồn: 1 quả trứng ốp la = 55 g, 1 quả trứng luộc = 50 g
    (USDA FNDDS).
- **Chưa điền, có lý do:**
  - **Xôi nếp:** USDA chỉ có nếp luộc (96 kcal/100 g), trong khi xôi hấp
    đặc hơn nhiều (bảng Việt Nam ghi xôi gấc, xôi đỗ khoảng 230 kcal). Dùng
    số USDA sẽ sai gần 2,5 lần.
  - **Nước dùng, nước chấm** (13 dòng `_base_*`), **mỡ hành**, **chả trứng**:
    không có nguồn cho riêng phần này. Mục phở của USDA đã gồm cả bánh phở
    nên dùng sẽ bị tính hai lần. Cần tính theo công thức nấu từ nguyên liệu
    có trong bảng.
  - **Khối lượng 1 đơn vị** (chén cơm, ổ bánh mì, miếng sườn…) và khẩu phần
    mặc định trong `dishes.csv`: cần cân thực tế.
- **Sửa lỗi nhỏ:** `tool/check_vn_food.py --strict` bị lỗi khi in tiếng Việt
  ra console Windows. Đã ép stdout dùng UTF-8.
- **Kiểm thử:** `check_vn_food.py` báo OK; tất cả dòng đã điền đều khớp
  calo ≈ 4·đạm + 4·bột đường + 9·béo; 114/114 test.

### 2026-10-17 · Tính dinh dưỡng cho nước chấm và món phụ theo công thức
- **Vấn đề:** nước chấm, mỡ hành, chả trứng, vỏ bánh xèo là hỗn hợp nhiều
  nguyên liệu. Bảng thành phần không có sẵn số cho chúng.
- **Cách làm:**
  1. Nhờ hai chatbot (ChatGPT và Gemini) liệt kê công thức nấu: nguyên liệu
     tính bằng gram, khối lượng thành phẩm, link nguồn. **Không** lấy số calo
     của chatbot.
  2. So sánh hai bản:
     - **Chọn bản ChatGPT** vì mỗi món dẫn về một bài công thức cụ thể và
       tự ghi rõ chỗ nào là ước tính.
     - **Không dùng bản Gemini:** nguồn mơ hồ ("Hướng Nghiệp Á Âu", sách
       không ghi trang). Có số chính xác giả tạo, ví dụ "xương tiết 50–70 g
       mỡ". Còn ghi Bảng thành phần thực phẩm là nguồn của tỷ lệ nếp ra xôi,
       trong khi bảng này không có số đó.
  3. Tự mở bài gốc trên Điện máy XANH để kiểm tra từng công thức:
     - bánh xèo khớp định lượng (200 g bột gạo, 50 g bột năng, 400 ml nước
       dừa);
     - chả trứng: bài gốc ghi **20 g gia vị**, ChatGPT tự nâng lên 52 g. Đã
       sửa theo bài gốc.
  4. Script `tool/vn_food_recipes.py` cộng dinh dưỡng các nguyên liệu (số
     của Viện Dinh dưỡng) rồi chia cho khối lượng thành phẩm, ra số trên
     100 g. Chạy `--write` để ghi vào `components.csv`.
- **Kết quả đợt đầu:** thêm 7 dòng, nâng lên 31/40:
  - nước mắm cơm tấm 122 kcal, nước chấm bún chả 53 kcal, nước mắm bún thịt
    nướng 98 kcal (trên 100 g);
  - mỡ hành 583 kcal, chả trứng 168 kcal, vỏ bánh xèo và giá 191 kcal
    (1 cái khoảng 139 g, tính từ mẻ 6 cái);
  - **xôi nếp:** không dùng tỷ lệ nếp ra xôi của chatbot (2,2 lần hoặc 1,62
    lần, hai bên lệch nhau). Lấy "Xôi nếp cẩm" của Viện Dinh dưỡng (235 kcal)
    làm số gần đúng, vì cùng là nếp đồ chín.
- **9 dòng cuối (7 loại nước dùng, sốt bò kho, gỏi cuốn), dùng số tạm:**
  - Nước dùng hầm xương: phần lớn năng lượng đến từ mỡ và chất tan từ
    xương, công thức không cho biết lượng này. Nhóm chốt **dùng số tạm**:
    mọi app đếm calo đều chỉ là ước tính, và nước dùng chiếm phần nhỏ trong
    tổng calo của tô.
  - Cách tính: lấy nước dùng xương làm sẵn của USDA (bò 171538: 7 kcal; gà
    174536: 6 kcal trên 100 g), cộng phần gia vị còn lại trong nồi theo công
    thức (nước mắm, đường phèn, mắm ruốc, dầu điều, riêu cua, cà chua…).
  - Kết quả: phở bò 9, phở gà 9, hủ tiếu 11, bánh canh 10, bún bò Huế 19,
    bún riêu 25, nước nhưn mì Quảng 40 kcal/100 g. Cột nguồn ghi **"ước tính
    thấp"** vì chưa tính mỡ xương. Nước phở thật có thể cao hơn vài lần.
  - Sốt bò kho (46 kcal): chưa tính gói xốt 90 g (không rõ thành phần) và
    mỡ bò tiết ra.
  - Gỏi cuốn: 1 cuốn = 1 bánh tráng 15 g (khối lượng theo USDA FNDDS
    2708166) và 15 g tương đậu phộng (**giả định** 1 muỗng canh/cuốn).
  - Phở bò, phở gà: link ChatGPT đưa (BlueStone, VnExpress) không tìm thấy,
    nên dẫn bài Điện máy XANH tương ứng. Phần chính là số USDA, gia vị nêm
    chỉ thêm vài kcal.
- **Kết quả cuối: 40/40 thành phần có dinh dưỡng.**
- **Khối lượng 1 đơn vị** (nhóm ước lượng):

  | Đơn vị | Khối lượng |
  |---|---|
  | 1 chén cơm | 150 g |
  | 1 ổ bánh mì | 80 g |
  | 1 miếng chả trứng | 50 g |
  | 1 khúc cá | 100 g |
  | 1 miếng đậu hũ | 100 g |
  | 1 lát chả lụa | 20 g |
  | 1 cuốn bánh cuốn | 35 g |

  - **Trừ phần không ăn được:** số dinh dưỡng trên 100 g tính cho phần ăn
    được. Vì vậy:
    - Sườn: 1 miếng 120 g kể cả xương. Theo USDA 167827 (miếng sườn 209 g
      có xương cho 157 g thịt) phần ăn được là 75%, nên tính **90 g**.
    - Tôm: 1 con 20 g cả vỏ, thịt bóc vỏ 10–12 g, nên tính **11 g**.
    - Cá: 100 g còn da và xương, chưa trừ vì không có tỷ lệ; có thể hơi cao.
  - Các số này là ước lượng của nhóm. Khi cân thực tế thì cập nhật lại.

### 2026-10-17 · Khẩu phần mặc định của từng món
- **Mục đích:** model báo dĩa có thành phần nào thì app điền sẵn lượng của
  thành phần đó theo `dishes.csv`; người dùng chỉnh lại nếu dĩa nhiều hoặc
  ít hơn.
- **Cách làm:** nhóm **ước lượng** một suất bình thường ở quán cho cả 94
  dòng. Đây là đồ án sinh viên nên không cân từng món. Ví dụ:
  - cơm tấm: 1,5 chén cơm, 1 miếng sườn, 30 g bì, 1 miếng chả, 1 trứng;
  - phở: 200 g bánh phở, 80 g thịt, 400 g nước dùng;
  - bánh cuốn: 6 cuốn.
- **Kiểm tra chéo** với công cụ tra cứu món ăn của Viện Dinh dưỡng (số liệu
  theo suất):

  | Món | App tính | Viện Dinh dưỡng |
  |---|---|---|
  | Phở bò | 480 kcal | 350–450 kcal |
  | Bún chả | 809 kcal | 520–750 kcal |
  | Hủ tiếu | 292 kcal | khoảng 450 kcal |

  - Hủ tiếu thấp hơn vì nước dùng đang là ước tính thấp và chưa tính thịt.
  - Bún chả hơi cao vì thịt nướng (401 kcal/100 g) là loại nửa nạc nửa mỡ.
  - Nhìn chung cùng cỡ số, đủ dùng cho app ước tính.
- **Kết quả:** `check_vn_food.py --strict` không còn ô trống: 40/40 thành
  phần, 94/94 khẩu phần.

### 2026-10-17 · Mở rộng lên 40 món theo bộ ảnh VinaFood21
- **Phát hiện:** đối chiếu 20 món ban đầu với hai bộ ảnh công khai:
  - **30VNFoods** (MIT, 30 món): có 13/20 món;
  - **VinaFood21** (UIT, 21 món, khoảng 14 nghìn ảnh): chỉ trùng `bo_kho`;
  - không bộ nào có cơm phần, cơm gà, cơm chiên, bún chả, cháo gà; phở chỉ
    có chung "Phở", không tách bò và gà. Những món này phải tự chụp.
- **Quyết định:** thêm 20 món còn lại của VinaFood21 (món 21–40 trong
  contract), để dùng được hết bộ ảnh đó.
- **Giữ chi phí gán nhãn thấp:**
  - Món gồm nhiều thứ thì **dùng lại thành phần có sẵn**, không thêm mã thành
    phần mới. Ví dụ: thịt kho trứng = `thit_kho` + `trung_kho`; gà nướng =
    `ga`; bánh hỏi = `thit_nuong` + `mo_hanh`.
  - Món chỉ có một thứ (bánh tét, bắp nướng, tàu hũ, há cảo…) thì để toàn
    bộ dinh dưỡng ở dòng nền `_base_<món>`. Ảnh VinaFood21 đã có nhãn món,
    nên không phải gán nhãn thành phần.
- **Dinh dưỡng của 18 dòng nền mới:**
  - Lấy món gần nhất trong bảng Viện Dinh dưỡng, ghi rõ "gần đúng":
    - bánh tét theo bánh chưng (181 kcal/100 g);
    - bánh ú theo bánh gio (173);
    - bò lá lốt theo chả lá lốt rán (306);
    - hoành thánh theo mỳ vằn thắn, tính cả nước (81);
    - bánh ướt theo bánh cuốn (129);
    - bánh hỏi theo bún tươi (116);
    - bắp nướng theo ngô nướng (274).
  - Lấy theo USDA: há cảo (113, FNDDS 2708708), pate của bánh mì chảo (319,
    SR 172930).
  - Tính theo **công thức nhóm ước lượng** bằng `vn_food_recipes.py`:
    - tàu hũ 90, phá lấu 135, bánh căn 173, bánh tráng trộn 338, bột chiên
      199 kcal/100 g;
    - nước cà ri 87, canh khoai mỡ 45, canh khổ qua 43 kcal/100 g;
    - nước trộn gỏi gà 210 kcal/100 g.
  - Khối lượng 1 đơn vị và khẩu phần mặc định cũng do nhóm ước lượng, ví dụ
    1 khoanh bánh tét 100 g, 1 trái bắp 120 g, 6 cái há cảo.
- **Kết quả:** 40 món, 58 dòng thành phần (24 thành phần + 34 dòng nền), 133
  dòng khẩu phần; `--strict` báo OK; 114/114 test.
- Đây là thay đổi contract: số lớp đầu ra `dish` tăng từ 20 lên 40.

### 2026-10-17 · Họp nhóm: chốt contract v1.0
- Hai thành viên đồng ý danh sách **40 món** và các thành phần hiện có.
  `contract_version` tăng từ 0.1 lên **1.0**.
- Từ nay muốn thêm hoặc bớt món, thành phần thì phải cả hai đồng ý và tăng
  phiên bản contract.

### 2026-10-17 · Gắn sẵn khung chạy model TFLite vào app
- **Mục tiêu:** làm trước phần ghép model, để tới tuần 4 (mốc ghép model
  thật) chỉ việc thả file của người B vào `assets/models/` là app chạy.
  Lỗi kỹ thuật lộ ra từ bây giờ thay vì sát hạn.
- **Thiết kế:**
  - `food_model.dart` (Dart thuần, test được trên máy tính):
    - **tiền xử lý ảnh:** xoay ảnh theo EXIF (ảnh điện thoại thường lưu
      hướng xoay trong EXIF chứ không xoay điểm ảnh), cắt vuông ở giữa,
      resize 224×224 bilinear, RGB 0–255 float32;
    - đọc `dishes.txt`, `components.txt` và các ngưỡng trong
      `MODEL_CARD.md`;
    - đổi hai đầu ra thành xác suất theo mã.
  - `tflite_food_recognizer.dart`:
    - chạy model bằng `tflite_flutter` 0.12.1 (LiteRT 1.4.0);
    - giải mã ảnh và chạy model trên **isolate riêng** để giao diện không
      bị khựng;
    - interpreter chỉ mở khi chụp tấm đầu tiên, không làm chậm lúc mở app.
  - App kiểm tra `assets/models/food_v1.tflite`: có thì chạy model, không có
    hoặc file hỏng thì về chọn món bằng tay như trước.
  - Ngưỡng tick/hỏi lại không còn cố định trong code mà đi theo từng model.
    Contract tăng lên **v1.1** để ghi cách viết ngưỡng.
- **Phát hiện khi thử:**
  - Model xuất từ Keras có thể đổi thứ tự đầu ra: model giả trả ra
    `components` trước `dish`. Vì vậy app nhận ra đầu ra theo **độ dài**,
    không theo vị trí.
  - Build Android lỗi "Inconsistent JVM Target": `tflite_flutter` biên dịch
    Java theo bản 11 nhưng Kotlin theo bản 21. Sửa trong
    `android/build.gradle.kts`, chỉ áp cho plugin này.
  - APK arm64 tăng từ 19,9 MB lên 39,4 MB do thư viện LiteRT (có cả phần
    GPU). Có thể tối ưu sau.
- **Model giả:**
  - `tool/make_dummy_food_model.py` tạo model **chưa train**, đúng định dạng
    contract: 40 món, 24 thành phần, float16, 6,8 KB. Đây cũng là mẫu cách
    xuất model cho người B.
  - Đã cài thử lên điện thoại thật: chụp ảnh thì app hiện 3 món, mỗi món
    khoảng 3% (đoán ngẫu nhiên trên 40 món). App báo "model không chắc, hãy
    chọn món", đúng nhánh xử lý khi độ tin cậy thấp.
  - Model giả **không** được đưa vào repo.
- **Kiểm thử:** thêm 13 test, có test tự kiểm tra mã trong model khớp bảng
  dinh dưỡng khi người B đưa model vào; analyze sạch.

### 2026-10-18 · Rà soát toàn app và sửa đợt 1
- **Cách rà soát:** chia app làm 3 mảng, mỗi mảng giao một agent chỉ đọc
  code:
  - thuật toán gợi ý (Branch & Bound, bài tập, Progressive Overload);
  - giao diện;
  - dữ liệu, lưu trữ và luồng quét món.
  - Kết quả: 36 đề xuất, mỗi đề xuất có vị trí code và mức công sức.
  - Mọi lỗi được kiểm chứng lại trực tiếp trong code trước khi sửa.
  - Nhóm thành 3 đợt: đợt 1 sửa lỗi người dùng gặp, đợt 2 nâng cấp thuật
    toán, đợt 3 kỹ thuật.
- **Đợt 1 đã sửa:**
  1. **Lưu hồ sơ không còn tự ghi cân nặng.** Trước đây chỉ đổi mục tiêu
     cũng ghi thêm cân nặng hôm nay, làm sai biểu đồ và số "thay đổi 7
     ngày". Giờ chỉ ghi khi cân nặng trên form khác lần cân gần nhất.
  2. **Nhận số thập phân dấu phẩy** ("70,5"), đúng cách app hiển thị tiếng
     Việt. Dùng chung hàm `parseDecimal` cho hồ sơ, cân nặng, tạ và nhật ký.
  3. **Bấm Quét 2 lần nhanh** không còn mở 2 màn camera.
  4. **Chạy model lần lượt từng ảnh.** Thư viện `tflite_flutter` trả về
     kết quả toàn 0 (không báo lỗi) nếu ảnh mới đến khi ảnh trước chưa chạy
     xong; giờ ảnh sau chờ ảnh trước.
  5. **Xoá ảnh quét** sau khi xem kết quả, để ảnh bữa ăn không chất trong
     bộ nhớ máy. Camera cũng không tự mở lại sau màn kết quả khi app quay về
     từ nền.
  6. **Lưu thực đơn hoặc buổi tập chỉ một lần**: nút chuyển thành "ĐÃ LƯU".
  7. **Bỏ chữ tiếng Anh viết cứng** (`PROCESSING...`, `g protein`,
     `P/C/F`, `0–30`), chuyển hết vào file dịch. Câu "Model chưa chắc
     chắn" đổi thành "Ứng dụng chưa chắc chắn".
  8. **Tìm món trong Nhật ký:**
     - không cần gõ dấu ("pho", "trung op la");
     - tìm được cả 58 món và thành phần Việt Nam có dinh dưỡng;
     - chọn món có đơn vị thì điền sẵn khối lượng 1 đơn vị (1 quả trứng ốp
       la = 55 g);
     - sửa lỗi đổi qua "Tự nhập" rồi quay lại vẫn lưu món cũ không còn hiện
       trên màn.
- **Kiểm thử:** 136 test pass, analyze sạch. Test mới gồm:
  - lưu hồ sơ không thêm cân nặng;
  - dấu phẩy thập phân, tìm kiếm bỏ dấu;
  - tìm món Việt trong Nhật ký;
  - chạy model không chồng lên nhau;
  - lưu thực đơn một lần.

### 2026-10-18 · Thực đơn món Việt (đợt 2, phần 1)
- **Vấn đề:** planner cũ chọn từ 160 nguyên liệu tiếng Anh, ra kiểu "75 g
  yến mạch sống + ức gà", không ai ăn theo được.
- **Cách làm, chốt cùng nhóm:**
  - **Bữa sáng:** ăn nguyên món (phở, bánh mì, xôi…), chỉnh số suất.
  - **Trưa/tối:** món nguyên, hoặc **cơm phần** do Branch & Bound ghép: cơm
    (theo chén), 1–2 món mặn, rau, canh tuỳ chọn.
  - **Bảng tag `meal_plan.csv`:** món nào hợp bữa nào và mục tiêu nào.
    - Đang giảm cân thì **không** gợi ý phở, bánh mì, xôi, bánh cuốn, cơm
      tấm…: không ai cutting mà ăn các món đó.
    - Giảm cân: cơm **tính theo gram** (người cutting thường cân cơm), mỗi
      bữa 100–200 g; chỉ món nạc (gà, cá, tôm, đậu hũ, trứng luộc, thịt
      bò).
    - Tag nằm trong CSV, sửa được mà không cần sửa code.
  - **Thêm thành phần `ga_chien`** (contract v1.2): cơm gà ở quán thường là
    gà chiên hoặc xối mỡ. Tính như gà luộc sẽ thiếu nhiều calo. Số liệu
    lấy theo USDA FNDDS 2705996.
  - Planner cũ (nguyên liệu tiếng Anh) vẫn giữ trong code; app dùng planner
    mới.
- **Cải tiến Branch & Bound:**
  - **Cận dưới theo calo:** từ calo ít nhất và nhiều nhất các nhóm còn lại
    có thể thêm, tính được sai số calo nhỏ nhất còn có thể đạt. Cộng với
    cận protein cũ, nhánh nào chắc chắn không tốt hơn lời giải đang có thì
    cắt.
  - Món nguyên tốt nhất được dùng làm lời giải ban đầu cho cơm phần.
  - **Seed thay cho giới hạn thời gian:**
    - Mỗi lần bấm, app bốc một seed ngẫu nhiên mới nên thực đơn vẫn mỗi lần
      một khác.
    - Giới hạn tìm kiếm đổi từ 1,5 giây sang tối đa 300.000 nút, nên cùng
      seed thì máy nào cũng ra cùng thực đơn. Seed được lưu kèm thực đơn.
- **Kết quả đo** (`dart run tool/bench_meal_planner.dart`, 150 hồ sơ thật
  mỗi mục tiêu: 2 giới, 5 mức cân nặng, 3 mức vận động, 5 seed):

  | Mục tiêu | Đạt mục tiêu | Số nút: chỉ cận protein | Số nút: thêm cận calo | Giảm | Chất lượng giống nhau |
  |---|---|---|---|---|---|
  | Giảm cân | 106/150 | 31.242 | 19.809 | 1,6 lần | 150/150 |
  | Giữ cân | 129/150 | 17.576 | 8.435 | 2,1 lần | 150/150 |
  | Tăng cân | 128/150 | 19.336 | 9.322 | 2,1 lần | 150/150 |

  - Lập một thực đơn cả ngày mất khoảng 1 ms.
  - "Đạt mục tiêu" nghĩa là calo trong ±5% và protein từ −10% đến +20%.
- **Tinh chỉnh dựa trên số đo:**
  - Bản đầu chỉ có 17/150 thực đơn giảm cân đạt. Lý do: người vận động
    nhiều có mục tiêu giảm cân 2.200–2.700 kcal mà chỉ được 1 chén cơm mỗi
    bữa. Đã sửa (cùng góp ý của nhóm: TDEE cao thì ăn 1,5–2 chén vẫn ổn):
    - bữa sáng nhẹ hơn (25%), trưa và tối mỗi bữa 37,5%;
    - cháo hoặc gỏi cuốn được tới 2 suất;
    - cơm tính theo gram: bữa tới 600 kcal tối đa 200 g, bữa lớn hơn tới
      300 g (khoảng 2 chén);
    - bắp nướng làm bữa phụ.
    - Kết quả lên 106/150; phần còn hụt là người vận động rất nhiều (hệ số
      1,9).
  - Mục tiêu từ 2.600 kcal có thêm **bữa phụ** (bắp nướng, bánh tét, xôi,
    tàu hũ).
  - **Ngưỡng protein thống nhất:** planner chấp nhận protein dư tới 20%
    nhưng nhãn "đạt mục tiêu" chỉ cho 10%, nên có thực đơn planner coi là
    tốt mà app lại báo chưa đạt. Giờ cả hai cùng dùng −10% đến +20%.
- **Kiểm thử:** 145 test pass.
  - Thêm `vn_meal_planner_test.dart`, gồm:
    - cùng seed ra cùng thực đơn;
    - giảm cân không có món nặng, cơm ≤ 1 chén;
    - cận calo không làm đổi kết quả;
    - hết ngân sách nút vẫn trả về thực đơn.
  - `check_vn_food.py` kiểm tra thêm `meal_plan.csv`.

### 2026-10-18 · Progressive Overload theo lịch sử tập (đợt 2, phần 2)
- **Giữ bước tăng 2,5 kg** (theo góp ý của nhóm): ngoài phòng gym không có
  bánh tạ nhỏ hơn, nên tăng theo % là không thực tế.
- **Luật 2 buổi:** chỉ tăng tạ khi buổi này **và** buổi trước của cùng bài,
  cùng mức tạ, đều đạt 3×12 với độ khó Dễ hoặc Vừa. Mới đạt lần đầu thì app
  khuyên "tập lại mức này thêm một buổi". Tránh trường hợp hôm nay khoẻ bất
  thường là tăng tạ liền.
  - App lấy buổi gần nhất của bài đó trong lịch sử tập. Cột `difficulty`
    đã có sẵn trong database, chỉ cần đọc ra.
- **Bài không tạ (0 kg):** đạt 3×12 thì khuyên **thêm 2 lần mỗi hiệp** hoặc
  chuyển biến thể khó hơn, thay vì "tăng 2,5 kg"; chưa đạt thì khuyên nhắm 8
  lần đúng kỹ thuật, thay vì "giảm 2,5 kg".
- **Sửa luật:** đạt đủ 3×12 nhưng chọn "Kiệt sức" trước đây bị khuyên giảm
  tạ. Giờ đổi thành giữ nguyên mức tạ, vì mục tiêu đã đạt.
- Bỏ điều kiện thừa `tổng số lần < 24`: điều kiện này chỉ đúng khi có hiệp
  dưới 8 lần, mà trường hợp đó đã được kiểm tra riêng.
- **Kiểm thử:** 138 test pass, gồm luật 2 buổi (khác mức tạ, buổi trước
  nặng, buổi trước thiếu lần đều không tính) và bài không tạ.

### 2026-10-18 · Gán lại cấp độ cho 96 bài tập (đợt 2, phần 3)
- **Giữ bộ 96 bài** (quyết định của nhóm): bộ 2.918 bài có nhiều bài ít
  người tập, nên chỉ giữ những bài phổ biến nhất cho mỗi nhóm cơ.
- **Vấn đề:** trong 96 bài chỉ có 7 bài Beginner và 0 bài Pro, nên người chọn
  Beginner hoặc Pro gần như luôn nhận bài Intermediate.
- **Cách sửa:** gán lại cấp cho 42 bài theo nguyên tắc:
  - máy, cáp, cô lập, thân người đơn giản là **Beginner**;
  - bài nặng, đòi kỹ thuật (deadlift, front squat, dip, glute ham raise,
    hanging leg raise…) là **Pro**.
  - Nhóm đã duyệt từng dòng, chi tiết trong [CAP_DO_BAI_TAP.md](CAP_DO_BAI_TAP.md).
  - Sau khi sửa: 38 Beginner, 49 Intermediate, 9 Pro; buổi nào cũng có đủ cả
    3 cấp.
  - Cấp độ trong app là **ưu tiên mềm**: đúng cấp 6 điểm, lệch 1 cấp 3 điểm.
    Gán lại cấp không làm mất bài của ai.
- **Nhóm cơ bị bỏ sót:** cầu vai (shrug) và đùi trong/ngoài (máy khép, mở
  đùi) không nằm trong buổi nào nên không bao giờ được gợi ý. Đã cho cầu vai
  vào Pull, đùi trong/ngoài vào Legs.
- Sửa ở file gốc `backend/data/gym-ex-dataset.csv` rồi sinh lại asset. Đã
  kiểm tra chỉ 42 dòng cấp độ thay đổi, dữ liệu thực phẩm giữ nguyên.
- **Kiểm thử:** người mới tập Push giờ nhận toàn bài Beginner; Pro nhận được
  bài Pro; shrug và máy khép/mở đùi được gợi ý.
- **Hạn chế cần ghi trong báo cáo:** khối lượng thành phẩm là ước tính của
  công thức, chưa cân thực tế. Khi nấu và cân được thì sửa số trong script và
  chạy lại.

### 2026-10-19 · Notebook train trên Kaggle
- **Bộ ảnh:** người B tìm được 4 bộ công khai. Đối chiếu với 40 món, 25
  thành phần:

  | Bộ ảnh | Trùng món | Ghi chú |
  |---|---|---|
  | VinaFood21 | 21 | 20 món mới của contract v1.0 lấy theo bộ này |
  | VietFood67 (33.000 ảnh, 26 GB) | 17 | có khung cho khoảng 15 thành phần, CC BY-NC-SA 4.0 |
  | 30VNFoods | 14 | phở bò và gà chung một lớp, MIT |
  | 20FoodVN | 12 | có phở bò riêng, Apache 2.0 |

  - Chỉ còn 4 món không bộ nào có, phải tự chụp: cơm phần, cơm gà, cháo gà,
    phở gà.
- **Chọn Kaggle Notebook thay cho Colab:** dữ liệu nằm sẵn trên Kaggle, gắn
  vào notebook là dùng được, khỏi tải 26 GB. GPU miễn phí khoảng 30 giờ một
  tuần. "Save & Run All" chạy trên server nên tắt trình duyệt vẫn chạy tiếp.
- **Notebook `tool/train/train_food_model.ipynb`:**
  - Gộp 4 bộ thành một tập train chung.
  - Đổi tên lớp sang mã của app bằng cách so tên đã bỏ dấu; lớp app không
    có thì bỏ.
  - **Dùng khung của VietFood67 làm nhãn thành phần:**
    - ảnh chỉ có cơm và món mặn, không có khung tên món, là cơm phần, nên
      có thêm dữ liệu cho món còn thiếu;
    - "Trứng", "Chả", "Rau" được đổi theo món chứa nó.
  - **Masked loss:** ảnh chỉ có nhãn món thì không tính loss phần thành
    phần, để "không biết" không bị học thành "không có".
  - Bỏ ảnh trùng giữa các bộ bằng average hash, để không có ảnh vừa ở train
    vừa ở test. Chia 70/15/15 theo từng món.
  - Train 2 pha (đầu ra trước, rồi 40% lớp trên của backbone) và lưu
    checkpoint mỗi epoch. Ba thí nghiệm (`scratch`, `linear`, `finetune`)
    và hai backbone chỉ cần đổi một biến.
  - Chỉnh ngưỡng tick thành phần trên tập val, ghi vào `MODEL_CARD.md`.
  - Xuất tflite float16, rồi tự kiểm tra kích thước đầu vào, đầu ra và so
    kết quả với Keras.
- **Đã thử trên máy** với dữ liệu giả mô phỏng 4 kiểu thư mục:
  - chạy trọn từ gom ảnh tới xuất file;
  - nhãn đúng: "Bánh mì" có dấu nhận đúng, phở lẫn và cao lầu bị bỏ, ảnh
    cơm + thịt kho + rau thành cơm phần, ảnh 2 món bị bỏ;
  - file xuất ra qua được test của app (mã khớp bảng dinh dưỡng).

---

## 2. Kế hoạch nhận diện món ăn bằng camera

### 2.1. Bài toán
Muốn ra calo từ ảnh chụp thì phải giải 3 việc:
1. **Nhận diện món** (phần AI).
2. **Ước lượng khẩu phần:** cho người dùng chọn nhỏ/vừa/lớn hoặc nhập gram.
3. **Tra bảng dinh dưỡng món Việt**, ví dụ từ *Bảng thành phần thực phẩm
   Việt Nam* của Viện Dinh dưỡng.

Luồng dự kiến: chụp ảnh → model trên máy trả về top-3 món kèm độ tin cậy →
người dùng xác nhận món và khẩu phần → ghi vào `food_log` với
`source = camera`.

### 2.2. Các quyết định đã chốt
| Vấn đề | Quyết định | Lý do |
|---|---|---|
| Model chạy ở đâu | Trên điện thoại (`.tflite`, đóng gói trong APK) | Giữ app offline, không tốn phí API, có phần tự làm cho báo cáo |
| Dùng model có sẵn hay tự train | **Tự fine-tune** (transfer learning) | Danh sách món phải khớp bảng dinh dưỡng; model có sẵn (Food-101, ML Kit) không biết món Việt hoặc nhãn quá chung chung |
| Điểm xuất phát | Backbone train sẵn trên **ImageNet** | Có sẵn cho các kiến trúc nhẹ, xuất `.tflite` dễ |
| Train ở đâu | **Google Colab** trước; sau này có thể dựng WSL2 trên máy | Colab không phải cài đặt. Máy cá nhân có RTX 2060 Super 8 GB đủ mạnh, nhưng TensorFlow trên Windows không chạy GPU, cần WSL2 và Python 3.10/3.11 |
| Phạm vi | **Một ảnh một dĩa/tô**; model trả về món + các thành phần có trong dĩa (nhiều nhãn) | Đủ để tính calo theo từng thành phần; đếm số lượng giao cho YOLO ở tuần 5–7 (cập nhật 2026-10-17) |

### 2.3. Thiết kế thí nghiệm (chương thực nghiệm)
Cả 4 thí nghiệm dùng cùng tập dữ liệu, cùng cách chia và cùng tập test.

| # | Thí nghiệm | Mục đích |
|---|---|---|
| 1 | CNN nhỏ train từ đầu | Mốc thấp: cho thấy thiếu dữ liệu thì train từ đầu bị overfit |
| 2 | ImageNet, chỉ train lớp phân loại cuối | Hiệu quả của transfer learning |
| 3 | ImageNet, fine-tune thêm vài lớp cuối, có data augmentation | Model chính, đem lên app |
| 4 | ImageNet → Food-101 → món Việt (tuỳ chọn) | Học qua dữ liệu đồ ăn trung gian có giúp gì không |

- Kiến trúc so sánh ở thí nghiệm 3: MobileNetV3, EfficientNet-Lite0,
  EfficientNetV2-B0.
- Chỉ số đánh giá: accuracy top-1/top-3, F1 từng món, confusion matrix,
  kích thước model, thời gian chạy trên điện thoại.
- Xuất model: `.tflite` lượng tử hoá float16 kèm `labels.txt`, đặt trong
  `assets/models/`.

### 2.4. Dữ liệu ảnh
- Danh sách 30–50 món phổ biến, món nào cũng phải có số liệu dinh dưỡng.
- Mỗi món ít nhất 150–300 ảnh. Nguồn gồm:
  - bộ ảnh công khai (đang xem xét *VinaFood21*, *30VNFoods*; **cần kiểm
    tra lại nguồn và license**);
  - ảnh tự chụp.
- Chia tập train/val/test 70/15/15, chia theo từng món; tập test nên có ảnh
  tự chụp bằng điện thoại.
- Ảnh không commit vào git; chỉ commit notebook, script, model cuối cùng và
  kết quả đánh giá. Cố định random seed để chạy lại ra đúng kết quả.

### 2.5. Về YOLO (object detection)
- **YOLO khác phân loại:** YOLO vẽ khung và gọi tên **từng món trong ảnh**,
  ví dụ một đĩa cơm tấm có sườn, trứng, đồ chua. Phân loại thì chỉ trả về
  một nhãn cho cả ảnh.
- **Chi phí lớn hơn nhiều:** phải gán nhãn bằng khung cho từng món trong
  từng ảnh, bằng công cụ như Roboflow, CVAT hay Label Studio, tốn công hơn
  hẳn gán nhãn theo thư mục.
- YOLO cũng dùng transfer learning (train sẵn trên COCO). Diện tích khung có
  thể gợi ý khẩu phần, nhưng vẫn chưa ra được gram.
- **Lưu ý license:** Ultralytics YOLO (v8/11) dùng giấy phép AGPL-3.0. Với đồ
  án học tập thì không sao, nhưng cần ghi rõ nếu sau này phát hành ứng dụng.
- **Quyết định (cập nhật 2026-10-17):**
  - Tuần 1–4 làm model hai đầu ra (món + thành phần nhiều nhãn).
  - Tuần 5–7 làm YOLO để đếm số lượng và gợi ý khẩu phần.
  - Chậm tiến độ thì bỏ YOLO, chuyển vào *hướng phát triển*.

### 2026-10-19 · Contract v1.3: thêm 12 món và lớp "khác"
- **Vấn đề:** chụp món app chưa có thì model vẫn buộc phải đoán một trong
  40 món, và thường đoán sai mà rất tự tin.
- **Thêm 12 món phổ biến có sẵn ảnh trong 4 bộ công khai** (tổng 52 món):
  bánh chưng, bánh khọt, bánh bèo, cao lầu, bún đậu, bún mắm, cháo lòng, cá
  kho, canh chua, trứng vịt lộn, chè, nước mía.
  - Lấy thẳng từ bảng của Viện Dinh dưỡng: bánh chưng (15006, 1 miếng 150 g),
    cháo lòng (15042), trứng vịt lộn (9010, 1 quả 60 g), nước mía (14040,
    1 ly 300 g).
  - Tính theo công thức trong `tool/vn_food_recipes.py`, ghi rõ là ước
    lượng (kcal/100 g): bánh khọt 248, bánh bèo 125, nước sốt cao lầu 196,
    phần nền bún đậu 213, nước bún mắm 50,5, cá kho 188, canh chua 28,7,
    chè 146.
  - Gắn tag bữa ăn và mục tiêu trong `meal_plan.csv` cho các món mới.
- **Lớp `khac` (món app chưa có):**
  - Là dòng cuối của `dishes.txt`, không có dinh dưỡng.
  - App không bao giờ đưa `khac` ra làm gợi ý. Khi xác suất của nó từ
    `threshold_confident_dish` trở lên, app không tự chọn món và báo "Có vẻ
    món này chưa có trong app".
  - Notebook gom ảnh của các lớp app không có (gỏi ngó sen, lẩu, hamburger,
    bún chả cá…) vào `khac`, tối đa 3.000 ảnh để lớp này không lấn các lớp
    khác. Đặt `USE_OTHER = False` để bỏ.
  - Với VietFood67, ảnh có khung heo quay, mực, ốc, cua, lòng heo, chả
    được tính như món mặn. Vì vậy ảnh cơm kèm các món đó thành cơm phần,
    không bị đưa vào `khac`.
- **Thực đơn chỉnh lại sau khi thêm món:** thêm món làm chất lượng giữ cân
  tụt còn 107/150. Đã sửa:
  - lập các bữa ăn nguyên món (sáng, phụ) trước; bữa trưa và tối dùng cơm
    phần để bù phần calo còn thiếu hoặc dư;
  - chia protein theo bữa: sáng 20%, phụ 5%, phần còn lại chia đều trưa và
    tối;
  - các món nguyên có điểm gần bằng nhau (lệch dưới 12% calo của bữa) thì
    bốc ngẫu nhiên, nên thực đơn đa dạng hơn;
  - mỗi lần chỉ thử 4 món mặn ngẫu nhiên, để cây tìm kiếm không phình ra.
- **Kết quả đo lại** (`dart run tool/bench_meal_planner.dart`, 150 hồ sơ mỗi
  mục tiêu):

  | Mục tiêu | Đạt mục tiêu | Số nút: chỉ cận protein | Số nút: thêm cận calo | Giảm | Chất lượng giống nhau |
  |---|---|---|---|---|---|
  | Giảm cân | 100/150 | 18.315 | 12.602 | 1,5 lần | 150/150 |
  | Giữ cân | 150/150 | 6.906 | 3.370 | 2,0 lần | 150/150 |
  | Tăng cân | 150/150 | 7.878 | 3.965 | 2,0 lần | 150/150 |

  - Lập một thực đơn cả ngày mất khoảng 0,7–1,2 ms.
- **Kiểm thử:**
  - 149 test pass. Test model thật bị bỏ qua vì chưa có model đi kèm app.
  - Chạy thử notebook trên dữ liệu giả, có một lớp app không có (gỏi ngó
    sen). Kết quả:
    - 12 ảnh của lớp đó vào `khac`;
    - `dishes.txt` có 53 dòng (52 món + `khac`);
    - `results.json` có độ chính xác riêng của `khac`.

### 2026-10-19 · Train trên cả 2 GPU T4
- **Vấn đề:** Kaggle cho "GPU T4 x2", nhưng Keras chỉ dùng GPU đầu tiên nếu
  không có code chia việc, nên GPU thứ hai ngồi không.
- **Cách làm:**
  - Tạo và compile model trong `tf.distribute.MirroredStrategy`. Mỗi batch
    được chia đôi cho 2 GPU, rồi gộp gradient lại.
  - `BATCH = 64` vẫn là tổng của cả 2 GPU, không nhân đôi. Nhờ vậy chạy trên
    1 GPU hay 2 GPU, model học cùng một kiểu, và kết quả của hai người vẫn
    so sánh được.
  - Lúc xuất, trọng số được chép sang một model tạo ngoài strategy rồi mới
    chuyển sang TFLite, để converter chỉ thấy biến bình thường.
  - Notebook in ra số GPU đang dùng, để kiểm tra ngay khi chạy thử.
- **Đã thử trên máy:** chia CPU thành 2 thiết bị ảo để mô phỏng 2 GPU.
  Chạy trọn tới bước xuất TFLite, và kết quả TFLite khớp với Keras. Bản
  chạy 1 thiết bị vẫn chạy bình thường.
- **Phiên nháp kẹt ở "Adding data":** khi gắn 4 bộ ảnh (VietFood67 nặng
  26 GB), phiên nháp của Kaggle có lúc báo tải xong từng bộ, lặp vòng mãi
  mà không vào được. Cách tránh: chạy thử bằng **Save & Run All** với
  `QUICK_TEST = True`, vì bản này chạy trên máy riêng của Kaggle. Đã ghi
  vào README và phần đầu notebook.

### 2026-10-19 · Notebook đọc ảnh nhanh hơn
- **Vấn đề:** lần chạy thử đầu tiên trên Kaggle (`QUICK_TEST`, GPU T4 x2)
  chạy gần 20 phút mà chưa xong.
  - Bước bỏ ảnh trùng mở **toàn bộ** ảnh của 4 bộ, khoảng 70.000 ảnh, để
    tính hash, rồi mới cắt xuống 12 ảnh mỗi món.
  - Ảnh nằm trên ổ mạng của Kaggle nên mở từng ảnh một rất chậm.
- **Cách sửa:**
  - Với mỗi món, trộn ảnh bằng seed cố định trước, rồi mở lần lượt tới khi
    đủ số ảnh cần (`MAX_PER_DISH`), mỗi đợt mở gấp đôi số còn thiếu để bù
    ảnh trùng. Chạy thử giờ chỉ mở khoảng 32 ảnh mỗi món, thay vì tất cả.
  - Mở ảnh song song 32 luồng.
  - Với JPEG, giải nén ở kích thước nhỏ (`draft`) vì hash chỉ cần 8×8.
  - Ảnh WebP chỉ đổi sang JPEG khi được giữ lại.
  - In ra số ảnh đã mở và thời gian.
  - VietFood67 có 33.000 file nhãn. Bản cũ kiểm tra tới 4 lần xem ảnh có
    tồn tại không cho mỗi nhãn. Giờ notebook liệt kê thư mục ảnh một lần,
    còn file nhãn thì đọc song song.
  - Log in một dòng khi bắt đầu đọc mỗi bộ ảnh, kèm số giây. Trước đây log
    trống cho tới khi gom xong, nên không biết notebook đang chạy tới đâu.
  - Mỗi thư mục chỉ đọc một lần, theo đường dẫn thật. Kaggle có thể gắn một
    bộ ảnh vừa bằng symlink vừa bằng thư mục thật, nên bản cũ có thể đọc
    một bộ hai lần, hoặc đi mãi nếu có link vòng. Đã thử với một thư mục
    trỏ ngược về thư mục cha: notebook vẫn chạy xong.
  - Cách chia vẫn cố định theo seed. Thứ tự ảnh có đổi so với bản trước,
    nhưng lúc đó chưa có lần train thật nào nên không ảnh hưởng.
- **Đã thử trên máy:** dữ liệu giả, 2 thiết bị ảo, chạy trọn tới bước xuất
  file.

### 2026-10-19 · Notebook chạy được cả trên Google Colab
- **Vấn đề:** chạy thử trên Kaggle chạy gần 20 phút mà trang log vẫn trống.
  Trang log của Kaggle hiện rất chậm: lần chạy trước, các dòng in ở giây
  thứ 8 tới phút thứ 20 trở đi mới hiện. Vì vậy không biết notebook đang
  chạy hay đã kẹt. Nhóm quyết định chuyển sang Colab để xem log ngay lúc
  chạy.
- **Ô mới "On Google Colab"** (trên Kaggle thì tự bỏ qua):
  - Đọc key từ Secrets của Colab, nên key không nằm trong notebook.
    Notebook nhận token kiểu mới của Kaggle (`KAGGLE_API_TOKEN`, dạng
    `KGAT_...`) hoặc key cũ (`KAGGLE_USERNAME` + `KAGGLE_KEY`). Trước khi tải,
    notebook cập nhật `kagglehub`, vì token kiểu mới cần bản `kagglehub` gần
    đây.
  - Tải 4 bộ ảnh bằng `kagglehub` về ổ cứng của máy Colab, rồi tạo link
    `/content/datasets/<tên bộ>`. Tên nguồn ảnh vì vậy giống hệt trên Kaggle,
    và cách chia train/val/test không đổi.
  - Lưu kết quả lên Google Drive (`MyDrive/macrorunner_train`), để rớt kết
    nối không mất checkpoint.
  - In thời gian tải từng bộ và dung lượng ổ còn trống.
- **So với Kaggle:** Colab chỉ có 1 T4 và phải để mở tab. Bù lại, log hiện
  ngay và đọc ảnh từ ổ cứng của máy nhanh hơn. Notebook vẫn chạy được trên
  Kaggle như cũ.
- **Đã thử trên máy:** giả lập `google.colab` và `kagglehub`. Notebook đã:
  - tải đủ 4 bộ và đọc được key;
  - ghi 9 file kết quả vào thư mục Drive.
  Chạy lại kiểu Kaggle cũng vẫn chạy bình thường. Chưa chạy trên Colab
  thật.

### 2026-10-19 · So sánh 3 backbone để chọn model cho app
- **Kết quả chạy thử trên Colab** (`QUICK_TEST`, 12 ảnh mỗi món):
  - Chạy trọn từ đầu tới cuối, ghi đủ 9 file lên Drive.
  - Ảnh: 408 train / 102 val / 102 test. Nguồn: VietFood67 244, VinaFood21
    209, 30VNFoods 90, 20FoodVN 69.
  - Chỉ còn 3 món không có ảnh: cơm gà, phở gà, cháo gà (phải tự chụp).
  - Top-1 6,9%, F1 thành phần 0,44. Mới train 1 epoch nên các số này chỉ
    cho thấy notebook chạy đúng, chưa nói gì về độ chính xác.
- **Ba ứng viên** (cùng thí nghiệm `finetune`, cùng cách chia dữ liệu):
  MobileNetV3-Large, EfficientNetB0, EfficientNetV2-B0. Cả ba đều nhẹ, chạy
  được trên điện thoại. EfficientNetB0 là ứng viên mới thêm.
- **Cách chọn** (`tool/train/compare_results.py`):
  - Lấy model có val top-1 cao nhất. Tập test chỉ dùng để báo cáo, không
    dùng để chọn.
  - Nếu các model lệch nhau không quá 0,5 điểm % thì lấy model nhỏ hơn.
  - Bản chạy cũ chưa ghi val thì script lấy val từ log train. Đây là epoch
    tốt nhất của pha cuối, cũng là trọng số được giữ lại nhờ early
    stopping.
- **`results.json` ghi thêm:** val top-1, số tham số, dung lượng TFLite và
  thời gian chạy 1 ảnh trên CPU của máy train (chỉ để so tương đối).
- **Lỗi gặp khi thêm EfficientNetB0:** TFLite cho kết quả khác Keras.
  - Lúc xuất, notebook dựng lại một bản sao model không có trọng số
    ImageNet. Nhưng Keras chỉ thêm lớp chuẩn hóa ảnh đầu vào khi model được
    dựng có trọng số ImageNet, nên bản sao thiếu lớp này.
  - Đổi sang dựng bản sao từ config của chính model đã train. Vẫn lệch,
    vì `set_weights` chép mean/variance của lớp Normalization nhưng không
    áp dụng chúng.
  - Gọi thêm `finalize_state()` thì bản sao khớp tuyệt đối với model gốc.
    Notebook giờ kiểm tra bản sao khớp model gốc trước khi chuyển sang
    TFLite.
  - Lỗi này không ảnh hưởng MobileNetV3 hay EfficientNetV2-B0, vì hai model
    này không có lớp Normalization.
- **Đã thử trên máy** (dữ liệu giả, 2 thiết bị ảo): cả 3 backbone chạy trọn
  tới bước xuất TFLite.

  | Backbone | TFLite | CPU máy thử / ảnh |
  |---|---|---|
  | MobileNetV3 | 6,1 MB | 6,8 ms |
  | EfficientNetB0 | 8,3 MB | 17,8 ms |
  | EfficientNetV2-B0 | 12,0 MB | 21,6 ms |

### 2026-10-19 · Thu nhỏ ảnh một lần trước khi train
- **Vấn đề:** bản train thật MobileNetV3 trên Colab chạy khoảng 15 phút mỗi
  epoch, tức chừng 40 ảnh/giây.
  - Theo log trên Drive: chuẩn bị dữ liệu xong lúc 14:53, pha 1 (5 epoch)
    xong lúc 16:06. Val top-1 của pha 1 tăng từ 44,4% lên 50,6%.
  - Mỗi epoch phải giải nén lại ảnh gốc độ phân giải cao, mà Colab chỉ có 2
    nhân CPU. GPU phần lớn thời gian ngồi chờ. Cả 20 epoch có thể mất 4–6
    giờ.
- **Cách sửa:**
  - Ở bước lọc ảnh trùng (vốn đã mở từng ảnh), lưu luôn một bản JPEG thu
    nhỏ, cạnh ngắn 384 px. Lúc train chỉ đọc bản nhỏ này.
  - Có giảm độ chính xác không? Model chỉ nhìn ảnh 224×224, nên ảnh gốc
    to bao nhiêu cũng bị thu nhỏ trước khi vào model.
    - Bản đầu dùng 288 px: mảnh cắt nhỏ nhất (60%, tức 173 px) phải phóng
      to lên 224 px, nên hơi mờ hơn bản dùng ảnh gốc.
    - Đổi sang 384 px: mảnh nhỏ nhất là 230 px, vẫn lớn hơn 224 px. Mọi
      mảnh cắt đều chỉ thu nhỏ, không phóng to, nên không mất chi tiết.
    - Pillow thu nhỏ có khử răng cưa (antialias), còn `tf.image.resize`
      mặc định thì không. Nên ảnh 224 px tạo ra có thể còn sạch hơn trước.
    - Chưa đo trực tiếp ảnh hưởng tới độ chính xác.
  - Ảnh JPEG được giải nén thẳng ở kích thước nhỏ (`draft`).
  - Ảnh được xoay đúng chiều theo EXIF, giống cách app xử lý ảnh chụp.
  - Bản nhỏ là JPEG, nên không cần bước đổi WebP riêng nữa.
- **Cách chia dữ liệu không đổi:** hash và thứ tự giữ nguyên, nên tập
  train/val/test giống hệt bản trước. `splits.csv` vẫn ghi đường dẫn ảnh gốc.
- **Ảnh hưởng tới so sánh:** bản MobileNetV3 đang chạy dùng ảnh gốc, còn 2
  bản EfficientNet sẽ dùng ảnh thu nhỏ. Muốn so thật công bằng thì train lại
  MobileNetV3 bằng notebook mới, lần này nhanh hơn nhiều.
- **Đã thử trên máy:** dữ liệu giả, 2 thiết bị ảo. Chạy trọn tới bước xuất
  TFLite, cách chia giống hệt trước.

### 2026-10-19 · Kết quả train thật đầu tiên: MobileNetV3
- **Thiết lập:** Colab, 1 GPU T4, thí nghiệm `finetune`, ảnh thu nhỏ 384 px.
  - Ảnh: 38.677 train / 8.287 val / 8.287 test.
  - Train hết 44,6 phút, khoảng 2 phút mỗi epoch. Bản đọc ảnh gốc trước đó
    mất khoảng 15 phút mỗi epoch, nên thu nhỏ ảnh giúp nhanh khoảng 7 lần.
- **Kết quả:**

  | Chỉ số | Giá trị |
  |---|---|
  | Val top-1 | 67,8% |
  | Test top-1 | 67,4% |
  | Test top-3 | 82,5% |
  | F1 thành phần | 0,48 |
  | TFLite | 6,19 MB |

- **Theo từng món:**
  - Tốt: bánh mì chảo 96,7%, bánh hỏi 92%, há cảo 91,2%, bắp nướng 91,1%.
  - Yếu: bún riêu và bánh canh 44,4%, hủ tiếu 45,8%, cơm phần 46,7%, xôi và
    bún mắm 47,6%. Các món nước dạng sợi trông rất giống nhau.
  - Lớp `khac` chỉ đạt 39,3%: lớp này gom nhiều món khác hẳn nhau nên khó
    học.
- **Đường học:**
  - Pha 2 chạy đủ 15 epoch. Val top-1 gần như đứng yên khoảng 67–68% từ
    epoch thứ 9.
  - Train top-1 vẫn tăng lên 79%, còn val loss bắt đầu tăng: model đã bắt
    đầu học thuộc dữ liệu train (overfit). Train thêm epoch sẽ không giúp
    nhiều.
- **Cần xem lại khi nâng cấp:**
  - Ngưỡng tick thành phần được chỉnh xuống 0,3, đúng bằng mức thấp nhất
    của lưới thử. Nghĩa là xác suất thành phần model đưa ra đang thấp, và
    ngưỡng tốt nhất có thể còn thấp hơn 0,3.
  - Cơm gà, phở gà, cháo gà không có ảnh, nên model chưa nhận ra được.
  - Tập test chỉ gồm ảnh từ các bộ công khai. Với ảnh tự chụp bằng điện
    thoại, độ chính xác có thể thấp hơn (contract yêu cầu ít nhất 30% ảnh
    test là ảnh tự chụp).

### 2026-10-19 · Gắn model MobileNetV3 vào app để thử trên điện thoại
- Chép 4 file từ thư mục Drive `macrorunner_train/mobilenetv3_finetune` vào
  `assets/models/`: `food_v1.tflite` (6,19 MB), `dishes.txt` (52 món +
  `khac`), `components.txt` (25 thành phần), `MODEL_CARD.md`. Đây là model
  tạm. Khi so xong 3 backbone, model thắng sẽ thay vào.
- App tự đọc ngưỡng từ `MODEL_CARD.md`: tick sẵn từ 0,3, hỏi lại từ 0,15,
  chắc chắn về món từ 0,5.
- **Kiểm thử:** 150 test pass. Test "model đi kèm chỉ dùng mã có trong bảng
  dinh dưỡng" trước đây bị bỏ qua vì chưa có model, giờ đã chạy và pass.
- **APK:** build bản release arm64 (32,7 MB), build number 109. APK ký bằng
  khóa phát hành: SHA-256 khớp `RELEASE_CERT_SHA256` của CI. Vì vậy cài đè
  lên bản đang có được, không mất dữ liệu.

### 2026-10-19 · Thử quét thật: sửa lỗi tick dư thành phần
- **Thử trên điện thoại** (chụp ảnh một tô phở bò):
  - Đoán món đúng: phở bò 93%, tiếp theo là bún bò Huế 5%.
  - Nhưng app tick thêm 8 thành phần không có trong món: sườn nướng, bì,
    chả trứng, trứng ốp la, trứng kho, chả lụa, rau luộc, mỡ hành. Tổng ra
    1.692 kcal, trong khi tô phở thật khoảng 500 kcal.
- **Nguyên nhân:**
  - Model chưa học thành phần của phở. Nhãn thành phần chỉ có ở ảnh
    VietFood67, mà ảnh phở của bộ này đã bị bỏ (phở bò lẫn phở gà). Nên với
    ảnh phở, đầu ra thành phần không có nghĩa, xác suất lơ lửng quanh
    0,3–0,6.
  - Ngưỡng tick được chỉnh xuống 0,3. App tự tick cả thành phần nằm ngoài
    công thức món nếu xác suất từ ngưỡng này trở lên.
  - Thành phần thêm vào mặc định 100 g: mỡ hành 100 g là 583 kcal.
- **Sửa ở app** (`lib/models/scan_plate.dart`):
  - Thành phần ngoài công thức món **không bao giờ được tick sẵn**. Nó chỉ
    hiện ở dạng "Có thể" (chưa tick) khi xác suất từ 0,6 trở lên. Mốc 0,6 là
    ngưỡng mặc định của contract; model có chỉnh ngưỡng thấp hơn thì vẫn
    dùng 0,6. Ăn thiếu một món thì người dùng tự thêm được, còn cộng nhầm món
    không ăn thì làm sai tổng calo.
  - Thành phần thêm vào (do model gợi ý hoặc người dùng tự thêm) lấy khẩu
    phần thường gặp: trung vị khẩu phần của thành phần đó trong các món có
    nó. Ví dụ mỡ hành 10 g, bì 30 g, chả lụa 2 miếng. Thành phần không món
    nào có thì mới dùng 1 đơn vị hoặc 100 g.
  - Thành phần có trong công thức món vẫn tick theo ngưỡng của model như
    cũ.
- **Việc cho lần train sau:**
  - Gán nhãn "không có" theo công thức món. Ví dụ ảnh phở thì chắc chắn
    không có bì hay chả trứng. Như vậy ảnh nào cũng dạy được phần thành
    phần, không chỉ ảnh VietFood67.
  - Chọn ngưỡng tick theo độ chính xác (precision), thay vì theo F1.
- **Kiểm thử:** 151 test pass, có thêm test khẩu phần thường gặp và mốc
  0,6 cho thành phần ngoài công thức. Đã build lại APK, ký đúng khóa phát
  hành.

### 2026-10-19 · Chỉ tin phần thành phần ở món model đã học
- **Thử lại tô phở** sau bản sửa trước:
  - Đoán món: phở bò 99%.
  - Thịt bò lại bị bỏ tick, nên tổng chỉ còn 335 kcal và 11,5 g protein.
  - Model vẫn chắc trên 60% là có chả trứng, trứng, chả lụa, rau luộc, mỡ
    hành.
  - Kết luận: với phở, đầu ra thành phần không mang ý nghĩa gì, vì không
    ảnh phở nào có nhãn thành phần. Chỉnh ngưỡng cũng không sửa được.
- **Cách làm (contract v1.3, phần bổ sung):**
  - `MODEL_CARD.md` có thêm dòng `component_dishes: …`, liệt kê các món
    được tin phần thành phần.
  - Notebook tự tính danh sách này trên tập val. Món được chọn phải có ít
    nhất 20 ảnh có nhãn thành phần, và F1 thành phần đạt từ 0,7 trở lên.
    Danh sách được ghi vào thẻ model và `results.json`.
  - App chỉ dùng đầu ra thành phần cho các món trong danh sách. Món khác
    thì tick theo công thức món (như khi chưa có model) và không gợi ý
    thêm. Thẻ model không có dòng này thì không tin món nào.
  - Model MobileNetV3 đang đi kèm app có thẻ cũ, chưa có dòng này. Vì vậy
    app chỉ dùng model để đoán món; thành phần đi theo công thức. Tô phở
    giờ ra bánh phở, thịt bò, rau thơm, nước dùng.
- **Kiểm thử:**
  - 153 test pass. Có thêm test đọc `component_dishes` (cả dạng có gạch đầu
    dòng, dấu `` ` `` và CRLF) và test "món chưa học thì theo công thức".
  - Chạy notebook trên dữ liệu giả, nới giới hạn: danh sách ra đúng hai món
    có nhãn thành phần (cơm tấm, cơm phần).
  - Đã build lại APK.

### 2026-10-19 · Làm lại màn kết quả quét và thêm hiệu ứng
- **Vấn đề khi thử thật:**
  - Tổng calo và nút "Ghi vào nhật ký" nằm tận cuối danh sách, nên phải cuộn
    xuống mới thấy tổng thay đổi.
  - 6 dòng "Có thể có" chiếm gần hết màn hình.
  - Muốn chỉnh một tô lớn hơn thì phải bấm ± cho từng thành phần.
- **Màn kết quả quét:**
  - **Thanh tổng cố định ở đáy:**
    - tổng kcal và protein, số chạy dần tới giá trị mới;
    - dòng gram đạm / tinh bột / béo;
    - một thanh màu chia calo theo đạm, tinh bột, béo;
    - chọn bữa và nút ghi.
  - **Khẩu phần cả món:** các nút ×½, ×1, ×1½, ×2 nhân mọi thành phần cùng
    lúc. Thành phần người dùng đã chỉnh vẫn giữ đúng tỉ lệ. Thành phần thêm
    sau cũng được nhân theo.
  - **Gợi ý ngoài công thức được gom vào mục thu gọn** "Có thể có thêm (n)",
    kèm số món đã chọn. Thành phần trong công thức vẫn hiện như cũ, kể cả
    dòng "Có thể có".
- **Hiệu ứng:**
  - Trong lúc model nhận diện, một vạch neon quét dọc ảnh. Hiệu ứng viết
    bằng fragment shader của Flutter (`shaders/scan_sweep.frag`) và lấy màu
    theo giao diện đang dùng.
    - Máy nào không nạp được shader thì dùng một dải màu chuyển thay thế.
    - Điện thoại bật "giảm chuyển động" thì vạch đứng yên.
  - Thẻ món và thẻ thành phần trượt lên lần lượt khi hiện ra.
  - Rung nhẹ khi:
    - bấm chụp;
    - nhận diện xong;
    - chọn món, tick thành phần, đổi khẩu phần;
    - ghi xong.
- **Kiểm thử:**
  - 157 test pass. Có thêm test mục gợi ý thu gọn, khẩu phần ×2 (tổng gấp
    đôi, rau thêm sau cũng gấp đôi), và test hiệu ứng quét đứng yên khi tắt
    chuyển động.
  - APK build được, shader được biên dịch và đóng gói vào APK.
  - Chưa xem hiệu ứng trên điện thoại thật.

### 2026-10-20 · Giảm dung lượng APK từ 32,8 MB xuống 17,2 MB
- **Đo các file lớn trong APK arm64:**

  | File | Dung lượng |
  |---|---|
  | `libflutter.so` | 11,6 MB |
  | `libapp.so` | 8,3 MB |
  | `food_v1.tflite` | 6,2 MB |
  | `libtensorflowlite_jni.so` (LiteRT) | 4,3 MB |
  | `libtensorflowlite_gpu_jni.so` | 2,5 MB |

  Các thư viện native được lưu không nén.
- **Cách sửa** (`android/app/build.gradle.kts`):
  - **Bỏ thư viện GPU của LiteRT.** App chạy model trên CPU. Gói
    `tflite_flutter` chỉ mở thư viện này khi tạo `GpuDelegate`, mà app không
    bao giờ tạo.
  - **Nén thư viện native trong APK** (`useLegacyPackaging`). File APK để
    tải và gửi nhỏ hơn; Android giải nén một lần khi cài. Đổi lại, app chiếm
    nhiều chỗ hơn một chút sau khi cài.
- **Kết quả:** APK arm64 giảm từ 32,8 MB xuống 17,2 MB, vẫn ký đúng khóa phát
  hành. Giờ gửi được qua Zalo hay Telegram.
- **Còn giảm thêm được:** lượng tử hóa model sang int8 (khoảng 6,2 xuống
  3 MB). Việc này cần xuất lại từ checkpoint và đo lại độ chính xác, nên làm
  sau khi chọn được model thắng.

### 2026-10-20 · Khung ngắm lệch so với ảnh chụp
- **Vấn đề khi thử thật:** canh món vào khung ngắm rồi chụp, nhưng trong
  ảnh chụp món lại lệch so với lúc canh.
- **Nguyên nhân:** khung ngắm được đặt cao hơn tâm màn hình, khoảng 7% chiều
  cao (`Alignment(0, -0.15)`). Trong khi đó ảnh xem trước luôn canh giữa, nên
  tâm ảnh chụp nằm thấp hơn khung. Model chỉ đọc hình vuông chính giữa ảnh,
  nên món canh trong khung có thể bị cắt mất một phần.
- **Cách sửa:** đặt khung đúng tâm màn hình, trùng với tâm ảnh chụp và tâm
  hình vuông model đọc.
- **Kiểm thử:** thêm test kiểm tra tâm khung trùng tâm ảnh xem trước. Test
  này fail với bố cục cũ và pass với bố cục mới. Đã build lại APK và cài lên
  điện thoại qua adb.

### 2026-10-20 · Rung và vạch quét chưa thấy khi thử thật
- **Vạch quét:** chỉ hiện trong lúc model đang chạy. Trên điện thoại, model
  trả lời chưa tới nửa giây, còn shader cần thời gian nạp lần đầu, nên vạch
  gần như không kịp hiện.
  - Sửa: vạch luôn chạy đủ một lượt, 1,4 giây. Kết quả vẫn hiện ngay bên
    dưới, không phải chờ.
  - Shader được nạp sẵn từ lúc mở camera.
- **Rung:** điện thoại thử là Xiaomi, đã bật rung khi chạm
  (`haptic_feedback_enabled=1`). Nhưng `selectionClick` ứng với
  `CLOCK_TICK`, mà nhiều máy Android không rung với kiểu này.
  - Gom các kiểu rung vào `lib/core/haptics.dart`:
    - tick hoặc chọn: `lightImpact` (VIRTUAL_KEY);
    - nhận ra món: `mediumImpact`;
    - bấm chụp và ghi xong: `vibrate` (LONG_PRESS), kiểu máy Android nào
      cũng rung.
- **Kiểm thử:** 158 test pass, có thêm test "model trả lời ngay mà vạch quét
  vẫn chạy đủ một lượt". Đã build và cài lên điện thoại qua adb.

### 2026-10-20 · So sánh 3 backbone: EfficientNetB0 thắng
- **Thiết lập:**
  - Cả 4 bản chạy dùng cùng notebook (ảnh thu nhỏ 384 px), cùng thí nghiệm
    `finetune`, cùng cách chia dữ liệu (38.677 train / 8.287 val / 8.287
    test). Đều train trên Colab, 1 GPU T4.
  - Người A train MobileNetV3. Người B train EfficientNetB0,
    EfficientNetV2-B0, và một bản MobileNetV3 nữa.
- **Kết quả** (`tool/train/compare_results.py`):

  | Backbone | Val top-1 | Test top-1 | Test top-3 | F1 thành phần | TFLite | CPU Colab / ảnh | Train |
  |---|---|---|---|---|---|---|---|
  | **EfficientNetB0 (chọn)** | **69,0%** | **68,8%** | **83,9%** | 0,497 | 8,3 MB | 21,9 ms | 55 phút |
  | EfficientNetV2-B0 | 68,5% | 68,5% | 83,1% | 0,504 | 12,0 MB | 27,8 ms | 53 phút |
  | MobileNetV3 (người A) | 67,8% | 67,4% | 82,5% | 0,482 | 6,2 MB | 11,4 ms | 45 phút |
  | MobileNetV3 (người B) | 67,7% | 67,1% | 82,2% | 0,482 | 6,2 MB | 8,3 ms | 53 phút |

- **Nhận xét:**
  - Hai lần train MobileNetV3 độc lập chỉ lệch nhau 0,1 điểm % (val). Nên
    khoảng cách 1,1 điểm % giữa EfficientNetB0 và MobileNetV3 lớn hơn nhiều
    so với độ dao động giữa các lần chạy.
  - EfficientNetB0 hơn EfficientNetV2-B0 0,5 điểm %, file nhỏ hơn
    (8,3 so với 12 MB) và nhanh hơn. Theo luật chọn đã chốt, EfficientNetB0
    thắng.
  - Đổi lại, EfficientNetB0 chạy chậm gấp khoảng 2 lần MobileNetV3, file
    nặng hơn 2,1 MB.
  - Theo từng món, EfficientNetB0 tốt hơn rõ ở bún chả (66,7% so với
    52,9%), hủ tiếu (58,2% so với 45,8%), xôi, bún riêu, bánh khọt. Nhưng
    **cơm phần giảm từ 46,7% xuống 35,1%**, trong khi đây là món cơm nhà quan
    trọng. Bò kho và bún bò Huế cũng giảm.
  - Lớp `khac` của cả ba backbone đều chỉ khoảng 37–39%.
  - Ngưỡng tick thành phần của cả ba đều bị chỉnh xuống mức thấp nhất của
    lưới thử (0,3).
- **Việc tiếp theo:** đưa EfficientNetB0 vào app, rồi nâng cấp contract
  1.4:
  - gán nhãn "không có" theo công thức món;
  - chọn ngưỡng tick theo precision;
  - thêm ảnh tự chụp, nhất là cơm phần, cơm gà, phở gà, cháo gà.

### 2026-10-20 · Đưa EfficientNetB0 vào app
- Thay 4 file trong `assets/models/` bằng bản EfficientNetB0 của người B
  (Drive `macrorunner_train/efficientnetb0_finetune`).
  - Danh sách món và thành phần giống hệt model cũ (52 món + `khac`, 25
    thành phần).
  - Đã kiểm tra bằng LiteRT: đầu vào `[1, 224, 224, 3]`, hai đầu ra 53 và
    25, xác suất món cộng lại bằng 1.
- Thẻ model được train trước khi có dòng `component_dishes`, nên app chỉ
  dùng model này để đoán món. Thành phần đi theo công thức món.
- 158 test pass. APK arm64 tăng từ 17,2 MB lên 19,3 MB vì model nặng hơn
  2,1 MB. APK vẫn ký đúng khóa phát hành, đã cài lên điện thoại qua adb.

### 2026-10-20 · Notebook đo TTA (xem một ảnh theo nhiều góc)
- **Ý tưởng:** EfficientNetB0 chạy 22 ms một ảnh trên CPU của Colab, còn
  nhóm chấp nhận tới khoảng 1 giây mỗi lần quét. Vì vậy có thể đổi thời gian
  lấy độ chính xác: chạy model trên vài cách xem của cùng một ảnh, rồi lấy
  trung bình xác suất.
- **`tool/train/evaluate_tta.ipynb`:**
  - Nạp checkpoint của một lần train, chạy lại đúng tập test trong
    `splits.csv`. Ảnh được thu nhỏ y như notebook train.
  - So 4 cách xem: ảnh gốc, lật ngang, mảnh 80% ở giữa, mảnh 80% lật ngang.
    Đây là các cách xem app làm được dễ dàng từ một ảnh.
  - Không train lại.
- `make_notebook.py` nhận thêm tên file nguồn, để build được notebook khác
  ngoài notebook train.
- **Đã thử trên máy** (dữ liệu giả): dòng "ảnh như hiện tại" ra đúng test
  top-1 của lần train (56,25%), nghĩa là cách xử lý ảnh khớp với lúc train.
  Kết quả thật phải chạy trên Colab với checkpoint EfficientNetB0.
- **Lần chạy đầu trên Colab báo "0 of 8287 test photos":** không tìm thấy
  ảnh nào theo đường dẫn trong `splits.csv`.
  - Sửa: notebook tìm lại từng ảnh theo tên bộ ảnh dưới thư mục dữ liệu của
    phiên hiện tại. Cách này chạy đúng cả khi lần train chạy trên Kaggle
    hoặc ở một phiên Colab khác.
  - Link cũ trỏ vào cache đã bị xóa thì được tạo lại.
  - Nếu vẫn thiếu ảnh, notebook in ra ảnh bị thiếu và nội dung các thư mục
    dữ liệu. Không thấy ảnh nào thì dừng với thông báo rõ ràng, thay vì lỗi
    TensorFlow khó hiểu.
  - Đã thử với đường dẫn kiểu Kaggle trên dữ liệu giả: vẫn ra đúng 56,25%.

### 2026-10-20 · Đo thời gian nhận diện trên điện thoại
- **Vấn đề:** người B nghe nói EfficientNetB0 chạy hơi lag trên máy yếu.
  Đọc code thì thấy hai chỗ có thể chậm hơn cả model:
  - Bước chuẩn bị ảnh giải nén nguyên tấm ảnh chụp bằng Dart thuần, rồi mới
    thu nhỏ về 224×224. Theo ghi chú trong code, bước này mất 1–2 giây, và
    không phụ thuộc model nào.
  - Interpreter LiteRT chạy với mặc định 1 luồng.
- **Cách làm:** đo trước, sửa sau.
  - App đo thời gian chuẩn bị ảnh và thời gian chạy model. Kết quả in vào
    log (`Scan timing: …`) và hiện một dòng nhỏ trên màn kết quả quét, ví dụ
    "Nhận diện trong 0,82 s (ảnh 0,64 s · model 0,18 s)". Nhờ vậy máy của
    người B cũng đo được mà không cần adb.
    - Lần quét đầu tiên, thời gian model gồm cả lúc mở interpreter.
  - Bật đa luồng cho model: dùng số nhân CPU, tối đa 4 luồng.
- **Kiểm thử:** 159 test pass. Đã cài lên điện thoại thử (Xiaomi, 8 nhân)
  để đo.

### 2026-10-20 · Màn kết quả quét bị giật khi đổi món
- **Phân tích video quay màn hình** (4,6 giây, khoảng 31 khung/giây): khoảng
  cách giữa các khung đều 32 ms, tức là không rớt khung. Cái "giật" là do bố
  cục nhảy:
  - Chip món đang chọn có dấu ✓ nên rộng ra, làm hàng chip xếp lại dòng.
  - Danh sách thành phần đổi tức thì (Há cảo 1 dòng, Bò lá lốt 3 dòng), nên
    mọi thứ bên dưới bị đẩy đi trong một khung hình.
  - Số kcal chạy 380 ms đúng lúc bố cục đang nhảy.
- **Cách sửa:**
  - Bỏ dấu ✓ trên chip món và chip khẩu phần; chip đang chọn vẫn được tô màu.
  - Khi đổi món, danh sách thành phần mờ dần sang danh sách mới (180 ms), và
    chiều cao đổi từ từ (220 ms).
  - Số kcal chạy nhanh hơn: 260 ms thay vì 380 ms.
- **Kiểm thử:** 159 test pass. Đã cài lên điện thoại thử.
  - Log `Scan timing` không đọc được qua adb trên máy Xiaomi này (có thể máy
    chặn log của app bản release), nên dùng dòng thời gian hiện trên màn
    hình.

### 2026-10-20 · Thời gian nhận diện đo trên điện thoại; camera 1080p
- **Số đo trên máy thử** (Xiaomi, 8 nhân, EfficientNetB0, 4 luồng, ảnh 720p):

  | Lần quét | Tổng | Chuẩn bị ảnh | Model |
  |---|---|---|---|
  | 1 | 0,14 s | 0,09 s | 0,05 s |
  | 2 | 0,16 s | 0,12 s | 0,04 s |
  | 3 | 0,15 s | 0,12 s | 0,03 s |

  - Model chỉ mất 30–50 ms. Chuyện "B0 lag trên máy yếu" không đến từ model
    trên máy này. Máy yếu cần đo riêng bằng dòng thời gian trên màn hình.
  - Một ảnh chụp lại màn hình (tô bún bò Huế) bị đoán sai, xác suất cao nhất
    chỉ 16%. App đúng là đã hỏi lại người dùng. Ảnh chụp màn hình có vân
    sọc và màu lệch, nên không đại diện cho ảnh món ăn thật.
- **Camera mờ:** `ResolutionPreset.high` trên Android chỉ là 720p, và app chưa
  có chạm để lấy nét.
  - Đổi sang 1080p (`veryHigh`). Model chỉ đọc 224×224, nên độ phân giải cao
    hơn nữa cũng không giúp gì. Bước chuẩn bị ảnh sẽ lâu hơn một chút, cần
    đo lại.
  - Chạm vào ảnh xem trước để lấy nét và đo sáng tại chỗ chạm, có vòng tròn
    báo vị trí. Vị trí chạm được đổi ngược từ ảnh đã bị cắt (BoxFit.cover)
    về toạ độ của ảnh xem trước gốc.
  - Khung ngắm trước đây nuốt mất lượt chạm ở giữa màn hình, đúng chỗ đặt
    món. Đã cho khung bỏ qua chạm.
- **Kiểm thử:** 159 test pass. Có thêm test chạm giữa ảnh xem trước thì
  camera lấy nét đúng tâm (0,5; 0,5). Đã cài lên điện thoại thử.

### 2026-10-20 · Contract v1.4: thêm 13 món đã có ảnh
- **Quyết định của nhóm:** không làm thêm thí nghiệm nữa. Chốt train một
  model EfficientNetB3 thật kỹ. Trước khi train thì thêm món.
- **Món nào thêm được:** chỉ món đã có ảnh trong 4 bộ công khai. Đọc
  `splits.csv` của lần train EfficientNetB0 thì thấy các lớp đang bị gom vào
  `khac`:
  - 30VNFoods: bánh tráng nướng, bánh giò, bánh bột lọc, bánh đúc, nem chua,
    bánh pía;
  - 20FoodVN: bún cá, gỏi ngó sen;
  - khung VietFood67: bún chả cá, nộm hoa chuối, nui xào bò, súp cua, khoai
    tây chiên, salad, hamburger, lẩu.

  Thêm 13 món (53–65). `khac` giữ lại lẩu (món ăn chung nồi, không tính được
  khẩu phần một người) và gỏi ngó sen. Bún cá gộp ảnh bún cá của 20FoodVN
  và bún chả cá của VietFood67.
  - Đồng thời thấy 25/52 món đang bị chặn ở mức 1.500 ảnh, nên lần train
    sau sẽ nâng giới hạn này.
- **Số liệu dinh dưỡng:**
  - Lấy thẳng từ bảng Viện Dinh dưỡng: bánh giò (15017), bánh bột lọc
    (15003), bánh đúc (15014 bánh đúc nóng; bánh đúc nguội 15013 là 88
    kcal), nem chua (7073).
  - Lấy thẳng từ USDA: khoai tây chiên (FNDDS 2709461; 1 phần vừa 117 g theo
    SR 170698), hamburger (FNDDS 2706920, 1 cái 145 g).
  - Tính theo công thức, có ghi là ước lượng (kcal/100 g): bánh tráng nướng
    389, bánh pía 377, nước dùng và chả cá 51,7, salad có 15 g mayonnaise
    85,5, nui xào (chưa có bò) 159, súp cua 34,9, nộm hoa chuối 85,5.
  - Không dùng số "Nui, luộc" của Viện (371 kcal/100 g): đó là số của nui
    khô. Dùng số nui đã nấu của USDA (SR 169737, 158 kcal).
  - Đơn vị do nhóm ước lượng: bánh giò 150 g, bánh bột lọc 15 g, nem chua
    25 g, bánh tráng nướng 70 g, bánh pía 100 g một cái.
- **Gợi ý thực đơn:** gắn tag cho 13 món. Nem chua, salad, súp cua, nộm hoa
  chuối dùng được khi giảm cân; khoai tây chiên và bánh pía chỉ dùng khi tăng
  cân. Đo lại chất lượng thực đơn: không đổi (giảm cân 100/150, giữ cân và
  tăng cân 150/150).
- **Kiểm thử:** `check_vn_food.py` OK (84/84 thành phần có số liệu), 159
  test pass (bảng món giờ có 65 món).

### 2026-10-20 · Notebook train EfficientNetB3 ("full") và app đọc kích thước ảnh từ model
- **Vì sao B3:** trong nhóm EfficientNet, B3 (ảnh 300 px, 12 triệu tham số,
  ImageNet 81,6%) là model lớn nhất còn chạy được trên điện thoại. Ước tính
  khoảng 150–250 ms trên máy thử, suy từ 30–50 ms đo thật của B0. B7 (ảnh
  600 px, 66 triệu tham số) bị loại: file khoảng 130 MB, máy yếu mất cả chục
  giây, mà train 20 epoch trên Kaggle 2×T4 mất 8–13 giờ, sát giới hạn 12 giờ
  mỗi phiên.
- **Vì sao đổi cách train:** đường học của B0 cho thấy train top-1 chỉ 78%,
  val 69%. Model chưa học hết dữ liệu train (chỉ mở 40% lớp, learning rate
  cố định, 15 epoch), chứ chưa phải học thuộc.
- **Notebook (`RECIPE = 'full'`):**
  - mở băng toàn bộ backbone;
  - learning rate khởi động rồi giảm theo cosine; AdamW; label smoothing 0,1;
  - 3 + 30 epoch, dừng sớm sau 6 epoch không tiến bộ;
  - tối đa 4.000 ảnh mỗi món; món ít ảnh được lặp lại cho đủ 300 ảnh train;
  - nhãn "không có" theo công thức món, cho mọi ảnh;
  - ngưỡng tick theo precision ≥ 85%;
  - mixed precision;
  - ảnh thu nhỏ 512 px;
  - xuất thêm bản int8.
- **VietFood67:** khoai tây chiên và salad là món phụ. Ảnh hamburger kèm
  khoai tây chiên tính là hamburger; ảnh cơm kèm salad vẫn tính là cơm phần.
  Chỉ khi ảnh chỉ có khoai tây chiên hoặc chỉ có salad thì mới tính là món
  đó.
- **Xuất model khi train bằng mixed precision:** bản sao để chuyển sang
  TFLite được dựng lại ở float32, bằng cách đổi kiểu `mixed_float16` trong
  config của từng lớp. Khi đó Keras và TFLite cho kết quả lệch nhau dưới
  0,02.
- **App:** kích thước ảnh vào giờ đọc từ file `.tflite`. Model phải nhận ảnh
  vuông float32 `[1, N, N, 3]`. App mở interpreter trước, rồi mới chuẩn bị
  ảnh theo N. Contract mục 6 đã sửa theo.
- **`check_vn_food.py`** kiểm tra thêm `DISHES` và `DISH_PARTS` trong
  notebook có khớp bảng dữ liệu không.
- **Notebook TTA:** đọc kích thước ảnh từ checkpoint và thu nhỏ ảnh đúng như
  lần train.
- **Kiểm thử:**
  - Chạy B3 trên dữ liệu giả với 2 thiết bị ảo và mixed precision: chạy trọn
    tới bước xuất file; float16 21,8 MB, int8 11,9 MB.
  - Notebook TTA với checkpoint B3: dòng "ảnh như hiện tại" khớp test top-1.
  - 160 test pass. Có thêm test chuẩn bị ảnh cho model 300×300.

### 2026-10-20 · Kết quả TTA của EfficientNetB0
- Chạy `evaluate_tta.ipynb` trên Kaggle với checkpoint EfficientNetB0, cùng
  8.287 ảnh test của lần train:

  | Cách xem | Số lần chạy model | Top-1 | Top-3 | So với hiện tại |
  |---|---|---|---|---|
  | Ảnh gốc (app đang dùng) | 1 | 68,84% | 83,93% | — |
  | Ảnh gốc + lật ngang | 2 | 68,96% | 84,06% | +0,12 |
  | Ảnh gốc + mảnh 80% ở giữa | 2 | 69,63% | 84,31% | +0,79 |
  | Cả 4 cách | 4 | 69,82% | 84,46% | +0,98 |

- **Nhận xét:**
  - Dòng đầu khớp test top-1 của lần train (68,84%), tức notebook xử lý
    ảnh đúng y như lúc train.
  - Lật ngang gần như không giúp, vì lúc train đã lật ngang ngẫu nhiên.
  - Nhìn gần hơn (mảnh 80% ở giữa) giúp nhiều nhất. Model thấy rõ món hơn,
    bớt nền.
  - Hai cách xem (ảnh gốc + nhìn gần) được 80% lợi ích của cả 4 cách, mà
    chỉ tốn nửa thời gian.
  - Có món tăng rõ: cà ri +5,5, canh chua +5,0, cơm tấm +4,9, bò kho +2,6
    điểm %. Cơm phần lại giảm nhẹ (35,1% xuống 32,9%), vì đĩa cơm phần bày
    nhiều món tới tận mép đĩa.
- **Quyết định:** đưa TTA vào app theo từng model, đọc từ một dòng trong
  thẻ model (ví dụ `tta_views: photo, closer`). Mức lợi trên EfficientNetB3
  có thể khác B0, nên cần đo lại khi B3 train xong.

### 2026-10-20 · Notebook train được mọi EfficientNet B0–B7
- Chỉ cần đổi `BACKBONE = 'efficientnetbN'`. Notebook tự lấy kích thước ảnh
  vào gốc của model đó (B0 224, B1 240, B2 260, B3 300, B4 380, B5 456, B6
  528, B7 600). Ảnh thu nhỏ cũng tự lớn theo để mảnh cắt 60% vẫn đủ: B1
  416 px, B2 448 px, B3 512 px.
- Đã thử B2 trên dữ liệu giả: chạy trọn tới bước xuất file, ảnh vào 260×260,
  float16 15,7 MB, int8 8,7 MB.

### 2026-10-20 · Bản QUICK của B3 trên Kaggle chạy 2 giờ chưa xong
- Bản QUICK lẽ ra chỉ mất tối đa khoảng 1 giờ 15 phút. Trang log của Kaggle
  hiện trễ, nên không biết notebook đang kẹt ở bước nào.
- **Nghi vấn chính:** chế độ 2 GPU (MirroredStrategy) chưa từng chạy trên 2 GPU
  thật. Các lần train trước đều trên Colab 1 GPU, còn lần thử trên máy dùng 2
  thiết bị CPU ảo. Bước đồng bộ gradient mặc định (NCCL) có lúc bị treo ngay
  bước train đầu tiên trên Kaggle T4×2.
- **Cách sửa:**
  - Khi có từ 2 GPU, đồng bộ bằng `HierarchicalCopyAllReduce`: chép gradient
    qua bộ nhớ máy chủ, chậm hơn một chút nhưng không bị treo.
  - Thêm dòng log có mốc thời gian ở từng bước: ảnh sẵn sàng, xong bước train
    đầu tiên, xong từng epoch, đánh giá, chuyển sang TFLite float16, chuyển
    sang int8, đo hai file TFLite. Lần sau nhìn dòng cuối là biết kẹt ở đâu.
- Đã thử trên dữ liệu giả với 2 thiết bị ảo: đủ các mốc, chạy xong trong 3
  phút.
- **Log của bản chạy nền trên Kaggle trễ rất nhiều:** chạy được 7.400 giây mà
  log mới hiện tới giây thứ 22, dòng `reading vietfood68`. Vì vậy không biết
  notebook kẹt ở bước đọc 33.000 file nhãn VietFood67 trên ổ mạng hay chỉ là
  log hiện chậm.
  - Bước đọc VietFood67 in thêm tiến độ: liệt kê nhãn xong, liệt kê ảnh xong,
    và cứ mỗi 5.000 nhãn lại in một dòng.
  - Bản QUICK chỉ đọc 1/10 số nhãn, vẫn đủ 12 ảnh mỗi món.
  - Theo dõi bằng phiên tương tác trong trình soạn notebook của Kaggle: kết
    quả hiện ngay dưới từng ô, không bị trễ như trang log.

### 2026-10-20 · Train tiếp được khi Colab ngắt phiên, sửa lỗi dừng ở epoch 2
- Kết quả bản QUICK của B3 trên Kaggle (bản trước khi sửa phần đọc nhãn):
  chạy hết 64 phút, trong đó 57 phút chỉ để đọc nhãn VietFood67 trên ổ mạng.
  Phần train chỉ mất 4 phút. Chuyển sang int8 và float16 đều chạy được.
  - File float16 nặng 21,8 MB, chạy 89 ms một ảnh trên CPU của Kaggle.
  - File int8 nặng 11,9 MB.
  - Top-1 trên mẫu test là 0,203 (int8) so với 0,234 (float16). Đây là bản
    QUICK (512 ảnh, 1 epoch) nên chỉ cho biết các bước chạy được, không nói
    gì về độ chính xác thật.
- Ba món chưa có ảnh nào: `com_ga`, `pho_ga`, `chao`.
- Thử train 3 epoch fine-tune trên máy thì gặp lỗi `AlreadyExistsError ...
  ArithmeticOptimizer/AddOpsRewrite ... tmp_var` ở đầu epoch thứ 2.
  - Bản đã commit trước đó cũng bị, nên đây là lỗi có sẵn của cách train
    `full` chứ không phải do phần chạy tiếp.
  - Các lần chạy trước không thấy lỗi vì bản QUICK chỉ có 1 epoch fine-tune,
    còn bản FULL của B3 chưa chạy lần nào. Nếu không sửa, bản FULL sẽ dừng
    ngay sau epoch fine-tune đầu tiên.
  - Sửa: tắt bước `arithmetic_optimization` của Grappler. Sau khi sửa, chạy
    đủ 3 epoch cả trên 1 thiết bị lẫn 2 thiết bị (giả lập 2 T4).
- Chạy tiếp khi bị ngắt phiên: bản FULL của B3 ước tính 7–8 giờ, dễ bị Colab
  ngắt giữa chừng.
  - Mỗi epoch lưu `last.keras` (model kèm optimizer và lịch learning rate)
    và `progress.json` vào thư mục kết quả trên Drive.
  - Chạy lại notebook với cùng backbone, cách train và `QUICK_TEST` thì nó
    nạp `last.keras` và train tiếp từ epoch kế tiếp.
  - `checkpoint.keras` vẫn giữ epoch tốt nhất của cả quá trình, kể cả qua
    nhiều lần chạy tiếp. Khi train xong, model lấy lại trọng số của epoch đó
    rồi mới đánh giá và xuất TFLite.
  - Đã thử: cố ý dừng sau epoch 2, chạy lại thì nó báo "resuming fine-tuning
    after epoch 2 (best val 0.833)", train epoch 3, và `training_log_fine.csv`
    nối đủ 3 dòng.
- Dòng "first training step done" chỉ in ở epoch đầu mỗi giai đoạn thay vì
  mọi epoch.

### 2026-10-20 · Train B3 FULL trên Kaggle: tự dừng trước 12 giờ, version sau train tiếp
- Bản QUICK chạy thành công trên Kaggle nên bản FULL của B3 cũng chạy trên
  Kaggle (2 GPU T4).
- Kaggle dừng mỗi lần chạy ở 12 giờ và có thể không giữ file nào. Bản FULL
  ước tính 7–8 giờ train, cộng khoảng 1–1,5 giờ đọc ảnh, nên khá sát giới hạn.
- Giới hạn thời gian: trên Kaggle `TIME_LIMIT_HOURS = 11`.
  - Sau mỗi epoch fine-tune, notebook ước lượng epoch kế tiếp có xong trước
    mốc 11 giờ trừ 30 phút hay không. Nếu không, nó dừng train.
  - Phần còn lại vẫn chạy: đánh giá, xuất float16 và int8 từ epoch tốt nhất.
  - `results.json` ghi `finished: false` và số epoch đã xong; `MODEL_CARD.md`
    ghi "DỪNG VÌ HẾT GIỜ".
  - Trên Colab mặc định không giới hạn, vì Colab đã chạy tiếp được qua Drive.
- Chạy tiếp trên Kaggle: mỗi version bắt đầu với `/kaggle/working` trống.
  - Thêm output của version trước làm dữ liệu (Add Input → Your Work →
    Notebooks).
  - Notebook tìm `progress.json` ở tối đa 3 tầng thư mục trong
    `/kaggle/input`, không tìm sâu hơn vì đó là các bộ ảnh rất nhiều file.
  - Nó chép `last.keras`, `checkpoint.keras`, `progress.json` và hai file log
    sang thư mục làm việc rồi train tiếp. Thời gian train được cộng dồn qua
    các lần chạy.
- Đã thử trên máy, giả lập Kaggle:
  - Lần 1 dừng vì hết giờ sau epoch 1 và vẫn xuất đủ file.
  - Lần 2 dùng thư mục output trống, chỉ có output lần 1 làm dữ liệu. Nó báo
    "Previous run found", train tiếp epoch 2–3 và `finished: true`.

### 2026-10-20 · B3 FULL chuyển sang Colab, chia thành nhiều phiên 5 giờ
- Lượt FULL đầu tiên trên Kaggle đọc nhãn VietFood67 quá chậm: khoảng 9 phút
  cho 5.000 nhãn, tức khoảng 5 giờ cho cả 171.619 nhãn. Lần QUICK trước, đọc
  đủ số nhãn đó chỉ mất 56 phút, nên chậm là do ổ dữ liệu của Kaggle hôm đó.
  - Ước tính phải đến khoảng giờ thứ 8 mới bắt đầu train, chỉ kịp vài epoch
    trước mốc 11 giờ.
  - Version sau lại phải đọc dữ liệu từ đầu.
  - Vì vậy dừng lượt đó và chuyển sang Colab, nơi dữ liệu nằm trên ổ cục bộ.
- Colab miễn phí chỉ cho mỗi phiên khoảng 5 giờ, còn B3 cần 7–8 giờ train,
  nên phải chạy 2–3 phiên.
  - Trên Colab `TIME_LIMIT_HOURS = 4.75`. Train dừng khi epoch kế tiếp có
    thể vượt mốc đó trừ 20 phút. Notebook vẫn đánh giá và xuất model tốt
    nhất, rồi phiên sau chạy tiếp.
  - Lưu model an toàn: `last.keras`, `checkpoint.keras` và `progress.json`
    được ghi ra file tạm rồi mới đổi tên. Nếu phiên bị cắt đúng lúc đang ghi,
    file cũ vẫn còn nguyên.
  - Cuối notebook gọi `drive.flush_and_unmount()`, chờ mọi file lên hết Drive.
  - Định dạng `progress.json` giữ nguyên, nên phiên đang chạy bằng notebook
    trước đó vẫn chạy tiếp được bằng notebook mới.
- Đã thử trên máy, giả lập 3 phiên:
  - Phiên 1 bị cắt ngang sau epoch 1.
  - Phiên 2 chạy tiếp, dừng vì hết giờ sau epoch 2 và vẫn xuất file
    (`finished: false`).
  - Phiên 3 chạy tiếp epoch 3 và báo `finished: true`. Thời gian train cộng
    dồn được 2,7 phút.

### 2026-10-20 · Hướng dẫn và công cụ cho Claude Code trong repo
- Mục đích: những quy tắc và lệnh hay dùng trước đây chỉ nằm trong bộ nhớ
  của Claude trên máy Người A. Đưa chúng vào repo để Người B dùng Claude
  cũng theo cùng quy tắc.
- `CLAUDE.md`: Claude đọc file này mỗi khi mở phiên trong repo. Nội dung:
  cấu trúc dự án, các lệnh CI chạy, và các quy tắc:
  - ghi nhật ký này;
  - commit không ghi Claude là đồng tác giả, chỉ push khi được bảo;
  - không đụng tới keystore;
  - số liệu dinh dưỡng phải có nguồn;
  - đổi contract thì cập nhật đủ 4 nơi.
- `CLAUDE.local.md`: đường dẫn Flutter, Android SDK, điện thoại test và mã
  chứng chỉ của máy Người A. File này nằm trong `.gitignore` cùng
  `.claude/settings.local.json`.
- Skill `/build-apk`:
  - các bước build APK arm64, chọn build number lớn hơn bản đang cài,
    kiểm tra chữ ký release, đặt tên `MacroRunner-<model>-arm64.apk`;
  - chỉ người dùng gọi được, vì nó cài app lên điện thoại.
- Skill `train-notebook`: quy trình sửa notebook, gồm sửa file `.py`, sinh
  lại `.ipynb`, thử nhanh, và tạo bản QUICK hoặc FULL gửi lên Kaggle hoặc
  Colab.
- Agent `model-contract-reviewer`:
  - chỉ đọc; so contract, notebook, code app đọc model, các CSV dinh dưỡng
    và model đang dùng;
  - báo chỗ lệch cùng hậu quả khi app chạy (ví dụ lệch thứ tự `dishes.txt`
    làm app hiện sai tên món).
- Thử nhanh notebook (`tool/train/test/`): các script trước nằm trong thư
  mục tạm, nay đưa vào repo.
  - `make_fake_input.py` tạo dữ liệu giả theo đúng cách Kaggle sắp thư mục.
  - `run_two_devices.py` giả lập 2 GPU.
  - `run_fake_colab.py` giả lập Colab và Drive.
  - `smoke_test.py` chạy notebook 3 epoch fine-tune rồi kiểm tra: đủ file
    xuất, `finished: true`, log đủ 3 epoch, không sót file tạm. Thêm
    `--resume` để cắt sau epoch 1 rồi chạy tiếp.
  - Đã chạy cả 4 chế độ: 1 thiết bị, chạy tiếp, 2 thiết bị, Colab giả.

### 2026-10-21 · B3 FULL trên Kaggle hỏng vì loss thành NaN, thêm cơ chế tự quay lại
- Kết quả lượt B3 FULL trên Kaggle (2 GPU T4):
  - Đọc dữ liệu mất khoảng 5 giờ 50 phút, chủ yếu do đọc 171.619 nhãn
    VietFood67 trên ổ mạng.
  - Mỗi epoch fine-tune mất khoảng 12,6 phút. Colab 1 T4 mất khoảng 17
    phút.
  - 5 epoch fine-tune đầu bình thường: val tăng từ 0,655 lên 0,794, gần như
    trùng lượt Colab (0,671 lên 0,796). Điều này cho thấy hai nơi train
    giống nhau.
  - Ở epoch 6, loss chuyển thành `nan` và độ chính xác rơi xuống 3,2% (luôn
    đoán một món). Trọng số đã hỏng nên 5 epoch sau đứng yên ở 3,2%, cho tới
    khi EarlyStopping (patience 6) dừng ở epoch 11. Lúc đó mới khoảng 8 giờ
    30 phút, chưa tới giới hạn thời gian.
  - Model xuất ra lấy từ epoch tốt nhất (epoch 5): top-1 0,800, top-3 0,909
    trên 14.823 ảnh test. Dùng được nhưng kém bản Colab ở epoch 10 (0,829).
  - `results.json` ghi `finished: true` vì EarlyStopping không bị coi là
    dừng giữa chừng. Bản sửa dưới đây ghi rõ trường hợp này.
- Nguyên nhân có thể: mixed precision (float16) cộng với chia batch cho 2 GPU
  vào lúc learning rate gần đỉnh (khoảng 3e-4). Chưa xác định chắc. Hai đầu
  ra của model đã ở float32, và hàm loss có kẹp giá trị. Lượt Colab 1 GPU
  chưa gặp lỗi này sau 10 epoch.
- Sửa (`StopOnNaN`): không đổi gì khi loss bình thường, nên kết quả vẫn so
  được với B1, B2 và các lượt trước.
  - Ngay batch đầu tiên có loss NaN hoặc vô cực, notebook dừng epoch đó.
  - Không lưu `last.keras`, `checkpoint.keras` hay `progress.json` cho epoch
    hỏng.
  - Notebook nạp lại `last.keras` của epoch tốt cuối cùng và train tiếp. Thứ
    tự ảnh lần này khác nên khó gặp lại đúng batch đó. Thử lại tối đa 3 lần.
  - Nếu vẫn NaN: dừng, giữ epoch tốt nhất, `finished: false`, và
    `MODEL_CARD.md` ghi "DỪNG VÌ LOSS BỊ NaN".
- Thêm chế độ `--nan` cho `smoke_test.py`: cố ý biến trọng số lớp cuối thành
  NaN sau batch đầu của epoch fine-tune thứ 2. Notebook phải quay lại cuối
  epoch 1 và chạy đủ 3 epoch.
- Đã chạy `smoke_test.py` ở 4 chế độ, cả 4 đều PASS:
  - `--nan` trên 1 thiết bị và trên 2 thiết bị: đều báo "the loss is NaN,
    stopping this epoch", rồi "going back to the end of fine epoch 1", và
    chạy đủ 3 epoch.
  - `--resume` và chạy thường: vẫn như trước, nên bản sửa không làm hỏng
    tính năng cũ.

### 2026-10-21 · Colab hỏi quyền Google Drive ngay khi bắt đầu chạy
- Vấn đề: trước đây notebook tải hết dữ liệu (khoảng 40 phút) rồi mới kết
  nối Drive. Người dùng bấm *Run all* rồi để máy chạy một mình, nên hộp
  thoại xin quyền Drive hiện ra lúc không có ai bấm. Phiên đó coi như mất,
  phải chạy lại từ đầu.
- Sửa:
  - Kết nối Drive là việc đầu tiên trên Colab, trước khi đọc secret Kaggle
    và tải dữ liệu. Notebook in "Allow Google Drive access in the window
    that opens now."
  - Ngay sau khi kết nối, notebook in tiến độ cũ tìm thấy trên Drive (số
    epoch đã train, val tốt nhất), hoặc báo là train từ đầu. Nhờ vậy người
    dùng biết ngay phiên này sẽ chạy tiếp, khỏi đợi 40 phút mới thấy dòng
    `resuming`.
  - Phần hướng dẫn đầu notebook nhắc bấm cho phép Drive và secret trong vài
    giây đầu, rồi mới để máy tự chạy.
- Kiểm tra: `smoke_test.py --colab` và `--colab --resume` đều PASS. Lượt chạy
  tiếp in đúng "Earlier progress on Drive: {... epochs_done: 1 ...}" trước
  khi tải dữ liệu.

### 2026-10-21 · Không bao giờ âm thầm train lại từ đầu khi đã có tiến độ
- Chuyện xảy ra: tiến độ B3 (epoch 10/30) đã được chép sang Drive của acc
  mới. Nhưng ở hộp thoại cho phép Drive, phiên Colab chọn nhầm một acc khác
  không có tiến độ. Notebook không thấy gì nên train lại từ head epoch 1, và
  hơn 2 giờ GPU chạy lại phần đã có. Bản sao trên acc mới vẫn còn nguyên
  (đã kiểm tra `progress.json` qua Google Drive).
- Rủi ro lớn hơn: nếu thư mục có tiến độ nhưng một thiết lập khác đi (ví dụ
  đổi `BACKBONE`), lần chạy mới sẽ coi là chạy từ đầu và xóa luôn
  `last.keras` cùng `progress.json`.
- Sửa:
  - Nếu thư mục kết quả có tiến độ fine-tune mà không chạy tiếp được, notebook
    dừng bằng `RuntimeError`, không xóa gì. Các lý do không chạy tiếp được:
    khác backbone, khác recipe, khác `QUICK_TEST`, đã xong đủ epoch, hoặc
    thiếu `last.keras`. Thông báo ghi rõ lý do; muốn train lại từ đầu thì đổi
    tên thư mục cũ trước.
  - Trên Colab, nếu Drive vừa cho phép không có tiến độ, notebook in cảnh
    báo: nếu bạn đã chép tiến độ thì dừng ngay, vì đó là Drive của acc khác.
- Kiểm tra:
  - `smoke_test.py --resume`: PASS.
  - Chạy lại thư mục đó với `BACKBONE = 'efficientnetb0'`: notebook dừng,
    báo khác backbone, và `last.keras` cùng `progress.json` vẫn còn.

### 2026-10-21 · Ghi món nhanh hơn, hiện buổi tập trước, TDEE theo dữ liệu thật
- Lý do: so với các app cùng loại (MyFitnessPal, MacroFactor, Cal AI, Hevy),
  app thiếu 3 thứ hay dùng nhất:
  - ghi lại món đã ăn chỉ bằng một chạm;
  - thấy kết quả buổi tập trước ngay lúc tập;
  - TDEE điều chỉnh theo cân nặng thật thay vì chỉ dùng công thức.
- Nhật ký ăn:
  - Mỗi món có nút ngôi sao để thêm vào hoặc bỏ khỏi yêu thích. Dữ liệu lưu
    ở bảng mới `favorite_food`, nên database lên phiên bản 5; bản cũ được
    nâng cấp mà không mất dữ liệu.
  - Sheet "Thêm món" có hàng chip **Yêu thích** và **Gần đây** (8 món mới
    nhất, mỗi tên một lần, kèm đúng khẩu phần đã ăn). Chạm một chip là thêm
    ngay vào bữa đang chọn.
  - Bữa trống hôm nay có nút "Ăn giống hôm qua (N món · X kcal)". Khi xem
    ngày cũ, mỗi bữa có nút "Chép bữa này sang hôm nay".
- Tập luyện:
  - Dưới mỗi bài tập hiện "Lần trước (ngày): 60 kg × 10 · 9 · 8".
  - Hộp thoại ghi kết quả hiện gợi ý hôm nay, và điền sẵn mức tạ cùng số lần
    theo gợi ý của buổi trước.
  - Nút bấm giờ nghỉ: đếm ngược 90 giây ở cuối màn hình, có nút ±15 giây,
    rung khi hết giờ. Chỉ chạy khi app đang mở; chưa có thông báo nền.
- TDEE thích ứng (`lib/engine/adaptive_tdee.dart`):
  - Công thức: TDEE ≈ calo ăn trung bình − độ dốc cân nặng (kg/ngày) × 7700
    kcal/kg, tính trong 4 tuần gần nhất. 7700 kcal/kg là con số xấp xỉ
    thường dùng; app ghi rõ đây là ước lượng.
  - Độ dốc lấy bằng bình phương tối thiểu qua các lần cân, nên một lần cân
    lệch chỉ làm kết quả xê dịch ít.
  - Điều kiện để có kết quả: ít nhất 10 ngày ghi ăn (bỏ ngày dưới 500 kcal vì
    coi là ghi thiếu), ít nhất 3 lần cân, lần đầu và lần cuối cách nhau ít
    nhất 10 ngày.
  - Nếu kết quả lệch quá 30% dưới hoặc 40% trên so với công thức
    Mifflin-St Jeor, app cảnh báo là có thể ghi ăn chưa đủ và không cho dùng
    làm mục tiêu.
  - Màn Hồ sơ có thẻ "TDEE theo dữ liệu thật". Nút "Dùng làm mục tiêu" điền
    calo theo mục tiêu (giảm ×0,9, giữ ×1, tăng ×1,1, dùng chung hàm
    `goalCalorieFactor`) vào ô mục tiêu thủ công; bấm Lưu hồ sơ mới áp dụng.
- Kiểm tra:
  - `flutter analyze` sạch; `flutter test` 178/178 PASS, gồm test mới cho:
    - cách tính TDEE: cân đứng yên, giảm 0,5 kg/tuần ra +550 kcal, một lần
      cân lệch, ngày ghi thiếu, dữ liệu ngoài 4 tuần, thiếu dữ liệu, kết quả
      vô lý;
    - món gần đây, yêu thích và tổng calo theo ngày trên SQLite thật;
    - chạm chip yêu thích để thêm món, "ăn giống hôm qua", chép bữa sang hôm
      nay;
    - đồng hồ nghỉ và hộp thoại có buổi tập trước;
    - thẻ TDEE trên màn Hồ sơ.
  - `check_vn_food.py`: OK.
  - Chưa chạy thử trên điện thoại thật.

### 2026-10-21 · Nước uống, chuỗi ngày, tổng kết tuần, nhắc ghi bữa, sao lưu, widget
- Lý do: đây là nhóm 2 và 3 trong danh sách so sánh với các app cùng loại.
  Đó là những tính năng giữ người dùng quay lại mỗi ngày và giữ an toàn dữ
  liệu cho một app chạy offline.
- Màn Hôm nay:
  - **Chuỗi ngày ghi ăn**: số ngày liên tiếp có ghi món, tính đến hôm nay.
    Hôm nay chưa ghi thì chuỗi vẫn giữ tới hôm qua, kèm nhắc "Ghi bữa hôm nay
    để giữ chuỗi".
  - **Nước uống**: nút ± từng ly 250 ml, thanh tiến độ tới 2 lít.
    - 2 lít là mức tham khảo chung, không phải chỉ định cá nhân; app ghi rõ
      cần nhiều hơn khi trời nóng hoặc tập nặng.
    - Lưu ở bảng mới `water_log`, nên database lên phiên bản 6.
    - Bấm nhanh hai lần được cộng đủ hai ly: test phát hiện bản đầu chỉ cộng
      một ly, đã sửa.
  - **7 ngày qua**:
    - số ngày ghi ăn;
    - calo và protein trung bình, chỉ tính trên những ngày có ghi;
    - chênh lệch so với mục tiêu calo;
    - số ngày tập;
    - thay đổi cân nặng giữa lần cân đầu và cuối trong tuần.
  - Hai phần chuỗi ngày và tổng kết tuần là phần thêm: nếu lỗi thì phần còn
    lại của màn vẫn hiện.
- Cài đặt:
  - **Nhắc ghi bữa**: thông báo hằng ngày lúc 8:00, 12:30 và 19:30, đổi được
    giờ.
    - Dùng `flutter_local_notifications` kiểu không chính xác tuyệt đối, có
      thể đến trễ vài phút. Nhờ vậy không cần quyền báo thức chính xác, và
      không gửi gì qua mạng.
    - Android 13 trở lên hỏi quyền khi bật. Nếu bị từ chối, nhắc nhở vẫn tắt
      và app báo cách bật lại.
    - Cài lại lịch nhắc sau khi máy khởi động lại (`RECEIVE_BOOT_COMPLETED`).
    - Thêm desugaring vào Gradle theo yêu cầu của thư viện.
  - **Sao lưu dữ liệu**:
    - Xuất mọi bảng ra một file `optifit_backup_YYYY-MM-DD.json` rồi chia sẻ
      qua Drive, Zalo… Bản thân app không tải lên đâu cả.
    - "Khôi phục từ file" hỏi xác nhận, rồi thay toàn bộ dữ liệu trong một
      transaction.
    - File sai (app khác, phiên bản mới hơn, bảng lạ, cột lạ) bị từ chối và
      dữ liệu hiện có giữ nguyên.
    - Bản sao lưu từ phiên bản cũ thiếu bảng nước uống hay yêu thích vẫn khôi
      phục được.
- **Widget màn hình chính** (Android):
  - Hiện "OptiFit hôm nay", calo ăn so với mục tiêu, nước uống và chuỗi ngày.
    Chạm vào thì mở app.
  - App cập nhật widget mỗi lần màn Hôm nay tải lại, qua `home_widget`; chữ
    được dịch sẵn theo ngôn ngữ app.
  - Phần Android: `TodayWidgetProvider.java`, layout `today_widget.xml`, thêm
    vào manifest.
- Thư viện mới: `flutter_local_notifications`, `timezone`, `flutter_timezone`,
  `share_plus`, `file_picker`, `home_widget`. Bản release vẫn không có quyền
  INTERNET.
- Kiểm tra:
  - `flutter analyze` sạch; `flutter test` 195/195 PASS, gồm test mới cho:
    - chuỗi ngày (ngắt quãng, hôm nay chưa ghi, trùng ngày);
    - tổng kết tuần;
    - nước uống và tổng theo ngày trên SQLite thật;
    - sao lưu rồi khôi phục sang database trống, file hỏng không làm mất dữ
      liệu, bản sao lưu đời cũ;
    - bật, tắt, đổi giờ, bị từ chối quyền nhắc nhở;
    - luồng khôi phục có hỏi xác nhận.
  - `check_vn_food.py`: OK.
- Gỡ quyền `READ_PHONE_STATE` khỏi bản release. Quyền này do thư viện GPU
  của LiteRT kéo vào (vì khai báo targetSdk cũ) chứ app không dùng. Các
  quyền mới của WorkManager (do `home_widget` dùng) là quyền thường, không
  phải xin người dùng.
- Đã build APK arm64 build 110 (20,7 MB, chữ ký release khớp) và cài đè lên
  điện thoại test. App mở được, nâng cấp database lên v6, log không có lỗi.

### 2026-10-22 · Đưa EfficientNetB3 (bản int8) vào app thay EfficientNetB0
- B3 train xong đủ 30 epoch fine-tune qua nhiều phiên Colab và nhiều acc
  Google (`finished: true`), tổng 630 phút train, không lần nào bị lỗi NaN.
  - Val top-1 0,867; test top-1 **0,860**, top-3 **0,941** trên 14.823 ảnh
    test; F1 thành phần 0,468.
  - 26/63 món có ảnh đạt từ 90% trở lên. Yếu nhất: salad 0,48, cơm phần
    0,57, "món lạ" (khac) 0,63, cà ri 0,67, khoai tây chiên 0,70.
  - Ngưỡng chọn theo độ chính xác ≥ 0,85: `threshold_checked` 0,7,
    `threshold_ask` 0,4.
- So với B0 đang dùng (contract 1.3, 52 món): test top-1 0,688, top-3
  0,839. B3 cao hơn khoảng 17 điểm dù phải nhận 65 món. Hai model thi trên hai
  tập test khác nhau, nên đây không phải phép so trên cùng một đề. Phép so
  công bằng là với B1/B2, cùng cách train và cùng tập test.
- Chọn bản **int8** (lượng tử hóa trọng số theo dynamic range): 11,9 MB so
  với 21,8 MB của bản float16. Trên cùng mẫu ảnh test, int8 đạt 0,830 và
  float16 đạt 0,832. Trên CPU điện thoại, bản int8 thường nhanh hơn và tốn ít
  RAM hơn.
- Kiểm tra trước khi đưa vào app:
  - `dishes.txt` (66 dòng) và `components.txt` (25 dòng) đúng thứ tự `DISHES`
    + `khac` và `COMPONENTS` của notebook.
  - Model nhận `[1,300,300,3]` float32 và trả hai đầu ra 66 và 25; đầu ra món
    cộng lại bằng 1.
  - `flutter test` 195/195 PASS.
- `MODEL_CARD.md` ghi rõ app dùng bản int8. Sửa chú thích trong
  `scan_camera.dart`: model đọc ảnh tối đa 300×300, không còn 224×224.
- Build APK arm64 build 111: 24,1 MB (bản B0 là 20,7 MB), chữ ký release
  khớp, không có quyền INTERNET. Chưa đo tốc độ quét trên điện thoại thật.

### 2026-10-22 · Đổi tên hiển thị thành MacroRunner và thêm logo
- Vấn đề: app trên điện thoại vẫn hiện tên cũ "OptiFit" và icon mặc định của
  Flutter.
- Tên: mọi chỗ người dùng nhìn thấy đều đổi thành **MacroRunner**:
  - tên dưới icon (`android:label`) và tiêu đề app;
  - chữ trên thanh đầu app;
  - tên và chữ của widget;
  - thông báo nhắc ghi bữa;
  - các câu báo lỗi camera và bản sao lưu.
- Giữ nguyên applicationId `io.github.jimeavv.optifit` cùng tên package và
  class trong code, vì đổi applicationId thì Android coi là app khác, không
  cài đè được và người dùng mất dữ liệu. Khóa `app: optifit` trong file sao
  lưu cũng giữ nguyên để file cũ vẫn khôi phục được.
- Logo (tự vẽ bằng code, `tool/brand/make_logo.py`, không dùng hình hay
  thương hiệu của ai):
  - Chữ **M vẽ bằng đường nhịp tim**, chỉ sức khỏe và luyện tập, chuyển màu
    từ cyan sang hồng. Cuối đường có một chấm lime, chỉ tiến bộ.
  - Nền xanh navy, sáng nhẹ ở giữa.
  - Màu lấy đúng bảng màu Cyberpunk của app: `#00F5FF`, `#FF2BD6`,
    `#B7FF00`.
- Icon Android:
  - Icon thích ứng (adaptive): lớp nền, lớp hình, và lớp đơn sắc cho icon
    theo chủ đề trên Android 13 trở lên.
  - Icon PNG bo góc cho Android cũ, đủ 5 mật độ màn hình.
  - Icon thông báo màu trắng trên nền trong suốt (`ic_stat_notify`). Android
    tô xám icon thông báo có màu, nên icon cũ hiện thành ô vuông xám.
    `res/raw/keep.xml` giữ icon này khỏi bị bước thu gọn tài nguyên xóa, vì
    nó chỉ được gọi bằng tên trong code Dart.
- Logo cũng thay icon tia sét trên thanh đầu app (`assets/brand/logo.png`).
  Bản 1024 px ở `docs/logo_macrorunner.png` để dùng cho báo cáo.
- Kiểm tra:
  - `flutter analyze` sạch; `flutter test` 195/195 PASS.
  - APK build 112 (24,4 MB): `aapt` báo tên "MacroRunner", có
    `drawable/ic_stat_notify`, chữ ký release khớp.
  - Đã cài đè lên điện thoại test; app mở được, log không có lỗi.

### 2026-10-22 · Ô tìm kiếm khi chọn món, và ghi "ăn riêng một thứ"
- Thử thật trên điện thoại với model B3:
  - Quét rất nhanh: 0,19–0,22 giây mỗi lần, trong đó model chạy 0,07–0,10
    giây.
  - Cơm trắng trong nồi và ức gà luộc bị đoán thành xôi, bánh đúc, há cảo,
    vì đó không phải "món" trong 65 món model được học.
  - Chạy lại model trên ảnh cắt từ màn hình: đầu ra thành phần nhận ra cơm
    chắc 100%, nhưng gà luộc thì 0%.
- Vấn đề khi ghi tay: danh sách "Món khác" chỉ có 65 món, cuộn dài, không tìm
  được, và không chọn được một thứ ăn riêng (cơm, gà, trứng…).
- Sửa:
  - Bảng chọn mới (`FoodPickerSheet`) có ô tìm kiếm, gõ không dấu cũng được.
    Bảng có hai nhóm: **Món** và **Ăn riêng một thứ** (các thành phần, kèm
    kcal/100 g).
  - Kết quả khớp đủ mọi từ hiện trước. Sau đó hiện các mục có một từ bắt đầu
    bằng từ đã gõ, nên gõ "ức gà" vẫn ra "Thịt gà" dù không món nào tên như
    vậy. Chỉ so phần đầu từ, vì so cả chuỗi con thì "uc" khớp nhầm "bánh
    đúc".
  - Chọn một thứ ăn riêng tạo đĩa chỉ gồm thứ đó, với khẩu phần thường gặp
    (`ScanPlate.single`). Nhật ký ghi đúng tên thứ đó, không kèm tên món.
  - Bảng "Thêm thành phần" cũng có ô tìm kiếm.
- Kiểm tra:
  - `flutter analyze` sạch; `flutter test` 196/196 PASS. Có thêm test: tìm
    "pho" ra Phở bò, tìm "tom luoc" ra Tôm, chọn Tôm rồi ghi được một dòng
    tên "Tôm".
  - Build APK 113 (24,4 MB). Chưa cài lên điện thoại vì máy mất kết nối adb.

### 2026-10-22 · Gom ảnh của chính người dùng để dạy model, và ghi món chưa có
- Lý do: nhiều món hay ăn (yến mạch, khoai lang, gạo lứt, sữa chua Hy Lạp,
  bánh mì đen, bơ đậu phộng, shake protein, mì gói, trà sữa) không có bộ ảnh
  công khai nào dùng được. Đã tìm trên Hugging Face, Kaggle, Roboflow và danh
  sách lớp của ISIA Food-500. Ảnh người dùng tự chụp lại khớp đúng chén bát,
  ánh sáng và góc chụp thật, nên dạy model tốt hơn ảnh trên mạng.
- `PhotoCollector` (`lib/services/photo_collector.dart`):
  - Mặc định tắt; bật trong Cài đặt, thẻ "Gom ảnh để dạy model".
  - Khi bật, mỗi lần ghi một món đã quét, app giữ lại ảnh (cạnh dài nhất 640
    px, JPEG 85, khoảng 60 KB) trong thư mục `training_photos/<nhãn>/`.
  - Nhãn là mã món, `single_<thành phần>` cho thứ ăn riêng, hoặc
    `new_<tên>` cho món chưa có (ví dụ "Yến mạch" thành `new_yen_mach`).
  - `index.csv` ghi tên món người dùng xác nhận, kèm món model đoán và độ tin
    cậy. Ảnh model đoán sai là ảnh đáng train nhất.
  - Ảnh chỉ nằm trong máy. "Xuất ảnh đã gom (zip)" mở bảng chia sẻ của
    Android; "Xóa ảnh đã gom" có hỏi xác nhận và không đụng tới nhật ký ăn.
  - Lưu ảnh trước khi rời màn kết quả, vì ảnh quét bị xóa ngay sau đó. Lỗi
    khi lưu ảnh không chặn việc ghi món.
- Bảng chọn món có thêm mục "Món chưa có trong danh sách…": nhập tên và dinh
  dưỡng như món tự nhập trong nhật ký, ghi vào bữa đang chọn, và giữ ảnh dưới
  nhãn `new_<tên>`.
- Kiểm tra:
  - `flutter analyze` sạch; `flutter test` 200/200 PASS.
  - Test mới: không lưu gì khi đang tắt; ảnh 1600×1200 được thu còn 640×480;
    `index.csv` đúng cột; nhãn `new_` sinh từ tên tiếng Việt; nhãn có `../`
    bị chặn; file zip có ảnh và chỉ mục; xóa sạch được.
  - Hai test cũ của màn Cài đặt phải cuộn xa hơn vì có thêm thẻ mới.
  - Build APK 114 (24,5 MB) và cài đè lên điện thoại test.

### 2026-10-22 · Contract 1.5: thêm 26 món ăn hằng ngày, notebook train tiếp từ B3
- Lý do: người dùng muốn app nhận được cả món lẻ (cơm trắng, ức gà, trứng)
  và món phổ biến không phải món Việt (pizza, sushi, mì Ý…), để dùng lâu dài.
  Train lại từ đầu tốn 10 tiếng; train tiếp từ model B3 của contract 1.4 chỉ
  cần khoảng 8 epoch.
- Chọn món theo ảnh có sẵn, mỗi món phải có ít nhất một bộ ảnh:
  - Food-101 (Kaggle `kmader/food41`, 1.000 ảnh mỗi lớp): pizza, sushi,
    sashimi, ramen, hot dog, bít tết, ốp lết, mì Ý, chả giò, cánh gà, cá hồi,
    mực chiên, sủi cảo, sandwich, pancake, waffle, donut, bánh kem, kem. Một
    số lớp gộp vào món cũ: cơm chiên, khoai tây chiên, salad, cà ri gà. Các
    lớp còn lại vào `khac`.
  - MyFood (Zenodo, CC BY 4.0, khoảng 1.250 ảnh có mask): cơm, ức gà, trứng
    luộc, trứng ốp la, bít tết, mì Ý, táo. Notebook cắt theo mask, nên một
    dĩa cơm trưa cho ra nhiều ảnh, mỗi ảnh một món.
  - VietFood67: cắt riêng khung cơm, đậu hũ, chả giò, và rau trên dĩa cơm
    phần (rau cạnh phở, bún là rau sống nên không lấy).
  - Không dùng ISIA Food-500: bản trên Hugging Face chỉ có 40 ảnh mỗi lớp,
    và không có yến mạch, sữa chua Hy Lạp, bơ đậu phộng, trà sữa. Các món đó
    vẫn chờ ảnh người dùng tự lưu.
- Dữ liệu dinh dưỡng (`assets/data/vn_food`):
  - 26 món mới trong `dish_names.csv` và `dishes.csv`; 20 dòng nền mới trong
    `components.csv`, nguồn USDA FoodData Central (SR Legacy hoặc FNDDS) có
    mã cụ thể. Khối lượng một cái, một miếng ghi rõ là ước lượng của nhóm,
    trừ quả táo (182 g theo USDA).
  - Món nào là một thành phần sẵn có thì dùng thành phần đó: cơm trắng là
    `com`, trứng luộc là `trung_kho`, gà rán là `ga_chien`…
  - Mã món đậu hũ là `dau_hu_chien` để không trùng mã thành phần `dau_hu`.
- `docs/MODEL_CONTRACT.md` lên 1.5: bảng món 66–91; ảnh của món chỉ có dòng
  nền (ức gà, sushi…) không dạy đầu ra thành phần, vì trên ảnh có gà, có cơm
  nhưng công thức món không ghi; mô tả file zip ảnh tự lưu (mục 5).
- Notebook (`tool/train/train_food_model.py`):
  - `EXPERIMENT = 'continue'` (mặc định): tìm `checkpoint.keras` của B3 1.4
    (trên Drive, trong input của Kaggle, hoặc `WARM_START`). Chép backbone và
    đầu ra thành phần nguyên vẹn; đầu ra món chép theo từng cột: 65 món cũ giữ
    chỗ, `khac` chuyển xuống cuối, 26 món mới bắt đầu từ trọng số mới. Train
    1 epoch đầu ra rồi 8 epoch fine-tune với learning rate 1e-4, bằng một
    phần ba lần trước, để không làm hỏng những gì 1.4 đã học.
  - `progress.json` ghi thêm thí nghiệm và phiên bản contract. Nhờ vậy, khi
    gắn output của lần 1.4 vào Kaggle, notebook không nhầm nó là lần chạy
    dở của chính mình.
  - Ảnh có thêm khung cắt (`box`); bản thu nhỏ và mã hash tính trên phần cắt.
  - Tự tải MyFood; đọc file zip ảnh tự lưu (Kaggle: thêm như dataset; Colab:
    để trong Drive `macrorunner_train/my_photos/`). Nhãn `single_com` thành
    `com_trang`, `new_<tên>` vào `khac`.
- App: chỉ đổi dữ liệu. Bảng chọn món đã có 91 món, nên ghi tay pizza, ức
  gà… được ngay, trước khi có model mới.
- Kiểm tra:
  - `python tool/check_vn_food.py`: OK, 104/104 dòng có dinh dưỡng và nguồn.
  - `flutter analyze` sạch; `flutter test` PASS (sửa test đếm món 65 → 91).
  - Smoke test notebook trên dữ liệu giả, có thêm Food-101, MyFood, zip ảnh
    tự lưu và một model 1.4 giả: PASS cả 3 chế độ (một máy, cắt ngang rồi
    chạy tiếp, giả lập Colab với model và zip trên Drive). Lần chạy tìm thấy
    model 1.4, chép trọng số rồi train tiếp; nhãn `single_bi` (không có món
    lẻ tương ứng) bị bỏ qua đúng như thiết kế.
  - Agent `model-contract-reviewer`: mã và thứ tự món khớp ở mọi nơi. Đã sửa
    theo góp ý: lớp Food-101 gần giống món của app (filet mignon, prime rib,
    salad củ dền, caprese, sandwich thịt kéo, lobster roll) gộp vào món đó
    thay vì `khac`; frozen yogurt và salad rong biển bỏ qua; `MODEL_CARD`
    ghi rằng điểm test có thể cao hơn thực tế vì ảnh được chia lại.
  - Build APK 115 (24,5 MB), chữ ký release đúng; chưa cài lên điện thoại
    theo yêu cầu, gửi file cho người dùng tự cài.

### 2026-10-22 · Notebook báo ngay khi Drive thiếu model 1.4, hoặc tự tải từ link
- Lý do: người dùng train 1.5 bằng một tài khoản Google khác. Trước đây,
  nếu Drive của tài khoản đó chưa có `checkpoint.keras` của B3, notebook
  chỉ báo lỗi khi bắt đầu train, tức là sau khoảng 40 phút tải dữ liệu.
- Đã làm: trên Colab, ngay sau khi kết nối Drive, notebook kiểm tra file
  `macrorunner_train/efficientnetb3_finetune/checkpoint.keras` (hoặc đường
  dẫn trong `WARM_START`). Thiếu file thì dừng ngay và chỉ chỗ cần chép file
  vào; có file thì in đường dẫn sẽ dùng.
- Thêm `WARM_START_URL`: link chia sẻ của `checkpoint.keras`. Drive chưa có
  file thì notebook tự tải về bằng `gdown` (lấy mã file trong link, vì bản
  `gdown` mới bỏ tham số `fuzzy`), khỏi chép tay. Bản gửi người dùng điền sẵn
  link bản B3 30 epoch (val 0,867). Repo để trống, không lộ link Drive.
- Kiểm tra: `smoke_test.py --colab` PASS. Tải thật file qua link: 217 MB,
  mở được, ảnh vào 300×300, 66 đầu ra món, 25 thành phần. Smoke test dùng
  chính file này làm điểm xuất phát: PASS.

### 2026-10-22 · Nhắc uống nước
- Lý do: người dùng muốn được nhắc uống nước đều trong ngày, mỗi lần một
  câu khác nhau, tự bật tắt và chọn khoảng cách giữa hai lần nhắc.
- `WaterReminderController` (`lib/services/water_reminder_service.dart`):
  - Mặc định tắt. Tuỳ chọn nhắc mỗi 1; 1,5; 2; 3 hoặc 4 tiếng (mặc định 2),
    trong khung giờ đổi được (mặc định 8:00–22:00) để không nhắc lúc ngủ.
  - 5 câu nhắc (tiếng Việt và tiếng Anh). Mỗi thông báo chọn ngẫu nhiên một
    câu, không lặp lại câu ngay trước đó.
  - Android không có kiểu thông báo lặp lại mà mỗi lần đổi chữ, nên app hẹn
    sẵn từng thông báo cho 7 ngày tới (tối đa 7 × 24 cái, dưới giới hạn 500
    của Android). Mỗi lần mở màn Hôm nay hoặc ghi nước thì hẹn lại; quá 7
    ngày không mở app thì hết nhắc (ghi trong thẻ Cài đặt).
  - Hôm nào đã uống đủ mục tiêu (2.000 ml) thì bỏ các lần nhắc còn lại trong
    ngày.
  - Các lần hẹn lại chạy lần lượt, để hai lần chồng nhau không để lại thông
    báo trùng.
- Kênh thông báo riêng "Nhắc uống nước", nên có thể tắt tiếng riêng trong
  Android. Mã thông báo 1000–1999, tách khỏi nhắc bữa (100–199).
- Sửa lỗi cũ: tắt nhắc bữa trước đây xoá mọi thông báo đã hẹn (`cancelAll`).
  Giờ mỗi loại chỉ xoá mã của mình. Phần khởi tạo thông báo dùng chung nằm
  ở `lib/services/local_notifications.dart`.
- Cài đặt có thẻ "Nhắc uống nước": công tắc, các nút chọn số tiếng, giờ bắt
  đầu và kết thúc. Giờ kết thúc không sau giờ bắt đầu thì báo lỗi và không
  đổi gì.
- Kiểm tra:
  - `flutter analyze` sạch; `flutter test` 207/207 PASS.
  - 7 test mới: giờ nhắc đúng theo khoảng cách, khung giờ và giờ hiện tại;
    nhắc mỗi 1,5 tiếng; câu nhắc luôn là một trong 5 câu và không lặp liền;
    đủ nước thì hôm nay thôi nhắc; quyền bị từ chối; khung giờ sai; cài đặt
    còn sau khi mở lại app; tắt nhắc nước không đụng tới nhắc bữa; bật và đổi
    khoảng cách từ thẻ Cài đặt.
  - Build APK 116.

### 2026-10-22 · Đưa model 1.5 (B3 train tiếp, 91 món) vào app
- Lý do: lần train tiếp từ B3 1.4 trên Colab (tài khoản khác, tự tải model
  1.4 qua link) đã xong. Colab hết giờ sau epoch 6/8; notebook dừng gọn và
  xuất epoch tốt nhất (val 0,873, vẫn đang tăng chậm).
- Kết quả trên tập test (22.229 ảnh), so với B3 1.4:
  - Món top-1: 0,870 (1.4: 0,860); top-3: 0,949 (0,941).
  - Thành phần F1: 0,577 (0,468). Lần đầu có món được tin phần thành phần
    (`component_dishes`): mì Quảng, xôi, cơm trắng, đậu hũ.
  - 26 món mới: phần lớn 0,79–0,97, như pizza 0,907, bò bít tết 0,930, chả
    giò 0,933, cơm trắng 0,950. Yếu nhất là ức gà 0,650 và cá hồi 0,727.
    Táo và trứng luộc đạt 1,0 nhưng chỉ có khoảng 15 ảnh test, chưa nói lên
    gì.
  - Món cũ tăng nhờ ảnh Food-101: salad 0,479 lên 0,907, khoai tây chiên
    0,698 lên 0,897, cà ri 0,667 lên 0,838. Món cũ giảm nhiều nhất: há cảo
    0,932 xuống 0,844 (dễ nhầm với sủi cảo mới), gà nướng 0,899 xuống 0,840.
  - Lưu ý: ảnh được chia lại vì có thêm bộ ảnh, nên một phần ảnh test model
    1.4 đã thấy khi train; điểm có thể cao hơn thực tế (ghi trong MODEL_CARD).
- App dùng bản int8 (12,0 MB; trên mẫu ảnh test int8 0,838, float16 0,839).
  Ngưỡng mới: tick sẵn 0,55, hỏi lại 0,25.
- Kiểm tra: `flutter test` 207/207 PASS, trong đó có test mã món của model
  phải có trong bảng dinh dưỡng; đầu vào 300×300, đầu ra 92 món và 25 thành
  phần. Build APK 117.

### 2026-10-22 · Sửa chú thích cũ "224×224" trong notebook
- Lý do: người dùng thấy mục "Input pipeline" ghi ảnh vào 224×224 trong khi
  đang train B3. Chú thích đó viết từ hồi dùng EfficientNetB0; code thật dùng
  biến `IMG` (300×300 với B3) nên kết quả train không bị ảnh hưởng.
- Đã làm: sửa chú thích ở mục "Input pipeline" và phần thu nhỏ ảnh
  (`SHRUNK_SIDE`) cho đúng kích thước theo từng backbone. Không đổi code.
- Kiểm tra: sinh lại `train_food_model.ipynb`; `grep 224` chỉ còn ở bảng
  kích thước và các chú thích đúng.

### 2026-10-23 · Train nốt model 1.5 (epoch 7–8), đưa epoch 7 vào app
- Lý do: bản 1.5 trước dừng ở epoch 6/8 vì hết giờ Colab. Người dùng chạy
  tiếp epoch 7 rồi đổi tài khoản Google chạy epoch 8. Notebook gửi đi có
  thêm một ô ở đầu, chép `last.keras`, `checkpoint.keras`, `progress.json`
  và log của epoch 7 từ thư mục chia sẻ sang Drive tài khoản mới, nên lần
  chạy đó tự tiếp tục từ epoch 7.
- Kết quả: đủ 8 epoch, tổng 261 phút train. Val: epoch 7 đạt 0,8756, epoch 8
  0,8751, nên notebook giữ epoch 7. Trên tập test, so với epoch 6 đang dùng:
  - món top-1 0,871 (0,870), top-3 0,950 (0,949);
  - thành phần F1 0,589 (0,577); ngưỡng mới: tick sẵn 0,5, hỏi lại 0,2;
  - ức gà 0,75 (0,65), mực chiên 0,85 (0,83); rau xào giảm 0,77 xuống 0,69,
    trứng chiên 0,75 xuống 0,73.
- App dùng bản int8 12,0 MB; trên mẫu 1.000 ảnh test, int8 0,833 và
  float16 0,827.
- Kiểm tra: `flutter test` 207/207 PASS. Build APK 118. Lần build đầu chạy
  cùng lúc với `flutter test` nên kẹt file tạm và không ra APK mới; build
  lại riêng thì ra đúng versionCode 2118 và đúng chữ ký release.

### 2026-10-23 · Lưu kết quả mọi lần train vào `docs/ket_qua_model`
- Lý do: kết quả các lần train nằm rải rác trên Drive của nhiều tài khoản
  và trong thư mục tạm. Viết báo cáo và so sánh backbone sau này cần chúng ở
  một chỗ, trong repo.
- Đã làm:
  - Sáu lần train thật, mỗi lần một thư mục với `results.json`,
    `MODEL_CARD.md` và hai file log: bốn lần so backbone ở contract 1.3
    (EfficientNetB0, EfficientNetV2-B0, MobileNetV3 của mỗi người), B3 1.4
    và B3 1.5. Số liệu B3 1.4 lấy lại từ thư mục gốc trên Drive và khớp
    với bản đã lưu trước đó. File model và `splits.csv` không đưa vào git vì
    quá nặng; README ghi chỗ để chúng trên Drive.
  - `README.md` có bảng so sánh chung và ghi rõ lần nào so được với lần nào:
    chỉ so khi cùng contract và cùng cách train. B3 1.4 hơn nhóm 1.3 khoảng
    17 điểm %, nhưng do cả backbone, cách train lẫn dữ liệu đều khác, nên
    không quy hết cho backbone. Muốn so công bằng thì train lại B0 và
    MobileNetV3 bằng notebook 1.4 với `RECIPE = 'full'`.
  - `tool/train/compare_results.py` in được tiếng Việt trên console Windows
    (trước đó lỗi `UnicodeEncodeError`).
- Kiểm tra: chạy `compare_results.py` trên bốn thư mục 1.3 cho đúng bảng và
  đúng lựa chọn EfficientNetB0 như ngày 20/10; số trong README lấy thẳng từ
  các `results.json`.

### 2026-10-23 · Sửa lỗi màn xám khi xóa hết số cân nặng trong Hồ sơ
- Lý do: người dùng xóa trắng ô cân nặng trong Hồ sơ thì cả màn hình thành
  màu xám (bản release hiện màn xám khi một widget không vẽ được).
- Nguyên nhân: phần xem trước mục tiêu dinh dưỡng dựng hồ sơ nháp bằng
  `parseDecimal(...)!`. Ô trống thì `parseDecimal` trả về `null`, dấu `!`
  ném lỗi null-check. Phần xem trước chỉ bắt `ArgumentError` và
  `FormatException`, nên lỗi lọt ra ngoài lúc vẽ. Ô chiều cao và hai ô mục
  tiêu tự đặt cũng dính lỗi y vậy.
- Đã làm: `_draft()` dùng `_decimal()`. Số không đọc được thì ném
  `FormatException`, phần xem trước chỉ để trống, và form vẫn báo ô nào
  thiếu khi bấm lưu. Hai chỗ `!` còn lại (hộp thoại cân nặng, ghi bài tập)
  chạy sau khi form đã kiểm tra hợp lệ nên giữ nguyên.
- Kiểm tra: test mới xóa trắng ô cân nặng rồi ô chiều cao, xem màn hình vẫn
  còn và bấm lưu thì không lưu gì; nhập lại 72 kg thì lưu được. Chạy test với
  code cũ thì báo đúng lỗi `Null check operator used on a null value`; với
  code mới thì PASS. `flutter analyze` sạch; `flutter test` 208/208 PASS.
  Build APK 119.

### 2026-10-23 · Bỏ thẻ "Chế độ offline" trong Cài đặt
- Lý do: người dùng thấy thẻ dài dòng mà không có tác dụng. Thẻ chỉ có chữ
  giải thích app chạy trên máy, không có nút hay lựa chọn nào.
- Đã làm: xoá thẻ khỏi màn Cài đặt và xoá hai chuỗi `offlineModeTitle`,
  `offlineModeBody` ở cả tiếng Việt lẫn tiếng Anh. Màn Cài đặt giờ mở đầu
  bằng phần chọn ngôn ngữ.
- Kiểm tra: `flutter gen-l10n`; `flutter analyze` sạch; `flutter test`
  208/208 PASS. Build APK 120.

### 2026-10-23 · Thông báo "Hoàn tác" tự ẩn; mức vận động ghi theo số buổi tập
- Lý do:
  - Xoá một món trong Nhật ký thì thông báo "Đã xoá món… Hoàn tác" ở lại mãi
    và che mất phần dưới. Flutter bản mới giữ một snack bar có nút bấm cho
    tới khi được bấm (`persist` mặc định bật khi có `action`).
  - Các mức "Ít / Nhẹ / Vừa / Nhiều / Rất nhiều" khó biết mình thuộc mức nào.
- Đã làm:
  - Snack bar hoàn tác đặt `persist: false` và hiện 5 giây.
  - Mức vận động ghi theo số buổi tập, đúng với định nghĩa gốc của năm hệ số
    TDEE nên con số tính ra không đổi: hầu như không tập (×1,2), 1–3
    buổi/tuần (×1,375), 3–5 buổi/tuần (×1,55), 6–7 buổi/tuần (×1,725), 2
    buổi/ngày hoặc làm việc nặng (×1,9). Có cả bản tiếng Anh.
- Kiểm tra: test Nhật ký có thêm bước xoá món, đợi 6 giây thì nút "Hoàn
  tác" phải biến mất. Test Hồ sơ đổi sang tên mức mới và mở danh sách ở
  màn hình rộng 360 px, không bị tràn chữ. `flutter analyze` sạch; `flutter
  test` 208/208 PASS. Build APK 121.

### 2026-10-23 · Chỉnh giao diện: thẻ bớt chói, số không tách đơn vị, font tiếng Việt
- Lý do: người dùng nhờ đánh giá giao diện. Các điểm cần sửa: thẻ nào cũng
  viền sáng và phát sáng như nhau nên không có điểm nhấn; số bị tách khỏi
  đơn vị khi xuống dòng ("6,0" một dòng, "g protein" dòng dưới); snack bar
  màu xám sáng lạc giữa giao diện tối; màn Cài đặt dài và nhiều chữ; app
  dùng font mặc định của Android.
- Đã làm:
  - `CyberCard` có thêm `highlight`. Chỉ thẻ chính của mỗi màn có viền màu
    nhấn và phát sáng (Đã ăn ở Hôm nay và Nhật ký, Món ở kết quả quét, Thiết
    lập buổi tập, Mục tiêu ở Thực đơn); các thẻ khác viền mờ, không phát sáng.
  - Dấu cách không ngắt (U+00A0) giữa số và đơn vị (g, kg, kcal, ml, cm) trong
    mọi chuỗi bản dịch và các chuỗi ghép trong code, kể cả "g protein".
  - `snackBarTheme`: nền `surfaceAlt`, chữ và nút theo màu của giao diện,
    dạng nổi bo góc.
  - Cài đặt: bỏ câu phụ dưới tiêu đề; chọn ngôn ngữ bằng một hàng hai nút;
    đoạn giải thích của 5 thẻ (nhắc bữa, nhắc nước, gom ảnh, sao lưu, dữ
    liệu) chuyển vào nút ⓘ. Widget `InfoButton` dùng chung với màn Hồ sơ.
  - Giao diện "Cyberpunk" đổi tên hiển thị thành "Neon", theo quy tắc không
    dùng tên liên quan tới Cyberpunk: Edgerunners. Mã `AppStyle.cyberpunk`
    giữ nguyên nên lựa chọn đã lưu không mất.
  - Font Be Vietnam Pro (giấy phép SIL OFL 1.1, 6 độ đậm, 836 KB) đóng sẵn
    trong app vì app chạy offline; giấy phép hiện ở trang giấy phép.
  - Nút `NeonButton` (như "THÊM MÓN") trước đây tự đặt kiểu chữ riêng nên
    mất font của theme; giờ lấy từ theme.
  - Dòng trung bình 7 ngày viết lại để chữ "ghi" không rớt xuống dòng một
    mình.
- Kiểm tra:
  - `flutter analyze` sạch; `flutter test` 208/208 PASS (các chuỗi trong
    test đổi theo dấu cách không ngắt).
  - Test của Flutter vẽ chữ bằng font giả nên không thấy lỗi font. Vì vậy
    có thêm một lần chụp thử, không commit: nạp Be Vietnam Pro thật, vẽ Hôm
    nay, Nhật ký, Hồ sơ, Cài đặt ở giao diện Neon và Minimal Light ra PNG rồi
    xem từng ảnh. Lần chụp này tìm ra lỗi font của nút "THÊM MÓN"; không có
    lỗi tràn chữ nào.
  - Build APK 122.

### 2026-10-23 · Skill chụp giao diện, agent rà giao diện, kết nối Dart MCP
- Lý do: khi sửa giao diện, Claude chỉ thấy được ảnh người dùng tự chụp, vì
  quy tắc dự án không cho tự chụp màn hình điện thoại. Lần chỉnh giao diện
  trước cho thấy test thường không bắt được lỗi font (nút "THÊM MÓN" mất
  font). Ngoài ra plugin Dart và Flutter MCP không kết nối được.
- Đã làm:
  - `tool/ui_screenshots/screenshots_test.dart`: vẽ Hôm nay, Nhật ký, Hồ
    sơ, Cài đặt bằng font thật (Be Vietnam Pro, icon Material), mỗi màn ở 4
    giao diện cộng một lần ở máy nhỏ 360 px với chữ ×1,3. Kết quả là 20 ảnh
    PNG trong `tool/ui_screenshots/out/` (không commit). Dùng database giả
    riêng nên không phụ thuộc các test khác. `flutter test` của CI chỉ quét
    `test/` nên không chạy file này.
  - Skill `ui-screenshots` (`.claude/skills/ui-screenshots/SKILL.md`): cách
    chạy, đọc ảnh nào, kiểm tra những gì, thêm màn mới ra sao.
  - Agent `ui-reviewer` (`.claude/agents/ui-reviewer.md`), chỉ đọc. Agent rà
    10 quy tắc giao diện của app: màu theo theme, một thẻ nổi bật mỗi màn,
    số liền đơn vị, chữ qua bản dịch, font theo theme, vừa màn nhỏ, tooltip
    và vùng bấm, đoạn giải thích sau nút ⓘ, snack bar tự ẩn, không dùng tên
    Cyberpunk.
  - Thêm `D:\APPS\flutter\flutter\bin` vào PATH của tài khoản người dùng
    để plugin dart-flutter chạy được `dart mcp-server`.
- Kiểm tra:
  - Chạy skill: 20/20 màn vẽ được trong khoảng 5 giây, không lỗi tràn bố
    cục; đã xem ảnh máy nhỏ chữ lớn: font và icon đúng, dòng chỉ xuống ở dấu
    "•".
  - Mở `dart mcp-server` bằng PATH mới và gửi yêu cầu `initialize`: server
    trả lời "dart and flutter tooling" 0.1.4, có danh sách tool. App Claude
    cần mở lại thì mới nhận PATH mới.

### 2026-10-23 · Gom món đã quét trong Nhật ký, sửa lỗi giao diện theo agent ui-reviewer
- Lý do: người dùng muốn giao diện đẹp hơn. Đây là lần đầu dùng skill
  `ui-screenshots` và agent `ui-reviewer` trên toàn app (sau khi mở lại app
  Claude, MCP Dart và Flutter đã kết nối: thêm thư mục dự án, phân tích file
  qua MCP đều chạy). Agent tìm ra 10 lỗi (2 nặng, 4 trung bình, 4 nhẹ) và 5
  đề xuất.
- Đã làm:
  - Nhật ký: các dòng liền nhau dạng "<thành phần> (<món>)" (ghi từ một lần
    quét) gộp thành một dòng "Cơm tấm · 2 thành phần · 478 kcal"; bấm vào thì
    mở ra từng thành phần, mỗi dòng vẫn xoá và đánh dấu yêu thích được. Chỉ
    đổi cách hiện, không đổi database.
  - Thẻ bữa ăn bọc `Material` trong suốt cho `ListTile` (lỗi nặng 1), tương
    tự ô chọn giao diện ở Cài đặt và mục "Có thể có" ở kết quả quét.
  - Màu `warning` (hổ phách) thêm vào cả 4 bảng màu, thay `Colors.orange`
    viết cứng. Ở Minimal Light, chữ cam trên nền trắng chỉ đạt độ tương phản
    khoảng 2:1; màu mới `#B54708` đạt khoảng 5:1 (lỗi nặng 2).
  - Snack bar và nhãn biểu đồ cân nặng dùng font Be Vietnam Pro; nhãn biểu
    đồ lớn theo cỡ chữ hệ thống.
  - Màn nhỏ, chữ lớn: hai nút ở thẻ Đã ăn xếp chồng khi không đủ chỗ; số
    nước uống thu nhỏ cho vừa một dòng; ô Tuổi, Cao, Nặng chia 2 + 1 khi hẹp;
    mức vận động đã chọn hiện tên ngắn không kèm hệ số.
  - Bỏ `visualDensity.compact` ở nút ⓘ, nút sửa và xoá cân nặng, nút −/+ ở
    kết quả quét, để vùng bấm đủ 48 dp.
  - Nút "Quét" trong thẻ Đã ăn đổi thành nút viền, vì nút Quét trên thanh
    dưới mới là nút chính.
  - Nút xoá (xoá toàn bộ lịch sử, xoá ảnh đã gom, nút "Xoá" trong hộp xác
    nhận) dùng màu `danger`. Thẻ "Mục tiêu mỗi ngày" là thẻ nổi bật của màn
    Hồ sơ.
  - Thực đơn gợi ý: "150 g Cơm" dùng dấu cách không ngắt.
- Chưa làm (để sau): thẻ "7 ngày qua" ghi cân nặng −0,4 kg trong khi thẻ cân
  nặng ghi thay đổi 7 ngày −0,8 kg, vì hai thẻ tính theo hai cách khác nhau,
  cần thống nhất; bữa trống thu thành một dòng có nút "+"; màn Lịch sử chưa
  dùng `CyberCard`; đoạn giải thích TDEE thật chưa chuyển vào nút ⓘ.
- Kiểm tra: `flutter analyze` sạch; `flutter test` 210/210 PASS, có 2 test
  mới cho phần gom món (hàm gom và thao tác trên màn hình); test thực đơn đổi
  theo dấu cách không ngắt. Skill `ui-screenshots`: 20/20 màn vẽ được, không
  tràn bố cục; đã xem ảnh Hôm nay và Hồ sơ ở máy 360 px chữ ×1,3, và Nhật ký
  ở Neon. Build APK 123.

### 2026-10-23 · Hai thẻ ở màn Hôm nay ghi cùng một mức thay đổi cân nặng
- Lý do: agent `ui-reviewer` phát hiện, với cùng một dữ liệu, thẻ "7 ngày
  qua" ghi "Cân nặng −0,4 kg" còn thẻ "Theo dõi cân nặng" ghi "Thay đổi 7
  ngày: −0,8 kg". Hai thẻ tính theo hai cách khác nhau:
  - thẻ tuần lấy lần cân đầu và cuối *trong* 7 ngày (70,0 cách 4 ngày →
    69,6);
  - thẻ cân nặng lấy lần mới nhất so với lần gần nhất *cách ít nhất* 7 ngày
    (70,4 cách 9 ngày), nhưng vẫn ghi là "7 ngày".
- Đã làm:
  - Một hàm chung `weeklyWeightChange` (`lib/engine/daily_habits.dart`): lấy
    lần cân mới nhất, so với lần cân trước đó gần mốc một tuần nhất (cách
    đều thì lấy lần cũ hơn), và trả về cả ngày của lần cân đó.
  - Cả hai thẻ dùng hàm này và ghi rõ ngày so sánh, ví dụ "Thay đổi so với
    14/10: −0,8 kg" và "Cân nặng −0,8 kg so với 14/10". Có cả tiếng Anh.
  - Thẻ tuần chỉ hiện cân nặng khi trong tuần có ít nhất một lần cân.
  - Thêm `formatShortDate` (dd/mm).
- Kiểm tra: test mới cho `weeklyWeightChange`: chọn 9 ngày thay vì 4 ngày;
  hai lần cách mốc bằng nhau thì lấy lần cũ hơn; chỉ có lần cân gần đây thì
  so với lần sớm nhất; chỉ một lần cân thì không có kết quả; tuần không cân
  thì không hiện. Test màn Hôm nay kiểm tra hai thẻ hiện cùng số và cùng
  ngày. `flutter analyze` sạch; `flutter test` 212/212 PASS; ảnh màn Hôm nay
  hiện −0,8 kg so với 14/10 ở cả hai thẻ. Build APK 124.

### 2026-10-23 · Thẻ "Đã ăn" mới: vòng cung calo, chip C/P/B, vạch macro, ly nước
- Lý do: người dùng thấy các bộ đếm còn đơn giản (một thanh ngang và vài
  dòng chữ). Họ gửi ảnh một app theo dõi ăn uống khác để tham khảo cách bố
  trí: vòng cung lớn, phần trăm C/P/F, vạch riêng cho từng macro. Giữ màu
  neon của MacroRunner, không chép màu hay nhân vật của app đó.
- Đã làm (giai đoạn 1 và 2 của kế hoạch):
  - `lib/widgets/intake_summary.dart`, dùng chung cho Hôm nay và Nhật ký:
    - `CalorieGauge`: vòng cung 240° vẽ bằng `CustomPainter`, màu chuyển từ
      màu chính sang màu phụ của giao diện. Giữa vòng là số kcal còn lại, vượt
      mục tiêu thì là số kcal vượt, đổi sang màu `warning`; chưa có hồ sơ thì
      là số kcal đã ăn. Vòng và số chạy lên trong 0,7 giây. Trình đọc màn hình
      nghe cả câu "Đã ăn … trên … kcal. Còn …".
    - `MacroChips`: phần trăm năng lượng đến từ carb, protein, chất béo
      (4/4/9 kcal mỗi gam), tổng 100%.
    - `MacroBars`: ba vạch "đã ăn / mục tiêu g".
    - `StreakBadge`: chuỗi ngày ghi ăn thành viên "🔥 N ngày" trên tiêu đề
      thẻ, mờ khi hôm nay chưa ghi.
  - `lib/engine/macro_split.dart`: mục tiêu carb và chất béo **ước lượng**
    từ mục tiêu calo và protein sẵn có. Chất béo = 30% calo ÷ 9; carb = phần
    calo còn lại ÷ 4, không âm. 30% là giữa khoảng 20–35% năng lượng cho người
    lớn (AMDR, Institute of Medicine, Dietary Reference Intakes, 2005). Nút ⓘ
    của thẻ giải thích điều này và ghi nguồn.
  - Nước uống: 8 ly (2.000 ml ÷ 250 ml). Bấm ly thứ n là đã uống n ly; bấm lại
    ly đầy cuối cùng thì bớt một ly. Vượt mục tiêu thì hiện "+N". Mỗi ly rộng
    ít nhất 48 dp: không đủ chỗ thì chia 2 hàng 4 ly (lỗi agent `ui-reviewer`
    chỉ ra: 8 ly một hàng ở máy 360 px chỉ còn khoảng 36 dp mỗi ly). Vẫn giữ
    nút −/+.
  - Hai nút "Mở nhật ký" và "Quét" trong thẻ thành nút chữ nhỏ.
- Kiểm tra:
  - `flutter analyze` sạch; `flutter test` 216/216 PASS. Test mới gồm:
    - cách tính mục tiêu carb, chất béo và phần trăm C/P/B, kể cả khi protein
      quá cao và trước khi ăn gì;
    - vòng cung ở trạng thái còn, vượt và không có mục tiêu;
    - nhãn cho trình đọc màn hình;
    - bấm ly nước để đặt và bớt.
    Các test cũ tìm câu "Còn … kcal so với mục tiêu" chuyển sang kiểm tra số
    giữa vòng và nhãn đọc màn hình.
  - Skill `ui-screenshots`: 20/20 màn vẽ được, không tràn bố cục. Đã xem
    Hôm nay ở Neon và ở máy nhỏ chữ ×1,3, Nhật ký ở Minimal Light.
  - Agent `ui-reviewer`: 2 lỗi (ly nước quá hẹp; "9 kcal" trong đoạn giải
    thích chưa dùng dấu cách không ngắt), đã sửa cả hai.
  - Build APK 125.

### 2026-10-23 · Sửa màu vòng cung calo khi gần đầy
- Lý do: người dùng chụp màn Nhật ký lúc đã ăn 2.311 / 2.559 kcal. Đoạn cuối
  vòng cung (phía dưới bên phải) bị đổi về màu xanh lơ, không chuyển tiếp sang
  hồng như phần còn lại.
- Nguyên nhân: dải màu khai báo từ 150° tới 390°, nhưng `SweepGradient` đo
  góc trong khoảng 0–360°. Phần vòng từ 360° tới 390° bị tính là trước điểm bắt
  đầu nên lấy màu đầu tiên. Ảnh chụp thử chỉ có 726 kcal (vòng ngắn) nên không
  thấy lỗi.
- Đã làm:
  - Xoay dải màu tới điểm bắt đầu của vòng (`GradientRotation`), cho màu chạy
    từ đầu tới cuối trong 240° của vòng, rồi quay lại màu đầu trong 120° còn
    trống. Như vậy đầu tròn nhô ra trước điểm bắt đầu cũng có màu đầu, không
    còn chấm hồng.
  - Skill `ui-screenshots` vẽ thêm riêng vòng cung lúc gần đầy (91%) và lúc
    vượt mục tiêu (`gauge_*.png`) ở cả 4 giao diện.
- Kiểm tra: xem ảnh vòng gần đầy ở Neon (xanh lơ → hồng) và Minimal Light
  (xanh → tím): cả hai đầu đúng màu. `flutter analyze` sạch; `flutter test`
  216/216 PASS. Build APK 126.

### 2026-10-23 · Thêm hình trong vòng cung calo theo tiến độ trong ngày
- Lý do: người dùng thấy chỗ dưới "kcal còn lại" trống. Họ muốn thêm một
  hình, không muốn thêm chữ, vì thẻ đã nhiều số.
- Đã làm: `GaugeEmblem` (`lib/widgets/intake_summary.dart`) đổi hình theo
  `gaugeStateFor`:
  - chưa ăn: dao dĩa, màu mờ;
  - đang ăn, dưới 90% mục tiêu: tô mì có đũa, tô theo dải màu của vòng cung;
  - từ 90% tới 100%: dấu ✓ màu xanh chanh;
  - vượt mục tiêu: biểu tượng "dừng ăn" màu `warning`.
  Đổi trạng thái thì hình phóng to ra. Trạng thái tính theo số thật, không
  theo số đang chạy, nên hình không nhấp nháy qua các trạng thái lúc số đếm
  lên. Trình đọc màn hình bỏ qua hình vì đã có nhãn của vòng cung.
  - Lần đầu dùng hình bát cơm (`rice_bowl`), nhưng ở cỡ này trông như một
    khối sọc, nên đổi sang tô mì (`ramen_dining`).
- Kiểm tra: test `gaugeStateFor` ở các mốc 0, 50%, đúng 90%, 100% và vượt,
  cùng trường hợp không có mục tiêu; test widget tìm đúng hình lúc đang ăn và
  lúc vượt. Skill `ui-screenshots` vẽ thêm vòng cung lúc chưa ăn và lúc 94%;
  đã xem cả bốn trạng thái. `flutter analyze` sạch; `flutter test` 217/217
  PASS. Build APK 127.

### 2026-10-23 · Chọn phần, da và cách nấu cho thịt, cá, trứng, cơm
- Lý do: app tính calo trước đây chia thịt gà theo từng phần và theo sống
  hay chín. MacroRunner gom hết vào một dòng "Thịt gà" (đùi luộc, 190 kcal
  mỗi 100 g). Cùng 100 g mà cánh gà nướng cả da là 254 kcal, ức sống 120
  kcal, lệch hơn gấp đôi. Người dùng muốn làm cho cả các nhóm khác; cơm thì
  chỉ cần cơm chín vì không ai cân gạo.
- Đã làm:
  - `assets/data/vn_food/food_variants.csv`: 74 dòng, 6 nhóm, mỗi số đều có
    mã nguồn (USDA SR Legacy, FNDDS, hoặc Viện Dinh dưỡng khi có món kiểu
    Việt).
    - Gà: ức, má đùi, tỏi, cánh × bỏ da / cả da × sống, luộc/hầm,
      nướng/áp chảo, chiên.
    - Heo: thăn, cốt lết, nửa nạc nửa mỡ, ba chỉ, sườn non, thịt băm.
    - Bò: thăn, bắp, gầu/nạm, bò băm 90% và 80% nạc.
    - Trứng: cả quả (sống, luộc, ốp la, chiên/bác) và lòng trắng. Đơn vị
      "quả" 50 g, lòng trắng 33 g, theo USDA.
    - Cá: hồi, rô phi, basa (gần đúng theo cá da trơn), ngừ (cả đóng hộp),
      thu, lóc.
    - Cơm và tinh bột, đều tính khi đã chín: cơm trắng, cơm gạo lứt, xôi,
      bún, bánh phở, mì Ý, mì gói (tính theo vắt khô), yến mạch nấu, khoai
      lang, khoai tây, các loại bánh mì.
    - Tổ hợp nào USDA không có (như ức cả da chiên) thì không đưa vào, không
      tự bịa số.
  - `tool/check_vn_food.py` kiểm tra bảng mới: có nguồn, số hợp lệ, calo
    khớp 4P + 4C + 9F trong 25%, không trùng dòng, nhóm và loại da hợp lệ.
  - Bảng chọn `VariantPickerSheet`: ba hàng nút Phần, Da, Cách nấu. Tổ hợp
    không có trong dữ liệu thì tắt. Số kcal và protein mỗi 100 g đổi theo
    từng lần bấm. App nhớ lần chọn trước của mỗi nhóm.
  - Ghi món bằng tay (Nhật ký): hàng nút Gà, Heo, Bò, Trứng, Cá, Cơm & tinh
    bột mở bảng chọn. Mọi biến thể cũng tìm được bằng ô tìm kiếm (ví dụ "uc
    ga luoc").
  - Kết quả quét: thành phần là gà, heo, bò, cá, trứng hoặc cơm có biểu
    tượng chỉnh cạnh tên. Bấm vào tên thì đổi được phần và cách nấu; khối
    lượng giữ nguyên. Tên trong nhật ký thành, ví dụ, "Cơm gạo lứt (Cơm
    tấm)".
  - Đổi tên món "Ức gà" thành "Ức gà chín, bỏ da". Món chỉ có một dòng nền
    (ức gà, pizza…) khi ghi vào nhật ký chỉ có một tên, không còn "Ức gà (Ức
    gà)".
  - Thiếu file bảng biến thể thì app vẫn chạy, chỉ không có bảng chọn.
- Kiểm tra:
  - `python tool/check_vn_food.py`: OK, 74 dòng biến thể.
  - `flutter analyze` sạch; `flutter test` 225/225 PASS. Test mới gồm:
    - đọc bảng thật và mỗi thành phần quét được đều mở đúng một dòng có thật;
    - đổi thành phần giữ số quả hoặc số gam;
    - tên món chỉ có dòng nền;
    - bảng chọn tắt tổ hợp không có (cánh cả da không có chiên) và nhớ lựa
      chọn;
    - ghi 200 g ức luộc ra 302 kcal;
    - đổi cơm sang cơm gạo lứt ở kết quả quét, mở lại vẫn ở lựa chọn đó, và
      ghi đúng 246 kcal.
  - Agent `ui-reviewer` tìm ra 3 lỗi, đều đã sửa:
    - mở lại bảng chọn bị quên lựa chọn cũ;
    - tên lưu cho ngôn ngữ kia bị lẫn ("Chicken breast, bỏ da");
    - vùng bấm tên thiếu `Material`.
    Theo góp ý, thịt nướng giờ mở ở "cốt lết, nướng" thay vì "luộc", và chọn
    biến thể không có đơn vị thì không xoá số gam đã gõ.
  - Skill `ui-screenshots` có thêm ảnh bảng chọn, ở cả máy nhỏ chữ ×1,3.
  - Build APK 128.

### 2026-10-24 · Bắt đầu giai đoạn YOLO: model phát hiện từng món trên đĩa
- Lý do: chụp thử một đĩa chỉ có cơm trắng và ức gà, app đoán "Cà ri gà"
  49%, "Thịt kho trứng" 8%, "Cơm trắng" 6%. Model nhận diện chỉ trả lời "ảnh
  là món gì" trong 91 món; một đĩa tự gắp không phải món nào cả. Cần model
  tìm từng thứ trên đĩa, mỗi thứ một khung.
- Đã làm:
  - Contract lên **1.6**, viết lại mục 7:
    - 21 lớp, mỗi lớp ứng với một thành phần hoặc nhóm biến thể của app
      (cơm, thịt gà, trứng, heo, rau…). Dinh dưỡng lấy từ bảng có sẵn,
      không thêm số mới. Canh nói chung tạm tính như canh chua, ghi rõ là
      ước lượng.
    - Định dạng: đầu vào ảnh 0–1, dạng `[1, 3, S, S]` hoặc `[1, S, S, 3]`;
      đầu ra `[1, 4 + 21, A]`. NMS do app làm. Ngưỡng ghi trong
      `DETECTOR_CARD.md`.
    - Mục 5 thêm nhãn ảnh `plate` cho đĩa nhiều món.
  - Notebook `tool/train/train_detector.ipynb` (YOLO11n, Ultralytics
    8.4.185):
    - lấy khung VietFood67, đổi về 21 lớp; bỏ ảnh có khung cả món (phở, cơm
      tấm…) vì cơm, trứng bên trong thường không được khoanh riêng;
    - mặt nạ MyFood đổi ra khung, mỗi vùng liền một khung (hai quả trứng là
      hai khung);
    - thu nhỏ ảnh một lần cho train nhanh; tự dừng trước giới hạn Colab và
      train tiếp ở lần chạy sau;
    - chọn ngưỡng theo F1 trên tập val, đo trên tập test, xuất TFLite (LiteRT), ONNX,
      thẻ model; chạy lại model đã xuất theo đúng cách app đọc để so với
      Ultralytics.
  - App:
    - `lib/models/plate_detection.dart`: đọc nhãn và ngưỡng, letterbox, giải
      mã đầu ra cả hai dạng, NMS theo lớp.
    - `lib/services/food_detector.dart`: chạy model trong isolate. Không có
      model trong `assets/models` thì app chạy như cũ.
    - `ScanPlate.detected`: mỗi lớp một dòng, khẩu phần thường gặp; trứng,
      chả giò, bánh mì đếm theo số khung (tôm, chả lụa thường bị khoanh cả
      đống trong một khung nên không đếm). Heo chưa có thành phần riêng nên lấy biến
      thể "nửa nạc nửa mỡ, luộc". Dòng nào cũng bấm vào được để đổi phần và
      cách nấu.
    - Màn kết quả quét chạy cả hai model cùng lúc. Thấy từ 2 món trở lên
      thì mở sẵn "Đĩa có N món" và vẽ khung, tên, điểm lên ảnh. Nếu model
      nhận diện chắc chắn và mọi món thấy được đều thuộc món đó (cơm tấm có
      cơm, trứng, thịt) thì giữ món, vì công thức có cả nước mắm, mỡ hành.
  - Chưa làm: ước lượng số gam từ diện tích khung (cần biết cỡ đĩa thật).
- Kiểm tra:
  - `python tool/train/test/smoke_detector.py` trên ảnh giả: lần đầu tự
    dừng sau epoch 1, lần sau train tiếp đến hết; ảnh có khung cả món bị bỏ
    đúng 20 ảnh; cách app giải mã khớp Ultralytics 12/12 ảnh (trên Windows
    kiểm bằng bản ONNX).
  - Xuất thử một YOLO11n 21 lớp chưa train sang TFLite: đầu vào
    `[1, 3, 640, 640]`, đầu ra `[1, 25, 8400]`, đúng contract.
  - `flutter analyze` sạch; test mới: giải mã cả hai dạng đầu ra, khung về
    đúng chỗ trên ảnh ngang, NMS, đếm trứng, heo từ biến thể, màn quét với
    đĩa cơm + tôm + heo ghi đúng 3 dòng, cơm tấm chắc chắn vẫn giữ món.
  - Skill `ui-screenshots` thêm màn kết quả quét. Lần vẽ đầu thấy nhãn trên
    khung không có font tiếng Việt và chip "Đĩa có: Cơm + Thịt gà + Tr…" bị
    cắt ở máy 360 px; đã sửa (dùng font app, chip ghi "Đĩa có 4 món").
  - Agent `ui-reviewer` tìm ra 3 lỗi, đều đã sửa: nhãn có thể gây lỗi khi
    vẽ nếu khung rộng gần hết ảnh; tên dài bị cắt thành "Trứn…" (giờ dùng
    tên ngắn từng lớp: Trứng, Heo…, khung hẹp thì bỏ %); câu gợi ý dài 4
    dòng (rút còn một câu). Bấm lại chip đang chọn không còn xoá phần đã
    chỉnh.
  - Agent `model-contract-reviewer`: contract, notebook, app và bảng dinh
    dưỡng khớp nhau. Theo góp ý, chỉ đếm khung cho trứng, chả giò, bánh mì,
    và ghi rõ phải đổi tên bản INT8 thành `detector.tflite`.
  - `flutter test` 240/240 PASS; `check_vn_food.py` OK.

### 2026-10-25 · Model phát hiện món: kết quả lần train đầu, train tiếp bằng tài khoản Colab khác
- Kết quả lần train đầu trên Colab (YOLO11n, 640 px):
  - 21.541 ảnh: train 17.778, val 2.454, test 1.309. Loại nào cũng có
    trên 1.000 khung ở tập train.
  - Dừng ở epoch 62/80 vì gần hết giờ Colab (khoảng 3,9 phút/epoch).
  - Trên tập test: mAP50 0,830, mAP50-95 0,707, precision 0,834, recall
    0,748; ngưỡng khung chọn theo F1 là 0,52.
  - Tốt nhất: khoai tây chiên 0,958, cơm 0,935. Yếu nhất: chả 0,596, đậu hũ
    0,700, gà 0,737.
  - Bản TFLite đọc theo cách của app khớp Ultralytics 20/20 ảnh.
- Lý do sửa: muốn chạy 18 epoch còn lại bằng tài khoản Google khác, nhưng
  `last.pt` nằm trong Drive của tài khoản cũ, nên notebook sẽ train lại từ
  đầu.
- Đã làm: thêm `RESUME_FROM` vào `train_detector.py`. Đặt link chia sẻ
  thư mục `train/weights` của tài khoản cũ, notebook tải `last.pt` và
  `best.pt` về Drive của tài khoản mới bằng gdown rồi train tiếp.
- Kiểm tra: chạy riêng đoạn sao chép với gdown giả: chép đúng 2 file; thư
  mục thiếu file thì báo lỗi rõ ràng. `smoke_detector.py` vẫn chạy đúng.

### 2026-10-25 · Đưa model phát hiện món đã train xong vào app, build APK 129
- Lý do: lần train tiếp bằng tài khoản Colab thứ hai đã chạy hết 80/80
  epoch (bắt đầu lại từ epoch 63 nhờ `RESUME_FROM`). Lúc này mới có model
  thật để đưa vào app.
- Kết quả trên tập test: 1.296 ảnh, mAP50 0,832, mAP50-95 0,708, precision
  0,815, recall 0,759, ngưỡng khung 0,48.
  - So với lúc dừng ở epoch 62: mAP50 chỉ tăng thêm 0,002, recall tăng
    0,011, nên model đã gần hết sức ở cỡ YOLO11n với bộ dữ liệu này.
  - Cơm 0,942, gà 0,742. Yếu nhất là chả 0,607 và đậu hũ 0,713.
- Đã làm:
  - đưa `detector.tflite` (10,7 MB, FP32), `detector_classes.txt` và
    `DETECTOR_CARD.md` vào `assets/models`;
  - `assets/models/README.md` ghi thêm 3 file này;
  - thêm test đọc thẳng các file thật bằng `DetectorLabels.parse`: đủ 21
    lớp đúng thứ tự, contract 1.6, không còn dòng "not finished".
  - Build APK 129 (`MacroRunner-129-arm64.apk`): versionCode 2129, chứng
    chỉ ký `e3b83ac4fe9118e4…`, APK có đủ 3 file trong
    `assets/flutter_assets/assets/models/`.
- Kiểm tra:
  - TF Lite 2.18 trên máy tính đọc được model: đầu vào `[1, 3, 640, 640]`,
    đầu ra `[1, 25, 8400]`, tọa độ khung trong khoảng 0–1, khoảng 28 ms một
    lần chạy (CPU máy tính, 4 luồng).
  - Agent `model-contract-reviewer` không thấy chỗ lệch nào với contract
    1.6.
  - `flutter analyze` sạch, `flutter test` qua 241 test,
    `check_vn_food.py` OK.
- Chưa kiểm tra được: tốc độ và kết quả nhận diện trên điện thoại. Lúc build
  xong, adb không kết nối được với máy qua Wi-Fi.

### 2026-10-26 · Giao diện bớt "trông như AI làm": bỏ số lặp, đổi tên giao diện, bớt icon và nút (i)
- Lý do: vẽ lại các màn ra PNG và rà xem giao diện có giống mẫu do AI sinh
  ra không. Thấy ba chỗ dễ nhận ra nhất:
  - ở Nhật ký, mỗi bữa có một dòng tổng lặp lại đúng con số của dòng món
    phía trên;
  - tên giao diện bằng tiếng Anh, kèm mô tả kiểu quảng cáo ("mang cảm giác
    tự nhiên");
  - thẻ nào cũng có icon màu ở tiêu đề, nhiều thẻ có thêm nút (i).
- Đã làm:
  - Nhật ký: bỏ dòng tổng ở cuối thẻ bữa. Bữa có từ 2 dòng trở lên thì tổng
    kcal hiện cạnh tên bữa; bữa 1 dòng thì không hiện, vì dòng món đã có số.
  - Tên giao diện đặt theo màu nhấn và có bản dịch: Xanh lơ (trước là
    Neon), Xanh dương (Minimal Light), Xanh lá (Forest), Cam (Sunset). Mô tả
    chỉ còn "Nền tối" hoặc "Nền sáng", lấy từ bảng màu. Mã trong code giữ
    nguyên nên cài đặt đã lưu không bị mất.
  - Chỉ thẻ chính của mỗi màn (thẻ có viền sáng) còn icon ở tiêu đề. Riêng
    thẻ so sánh thực đơn với mục tiêu vẫn giữ icon đạt/chưa đạt vì nó báo
    trạng thái. Bỏ luôn các `accent` không còn hiện ở đâu.
  - Cài đặt: bỏ nút (i) ở Nhắc ghi bữa và Dữ liệu, vì nội dung chỉ nhắc
    lại nhãn nút hoặc hộp xác nhận. Vẫn giữ nút (i) ở Sao lưu (file JSON
    gồm những gì), Nhắc uống nước, Gom ảnh, Hồ sơ và vòng calo, vì ở đó có
    thông tin mới.
  - Hàng tiêu đề thẻ luôn cao 48 dp, bằng nút (i), để thẻ có nút và thẻ
    không có nút cách nội dung đều nhau.
  - Dữ liệu vẽ ảnh có thêm một bữa trưa 2 món, để thấy tổng ở tiêu đề.
  - Cập nhật quy tắc trong agent `ui-reviewer` cho khớp.
- Kiểm tra: `flutter gen-l10n`, `flutter analyze` sạch, `flutter test` qua
  242 test. Có 1 test mới: bữa 1 món không hiện tổng. Test món đã quét
  kiểm tra thêm tổng kcal ở tiêu đề bữa. Vẽ lại 35
  ảnh màn hình, xem Cài đặt, Nhật ký ở máy nhỏ chữ ×1,3 và Hôm nay ở nền
  sáng. Agent `ui-reviewer` không thấy lỗi. Ba điểm nó nêu đã sửa: nút (i)
  ở Sao lưu, khoảng cách dưới tiêu đề, và ảnh chưa có bữa 2 món.
- Build APK 130 (`MacroRunner-130-arm64.apk`, 35,2 MB): versionCode 2130,
  chứng chỉ ký `e3b83ac4fe9118e4…`, đã cài lên điện thoại qua adb Wi-Fi.

### 2026-10-26 · Sửa lỗi model phát hiện món không chạy trên điện thoại
- Lý do: quét một đĩa cơm với thịt heo trên APK 130, màn Kết quả quét không
  hiện khung món nào. Chạy `detector.tflite` trên máy tính với chính ảnh đó
  thì model thấy cơm (điểm 0,80), nên lỗi nằm ở app.
- Tìm lỗi: lỗi của model phát hiện món bị màn Kết quả quét bỏ qua mà không
  ghi log. Bản 131 ghi lỗi ra log và cho thấy:
  `Illegal argument in isolate message: object is unsendable ...
  IsolateInterpreter`.
  - Bước đọc ảnh chạy trong một isolate khác bằng `Isolate.run`. Hàm gửi
    sang được viết ngay trong `detect`, nên Dart gói theo cả biến `runner`
    nằm cùng chỗ (trình chạy model và các cổng liên lạc của nó). Isolate
    không nhận những thứ này.
  - Vì vậy model phát hiện món chưa lần nào chạy được trên điện thoại. Test
    không bắt được vì test dùng model giả.
- Đã làm:
  - tách bước đọc ảnh ra hàm riêng `prepareDetectorInputInBackground`, giống
    cách model nhận diện món đang làm;
  - màn Kết quả quét ghi lỗi của model phát hiện món ra log;
  - thêm test chạy hàm đó qua isolate thật với một file ảnh.
- Kiểm tra:
  - `flutter analyze` sạch, `flutter test` qua 243 test;
  - APK 132 (versionCode 2132, chứng chỉ `e3b83ac4fe9118e4…`) cài lên điện
    thoại. Quét lại ảnh đó: `Detector timing: photo 184 ms, model 154 ms,
    1 foods`, tổng 338 ms, dưới mục tiêu 400 ms.
- Còn lại: model không nhận ra mấy miếng thịt heo thái mỏng trên cơm (điểm
  cao nhất 0,005). Khi chỉ tìm được 1 món, app vẫn quay về đoán cả món.

### 2026-10-26 · Màn Kết quả quét dùng cả khi model phát hiện món chỉ tìm được 1 món
- Lý do: với đĩa cơm có thịt heo thái mỏng, model phát hiện món chỉ tìm được
  cơm (90%). Trước đây app chỉ dựng đĩa từ khung khi tìm được từ 2 món trở
  lên, nên lần này quay về đoán cả món ("Cà ri gà 31%"), sai hẳn. Người
  dùng muốn thấy món đã tìm được, rồi tự thêm phần còn thiếu.
- Đã làm (`scan_result_screen.dart`):
  - Tìm được 1 món mà model món không chắc: dựng đĩa từ món đó, chip "Đĩa có
    1 món" được chọn. Câu gợi ý bảo người dùng bấm Thêm thành phần cho món
    còn thiếu.
  - Model món chắc chắn thì vẫn mở món đó như cũ; chip "Đĩa có 1 món" chỉ
    là một lựa chọn.
  - Từ 2 món trở lên: giữ nguyên quy tắc cũ.
  - Chuỗi tiếng Anh "{count} foods on the plate" đổi sang dạng số ít/số
    nhiều.
- Kiểm tra:
  - test mới cho cả hai trường hợp; `flutter analyze` sạch, `flutter test`
    qua 244 test.
  - Agent `ui-reviewer` thấy câu gợi ý ban đầu ("Mới tìm được 1 món…") lặp
    số 1 với chip ngay trên, nên rút còn "Món nào còn thiếu thì bấm Thêm
    thành phần."
  - APK 134 (versionCode 2134, chứng chỉ `e3b83ac4fe9118e4…`) cài lên điện
    thoại.

### 2026-10-26 · Model phát hiện món: thêm dữ liệu FoodInsSeg, train tiếp từ model đã có
- Lý do: model phát hiện món thấy cơm nhưng không thấy mấy miếng thịt heo
  thái mỏng trên cơm (điểm cao nhất 0,005). Các lớp yếu trên tập test là
  chả 0,607, đậu hũ 0,713 và gà 0,742. Cần thêm ảnh có khung quanh từng
  miếng thịt.
- Tìm dữ liệu:
  - FoodInsSeg (CC BY-NC-SA 4.0, giống VietFood67): 7.118 ảnh của
    FoodSeg103, mỗi miếng thức ăn một mask kèm khung, định dạng COCO, zip
    1,3 GB trên Google Drive của tác giả.
  - Dataset "canteen food" kiểu cơm phần trên Roboflow có bước kiểm tra
    chống bot, không đọc được. Chả gần như không có nguồn nào; đậu hũ chỉ
    có 68 ảnh trong FoodSeg103.
- Đã làm (`train_detector.py`, sinh lại `.ipynb`):
  - Thêm FoodInsSeg vào dữ liệu: đổi 16 nhóm của nó sang lớp của app
    (pork → heo, chicken duck → ga, rice → com, tofu → dau_hu…).
  - Bỏ ảnh có món dễ nhầm mà nó không gắn nhãn theo lớp của mình (bánh mì,
    mì, mì Ý, súp, xúc xích, hoành thánh…), để model không học rằng chúng
    là nền.
  - Tập test của FoodInsSeg chia đôi thành val và test.
  - Kết quả trên dữ liệu thật: thêm 3.408 ảnh (train 2.387). Tập train có
    thêm 1.461 khung heo, 2.483 khung gà, 1.359 khung cơm, 272 khung đậu
    hũ. Bỏ 2.329 ảnh vì có món dễ nhầm.
  - Thêm `FINETUNE_FROM`: link chia sẻ tới `detector_best.pt` của lần train
    trước. Notebook bắt đầu từ trọng số đó, SGD lr0 0,002 (bằng 1/5 lúc
    train mới), 30 epoch, lưu vào thư mục riêng `detector_yolo11n_finetune`.
- Kiểm tra:
  - `smoke_detector.py` chạy 3 lượt trên dữ liệu giả có thêm FoodInsSeg
    giả: bị cắt giờ, train tiếp, rồi fine-tune từ model vừa tạo. Ảnh có
    bánh mì bị bỏ đúng 2 ảnh; cách app đọc model khớp Ultralytics 15/15
    ảnh.
  - Tải thử `detector_best.pt` qua link bằng gdown 6.4.2: 5,5 MB, đủ 21
    lớp.
- Bản Colab đưa người dùng: `QUICK_TEST = False`, `FINETUNE_FROM` là link
  `detector_best.pt` hiện có. Ước tính 3 giờ trong một phiên Colab:
  khoảng 30 phút tải dữ liệu và dựng dataset, khoảng 4,5 phút mỗi epoch.
- Sửa sau lần chạy đầu trên Colab: Ultralytics báo `finetune_from.pt is
  not a loadable checkpoint (invalid load key, '<')`.
  - Nguyên nhân: Colab cài sẵn gdown bản cũ. Gặp link dạng
    `.../file/d/<id>/view`, bản này tải về trang web thay cho file. Trên
    máy tính là gdown 6.4.2, tự đọc được link nên lúc thử không thấy lỗi.
  - Đã sửa: notebook lấy id file từ link để tải, và kiểm tra file tải về
    là checkpoint (file zip, bắt đầu bằng `PK`). File hỏng còn sót từ lần
    trước sẽ được tải lại.
  - Kiểm tra bằng gdown 5.2.0, có đặt sẵn một file HTML hỏng: tải lại ra
    đúng 5,5 MB. `smoke_detector.py` vẫn OK.

### 2026-10-27 · Đưa model phát hiện món đã fine-tune với FoodInsSeg vào app (APK 135)
- Vì sao: lần chạy Colab đã train xong 30/30 epoch. Điểm trong card thấp
  hơn bản cũ (mAP50 0,632 so với 0,832), nhưng bộ test giờ có thêm khoảng
  500 ảnh FoodInsSeg khó hơn, nên hai số này không so trực tiếp được.
- So trên cùng bộ ảnh: 459 ảnh test FoodInsSeg (nửa id lẻ, cùng cách gán
  nhãn với notebook), chấm cả hai `detector_best.pt` trên máy tính:
  - mAP50: 0,088 (cũ), 0,232 (mới).
  - Theo kiểu app dùng (mỗi ảnh có báo đúng món có trong đĩa không, với
    ngưỡng của từng card: 0,48 cũ, 0,35 mới): tìm ra 214/778 món (28%) so
    với 376/778 (48%). Báo nhầm: 204 lần so với 161 lần.
  - Heo vẫn yếu: 7/61 ảnh. Model hay gọi heo là bò hoặc gà.
- Các lớp chỉ có trong VietFood67 gần như giữ nguyên (bún, mì, bánh mì,
  canh lệch dưới 0,03 mAP50); riêng thịt nướng giảm từ 0,882 xuống 0,762.
- Ảnh cơm + heo người dùng chụp: cả hai model chỉ ra cơm (0,87 cũ, 0,66
  mới), chưa ra heo.
- Đã làm: chép `detector.tflite` và `DETECTOR_CARD.md` mới vào
  `assets/models` (`threshold_box` từ 0,48 xuống 0,35); danh sách lớp
  không đổi, vẫn contract 1.6.
- Kiểm tra: `flutter analyze` sạch, `flutter test` 244 test đều qua. Build
  APK 135 (35,2 MB), chữ ký khớp chứng chỉ release, đã cài lên điện thoại.
  Chưa quét thử trên điện thoại.

### 2026-10-27 · Model phát hiện món: tự khoanh khung ảnh món Việt, thêm Open Images, chuyển sang YOLO11s 512 px
- Vì sao: train thêm epoch trên dữ liệu cũ gần như không lên nữa (điểm dừng
  ở khoảng 0,55). Nhóm không có thời gian tự chụp và vẽ khung vài trăm ảnh.
  Tìm hiểu các app trên Google Play: họ mạnh nhờ model lớn chạy trên máy
  chủ và hàng triệu ảnh, nên hướng phù hợp với app offline là cho một model
  lớn khoanh khung lúc train ("model lớn dạy model nhỏ") và dùng model nhỏ
  to hơn một bậc.
- Notebook mới `tool/train/autolabel_detector.ipynb` (sinh từ
  `autolabel_detector.py`):
  - Lấy ảnh món Việt có sẵn (30VNFoods, VinaFood21, 20FoodVN), tối đa 700
    ảnh mỗi món, bỏ ảnh trùng giữa các bộ.
  - Grounding DINO (base) tìm các thứ món đó có; lớp của khung lấy theo tên
    món. Ví dụ thịt trên đĩa cơm tấm là `thit_nuong`, thịt trên đĩa bún đậu
    là `heo`.
  - Model phát hiện hiện có (bản fine-tune APK 135) kiểm tra lại. Khung yếu
    (điểm 0,3–0,45) chỉ giữ khi model cũng thấy đồ ăn ở đó. Món model chắc
    (từ 0,6) mà Grounding DINO bỏ sót thì thêm vào, để không bị học thành
    nền.
  - Bỏ các món có sợi trong nước (phở, bún bò, hủ tiếu, mì Quảng, cao lầu).
    Grounding DINO khoanh cả bát thành "sợi", còn VietFood67 khoanh cả bát
    thành một món, nên hai cách sẽ dạy model ngược nhau.
  - Open Images: khung khoai tây chiên, tôm trên đĩa hoặc bát. Cà chua, dưa
    leo, bông cải, bắp cải thì phải có đĩa hoặc bát, vì có ảnh sạp chợ cũng
    được gắn nhãn "đồ ăn". Bỏ lớp Egg vì phần lớn là trứng Phục Sinh. Bỏ ảnh
    có hơn 8 khung, và ảnh có cơm, sợi hay thịt mà Open Images không
    khoanh.
  - Kết quả là `autolabel.zip`, cộng `preview.jpg` (24 ảnh đã khoanh để xem
    bằng mắt) và `AUTOLABEL_CARD.md`.
- `train_detector`:
  - Mặc định YOLO11s ở 512 px, 60 epoch, train từ trọng số COCO. Trên COCO,
    YOLO11s đạt 47,0 mAP50-95 so với 39,5 của YOLO11n (bảng của
    Ultralytics).
  - Tự tìm `autolabel.zip` trong Drive (hoặc dùng link `AUTOLABEL_FROM`) và
    chỉ đưa vào tập train. Tập val và test giữ nguyên khung người vẽ, nên so
    được với card của bản fine-tune.
  - Kết quả lưu ở thư mục riêng `detector_yolo11s`. Bản fine-tune giờ lưu ở
    `detector_finetune`, vì tên model mặc định không nói model được
    fine-tune to cỡ nào.
- Contract vẫn 1.6, vì danh sách lớp và định dạng không đổi (app đọc S từ
  file). Mục 7.2 ghi thêm S = 512, A = 5376 và cỡ file YOLO11s (ước tính
  theo số tham số). Mục 7.4 ghi nguồn dữ liệu và license mới. Mục 7.3 sửa
  cho khớp code: thấy 1 lớp thì vẫn mở "Đĩa có 1 món" khi model món không
  chắc.
- Kiểm tra:
  - Thử Grounding DINO trên 33 ảnh thật của 30VNFoods và 24 ảnh Open Images
    (bộ val).
    - Khung bún, chả giò, thịt nướng, heo luộc, bánh mì, tôm, cá kho khá
      đúng.
    - Còn sót món chưa được khoanh, và có vài nhãn sai: ớt bị gọi là đồ
      chua, chén nước mắm là trứng. Lần chạy thứ hai, sau khi siết điều
      kiện, giữ 16/18 ảnh món và 13/22 ảnh Open Images.
  - Tốc độ trên CPU khoảng 10 giây mỗi ảnh. Trên T4 ước tính khoảng 0,3
    giây, chưa đo.
  - `smoke_autolabel.py` (mới) qua, kiểm tra:
    - tên thư mục ra món, kể cả bỏ phở;
    - bỏ ảnh trùng;
    - lọc dòng Open Images;
    - zip và card.
  - `smoke_detector.py` qua, có thêm `autolabel.zip` giả: đọc được 3 ảnh món
    và 2 ảnh Open Images, card ghi nguồn mới.
- Chưa biết: khung tự động có nhiễu, nên chưa chắc nó giúp hay làm hại. Phải
  xem điểm test sau khi train. Vì đổi cả model lẫn dữ liệu cùng lúc, nếu
  điểm khác thì chưa tách được phần nào do model, phần nào do dữ liệu.

### 2026-10-27 · Kết quả gán nhãn tự động; train YOLO11s 40 epoch trên Kaggle
- Kết quả `autolabel_detector.ipynb` trên Colab (83 phút):
  - Giữ 9.094 ảnh (9.037 ảnh món, 57 ảnh Open Images). Bỏ 1.686 ảnh món vì
    không tìm thấy món nào, và 26 ảnh Open Images có cơm, sợi hay thịt chưa
    được khoanh. `autolabel.zip` nặng 786 MB.
  - Lớp nào cũng có khung. Ít nhất là mì (30), khoai tây chiên (41), mực
    (48); heo có 960 khung, phần lớn từ bún đậu.
  - Xem 24 ảnh trong `preview.jpg`: khoảng 2/3 khung đúng (cá kho, trứng
    trong thịt kho, bánh mì, bún đậu, cơm với thịt nướng). Lỗi còn gặp:
    sót món, gỏi gà bị khoanh cả đĩa thành rau, bánh mì chảo bị khoanh cả
    chảo thành trứng.
  - Open Images chỉ còn 57 ảnh vì điều kiện lọc chặt; gần như không ảnh
    hưởng tới lần train.
- Vì sao sửa: tính lại theo số ảnh thật (khoảng 29.300 ảnh train so với
  20.171 lần fine-tune trước, và YOLO11s ở 512 px nặng gấp khoảng 2 lần
  YOLO11n ở 640 px), mỗi epoch mất khoảng 12 phút (ước tính). 60 epoch là
  khoảng 12 giờ, cần 4 phiên Colab. Người dùng muốn chạy trên Kaggle (11
  giờ một lượt).
- Đã làm trong `train_detector.py`:
  - `EPOCHS` từ 60 xuống 40 (khoảng 8 giờ, vừa một lượt Kaggle). Không đặt
    80 rồi dừng giữa chừng, vì tốc độ học giảm theo cosin trên tổng số
    epoch và 10 epoch cuối tắt mosaic: dừng ở 40/80 thì tốc độ học còn
    khoảng 50% và chưa qua đoạn tắt mosaic, kém hơn chạy hết 40/40.
  - `RESUME_FROM` nhận thêm một thư mục trên máy, ví dụ `/kaggle/input`
    sau khi thêm output của version trước. Notebook tìm đúng một thư mục có
    cả `last.pt` và `best.pt` bên dưới; thấy 0 hoặc nhiều hơn 1 thì báo lỗi.
  - Khi train tiếp, truyền `data`, `save_dir` và `workers` của máy hiện tại.
    `last.pt` lưu đường dẫn của máy đã tạo ra nó, nên trước đây train tiếp
    từ Colab sang Kaggle sẽ tìm ảnh ở `/content/...` và ghi kết quả ra đó.
  - Phần hướng dẫn đầu notebook có thêm 4 bước cho Kaggle.
- Kiểm tra:
  - `smoke_detector.py`: lượt train tiếp giờ chép `last.pt` từ một thư mục
    trong input sang thư mục output và work khác. Kiểm tra epoch 2 được
    train ở thư mục mới, thư mục cũ vẫn chỉ có 1 epoch. Cả 3 lượt đều qua,
    cách app đọc model khớp Ultralytics 15/15 ảnh.
  - Link `autolabel.zip` tải được khi không đăng nhập: trả về file zip
    823.965.780 byte.
- Bản Kaggle đưa người dùng: `QUICK_TEST = False` và `AUTOLABEL_FROM` là
  link `autolabel.zip`.

### 2026-10-28 · Rà giao diện (UI/UX) và sửa 13 lỗi trên các màn chính

- Vì sao: người dùng nhờ đánh giá giao diện. Vẽ 35 ảnh các màn Hôm nay,
  Nhật ký, Hồ sơ, Cài đặt, Kết quả quét bằng `tool/ui_screenshots` (bốn
  giao diện và máy nhỏ 360 px, chữ ×1,3), nhờ agent `ui-reviewer` rà code,
  rồi đối chiếu với checklist của skill ui-ux-pro-max. Người dùng đồng ý
  sửa 13 lỗi đầu danh sách.
- Đã làm:
  - Kết quả quét: thanh tỉ lệ năng lượng dùng chung `macroColor()` với Hôm
    nay (trước đây màu protein và carb bị đảo). Dòng dưới tổng chỉ còn carb
    và béo, vì protein đã có ở dòng trên (trước đây ghi hai lần: "52,8 g
    protein" và "Đạm 53 g").
  - Nút Quét: icon máy ảnh màu nền tối thay cho trắng ở ba giao diện tối.
    Trắng trên cyan hay xanh lá chỉ đạt khoảng 1,4–1,8:1, dưới mức 3:1 cho
    hình.
  - Ô nhập protein, carb, béo khi ghi món tự nhập: máy hẹp hoặc chữ lớn thì
    ô béo xuống dòng như ô tuổi, cao, nặng ở Hồ sơ; lỗi được hiện tới 3
    dòng; nhãn Protein có thêm "(g)".
  - Biểu đồ cân nặng: đo nhãn trước rồi mới đặt lề, nên chữ lớn không còn
    đè nhãn kg lên ngày.
  - Nhật ký: thay vòng cung calo bằng một dòng "đã ăn / mục tiêu" và một
    thanh mảnh (`CalorieLine`), vì Hôm nay đã có vòng cung; các bữa ăn lên
    cao hơn khoảng 200 px.
  - Hồ sơ: thẻ TDEE chỉ ghi tiến độ ("Ghi ăn 0/10 ngày · cân 3/3 lần…"),
    điều kiện đầy đủ chuyển vào nút (i); câu cảnh báo bỏ hai con số đã có ở
    trên. Thẻ cân nặng bỏ dòng "Gần nhất" vì trùng dòng đầu danh sách. Nút
    chọn giới tính và mục tiêu bỏ `VisualDensity.compact` để đủ cao 48 dp.
  - Hôm nay: ghi chú 2 lít nước chuyển vào nút (i). Dòng "So với mục tiêu"
    của 7 ngày qua chỉ hiện khi có từ 3 ngày ghi ăn.
  - Đọc màn hình: ô tick thành phần có tên món, nút Giảm/Tăng đọc kèm tên
    thành phần, nút bấm giờ nghỉ và ghi kết quả đọc kèm tên bài tập.
  - Kết quả quét: gợi ý món thứ hai trở đi dưới 30% bị ẩn (vẫn chọn được ở
    "Món khác"); thời gian chạy model chỉ hiện ở bản debug.
  - Cài đặt: nút xuất và xóa ảnh đã gom bị tắt khi chưa có ảnh.
  - Bộ vẽ ảnh: truyền hành động cho hai nút "Mở nhật ký" và "Quét" ở Hôm
    nay. Trước đó ảnh vẽ chúng ở trạng thái tắt nên trông như bị mờ; trong
    app thật chúng vẫn bật.
- Kiểm tra: `flutter gen-l10n`, `flutter analyze` (không lỗi), `flutter
  test` (244 test đạt; sửa 3 test theo giao diện mới), vẽ lại 35 ảnh và
  xem lại các màn đã sửa ở máy nhỏ chữ lớn. Agent `ui-reviewer` rà lại phần
  đã sửa: không có lỗi chặn; đã sửa thêm 3 lỗi nhẹ nó nêu (dòng thay đổi
  cân nặng để chữ mờ, icon nút Quét ở giao diện sáng lấy màu từ bảng màu,
  bỏ khai báo thừa trong `app_en.arb`). Build APK 137 (kèm model phát hiện
  món YOLO11s INT8 đang thử) và cài lên điện thoại để người dùng duyệt.

### 2026-10-28 · Màn quét bị treo với model phát hiện món YOLO11s INT8: chống treo và đổi sang bản float32

- Vì sao: trên APK 137, quét món thì màn hình đứng mãi ở "Đang nhận diện".
  Log điện thoại: `E/tflite: Input tensor 207 lacks data`, rồi
  `Bad state: failed precondition` trong `IsolateInterpreter`. Model nhận
  diện món vẫn chạy (124 ms); chỉ model phát hiện món hỏng.
  - Bản INT8 (`quantize='w8a32'`, xuất bằng LiteRT) không chạy được với
    runtime của `tflite_flutter` 0.12.1. Detector cũ (YOLO11n) chạy được vì
    app dùng file float32 10,7 MB, nên bản INT8 chưa từng được thử trên máy.
  - Lỗi xảy ra trong isolate của `tflite_flutter` nên lời gọi không bao giờ
    trả về. App chờ mãi và không quay về đoán cả món.
- Đã làm:
  - `food_detector.dart`: thêm `detectorTimeout` 8 giây. Một lần chạy lỗi
    hoặc quá giờ thì detector bị đánh dấu hỏng, các lần quét sau bỏ qua nó
    ngay. `scan_result_screen.dart` cũng chờ detector tối đa 8 giây rồi
    đoán cả món.
  - Thêm test: detector không bao giờ trả lời thì sau 8 giây màn quét vẫn
    hiện kết quả của model món.
  - Thay `assets/models/detector.tflite` bằng bản float32 của cùng lần train
    YOLO11s ngày 27/10 (`export/detector.tflite` trong `results.zip` của
    Kaggle, 37,9 MB). Bản INT8 cất ở `build/models_backup/`.
    `DETECTOR_CARD.md` ghi rõ app dùng bản float32 và vì sao.
- Kiểm tra: `flutter analyze` sạch, `flutter test` 245 test đạt. APK 138
  (versionCode 2138, 61,2 MB, chứng chỉ `e3b83ac4fe9118e4…`) đã cài lên
  điện thoại. Quét đĩa cơm tấm: hết treo, log ghi `Detector timing: photo
  157 ms, model 182 ms, 4 foods` (tổng 339 ms, ngang YOLO11n trước đây) và
  model món 187 ms. Lần này khoanh được cả thịt nướng (89%), cơm (94%) và
  dưa leo.

### 2026-10-28 · Nhãn trên khung ở màn Kết quả quét không còn đè nhau

- Vì sao: trên APK 138, quét đĩa cơm tấm, nhãn "Grilled pork 89%" bị nhãn
  "Cucumber,…" che mất chữ "%", còn khung dưa leo thứ hai chỉ hiện
  "Cucum…". Trước đây mọi nhãn đều đặt ở góc trên bên trái khung, rộng tối
  đa bằng khung; khung vẽ sau đè lên nhãn vẽ trước.
- Đã làm (`scan_result_screen.dart`):
  - Hàm `placeBoxLabels` đặt nhãn theo thứ tự điểm cao trước. Mỗi nhãn lấy
    chỗ trống đầu tiên: trong mép trên khung, trên khung, trong mép dưới,
    góc trên bên phải, rồi dưới khung. Không còn chỗ trống thì lấy chỗ đè
    ít nhất. Nhãn luôn nằm trong ảnh.
  - Vẽ hết khung trước rồi mới vẽ nhãn, nên đường khung không cắt qua nhãn.
  - Nhãn được rộng tới 120 px dù khung hẹp hơn, nên tên ngắn không bị cắt.
- Kiểm tra: thêm `test/box_labels_test.dart` (3 test: một nhãn, ba khung
  chồng nhau như đĩa cơm tấm, khung sát mép ảnh). `flutter analyze` sạch,
  `flutter test` đạt hết. Vẽ lại màn quét: ở máy 360 px chữ ×1,3, nhãn
  "Trứng 77%" chuyển xuống mép dưới khung thay vì đè lên "Trứng 81%".

### 2026-10-28 · Xem chỗ yếu của YOLO11s; ngưỡng riêng từng lớp; detector float16 (APK 139)

**Vì sao.** YOLO11s đã chạy được trên điện thoại (bản float32, 37.9 MB). Cần
biết model còn cải thiện được ở đâu, và giảm dung lượng app khi bản INT8 không
chạy được.

**Train thêm có giúp không.** Không. Trong `results.csv` của lần train 40 epoch,
mAP50 trên tập val là 0.657 ở epoch 20, 0.696 ở epoch 30 và 0.697 ở epoch 40.
Từ epoch 30, `val/cls_loss` tăng (1.16 lên 1.19) trong khi `train/cls_loss`
vẫn giảm, nghĩa là model bắt đầu học thuộc tập train. Sáu lớp `ga`, `heo`,
`bo`, `rau`, `dua_leo_ca_chua`, `khoai_tay_chien` chiếm 68% số box test
(3,487/5,090) nhưng chỉ đạt mAP50 0.32–0.39. Phần lớn nhãn của các lớp này
lấy từ FoodInsSeg và MyFood, và mỗi bộ vẽ box một kiểu: có bộ vẽ một box cho
từng lát, có bộ vẽ một box cho cả đĩa.

**Gà, heo, bò bị nhầm với nhau.** Theo confusion matrix trên tập val (2,940
ảnh), heo thật bị đoán là bò 16% và là gà 11%; bò thật bị đoán là heo 14%.
Trên 459 ảnh cơm phần, ở ngưỡng 0.38, các nhầm lẫn nhiều nhất là tôm → gà
(20), heo → bò (16), cá → gà (14), gà → cá (12), bò → heo (11).

**Ngưỡng riêng từng lớp.** Tìm ngưỡng cho F1 cao nhất ở từng lớp. Chỉnh trên một
nửa số ảnh cơm phần rồi đo trên nửa còn lại, sau đó đổi vai hai nửa.
- Tính theo từng box: F1 tăng từ 0.32 lên 0.35, nhưng số box báo sai tăng gấp
  4 (264 lên 1,023). Không đáng.
- Tính theo "món có trên đĩa hay không", là thứ app hiển thị: số món tìm được
  tăng từ 50% lên 64% và từ 55% lên 70%, F1 tăng từ 0.574 lên 0.612 và từ
  0.613 lên 0.634. Đổi lại, số món báo sai gần gấp đôi (96 lên 178).
- Ngưỡng tốt nhất đều thấp hơn 0.38. Với cơm, rau, dưa leo cà chua và khoai
  tây chiên, ngưỡng 0.10–0.16 tìm thêm 9–19 ảnh mà chỉ báo sai thêm 3–18.
  Với gà và heo, hạ ngưỡng thì báo sai tăng mạnh (gà 44 lên 114, heo 27 lên
  64).
- Ngưỡng không chữa được việc nhầm gà, heo, bò. Chưa đưa vào app, vì đọc
  ngưỡng riêng từng lớp là thay đổi contract.

**Detector float16.** Ultralytics không xuất được TFLite trên Windows, nên viết
`tool/train/tflite_to_fp16.py`. Script đọc file float32 đang chạy được trên
điện thoại, lưu 181 tensor trọng số dưới dạng float16, và thêm trước mỗi tensor
một op `DEQUANTIZE` để giải nén về float32 khi nạp model. Graph, đầu vào và đầu
ra giữ nguyên. File giảm từ 37.9 MB xuống 19.1 MB.
- Kiểm tra trên 459 ảnh cơm phần, giải mã giống app (letterbox, ngưỡng 0.38,
  NMS 0.5): cùng danh sách món ở 458/459 ảnh, cùng box (IoU > 0.9) ở 454/459
  ảnh. Điểm số lệch nhau tối đa 0.033.
- Trên PC cả hai bản đều mất 96 ms một ảnh.
- Cập nhật `DETECTOR_CARD.md` và dòng "Lượng tử hoá" trong
  `docs/MODEL_CONTRACT.md`. Không tăng phiên bản contract vì đầu vào, đầu ra
  và các dòng trong card không đổi.
- `flutter analyze` không báo lỗi, `flutter test` đạt 248/248. APK 139 (43.3
  MB, chữ ký khớp) đã cài lên điện thoại.
- Trên điện thoại (Xiaomi 8 nhân), detector mất 184 ms và 158 ms cho 2 ảnh
  (bản float32 trước đó mất 339 ms). Mỗi ảnh nhận ra 1–2 món.

### 2026-10-30 · Lần train detector 1.7 trên Kaggle: train xong nhưng hỏng ở bước chọn ngưỡng; sửa lỗi hết bộ nhớ GPU và đọc nhãn chậm

**Chuyện gì xảy ra.**
- Train chạy đủ 35 epoch trong 3 giờ, khoảng 5 phút mỗi epoch (ước tính
  trước đó là 15 phút).
- Sau khi train xong, đoạn chọn ngưỡng từng lớp mới thêm gọi
  `model.predict(..., batch=32)`. Lúc khởi động, nó đòi 23 GB bộ nhớ GPU,
  trong khi T4 chỉ có 14.6 GB và lúc đó đã dùng 9 GB → `CUDA out of memory`.
- Vì vậy notebook không test, không xuất model. Chỉ còn `best.pt` và
  `last.pt`.
- Smoke test trên máy không bắt được lỗi này, vì máy chạy bằng CPU và dữ
  liệu giả rất nhỏ.
- Log cũng cho thấy bước đọc 171,619 file nhãn VietFood67 mất 158 phút.
  Kaggle giờ chỉ tải từng file của dataset khi đọc tới lần đầu, nên đọc lần
  lượt từng file rất chậm.

**Model vừa train đo trên máy.** Dùng `best.pt`, so với bản ngày 27/10 trên
459 ảnh cơm phần (ảnh test của FoodInsSeg, model chưa thấy khi train):
- mAP50 trên nhãn đã gộp: 0.235 → **0.417**; mAP50-95: 0.185 → 0.323.
- Món tìm được ở ngưỡng 0.38: 52.7% → **55.8%** (410 → 434 trên 778), báo
  sai 193 → 189. Ở ngưỡng 0.30: 57.8% → 58.9%, báo sai 246 → 219.
- Từng lớp ở ngưỡng 0.38:
  - gà 55 → 74 trên 144 ảnh;
  - bò 49 → 55 trên 97;
  - cá 17 → 24 trên 45;
  - khoai tây chiên 7 → 11 trên 23;
  - rau 112 → 104 trên 148;
  - heo vẫn 11 trên 61, báo sai 27 → 35.
- mAP50 trên tập val của notebook là 0.781. Vì nhãn val cũng đã gộp nên
  không so thẳng được với 0.697 của lần trước.

**Đã sửa (`train_detector.py`).**
- Bước chọn ngưỡng dự đoán từng ảnh một và gọi `torch.cuda.empty_cache()`
  trước khi chạy.
- File nhãn VietFood67 được đọc song song, 64 file một lúc.
- Chạy lại đoạn chọn ngưỡng của notebook trên máy, với `best.pt` mới và 459
  ảnh cơm phần đặt làm tập val, chạy được. Ra: `com` 0.24, `heo` 0.44, `ca`
  0.42, `rau` 0.12, `dua_leo_ca_chua` 0.10.
- `smoke_detector.py` đạt.
- Lần chạy lại trên Kaggle lấy kết quả lần trước làm input, với `RESUME_FROM =
  '/kaggle/input'`. Notebook thấy `best.pt` đã train xong nên bỏ qua bước
  train, chỉ test và xuất model.

### 2026-11-01 · Lần chạy lại trên Kaggle không tìm thấy weights; notebook tìm nhanh hơn và báo rõ input có gì

**Vì sao.**
- Lần chạy lại để test và xuất model dừng ở bước đầu, với lỗi `0 folders with
  last.pt and best.pt`. Nghĩa là output của lần train (version có `best.pt`)
  chưa nằm trong `/kaggle/input`.
- Chỉ riêng việc dò thư mục đã mất 213 giây, vì đi qua cả 171k ảnh của
  VietFood67.

**Đã làm.**
- `train_detector.py` không dò vào thư mục `images` và `labels` nữa. Khi
  không tìm thấy, lỗi in ra các thư mục có trong input (hai cấp đầu), để
  biết đã thêm nhầm gì.
- Phần hướng dẫn Kaggle bước 4 thêm cách khác: nếu không thêm được output
  của version bị lỗi, tải `last.pt` và `best.pt` lên thành một dataset
  riêng tư rồi thêm dataset đó.
- Kiểm tra: thông báo lỗi trên thư mục giả, và `smoke_detector.py` đạt.
- Tải `best.pt` và `last.pt` lên dataset riêng tư
  `macrorunner-detector-v17-weights`, rồi chạy version 13.
  - Lần này notebook tìm thấy weights. Đọc nhãn VietFood67 chỉ mất 2.7 phút
    (lần trước 158 phút), cả bước dựng dữ liệu mất 22 phút.
  - Nhưng bước chọn ngưỡng lại hết bộ nhớ GPU, vẫn đòi đúng 22.97 GiB. Nguyên
    nhân thật: khi nhận một danh sách ảnh, Ultralytics gom cả danh sách thành
    một lô. 2,940 ảnh × 32 kênh × 256 × 256 × 4 byte = 22.97 GiB, nên bỏ
    `batch=32` không giải quyết được.
  - Sửa: mỗi lần gọi `model.predict` chỉ đưa vào 16 ảnh. Trên 459 ảnh cơm
    phần chạy cho cùng các ngưỡng như trước, và `smoke_detector.py` đạt.
    Version 14 chạy với bản sửa này.
- Version 14 chạy thành công trong 45.7 phút.
  - Card mới: test mAP50 0.748, mAP50-95 0.649 (nhãn test đã gộp, nên không
    so thẳng với 0.646 của lần trước). `threshold_box` 0.52, và 15 lớp có
    ngưỡng riêng; gà, heo, bò, rau, thịt nướng, khoai dùng ngưỡng chung.
  - Trên 459 ảnh cơm phần, tính như app hiển thị:
    - bản app hiện tại (model 27/10 + ngưỡng 1.7): tìm được 59.1%, báo sai
      232. Ngưỡng này được chỉnh trên chính các ảnh đó; trên nửa ảnh không
      dùng để chỉnh thì khoảng 56%;
    - model mới với ngưỡng chọn trên val: tìm được 56.4% (439/778), báo sai
      185 (0.40 món mỗi ảnh, bản hiện tại là 0.51);
    - theo lớp, cá tìm được 16 → 24 trên 45 ảnh, gà 55 → 62 trên 144, rau
      báo sai 37 → 14; heo vẫn yếu (9/61, báo sai 30).
  - Trong 339 món bị bỏ sót, 182 món là thịt (gà 82, heo 52, bò 48). Có 87
    món thịt mà model đã thấy nhưng gọi sai tên, vì trong cùng ảnh có một
    loại thịt khác bị báo sai. Nếu gọi đúng tên hết 87 món đó thì tìm được
    67.6%, và báo sai giảm từ 185 xuống 98. Đây là lý do nên làm tiếp model
    phân loại thịt.
- Đưa model mới vào app:
  - Tải `detector.tflite` (37.9 MB) từ output version 14, đổi sang float16
    bằng `tflite_to_fp16.py` (còn 19.1 MB).
  - So với bản float32 trên 459 ảnh: cùng món và cùng box ở cả 459 ảnh.
  - Giải mã như app với ngưỡng trong card: tìm được 56.2% (437/778), báo
    sai 183.
  - `DETECTOR_CARD.md` lấy từ notebook, ghi thêm dòng về bản float16;
    `detector_classes.txt` không đổi.
  - `flutter analyze` sạch, `flutter test` đạt 250/250. Build APK 142.

### 2026-11-01 · Vì sao detector bỏ sót ức gà

- **Vì sao:** người dùng quét một đĩa cơm có ức gà trên APK 142 và app không
  nhận ra gà. Log của lần quét đó đã mất, nên phải thử lại trên máy tính.
- **Đã làm:** chạy model mới trên 459 ảnh cơm phần (144 ảnh có gà) và đếm
  điểm gà cao nhất ở mỗi ảnh:

  | Ngưỡng gà | Tìm ra gà | Báo gà ở ảnh không có gà |
  |---|---|---|
  | 0.52 (card) | 62/144 (43%) | 43 |
  | 0.38 | 74/144 (51%) | 52 |
  | 0.20 | 82/144 (57%) | 69 |

  - 50/144 ảnh có gà mà model không đưa ra khung gà nào, kể cả với điểm từ
    0.05.
  - Trong số gà bị sót ở ngưỡng 0.52: 48 ảnh không có món nào bị báo nhầm,
    số còn lại bị gọi thành heo (9), cá (5) và bò (4).
- **Kết luận:** hạ ngưỡng không giải quyết được. Lỗi nằm ở dữ liệu: ảnh gà
  để train còn ít, nhất là ức gà thái lát. Hai việc tiếp theo được tách
  thành hai phiên làm song song:
  - thêm ảnh cho các lớp yếu (gà, heo, bò, rau);
  - làm model phân loại thịt chạy trên từng khung.

### 2026-11-02 · So detector với Gemini trên cùng 459 ảnh cơm phần

- **Vì sao:** người dùng hỏi gửi ảnh lên Gemini (Google) có nhận món tốt
  hơn model tự train không. Cần đo trên cùng bộ ảnh, chấm cùng cách, thay vì
  đoán.
- **Đã làm:**
  - Viết `tool/eval/gemini_compare.py`:
    - Gửi từng ảnh trong 459 ảnh FoodInsSeg test (cơm phần) lên Gemini API
      (Interactions API, `store: false`).
    - Bắt Gemini trả JSON, mỗi món chỉ được chọn một trong 21 lớp của
      detector (mỗi lớp có mô tả ngắn tiếng Việt và tiếng Anh) hoặc
      `other`, kèm số gam ước lượng.
    - Chấm theo ảnh, giống hệt detector. Tìm được là các lớp có thật trên ảnh
      mà Gemini có nêu. Báo sai là các lớp Gemini nêu mà ảnh không có.
    - Mọi câu trả lời lưu trên ổ D (`D:\Temp\macrorunner_gemini_cache`), chạy
      lại không tốn lần gọi nào. Script giãn nhịp gửi theo giới hạn và dừng
      khi hết hạn mức ngày.
    - Key đọc từ biến môi trường `GEMINI_API_KEY`, không in, không ghi ra
      file.
    - Cùng script chấm luôn detector `.pt` với ngưỡng trong
      `DETECTOR_CARD.md`. Có thêm một dòng detector đã hạ mọi ngưỡng cho tới
      khi số báo sai bằng Gemini, để so ở cùng mức báo sai.
  - Câu lệnh hỏi Gemini viết một lần trước khi chạy, không sửa theo kết quả
    test.
  - Giá và tên model đọc trong tài liệu Google ngày 2026-11-02. Hai model
    Flash mới nhất có gói miễn phí:
    - `gemini-3.8-flash`: 0.75 / 3.75 USD cho 1 triệu token vào / ra.
    - `gemini-3.5-flash-lite`: 0.30 / 2.50 USD cho 1 triệu token vào / ra.
  - Gói miễn phí của tài khoản người dùng (xem trong AI Studio):
    - `gemini-3.8-flash` chỉ 5 lần gọi một phút, 20 lần một ngày. Hôm đó
      model này còn quá tải (lỗi 503, có ảnh mất 159 s), nên hết 20 lần mà
      chỉ được 1 ảnh. Không đo được.
    - `gemini-3.5-flash-lite`: 15 lần gọi một phút, 500 lần một ngày. Đủ cho
      459 ảnh, chạy khoảng 35 phút.
- **Kết quả** (459 ảnh, 778 món):

  | | Tìm được | Báo sai (mỗi ảnh) | Gà | Gộp các loại heo | Thời gian mỗi ảnh |
  |---|---|---|---|---|---|
  | Detector `.pt`, ngưỡng card | 439/778 = 56.4% | 185 (0.40) | 62/144 | 56.4%, sai 185 | 0.13 s CPU máy tính, khoảng 0.2 s trên điện thoại |
  | Detector, mọi ngưỡng × 0.45 (báo sai bằng Gemini) | 510/778 = 65.6% | 285 (0.62) | 81/144 | 65.6%, sai 284 | như trên |
  | `gemini-3.5-flash-lite` | 595/778 = 76.5% | 282 (0.61) | 116/144 | 77.9%, sai 271 | 2.4 s (trung vị), 2.7 s (trung bình), cần mạng |

  Theo lớp, tìm được / số ảnh có món (báo sai):

  | Lớp | Detector | Detector × 0.45 | Gemini lite |
  |---|---|---|---|
  | com | 76/93 (15) | 80/93 (25) | 76/93 (6) |
  | ga | 62/144 (43) | 81/144 (64) | 116/144 (28) |
  | heo | 9/61 (30) | 13/61 (40) | 19/61 (18) |
  | bo | 49/97 (26) | 63/97 (38) | 61/97 (20) |
  | ca | 24/45 (12) | 27/45 (26) | 36/45 (20) |
  | tom | 8/19 (2) | 9/19 (2) | 16/19 (2) |
  | trung | 6/18 (5) | 7/18 (8) | 11/18 (8) |
  | dau_hu | 1/5 (0) | 1/5 (1) | 3/5 (0) |
  | rau | 101/148 (14) | 116/148 (26) | 144/148 (120) |
  | dua_leo_ca_chua | 94/125 (25) | 102/125 (32) | 99/125 (3) |
  | khoai_tay_chien | 9/23 (3) | 11/23 (5) | 14/23 (7) |
  | thit_nuong (không có trong ảnh) | – (4) | – (6) | – (35) |
  | lớp khác (không có trong ảnh) | – (6) | – (12) | – (15) |

  - Chi phí: 459 lần gọi, 777 168 token vào và 58 384 token ra. Gói miễn
    phí không mất tiền. Nếu trả tiền thì khoảng 0.38 USD, tức chưa tới 0.001
    USD một ảnh.
  - Trong 120 lần Gemini báo `rau` sai, phần lớn là rau thật mà nhãn
    FoodInsSeg của bộ test không tính là `rau`, ít nhất: đậu que 25, măng
    tây 16, rau mùi trang trí 11, cần tây 6, súp lơ trắng 6. Bỏ lớp `rau` ra thì
    Gemini báo sai 162, detector 171.
  - Trong 35 lần báo `thit_nuong` sai, 11 lần là heo nướng mà FoodInsSeg ghi
    là `pork` (thành `heo`). Số còn lại là bò hoặc gà nướng bị gọi thành
    sườn heo nướng.
  - Gemini xếp vào `other` đúng những món ngoài 21 lớp: khoai tây nghiền
    52, cà rốt (nhiều kiểu) khoảng 80, bắp 35, chanh 23.
- **Kết luận:**
  - Ở cùng mức báo sai, Gemini lite tìm được 76.5% món, detector 65.6%.
    Gemini hơn khoảng 11 điểm, hơn rõ nhất ở gà (116 so với 81 trên 144
    ảnh), cá và tôm.
  - Detector vẫn có lợi thế:
    - chạy offline;
    - nhanh hơn khoảng 12 lần (0.2 s so với 2.4 s, chưa tính lúc mạng
      chậm);
    - không gửi ảnh đi đâu.
  - Gói miễn phí giới hạn 500 ảnh một ngày cho cả project, mà gói này lại
    dùng ảnh gửi lên để cải thiện sản phẩm của Google. Vì vậy Gemini chỉ hợp
    làm chế độ online tùy chọn, không thay được detector.
  - Bộ test là ảnh cơm phần FoodInsSeg. Detector đã học từ phần train của
    chính bộ này, còn Gemini chưa từng thấy bộ này mà vẫn hơn.
- **Đã kiểm tra:**
  - Dòng detector của script ra đúng các mốc cũ: 56.4%, 185 báo sai, gà
    62/144.
  - Cả 459 câu trả lời của Gemini đều đọc được JSON.

### 2026-11-02 · Thiết kế chế độ nhận diện online (Gemini, tùy chọn)

- **Vì sao:** sau khi đo, Gemini 3.5 Flash-Lite tìm được nhiều món hơn
  detector (76.5% so với 65.6% ở cùng mức báo sai). Người dùng muốn có chế
  độ này trong app, nhưng app phải vẫn chạy offline và mọi số dinh dưỡng
  phải có nguồn.
- **Đã làm:** viết `docs/CHE_DO_ONLINE.md`, chưa sửa code app. Các điểm
  chính:
  - Offline vẫn là mặc định.
  - Ảnh chỉ rời máy khi đủ ba điều kiện: công tắc đang bật, có key, người
    dùng đã đồng ý.
  - Lỗi mạng, quá 8 giây, hết lượt hoặc JSON hỏng thì dùng kết quả của
    detector.
  - Không có key trong APK. Người dùng tự nhập key của họ, key lưu trong
    Android Keystore và không nằm trong file sao lưu.
  - Gemini chỉ cho biết lớp và số gam. Kcal và macro vẫn lấy từ CSV qua
    `detectorFoods`.
  - Bản đầu chưa dùng số gam của Gemini, vì chưa so với số cân thật của
    Nutrition5k.
  - Ảnh gửi đi được thu về cạnh dài 1024 px và bỏ hết EXIF (có vị trí GPS).
  - Bản release phải thêm quyền INTERNET; hiện nay app không có quyền này.
  - Câu lệnh và mô tả lớp chuyển vào một file asset dùng chung cho app và
    `gemini_compare.py`, để app hỏi đúng câu đã đo.
  - Contract có thêm mục mới và tăng số phiên bản.
- **Đã kiểm tra:** đọc lại luồng `ScanResultScreen._recognize()`,
  `ScanPlate.detected`, `detectorFoods` và `AndroidManifest.xml` để thiết kế
  khớp với code hiện có.

### 2026-11-02 · Làm chế độ nhận diện online bằng Gemini (bản dev test)

- **Vì sao:** người dùng muốn có chế độ online ngay trong app. Họ chọn dùng
  key của nhóm, đưa vào lúc build, thay vì bắt người dùng tự nhập key, vì
  người dùng thường không biết API key là gì. Chế độ này ghi rõ là "dev
  test".
- **Đã làm:**
  - Key đưa vào lúc build bằng `--dart-define=GEMINI_API_KEY=...`, không
    nằm trong repo.
    - Build không có key (CI, release) thì không có chế độ này.
    - Đã thêm hướng dẫn vào skill `build-apk`.
  - `lib/services/online_recognizer.dart`:
    - thu ảnh về cạnh dài 1024 px, bỏ EXIF;
    - gọi `gemini-3.5-flash-lite` qua Interactions API với `store: false`,
      chờ tối đa 8 giây;
    - đọc JSON trả về, phân biệt mất mạng, quá giờ, hết lượt và lỗi khác;
    - lưu công tắc và việc người dùng đã đồng ý.
  - Câu lệnh và mô tả lớp chuyển vào `assets/models/online_classes.json`.
    - `gemini_compare.py` đọc file này và ra đúng câu lệnh đã đo (mã
      `4a0587f5` không đổi, các câu trả lời đã lưu vẫn dùng được).
    - Lệnh `--print-request` của script xuất câu lệnh ra
      `test/fixtures/gemini_request.json`; test so câu lệnh của app với file
      đó.
  - Màn kết quả quét:
    - Gemini chạy cùng lúc với detector. Trong lúc chờ có nút "Dùng kết quả
      trên máy".
    - Đĩa dựng theo các lớp Gemini nêu (`ScanPlate.online`), qua
      `detectorFoods`. Lượng ăn là khẩu phần thường, chưa dùng số gam của
      Gemini. Kcal lấy từ CSV, `confidence` để trống.
    - Món ngoài 21 lớp chỉ hiện tên trong một dòng, không có số.
    - Không có câu trả lời thì dùng đĩa của detector và báo lý do bằng
      snackbar.
  - Cài đặt có thẻ "Gemini (dev test)", chỉ hiện ở bản có key. Lần đầu bật
    sẽ có hộp thoại xin đồng ý gửi ảnh lên Google.
  - Thêm quyền INTERNET vào `AndroidManifest.xml`. Đây là lần đầu bản release
    xin quyền mạng.
  - Contract lên 1.9 với mục 10 (số 1.8 và mục 9 để dành cho nhánh model
    phân loại thịt). `docs/CHE_DO_ONLINE.md` cập nhật theo bản đã làm.
- **Rủi ro:**
  - Ai có file APK dev test cũng lấy được key ra.
  - Key thuộc project miễn phí, chưa gắn thanh toán, nên tệ nhất là hết 500
    lần gọi trong ngày. Bị lộ thì xoá key và tạo key mới.
  - Chỉ gửi APK này cho người thử.
- **Đã kiểm tra:**
  - 9 test mới trong `test/online_recognizer_test.dart` và
    `test/scan_online_test.dart`:
    - câu lệnh trùng câu đã đo;
    - không có key hoặc chưa đồng ý thì không gửi ảnh;
    - ảnh gửi đi không còn EXIF;
    - ra đúng đĩa, dinh dưỡng lấy từ CSV;
    - hết lượt hoặc bỏ chờ thì dùng đĩa của detector.
  - `flutter analyze` sạch, `flutter test` đạt 259/259, `check_vn_food.py`
    OK.
  - Ảnh `scan_online` và `settings_online` vẽ đủ bốn giao diện và màn nhỏ
    360 px, không tràn.
  - Agent `ui-reviewer` báo chữ dài và cách viết số. Đã sửa: rút gọn gợi ý,
    viết "76,5%", dùng "trên máy" thay cho "offline".
  - Agent `model-contract-reviewer` xác nhận code khớp contract. Đã sửa các
    chỗ lệch trong tài liệu mà agent chỉ ra.
  - Chưa thử với key thật trên điện thoại.

### 2026-11-02 · Cho chọn model Gemini trong bản dev test

- **Vì sao:** người dùng muốn thử `gemini-3.8-flash` trên điện thoại, vì
  model này mạnh hơn Flash-Lite. Lần đo hôm nay không đo được model này:
  gói miễn phí chỉ có 20 lần gọi một ngày, mà hôm đó model còn quá tải.
- **Đã làm:**
  - Thẻ "Gemini (dev test)" trong Cài đặt có thêm lựa chọn model:
    "Lite 3.5" (mặc định) và "Flash 3.8".
    - Bên dưới có một dòng nói rõ: Lite đã đo, nhận ra 76,5% món, khoảng
      2,4 giây một ảnh, 500 ảnh một ngày. Flash chưa đo, chậm hơn, chỉ 20 ảnh
      một ngày.
    - Lựa chọn được lưu lại.
  - Flash 3.8 chạy với `thinking_level: low` và được chờ tối đa 20 giây,
    thay cho 8 giây của Lite.
  - Hai model dùng chung câu lệnh và schema.
  - Hết 20 lượt trong ngày thì app báo "Hết lượt Gemini hôm nay" và dùng
    nhận diện trên máy.
  - Contract mục 10 và `docs/CHE_DO_ONLINE.md` ghi thêm phần chọn model.
- **Đã kiểm tra:**
  - Test mới:
    - mặc định là model đã đo;
    - chọn Flash thì request gửi đúng tên model và `thinking_level`;
    - lựa chọn được nhớ lại;
    - thời gian chờ đổi theo model.
  - `flutter analyze` sạch, `flutter test` đạt 260/260.
  - Ảnh `settings_online` ở bốn giao diện và màn nhỏ 360 px không tràn.

### 2026-11-04 · Flash 3.8 quá tải thì thử lại rồi tự chuyển sang Lite

- **Vì sao:** người dùng chọn Flash 3.8 mà không gọi được.
- **Nguyên nhân đo được (04/11, khoảng 15:40–16:00):**
  - Gửi đúng request của app với một ảnh test: `gemini-3.8-flash` trả 503
    `service_unavailable` "high demand" cả 12/12 lần, mỗi lần khoảng 0,9 giây,
    trong 10 phút liền. Không có lần nào 429.
  - Tham số của app không sai. Gửi `thinking_level: bogus` thì nhận 400 ngay,
    còn `low` thì tới bước 503, nghĩa là request hợp lệ. Lỗi là do phía Google
    quá tải.
  - Cùng lúc đó `gemini-3.5-flash-lite` trả lời được, nhưng có một lần mất
    8,6 giây, lâu hơn mức chờ 8 giây của app.
  - Flash 3.8 chưa trả lời lần nào với `thinking_level: low`, nên chưa biết
    nó mất bao lâu. Độ chính xác của Flash 3.8 vẫn chưa đo.
- **Đã làm:**
  - Gặp 503 hoặc quá thời gian chờ thì hỏi lại cùng model, tối đa 2 lần, cách
    1 giây rồi 3 giây, nếu còn đủ ít nhất 4 giây.
  - Đang dùng Flash mà vẫn lỗi thì tự chuyển sang Lite, cũng được hỏi lại như
    vậy. Lựa chọn trong Cài đặt không đổi.
  - Tổng thời gian chờ một ảnh: 20 giây với Lite, 30 giây với Flash. Flash dùng
    tối đa 22 giây, còn ít nhất 8 giây dành cho Lite.
  - HTTP 429, lỗi khác và mất mạng không thử lại, không đổi model.
  - Bấm "Dùng kết quả trên máy" thì app ngừng thử lại, đỡ tốn lượt.
  - Màn kết quả ghi model thật sự đã trả lời: "Flash 3.8 thấy 2 món" hoặc "Lite
    3.5 thấy 2 món". Flash thì ghi thêm "chưa đo". Đã chuyển sang Lite thì ghi
    rõ là Flash không trả lời được, không ghi nhãn Flash.
  - Có thông báo riêng khi quá tải: "Gemini đang quá tải, đã dùng nhận diện
    trên máy".
  - Contract mục 10 và `docs/CHE_DO_ONLINE.md` mục 6 ghi lại quy tắc này.
- **Đã kiểm tra:**
  - Test mới: 503 rồi trả lời, 503 hết lượt thử rồi chuyển Lite, quá thời gian
    chờ, 429 không thử lại, 400 và mất mạng không thử lại, hết thời gian thì
    không thử nữa, bấm bỏ qua thì ngừng gửi, nhãn trên màn kết quả.
  - `flutter analyze` sạch, `flutter test` đạt 273/273,
    `check_vn_food.py` OK.
  - Ảnh `scan_online` và `settings_online` ở màn nhỏ 360 px, chữ lớn: không
    tràn.
  - Đã cài lên điện thoại bản dev test build 160. Chưa quét thử bằng key thật
    trên điện thoại.

### 2026-11-02 · Tổng hợp thay đổi từ NLCSN đến MacroRunner để báo cáo giảng viên

- **Vì sao:** ngày 03/11 báo cáo tiến độ với giảng viên. Cần một tài liệu
  liệt kê mọi thứ đã đổi so với sản phẩm NLCSN, có số cụ thể, để nói và để
  dùng lại khi viết báo cáo NLCN.
- **Đã làm:** viết `docs/THAY_DOI_TU_NLCSN.md`, nhóm theo hạng mục: kiến
  trúc offline, nhận diện món (model 2 đầu, detector YOLO, hạ tầng train),
  dữ liệu dinh dưỡng có nguồn, thuật toán gợi ý, giao diện, thông báo và
  widget, đổi tên và applicationId, CI và build. Mỗi mục ghi trước và sau.
  Mục 9 ghi riêng 3 nhánh chưa gộp (model phân loại thịt, chế độ Gemini,
  detector v18) là "đang làm, chưa vào app"; cuối tài liệu có mục việc còn
  tồn đọng.
- **Nguồn số liệu:** nhật ký này, `MODEL_CONTRACT.md`, `MODEL_CARD.md`,
  `DETECTOR_CARD.md`, `git log` của `feature/contract-1.5` và 3 nhánh trên
  (đọc bằng `git log`/`git diff`, không checkout). Mốc "trước" lấy từ báo
  cáo NLCSN (`baocao_final.docx`, tiếng Anh, 08/2026): FastAPI, 160 nguyên
  liệu, 96 bài tập, SQLite v2, 18 test backend và 6 test Flutter.
- **Bổ sung theo yêu cầu:** mỗi mục có thêm phần "Cách làm" (transfer
  learning hai pha, masked loss, Grounding DINO tự khoanh khung, cận calo
  của Branch & Bound, cách tính dinh dưỡng theo công thức, CI và ký app…),
  để trả lời khi giảng viên hỏi đã làm thế nào. Xuất bản Word
  `docs/THAY_DOI_TU_NLCSN.docx` (A4, Times New Roman 13, 12 trang) từ file
  `.md` bằng một script docx-js nằm ngoài repo.
- **Kiểm tra:** đối chiếu lại từng con số trong tài liệu với mục nhật ký
  hoặc file nguồn tương ứng. File Word qua bước kiểm tra XML của skill docx;
  mở bằng Word, xuất PDF và xem lại các trang 1, 3, 5, 12. Chỉ sửa tài liệu,
  không đổi code nên không chạy `flutter test`.

### 2026-11-02 · Đổi ngôn ngữ thì lên lịch lại thông báo nhắc

- **Vì sao:** trên điện thoại, nhắc bữa hiện tiếng Việt nhưng nhắc uống nước
  lại hiện tiếng Anh. App ghi sẵn nội dung thông báo lúc lên lịch, Android
  giữ nguyên chữ đó tới lúc hiện. Đổi ngôn ngữ trong Cài đặt không lên lịch
  lại, nên các nhắc đã xếp từ trước (nhắc nước xếp trước 7 ngày) vẫn mang
  ngôn ngữ cũ.
- **Đã làm:** chọn ngôn ngữ trong Cài đặt giờ lên lịch lại cả nhắc bữa lẫn
  nhắc nước bằng ngôn ngữ mới, kể cả tên kênh thông báo.
  `ReminderController` có thêm hàm `refresh` để làm việc này.
- **Kiểm tra:** thêm test `switching the language schedules the reminders
  in it`. Test bật cả hai loại nhắc bằng tiếng Việt, rồi đổi sang tiếng Anh
  và kiểm tra nội dung đã xếp lịch phải là tiếng Anh. `flutter analyze`
  không báo lỗi, `flutter test` qua hết 251 test.

### 2026-11-04 · Gộp sửa thông báo vào nhánh Gemini để cài chung một bản

- **Vì sao:** build 160 trên điện thoại có phần sửa Flash 3.8 nhưng chưa có
  phần sửa thông báo lẫn ngôn ngữ (`f666e65`). Người dùng muốn gộp và cài lại.
- **Đã làm:**
  - Merge `origin/feature/contract-1.5` (tới `5bbc774`) vào nhánh
    `claude/gemini-compare-89d8c2`. Chưa merge vào `main` hay
    `feature/contract-1.5`, chưa push.
  - Nhật ký bị conflict: giữ đủ các mục của cả hai nhánh.
  - `lib/screens/settings_screen.dart` tự gộp được, còn cả `_setLanguage` và
    thẻ Gemini.
- **Đã kiểm tra:**
  - `flutter gen-l10n` không đổi file nào. `flutter analyze` sạch, `flutter
    test` đạt 274/274, `check_vn_food.py` OK.
  - Build dev test 161 để cài lên điện thoại.
- **Lưu ý khi cài:** các nhắc đã xếp lịch từ trước vẫn giữ ngôn ngữ cũ. Phải đổi
  ngôn ngữ rồi đổi lại một lần thì app mới xếp lại.

### 2026-11-02 · Notebook train model phân loại thịt, contract 1.8

- **Vì sao:** trên 459 ảnh cơm phần FoodInsSeg (phần test), detector
  `d3370a3` tìm ra 56,4% số món và báo sai 185 lần. Ở mức từng khung, nếu
  mọi khung thịt bị gọi nhầm tên được đổi đúng thì tìm ra 67,0%, sai 95;
  nếu giữ thêm cả các khung thịt điểm từ 0,2 (hiện bị bỏ) khi đoán đúng loại
  thịt thì lên 74,3%. Đây là giới hạn trên, tính bằng nhãn thật.
- **Đã làm:**
  - `tool/train/train_meat_classifier.py` (sinh ra `.ipynb`): MobileNetV3Large
    224×224, 8 lớp gồm 7 loại thịt của detector và `khac`. Crop lấy từ chính
    các khung detector train trên (VietFood67, FoodInsSeg, MyFood), cắt từ
    ảnh đã thu cạnh dài về 512 px như ảnh vào của detector, nới 10% mỗi bên.
    Giữ cách chia train/val/test của từng bộ. Xuất TFLite float16.
  - `tool/train/eval_meat_classifier.py`: chạy `detector.tflite` như app
    (letterbox, ngưỡng từng lớp, NMS), cắt khung như app, cho classifier
    đoán, rồi đếm món tìm ra / báo sai theo ảnh. Có lưới ngưỡng chọn trên
    val và in sẵn các dòng cho `MEAT_CARD.md`.
  - Contract 1.8, mục 9: lớp, cách cắt, định dạng, các dòng của card, cách
    app sẽ dùng. Phần app **chưa làm**, chờ model train trên Kaggle.
  - `tool/train/test/smoke_meat_classifier.py`: chạy notebook trên dữ liệu
    giả, kiểm tra file xuất ra, và kiểm tra cách cắt của script đánh giá
    trùng `tf.image.crop_and_resize` mà notebook dùng khi train.
- **Thử trên máy (chỉ FoodInsSeg, không có VietFood67 và MyFood):** 3.479
  crop train, 6 epoch fine-tune trên CPU trong 35 phút. Trên crop test, đoán
  đúng 56% (gà 72%, tôm 80%, bò 51%, cá 45%, heo 23%). File 6,0 MB, 6,5 ms
  mỗi khung trên CPU máy tính. Đo trên khung của detector, 459 ảnh test:

  | Cách dùng | Tìm ra | Báo sai |
  |---|---|---|
  | Chỉ detector (bản float16 app đang dùng) | 437/778 = 56,2% | 183 |
  | Đổi tên khi classifier chắc từ 0,7 | 56,7% | 179 |
  | Hai model bỏ phiếu (điểm detector^0,5 × classifier) | 56,2% | 179 |
  | Bỏ phiếu, giữ thêm khung thịt từ 0,15 khi classifier chắc từ 0,7 (ngưỡng chọn trên 470 ảnh val) | 459/778 = 59,0% | 190 |

  - Trên val, cách cuối cùng tìm ra 63,1% (detector một mình 59,8%) với số
    lần sai không tăng (168 so với 170). Trên test được +2,8 điểm nhưng sai
    thêm 7 lần.
  - Chỉ đổi tên thì gần như không được gì: model này còn yếu (heo chỉ đúng
    23%), nên khi nó chắc, detector thường cũng đã đúng.
  - Đây là ước lượng từ một model nhỏ train tại chỗ, thấp hơn mục tiêu
    +3–6 điểm. Bản train trên Kaggle có thêm VietFood67 và MyFood, gồm cả
    `thit_kho` và `thit_nuong`; phải đo lại bằng `eval_meat_classifier.py`
    trước khi đưa vào app.
- **Rà soát contract** (agent `model-contract-reviewer`), đã sửa:
  - Các món không phải thịt của FoodInsSeg từng bị gộp chung thành một
    khung `khac` (cơm sát rau thành một khung lớn). Nay gộp theo từng loại
    món như detector, và không gộp trứng.
  - Ảnh detector bỏ ra (có bánh mì, mì, xúc xích…) nay chỉ cho crop thịt.
    Bỏ xôi khỏi `khac` (xôi mặn có thịt).
  - Script đánh giá áp từng dòng của card độc lập, đúng như contract.
  - Model thử ở trên train **trước** khi sửa hai điểm đầu, nên số `khac`
    của nó hơi khác bản notebook hiện tại.
- **Đã kiểm tra:** smoke test đạt sau khi sửa; script đánh giá cho số "chỉ
  detector" khớp `DETECTOR_CARD.md` (56,2%, sai 183); `check_vn_food.py`
  đạt. Không đổi code app nên không chạy `flutter test`.

### 2026-11-02 · Chạy train model phân loại thịt trên Kaggle

- **Vì sao:** người dùng nhờ Claude tự đặt và chạy lần train này qua Chrome
  (tài khoản Kaggle đã đăng nhập sẵn), trong khi phiên khác chạy detector.
- **Đã làm:** import notebook với `QUICK_TEST = False` (bản sinh từ commit
  `9dbf828`), thêm dataset `thomasnguyen6868/vietfood68`, Internet bật
  (FoodInsSeg tải từ Google Drive, MyFood từ Zenodo), GPU T4 x2. Notebook
  `jimeav/macrorunner-meat-classifier`, *Save & Run All* bản 1, bắt đầu
  khoảng 11:50 ngày 02/11. Ước tính xong sau 1–1,5 giờ. Không chạy bản
  quick test trước; smoke test trên máy đã chạy đủ các bước.
- **Kết quả:** chạy hết 62 phút: đọc nhãn VietFood67 5 phút, thu nhỏ
  95.246 ảnh 16 phút (Kaggle đọc từng file chậm), train 37 phút (2 epoch đầu
  ra, 12 epoch fine-tune, khoảng 132 giây mỗi epoch).
  - Crop: 160.458 train (88.326 sau cân bằng), 3.057 val, 1.969 test.
    157.845 crop là từ VietFood67.
  - Đúng trên crop test: **80,2%** (val 87,1%), so với 56% của model thử chỉ
    có FoodInsSeg. Theo lớp: `thit_kho` 100%, `thit_nuong` 94,5%, `tom` 90%,
    `khac` 84,1%, `ca` 81,1%, `bo` 78,9%, `ga` 76,1%, `heo` 63,9%. Heo vẫn
    hay bị nhầm thành bò (44/263) và gà (22/263).
  - Khi chắc từ 0,8 (83% số khung val), đúng 94,4%.
  - File 6,0 MB float16, 7,2 ms mỗi khung trên CPU của Kaggle.
  - Người dùng đồng ý tải 3 file trong Output về (6,0 MB).

### 2026-11-02 · Đưa model phân loại thịt vào app

- **Vì sao:** kiểm tra model Kaggle trên khung của detector thật trước, rồi
  đưa vào app với ngưỡng chọn trên val.
- **Đo trên khung detector** (`eval_meat_classifier.py`, ngưỡng chọn trên
  470 ảnh val, báo trên 459 ảnh test):

  | Cách dùng | Val: tìm ra / sai | Test: tìm ra / sai |
  |---|---|---|
  | Chỉ detector | 59,8% / 170 | 56,2% (437/778) / 183 |
  | Hai model bỏ phiếu (điểm detector^0,5 × classifier) | 61,4% / 148 | 56,8% / 173 |
  | Bỏ phiếu + giữ khung thịt từ 0,20 khi classifier chắc từ 0,60 + bỏ khung classifier chắc 0,80 là không phải thịt (**đang dùng**) | 65,1% / 170 | **59,5% (463/778) / 200** |

  - Trên test: tìm ra thêm 26 món (+3,3 điểm) nhưng báo sai thêm 17 lần;
    trên val thì không sai thêm lần nào. Gộp cả hai (929 ảnh), F1 theo ảnh
    tăng từ 0,643 lên 0,671. Chỉ bỏ phiếu thì sai giảm ở cả hai tập nhưng
    tìm ra gần như không tăng.
  - Vì sao đổi tên được ít: trên 246 khung thịt detector báo ở ảnh test có
    thịt thật bên dưới, classifier một mình gọi đúng 148, detector đúng
    155, bỏ phiếu đúng 161. Classifier học từ đúng dữ liệu của detector (95%
    crop là VietFood67, chỉ 5.879 crop FoodInsSeg), nên trên đĩa cơm
    FoodInsSeg nó không biết hơn detector; hay gọi cá thành gà (20 lần) và
    heo thành bò (17 lần). Phần lợi chính là giữ lại các khung thịt detector
    chấm điểm hơi thấp.
- **Đã làm trong app:**
  - `lib/models/plate_detection.dart`: `decodeDetections` có thể giữ khung
    thịt từ `box_floor` (đánh dấu tạm) và điểm của 7 loại thịt ở mỗi khung;
    NMS tách thành `keepBestBoxes` để dùng lại sau khi đổi tên.
  - `lib/models/meat_classification.dart` (mới): đọc `meat_classes.txt` và
    `MEAT_CARD.md`, cắt khung từ ảnh vào của detector đúng như
    `tf.image.crop_and_resize`, và quy tắc của contract mục 9.3.
  - `lib/services/meat_classifier.dart` (mới): chạy TFLite trên isolate,
    từng khung một.
  - `TfliteFoodDetector.detect` gọi classifier sau khi giải mã. Classifier
    được tối đa 3 giây và phải xong trước giới hạn 8 giây của detector 1
    giây; lỗi hoặc quá giờ thì giữ tên detector đặt, bỏ khung tạm, và không
    gọi lại cho đến khi mở lại app. Log `Meat classifier timing` và dòng
    tên trước → sau.
  - `assets/models/`: `meat_classifier.tflite`, `meat_classes.txt`,
    `MEAT_CARD.md` (ngưỡng ở trên).
  - Contract mục 9.2, 9.3 cập nhật theo code; `CLAUDE.md`,
    `assets/models/README.md`.
- **Đã kiểm tra:**
  - `test/meat_classification_test.dart` (12 test): đọc card, cắt khung
    khớp số của TensorFlow ở cả hai thứ tự kênh, bỏ phiếu, giữ/bỏ khung
    tạm, bỏ khung không phải thịt, đổi tên khi không bỏ phiếu, gộp khung
    trùng sau khi đổi tên, giải mã có floor.
  - `flutter analyze` sạch, `flutter test` đạt 262/262.
  - Card trong `assets/models` cho đúng số ở bảng (59,5%, sai 200).
  - Agent `model-contract-reviewer` rà app với contract và script đánh
    giá: khớp. Đã sửa các chỗ lệch nhỏ trong câu chữ contract.
- **Rủi ro:** app thu ảnh về 512 px bằng nội suy không làm mịn, còn lúc
  train và đo dùng PIL có làm mịn. Với ảnh chụp 4000 px, số đo trên máy tính
  có thể khác trên điện thoại, cho cả detector lẫn classifier.
- **Đo trên điện thoại** (build 143, Xiaomi 8 nhân; người dùng quét 3 ảnh,
  log qua adb): detector chuẩn bị ảnh 95–190 ms, chạy model 149–177 ms.
  Ảnh có thịt (cơm, dưa leo cà chua, thịt nướng): classifier chạy 1 khung
  trong **31 ms**, kể cả lần đầu mở model, và giữ tên `thit_nuong`. Hai ảnh
  kia không có khung thịt nên classifier không chạy. Cả lần quét vẫn dưới
  0,5 giây, rất xa giới hạn 8 giây. Mới đo một khung; đĩa nhiều miếng
  thịt chưa đo.
- **Build 143:** chép `android/key.properties` từ thư mục chính sang worktree
  (không mở file, người dùng đồng ý), build arm64 release, chữ ký SHA-256
  `e3b83ac4…` khớp, rồi xoá file đó khỏi worktree. APK 49 MB
  (`MacroRunner-efficientnetb3-meat-arm64.apk`), đã cài lên điện thoại.

### 2026-11-05 · Đưa classifier thịt và chế độ Gemini vào app

- **Vì sao:** hai phần này nằm ở hai nhánh riêng, mỗi nhánh một bản build
  thử, nên bản cài sau đè mất phần của bản trước: build 161 có Gemini nhưng
  không có classifier thịt. Người dùng quyết định đưa cả hai vào app.
- **Đã làm:** gộp `claude/gemini-compare-89d8c2` và
  `claude/meat-crop-classifier-a296a9` vào `feature/contract-1.5`.
  - Hợp đồng lên 1.9: mục 9 là classifier thịt (1.8), mục 10 là Gemini
    (1.9). Nhánh Gemini đã chừa sẵn số 1.8 và mục 9 cho classifier, nên chỉ
    cần ghép, không đổi quy định nào.
  - Conflict chỉ có ở `docs/MODEL_CONTRACT.md` và nhật ký. Hai phần code
    không sửa chung file nào.
  - Detector v18 không gộp, vì không hơn v17 (55,8% so với 56,4%).
  - Gemini vẫn chỉ chạy trong bản build có key. Bản không có key không có
    chế độ này và không gọi mạng; key không nằm trong repo.
- **Số đo của classifier khi báo cáo:** trên 459 ảnh test, số món tìm ra
  tăng từ 56,2% lên 59,5%, nhưng báo sai cũng tăng từ 183 lên 200 lần. Đây
  là số đo riêng từng phần, chưa đo lại sau khi gộp.
- **Kiểm tra:** `flutter gen-l10n` không đổi file, `flutter analyze` không
  báo lỗi, `check_vn_food.py` OK, `flutter test` qua hết 286 test.

### 2026-11-05 · Cập nhật tài liệu thay đổi và thêm bản tóm gọn để báo cáo

- **Vì sao:** từ ngày 02/11 đã có thêm thay đổi, và người dùng cần một bản
  ngắn để đọc khi báo cáo hôm nay.
- **Đã làm:**
  - `docs/THAY_DOI_TU_NLCSN.md` và bản Word: mốc so sánh chuyển sang `main`
    `37dfa61` (đã gộp PR #15), 251 test. Thêm phần sửa ngôn ngữ thông báo,
    bản release mới, và phần Gemini tự thử lại rồi chuyển model khi quá tải
    (nhánh riêng, 274 test, build dev test 161).
  - Thêm mục "Tóm gọn để đọc khi báo cáo" ở đầu tài liệu. Mục tồn đọng bỏ
    việc gộp 2 commit, thêm 3 việc: đo Flash 3.8, đổi tên file APK trên
    release, ảnh của cơm gà, phở gà, cháo.
- **Kiểm tra:** PR, CI và release đọc bằng `gh`. Đọc `results.json` của model
  1.5: `com_ga`, `pho_ga`, `chao` không có trong tập test. File Word qua bước
  kiểm tra XML, mở bằng Word và xuất PDF để xem lại. Chỉ sửa tài liệu nên
  không chạy `flutter test`.

### 2026-11-13 · Đổi model Gemini thứ hai từ Flash 3.8 sang Gemini 4 Hydrogen

- **Vì sao:** Gemini 4 Hydrogen vừa ra, người dùng muốn dùng nó thay cho
  Flash 3.8 trong Cài đặt.
- **Kiểm tra trước khi đổi (13/11):**
  - Danh sách model của key có `gemini-4-hydrogen`.
  - Gửi đúng request của app (Interactions API, schema JSON) kèm ảnh test
    `00004402.jpg`. Với `thinking_level: low`, model trả 200 sau 3,8 giây và
    nhận ra cơm (`com`) và gà (`ga`). Không đặt mức suy nghĩ thì cũng ra cơm
    và gà nhưng mất 59,4 giây, nên app giữ mức `low`.
  - Chưa tìm thấy trang chính thức của Google ghi giá và giới hạn gói miễn
    phí của model này.
- **Đã làm:**
  - `OnlineModel.flash` thành `OnlineModel.hydrogen` (`gemini-4-hydrogen`),
    vẫn chờ một lần tối đa 20 giây, tổng 30 giây, rồi chuyển sang Lite khi
    quá tải.
  - Ai đã chọn Flash 3.8 thì app tự chuyển sang Hydrogen, không quay về
    Lite.
  - Chữ trên app ghi "Hydrogen 4", ghi chú là chưa đo và chưa rõ giới hạn
    mỗi ngày.
  - Hợp đồng lên 1.10 (mục 10), cập nhật `docs/CHE_DO_ONLINE.md` và ví dụ
    trong `tool/eval/gemini_compare.py`.
- **Đã kiểm tra:** `flutter gen-l10n`, `flutter analyze` không báo lỗi,
  `check_vn_food.py` OK, `flutter test` qua hết 287 test. Có thêm test cho
  việc lựa chọn Flash 3.8 đã lưu thành Hydrogen. `dart format` sắp lại vài
  dòng dài trong `online_recognizer.dart` và hai file test.
- **Chưa làm:** chưa đo độ chính xác của Hydrogen trên 459 ảnh.

### 2026-11-30 · Gộp nhánh bảo trì vào nhánh NLCN để có Hydrogen 4 và model Claude

**Vì sao:** người dùng có khoá Claude API, muốn chọn được model Claude và
dùng lại Gemini 4 Hydrogen. Phần này thuộc môn Bảo trì nên được làm thành
CR-A5 trên nhánh `baotri/project2`. CR-A5 dựa trên các CR trước của nhánh đó:
dán khoá trong Cài đặt (A1), danh sách model trong `online_classes.json`
(A2), tạm ngừng khi hết lượt (C2), chặn lộ khoá (V1), tách màn kết quả quét
(V3) và nâng thư viện (A4). Vì vậy không lấy riêng được vài commit, mà phải
gộp cả nhánh (36 commit tính từ `baotri-goc`) vào `feature/contract-1.5`.

**Đã làm:**
- Gộp `baotri/project2` (tới commit `b7f22d3`) vào `feature/contract-1.5`.
- 10 file xung đột đều do commit `2f7dfe9` (đổi sang Hydrogen theo cách cũ,
  bằng enum). CR-A5 đã làm lại việc này theo cách mới, nên lấy bản của nhánh
  bảo trì cho cả 10 file.
- `docs/MODEL_CONTRACT.md` lên 1.10: model Gemini thứ hai là
  `gemini-4-hydrogen`, thêm `claude-haiku-5-5`, `claude-sonnet-5-5`,
  `claude-opus-5-5` với khoá riêng. Nhánh bảo trì đã sửa mục 10 nhưng giữ số
  1.9.
- Từ nay bản dev test của nhánh NLCN cũng build bằng
  `--dart-define=ONLINE_MODE=true`, khoá dán trong Cài đặt, không đóng khoá
  vào APK.
- Nhánh bảo trì giữ nguyên để nộp môn Bảo trì; nhật ký của nó ở
  `docs/bao_tri/NHAT_KY_BAO_TRI.md`.

**Kiểm tra:** `flutter gen-l10n` không đổi file nào, `flutter analyze` không
lỗi, `dart format` không đổi file nào, `flutter test` qua hết,
`python tool/check_vn_food.py` OK, `python tool/check_secrets.py repo` không
thấy khoá. Hydrogen và ba model Claude chưa được đo trên 459 ảnh test (tốn
tiền API, chờ người dùng duyệt).

Bản build 166 (dev test, `ONLINE_MODE=true`, versionCode 2166) đã cài đè lên
điện thoại test: chữ ký khớp chứng chỉ release, `check_secrets.py apk` không
thấy khoá, app mở không crash.

### 2026-12-07 · Cập nhật tài liệu thay đổi, README và danh sách tồn đọng để chốt đề tài

- **Vì sao:** người dùng chốt đề tài. Tài liệu thay đổi còn ghi classifier
  thịt và Gemini "chưa vào app", contract cũ và 251 test; README còn tên
  OptiFit, bản 1.2 và câu "chưa có model nhận diện"; danh sách tồn đọng ở
  mục 3 có 12/14 mục chưa tick dù phần lớn đã xong.
- **Đã làm:**
  - `docs/THAY_DOI_TU_NLCSN.md` và bản Word: mốc "sau" chuyển sang
    `feature/contract-1.5` `9db7d8b` (07/12). Thêm mục 2.4 (model phân loại
    thịt), 2.5 (chế độ online: 2 model Gemini, 3 model Claude, khóa dán
    trong Cài đặt), các CR của môn Bảo trì (nhắc đúng giờ, 123 bài tập,
    biểu đồ tiến bộ, ngưỡng dưa leo, cà chua 0,32, CI kiểm tra định dạng và
    khóa API), 330 test. Sửa câu "bản release không có quyền INTERNET": từ
    05/11 manifest có quyền này, nhưng bản không bật `ONLINE_MODE` không gọi
    mạng. Ghi rõ `main` và release `latest` còn ở `1b70f48` (05/11), thiếu
    39 commit.
  - `README.md` viết lại theo app hiện tại: tên MacroRunner, 3 model, chế
    độ online, các bước CI, cấu trúc thư mục, hạn chế.
  - Mục 3 dưới đây: tick các việc đã xong, ghi việc nào làm khác kế hoạch,
    thêm các việc còn lại.
- **Kiểm tra:** `flutter analyze` không báo lỗi, `flutter test` qua 330
  test, `check_vn_food.py` OK (chạy trước khi sửa; lần này chỉ sửa tài
  liệu). Số liệu đối chiếu với nhật ký này, nhật ký bảo trì, các model card
  và `gh release view latest`. File Word qua bước kiểm tra XML, mở bằng Word
  và xuất PDF (17 trang) để xem lại.

### 2026-12-12 · Bản web trên Vercel, quét món bằng AI qua relay có mã mời

**Vì sao:** người dùng muốn bạn bè và người thân dùng app mà không cần cài
APK, nhất là người dùng iPhone. Host miễn phí trên Vercel, dùng khoá của
nhóm nhưng không để lộ khoá.

**Đã làm (nhánh `feature/web-vercel`):**
- App build được cho web. `tflite_flutter` cần `dart:ffi` nên web không có:
  - tách phần không phụ thuộc TFLite ra `model_paths.dart` và
    `food_detector_base.dart`;
  - `on_device_models.dart` chọn bằng conditional import: Android nạp 3
    model như cũ, web không có model nào;
  - chỗ nào dùng `File` thì chặn bằng `kIsWeb`; ảnh trên web là blob URL,
    đọc bằng `XFile` và hiển thị bằng `Image.network`.
- Database trên web: `sqflite_common_ffi_web`, SQLite WebAssembly lưu trong
  IndexedDB. Lúc đầu dùng bản chạy trong shared worker thì worker không tải
  được `sqlite3.wasm` trên trình duyệt thử, nên chuyển sang
  `databaseFactoryFfiWebNoWebWorker` (chạy ngay trên trang).
- Trên web bỏ nhắc ăn, nhắc uống nước, widget và thu ảnh để train: trình duyệt
  không hiện được thông báo đã hẹn khi trang đóng, và web không có file của
  app.
- Relay `api/scan.js` (logic ở `web_relay/relay.js`):
  - kiểm tra mã mời (`INVITE_CODES`, so khớp thời gian hằng);
  - giới hạn số lần quét mỗi mã mỗi ngày bằng Upstash Redis nếu có;
  - chỉ cho model trong `ALLOWED_MODELS` (mặc định Gemini Lite 3.5 và Claude
    Haiku 5.5) và ảnh JPEG tối đa 3 MB;
  - tự dựng prompt và schema từ `online_classes.json` giống app;
  - Gemini gọi bằng HTTP như app, Claude gọi bằng SDK chính thức
    `@anthropic-ai/sdk` 1.14.0 (gửi `anthropic-version: 2026-10-21`);
  - chỉ trả lớp, tên và số gam; hết lượt trả 429 theo dạng của Google nên
    app tạm dừng tới nửa đêm giờ Thái Bình Dương như CR-C2.
- `OnlineRecognizer` có chế độ relay: trên web gửi ảnh tới `/api/scan` kèm
  mã mời, không cần khoá. Cài đặt có ô mã mời thay cho ô khoá; hộp thoại đồng
  ý nói rõ ảnh đi qua máy chủ của nhóm. Thêm 18 chuỗi vi/en cho bản web.
- `vercel.json` và `tool/web/vercel_build.sh`: Vercel tải Flutter 3.44.4,
  build web, bỏ 36 MB file `.tflite` khỏi site (còn 46 MB, phần lớn là
  CanvasKit). Manifest PWA đổi tên MacroRunner để "Thêm vào màn hình chính".
- CI thêm bước `flutter build web` và job `Web relay test` (`npm test`).
- Hướng dẫn deploy cho người dùng: `docs/WEB_VERCEL.md`.

**Kiểm tra:**
- `flutter analyze` sạch, `dart format` không đổi gì, `flutter test` qua hết
  (336, thêm 6 test chế độ relay trong `test/online_relay_test.dart`).
- `npm test`: 16 test của relay qua, trong đó có test so prompt và schema
  với `test/fixtures/gemini_request.json`.
- `check_vn_food.py` OK, `check_secrets.py repo` không thấy khoá.
- `flutter build web --release` thành công; APK Android vẫn build được.
- Chạy thử trên máy bằng `web_relay/dev_server.js` và trình duyệt: app mở
  được, database chạy, Cài đặt lưu được mã mời, chỉ hiện 2 model, hộp thoại
  đồng ý đúng nội dung bản web, màn Quét chuyển sang chọn ảnh hoặc ghi tay
  khi không có camera. Mã mời sai bị trả 401.
- Gửi một ảnh thật qua relay: request tới được Google nhưng Google trả 402
  "prepayment credits are depleted", tức project Gemini của khoá trên máy
  người A đang hết tín dụng trả trước. Chưa thấy được kết quả nhận diện thật
  qua web; Claude chưa gọi thật vì tốn tiền.
- Chưa deploy lên Vercel: cần người dùng tạo tài khoản và dán khoá.

### 2026-12-14 · Tổng hợp kết quả train của detector và model phân loại thịt
- **Vì sao:** người làm báo cáo không tìm thấy kết quả train detector và
  model phân loại thịt trên GitHub. `docs/ket_qua_model` chỉ có 6 lần train
  model nhận diện món. Số liệu của 5 lần train detector và 1 lần train model
  thịt nằm rải rác trong nhật ký và trong các bản cũ của
  `DETECTOR_CARD.md`.
- **Đã làm:**
  - `docs/ket_qua_model/detector/`: mỗi lần train một thư mục.
    - Bốn lần đã vào app (YOLO11n 640, fine-tune FoodInsSeg, YOLO11s 512,
      v17) có `DETECTOR_CARD.md` lấy nguyên từ lịch sử git, đúng như lúc
      đưa vào app.
    - Lần v18 không vào app nên chỉ có `README.md` tóm tắt từ nhật ký.
    - `README.md` chung có bảng so sánh, mAP50 theo từng lớp, và ghi rõ
      lần nào so được với lần nào. Chỉ số trên 459 ảnh cơm phần mới so
      được mọi lần: số món tìm ra tăng từ 28% lên 56%.
  - `docs/ket_qua_model/meat_classifier/`: card của lần train duy nhất và
    bảng lợi ích khi chạy cùng detector (56,2% lên 59,5% trên 459 ảnh
    test).
  - `docs/ket_qua_model/README.md` có bảng tổng đầu trang: 12 lần train,
    3 model, bản nào app đang dùng.
  - Link Drive trong card của lần fine-tune được thay bằng mô tả, không
    giữ link chia sẻ.
- **Kiểm tra:** mọi số trong bảng đều lấy từ card trong git (commit
  `79e987e`, `450b4a5`, `52b7323`, `d3370a3`), `MEAT_CARD.md` và các mục
  nhật ký từ 24/10 tới 05/11. Không đổi code app.

### 2026-12-14 · Thêm lần train EfficientNetB1 của người B và gom kết quả lên Drive chung
- **Đính chính (16/12):** số lần train và phần so B1 với B3 trong mục này
  sai; số đúng ở mục ngày 2026-12-16.
- **Vì sao:** người B muốn kết quả train của cả nhóm nằm chung trong thư mục
  Drive `Ket_qua_cac_mo_hinh` của mình, mỗi lần một thư mục. Khi đối chiếu
  thì thấy lần EfficientNetB1 (người B train ngày 26/10) chưa có trong
  `docs/ket_qua_model`, nên bảng ghi thiếu một lần.
- **Đã làm:**
  - `docs/ket_qua_model/1.4_full_efficientnetb1`: `results.json`,
    `MODEL_CARD.md` và hai log train, đọc từ thư mục của người B.
  - `README.md`:
    - lên 13 lần train, thêm cột "Ai train": người A 9 lần, người B 4 lần;
    - thêm dòng B1 vào bảng so sánh;
    - thêm mục so B1 với B3 1.4. Đây là cặp duy nhất cùng contract, cùng
      cách train `full` và cùng cách chia ảnh. B3 hơn 3,0 điểm % val top-1
      (86,7% so với 83,7%), nhưng file int8 nặng hơn (11,9 so với 7,5 MB),
      chậm khoảng 2,7 lần trên CPU và train lâu khoảng 6 lần.
  - Drive chung: thêm 9 thư mục cho 9 lần train của người A.
    - Chép trên Drive 4 lần đã có ở tài khoản `giangthegamer69`
      (MobileNetV3, B3 1.4, YOLO11n, YOLO11n fine-tune).
    - Up từ máy các file nhỏ của 5 lần còn lại (YOLO11s, v17, v18, model
      thịt, B3 1.5).
    - 10 file trên 7 MB (`.pt`, `.tflite`, `.onnx`) connector không up được,
      người dùng kéo thả tay.
    - B3 1.5 thiếu `checkpoint.keras` và `splits.csv`, vì chúng nằm ở một
      tài khoản Drive khác.
- **Kiểm tra:**
  - `compare_results.py` chạy trên B3 1.4 và B1 cho đúng bảng trong README,
    và chọn B3.
  - `splits.csv` của B1 và B3 1.4 trên Drive nặng đúng bằng nhau
    (11.635.754 byte).
  - Đếm lại trên Drive: 17 thư mục, gồm 13 lần train thật và 4 lần
    `_quick`.

### 2026-12-16 · Sửa số lần train từ 13 thành 16, thêm ba lần contract 1.4 của người B
- **Vì sao:** khi rà báo cáo niên luận thì thấy báo cáo ghi người B train
  bốn backbone ở contract 1.4, còn `docs/ket_qua_model` chỉ có B1. Mục ngày
  14/12 đếm sai: ba thư mục `efficientnetb0_finetune`,
  `efficientnetv2b0_finetune` và `mobilenetv3_finetune` trên Drive bị nhầm là
  các lần contract 1.3 đã có trong repo, trong khi `results.json` của chúng
  ghi contract 1.4, cách train `full`.
- **Đã làm:**
  - Thêm `1.4_full_efficientnetb0`, `1.4_full_efficientnetv2b0` và
    `1.4_full_mobilenetv3_nguoiB`, mỗi thư mục bốn file tải nguyên bản từ
    Drive của người B.
  - `docs/ket_qua_model/README.md`:
    - tổng là **16 lần**: người A 9, người B 7. Model nhận diện món có 10
      lần;
    - bỏ câu "B1 và B3 là cặp duy nhất so công bằng". Cả năm backbone
      contract 1.4 đều so được với nhau; B3 đứng đầu, hơn V2-B0 đứng thứ hai
      2,6 điểm % val top-1;
    - bỏ câu "B3 train lâu khoảng 6 lần B1": log B1 chỉ còn epoch 20–29, nên
      106 phút nhiều khả năng chỉ là phiên cuối;
    - ghi rõ Drive chung có 13 trong 16 lần, thiếu ba lần 1.3 của người B.
- **Kiểm tra:** `compare_results.py` trên năm thư mục `1.4_full_*` ra đúng
  các số trong README và trong bảng so backbone của báo cáo, và chọn B3.
  `splits.csv` của năm lần trên Drive nặng đúng bằng nhau; chưa tự tính lại
  SHA-256 vì file quá 10 MB, không tải được qua connector.

### 2026-12-22 · Deploy bản web lên Vercel tại macrorunner.vercel.app
- **Vì sao:** báo cáo niên luận đã xong, `main` không cần giữ nguyên nữa nên
  đưa bản web lên cho bạn bè dùng.
- **Đã làm:**
  - Gộp `main` (3 PR tài liệu của đợt báo cáo) vào `feature/web-vercel`. Chỉ
    xung đột ở nhật ký, giữ mục của cả hai bên.
  - Tạo project Vercel `macrorunner` (gói Hobby), nối repo, đặt nhánh
    Production là `feature/web-vercel` vì PR chưa merge, tên miền
    `macrorunner.vercel.app`.
  - `docs/WEB_VERCEL.md`: ghi thêm hai chỗ Vercel khác với dự tính. Nó nhận
    nhầm repo là FastAPI vì thư mục `backend/`, và trang Import chỉ deploy
    được nhánh `main`.
- **Kiểm tra:**
  - CI của PR xanh cả 4 mục sau khi gộp.
  - Build trên Vercel xong sau 2 phút 13 giây, gồm cả bước tải Flutter.
  - Trang mở được không cần đăng nhập. File `.tflite` và mã nguồn relay
    không có trên site (404).
  - Cộng một ly nước rồi tải lại trang: số liệu còn, tức database ghi được
    vào IndexedDB trên site thật.
  - `/api/scan` chạy, và từ chối mọi request khi chưa đặt `INVITE_CODES`.
  - Chưa quét thử ảnh thật: còn chờ người dùng dán khoá và đặt mã mời.

### 2026-12-22 · Bản web chỉ dùng Claude Haiku 5.5
- **Vì sao:** người dùng chọn khoá Claude cho bản web, vì project Gemini của
  khoá cũ hết tín dụng trả trước (402). Relay không có khoá Gemini mà app
  vẫn mặc định Gemini Lite thì lần quét nào cũng lỗi.
- **Đã làm:**
  - `relayModels` (app) và `defaultAllowedModels` (relay) chỉ còn `haiku`.
    Ai đã lưu Gemini Lite trong trình duyệt thì tự chuyển sang Haiku.
  - Hộp thông tin và lời xin đồng ý gửi ảnh của bản web chỉ nói tới Claude
    của Anthropic, bỏ câu về gói miễn phí của Google.
  - Cài đặt ẩn mục chọn model khi chỉ có một model.
  - Sửa lỗi thấy khi vẽ màn Cài đặt: trước khi nạp xong cài đặt, bản web
    vẫn coi model là Gemini Lite nên hiện "Đã đo: nhận ra 76,5% món" cho
    Haiku. Model ban đầu giờ lấy từ danh sách được chọn, có test giữ.
  - Relay vẫn giữ đường gọi Gemini; `docs/WEB_VERCEL.md` ghi cách bật lại.
  - Bản Android không đổi.
- **Kiểm tra:** `flutter analyze` sạch, `flutter test` qua 336 test,
  `npm test` qua 17 test (thêm 1: mặc định từ chối model khác Haiku). Agent
  rà giao diện không thấy chữ nào còn nhắc Gemini ở bản web. Haiku chưa được
  đo độ chính xác trên bộ ảnh thử.

### 2026-12-22 · Quét ảnh thật chạy được trên bản web
- **Vì sao:** hai mục trên còn thiếu bước cuối là một lần quét thật từ đầu
  đến cuối.
- **Đã làm:** người dùng đặt `ANTHROPIC_API_KEY` và `INVITE_CODES` (loại
  Secret, chỉ Production) rồi Redeploy. Xoá project Vercel `nlcn` tạo nhầm:
  nó build `backend/` theo kiểu FastAPI và lỗi ở mỗi lần push.
- **Kiểm tra:** mã mời sai bị trả 401. Người dùng nhập mã đúng và quét một
  ảnh món ăn trên `macrorunner.vercel.app`, có kết quả từ Claude Haiku 5.5.
- **Còn lại:** chưa nối Upstash nên chưa giới hạn số lần quét mỗi ngày; chưa
  đo độ chính xác của Haiku.

### 2026-12-22 · Bắt đầu làm lại bản web bằng React: port thuật toán sang TypeScript
- **Vì sao:** người dùng chọn viết lại hoàn toàn bản web để giao diện đẹp
  hơn hẳn bản Flutter. App Android giữ nguyên, nên hai bên phải tính ra cùng
  một kết quả.
- **Đã làm:**
  - Thư mục mới `webapp/` trên nhánh `feature/web-react`. `lib/` không đổi.
  - `webapp/src/engine/`: mục tiêu calo và macro, TDEE đo từ nhật ký, chuỗi
    ngày, tổng kết tuần, thực đơn món Việt (Branch & Bound), buổi tập và
    Progressive Overload. Bộ sinh số ngẫu nhiên có seed của Dart cũng được
    port, nên cùng seed ra cùng thực đơn.
  - Không port bộ gợi ý theo nguyên liệu cũ (`generateMealPlan`): app luôn
    gửi bảng món Việt nên không dùng tới nó.
  - `tool/web/engine_parity.dart` chạy thuật toán Dart trên 889 ca và ghi
    kết quả ra `webapp/test/fixtures/engine-parity.json`. Đổi thuật toán hay
    CSV thì chạy lại lệnh này.
- **Kiểm tra:** `webapp/test/engine-parity.test.ts` so chính xác từng số với
  889 ca đó (120 thực đơn, 72 buổi tập, 336 lần gợi ý tăng tạ), 8 test đều
  qua. `tsc` và `dart analyze` sạch.
- **Còn lại:** giao diện đang ở bước thi 3 hướng thiết kế, chờ người dùng
  chọn.

### 2026-12-22 · Bản web React: tầng dữ liệu và chuyển dữ liệu từ bản Flutter
- **Vì sao:** bản React sẽ thay bản Flutter ở cùng địa chỉ. Người đang dùng
  không được mất nhật ký, và file sao lưu phải mở được ở cả web lẫn Android.
- **Đã làm:**
  - `docs/web_react/SPEC.md`: đặc tả bản web hiện tại, 95 tính năng để đối
    chiếu khi viết lại.
  - `webapp/src/data/`: 8 bảng cùng tên cột với SQLite của Android, lưu trong
    IndexedDB, mỗi thay đổi là một giao dịch. Restore tự kiểm tên cột, kiểu,
    giá trị thiếu và khoá trùng, như SQLite làm trên Android.
  - `flutterImport.ts`: lần mở đầu tiên, đọc file SQLite mà bản Flutter để
    trong IndexedDB (`sqflite_databases`) rồi chép sang. Chỉ đọc, không sửa
    dữ liệu cũ; không ghi đè khi bản mới đã có dữ liệu.
  - Cài đặt (ngôn ngữ, mã mời, đồng ý gửi ảnh) đọc cùng khoá localStorage nên
    không phải nhập lại.
- **Kiểm tra:** 35 test đều qua, `tsc` sạch. Chạy bản Flutter thật trong
  Chrome, ghi 750 ml nước, rồi cho bản mới đọc ở cùng địa chỉ: chuyển đủ.
- **Còn lại:** chỉ chuyển tự động được khi cùng địa chỉ web. Ở địa chỉ khác
  thì dùng Sao lưu và Khôi phục. Chưa thử trên Safari iPhone.

### 2026-12-22 · Quét được mọi món: 3.066 món có nguồn và để AI tự gọi tên
- **Vì sao:** quét ly cacao không ra gì, còn súp thì ra canh chua. Nguyên nhân
  là AI bị bắt chọn trong danh sách ngắn các lớp của detector, món lạ thì mất
  hoặc bị ép thành món gần giống.
- **Đã làm:**
  - `assets/data/foods/`: 2.639 món từ USDA (phạm vi công cộng) và 427 món Việt,
    món thường gặp tính từ công thức, ghi rõ là ước lượng (`basis=recipe`).
  - Quét v2 (`web_relay/scan_v2.js`): AI tự gọi tên món và ước lượng lượng; món
    nào chưa chắc thì hỏi lại AI kèm tối đa 8 món gần nhất. AI không cho số
    dinh dưỡng. Bản quét cũ (v1) vẫn chạy như trước.
  - `webapp/src/food/`: bộ so khớp tên, ba mức chắc, cần xác nhận, không có.
  - Khi rà lại: "súp gà nấm" bị ghi là tên khác của súp bắp gà nên máy báo chắc
    mà sai. Đã quét toàn bộ tên khác, chuyển 33 tên kiểu này sang cột gợi ý, và
    sửa 5 thức uống pha từ bột bị xếp vào nhóm nước chấm.
- **Kiểm tra:** 28 test relay (Node 22 và 24), 53 test web, `check.py` và
  `check_vn_food.py` không lỗi. Bộ 142 câu để riêng: đúng ngay món đầu 92,5%,
  trong 3 món đầu 95,5%, không câu nào sai mà báo chắc.
- **Chưa kiểm tra:** ảnh thật và API thật (tốn tiền, chờ đồng ý). Các con số
  trên chỉ đo bộ so khớp, câu thử do AI viết. Tên Việt của món USDA do AI dịch.

### 2026-12-22 · Chốt hướng thiết kế và dựng khung app web mới

- **Vì sao:** sau khi bấm thử các bản demo, người dùng chọn ghép "Hẻm Sài Gòn"
  với "Giải phẫu món ăn", và nói rõ app web chủ yếu dùng trên điện thoại. Cần
  một khung chung trước khi chia nhiều agent viết từng màn, để không ai phải
  sửa file của người khác.
- **Đã làm:** dựng khung trong `webapp/` bằng React 19 và Vite 8.
  - Điều hướng tự viết (`src/app/nav.ts`): mỗi trang một địa chỉ; bảng hoặc hộp
    thoại đang mở là một mục trong lịch sử, nên nút Back của điện thoại đóng
    bảng thay vì thoát trang. Màn đã mở được giữ nguyên trạng thái.
  - Bốn bộ màu (có một bộ nền sáng để đọc ngoài nắng), hai ngôn ngữ, tuỳ chọn
    mức chuyển động riêng cho app.
  - Nút, ô nhập, bảng trượt, hộp thoại, thông báo, biểu đồ dùng chung.
  - Service worker lưu app để mở được khi mất mạng; cảnh 3D mở đầu không nằm
    trong phần tải trước. File `flutter_service_worker.js` mới chỉ để gỡ bản
    đăng ký của app Flutter cũ.
  - Quy ước thiết kế và cách chia việc ở `docs/web_react/BUILD.md`.
- **Bài học từ demo:** khi Windows tắt "Hiệu ứng hoạt ảnh", trình duyệt bỏ cuộn
  mượt nên mỗi nấc lăn chuột nhảy 100 px. Cảnh gắn thẳng vào vị trí cuộn sẽ
  giật, nên cảnh phải trượt dần theo vị trí cuộn kể cả khi giảm chuyển động.
- **Kiểm tra:** `tsc` sạch; 58 test đạt, gồm 1.266 số so từng ký tự với cách
  app Android in số (`tool/web/engine_parity.dart` có thêm phần `formats`).
  Chạy bản build trong Chrome khổ 360 px: vào app, đổi tab, Back về Hôm nay,
  Back đóng bảng, chuyển từ bảng sang hộp thoại, ngắt mạng rồi mở lại đều đúng.
  Chưa thử trên điện thoại thật. Các màn mới là khung trống; Vercel và CI chưa
  chuyển sang bản mới.

### 2026-12-22 · App web mới: màn Hôm nay, Tập luyện và Ăn uống

- **Vì sao:** đây là các màn dùng hằng ngày, cần xong trước để thử trên điện
  thoại.
- **Đã làm:**
  - Hôm nay: khối lát cắt 3D dựng từ nhật ký thật, mỗi thành phần một lát, dày
    theo kcal, khung phía trên là mục tiêu. Máy không có WebGL thì dùng bản
    CSS. Kèm nước, 7 ngày qua, cân nặng, buổi tập.
  - Tập luyện: tạo buổi, ghi từng hiệp, thanh đòn vẽ đúng bánh tạ cần lắp, đồng
    hồ nghỉ tính theo giờ thật nên rời màn hay tải lại trang vẫn đúng.
  - Ăn uống: nhật ký theo ngày, tìm món có dấu hoặc không dấu trong 3.171 mục,
    nhập theo ly, chén hoặc gam, tự nhập, thực đơn ghép trong web worker.
  - Phần chung: thêm hình riêng cho đồ uống (cacao từng mang hình hạt cơm), bù
    `Map.groupBy` cho Safari 16.4 đến 17.3, bảng trượt tự nhấc lên khi bàn phím
    iPhone mở.
- **Khác bản cũ có chủ ý:** 160 món tiếng Anh cũ được thay bằng danh sách mới;
  chưa có vuốt ngang để đổi tab; Hôm nay không có kéo để tải lại vì dữ liệu tự
  cập nhật.
- **Kiểm tra:** `tsc` sạch, 129 test đạt. Xem ảnh chụp trong Chrome ở 360, 390
  và 1440 px (không phải mọi màn ở mọi bộ màu), không tràn ngang, không lỗi.
  Tìm món khi giảm CPU 4 lần: gõ đến khi hiện chữ trung vị 21 ms (đo bản build),
  riêng phần tìm trung vị 14 đến 21 ms. Chưa thử trên điện thoại thật, Safari,
  Firefox và trình đọc màn hình.

### 2026-12-22 · App web mới: màn Quét, Cài đặt, Hồ sơ và trang mở đầu

- **Vì sao:** còn bốn màn này thì bản React mới thay được hẳn bản Flutter
  trên web.
- **Đã làm:**
  - Quét: khung ngắm toàn màn, đọc được ảnh chụp dọc từ điện thoại, nhận diện
    qua `/api/scan`. Mỗi món là một đĩa sửa được: đổi món, đổi lượng, bỏ thành
    phần, rồi ghi vào nhật ký và hoàn tác được. Claude chỉ cho tên và lượng; số
    dinh dưỡng lấy từ bảng dữ liệu có nguồn.
  - Cài đặt: ngôn ngữ, bộ màu, chuyển động, mã mời (kiểm tra mã không tốn lượt
    quét), sao lưu và khôi phục file của app Android, xoá dữ liệu.
  - Hồ sơ: số đo, mục tiêu, mức vận động, cân nặng theo ngày.
  - Trang mở đầu: tô phở 3D từ bản quét thật, cuộn để tách từng lớp. Chỉ hiện
    lần đầu, tải riêng nên không làm chậm các lần mở sau.
  - Món đã ghi trong nhật ký sửa lại được, không phải xoá rồi ghi lại.
- **Safari vẽ kim loại thành màu đen:** ánh sáng môi trường dùng số thực 32 bit
  mà iPhone không lọc mượt được. Chuyển sang 16 bit thì giống Chrome.
- **Kiểm tra:** Chrome ở 360 và 1440 px, WebKit (nhân của Safari) ở 375 px,
  không tràn ngang, không lỗi trong console. Quét chạy bằng câu trả lời giả,
  chưa gọi Claude thật.

### 2026-12-22 · Vercel và CI chuyển sang bản React

- **Đã làm:** `vercel.json` build thư mục `webapp/` (không còn tải Flutter),
  thêm chính sách bảo mật nội dung (CSP). CI có job riêng cho web và báo lỗi khi
  thuật toán Dart đổi mà bộ số đối chiếu chưa sinh lại. `web_relay/dev_server.js`
  chạy bản build với đúng header và đường dẫn trong `vercel.json`.
- **Kiểm tra:** bản build chạy trên máy với CSP thật. Chưa build trên Vercel
  thật, vì chưa push.

### 2026-12-22 · Rà lỗi app web mới và sửa

- **Vì sao:** app viết nhanh bằng nhiều agent, nên cho ba người rà độc lập: phần
  dữ liệu, phần quét và server, và dùng thử như người cầm điện thoại.
- **Lỗi nặng đã sửa:**
  - Chuyển dữ liệu từ bản Flutter lỗi một lần rồi người dùng ghi món mới thì dữ
    liệu cũ bị bỏ luôn. Giờ lần sau app gộp hai bên, bên mới được giữ khi trùng.
  - Điện thoại cắt kết nối cơ sở dữ liệu của trang bị cho ngủ, sau đó mọi lần
    ghi đều hỏng tới khi tải lại. Giờ app tự mở lại kết nối.
  - Giới hạn số lần quét mỗi ngày có thể không chạy: server đọc biến
    `UPSTASH_REDIS_REST_*`, còn tài liệu Upstash ghi Vercel đặt tên
    `KV_REST_API_*`. Server nhận cả hai và ghi log khi thiếu. Đặt
    `DAILY_LIMIT=0` trước đây thành 30, giờ là ngừng quét.
  - Rời màn Quét khi ảnh lớn đang được đọc thì ảnh vẫn được gửi và tốn một lượt.
  - Một file tải hỏng làm cả trang tải lại, mất kết quả quét đã trả tiền.
- **Lỗi khác đã sửa:** gõ "1.200" bị hiểu là 1,2; bấm đúp một ly nước tính hai
  ly; hoàn tác thực đơn rồi không ghi lại được; hiệp tập dở của hôm trước hiện
  lại; 63,75 kg hiện thành 63,8; app trắng màn khi trình duyệt chặn lưu dữ liệu;
  file tải không được khi máy hết chỗ.
- **Lỗi khi cầm điện thoại đã sửa (máy 360 px):**
  - Nút "Xong hiệp" che số lần của các hiệp và câu hỏi mức gắng sức. Giờ trang
    tự cuộn tới phần tiếp theo, và nút ghi rõ số lần sắp lưu.
  - Chữ ở Hôm nay đè nhau khi ăn vượt mục tiêu hơn 1.000 kcal.
  - Thông báo che ô nhập của bảng vừa mở; nút "Thêm món" nổi che nút của bữa.
  - Ghi thực đơn vào ngày đã có món làm calo tăng gấp đôi mà không hỏi. Giờ app
    hỏi và cho ghi riêng các bữa còn trống.
  - Tắt bảng bật AI thì app báo như đã gửi ảnh, dù chưa gửi.
  - Nhập lượng quá lớn vẫn hiện tổng kcal vô lý.
  - 123 bài tập có tên tiếng Việt khi hiển thị; tên tiếng Anh vẫn là tên lưu
    trong dữ liệu và hiện kèm. Bài không dụng cụ không còn đòi chọn mức tạ.
  - Viền ô nhập và nút đậm hơn, đồng hồ nghỉ hiện ở mọi màn, chọn được bữa khi
    xoay ngang máy.
- **Chưa làm:** cỡ chữ chưa theo cỡ chữ mặc định của trình duyệt (phóng to
  trang thì được); ô ngày trong tuần rộng 42 px ở máy 360 px.
- **Kiểm tra:** 218 test web và 30 test server đạt, `tsc` và build sạch. Chạy
  lại từng ca lỗi trong Chrome và WebKit. CPU máy tính giảm 4 lần: mở
  app 1,1 đến 1,2 giây (đã có bản lưu), đổi tab lần đầu tối đa 0,62 giây, các
  lần sau dưới 0,2 giây.
  Chưa thử trên điện thoại thật, chưa gọi Claude thật, chưa build trên Vercel.

### 2026-12-22 · Bản thử công khai và giới hạn 7 ảnh mỗi máy mỗi ngày
- **Vì sao:** cần thử web mới trên điện thoại, kể cả quét món thật. Bản thử
  trên Vercel đòi đăng nhập và chưa có khoá AI. Project cũng chưa nối Upstash,
  nên giới hạn số lần quét theo mã mời chưa chạy.
- **Đã làm:**
  - Push nhánh `feature/web-react`, tắt Vercel Authentication của project để
    ai có link cũng mở được bản thử.
  - Mỗi máy quét tối đa 7 ảnh một ngày (`web_relay/device_limit.js`, đổi bằng
    `DEVICE_DAILY_LIMIT`), tính lại từ 0 giờ Việt Nam. Server đếm bằng cookie
    có chữ ký nên không cần cơ sở dữ liệu. Ảnh mà Claude chưa xem (quá tải,
    server thiếu cài đặt) không bị tính.
- **Hạn chế:** xoá dữ liệu trình duyệt, đổi trình duyệt hoặc mở tab ẩn danh thì
  được đếm lại từ đầu. Bấm dừng khi đang chờ thì ảnh đó cũng không bị đếm.
- **Kiểm tra:** 33 test server và 219 test web đạt. Trong Chrome, với Claude
  giả: 7 ảnh đầu có kết quả, ảnh thứ 8 báo hết lượt và Claude không bị gọi, qua
  ngày mới quét lại được.

---

## 3. Việc còn tồn đọng

Đã xong (cập nhật 07/12/2026):
- [x] Chốt contract (nay ở 1.10: 91 món, 25 thành phần, detector 21 lớp,
  classifier thịt, chế độ online).
- [x] Dữ liệu ảnh: không gom vào `dataset/vnfood/` như kế hoạch, mà notebook
  tải thẳng các bộ công khai (VietFood67, VinaFood21, 30VNFoods, 20FoodVN,
  Food-101, MyFood, FoodInsSeg), bỏ ảnh trùng bằng average hash. Nguồn ghi
  trong `MODEL_CARD.md` và `DETECTOR_CARD.md`.
- [x] Gán nhãn sơ bộ: khung detector tự khoanh bằng Grounding DINO
  (`autolabel_detector.py`). Không làm trang duyệt ảnh.
- [x] Notebook train trong `tool/train/` (model món, detector, classifier
  thịt), chạy trên Kaggle và Colab, có smoke test.
- [x] Số liệu `components.csv` và khẩu phần `dishes.csv` có nguồn,
  `check_vn_food.py` chạy trong CI.
- [x] Màn chụp ảnh, xác nhận món và thành phần, chỉnh khẩu phần.
- [x] Gắn model thật bằng `tflite_flutter` (EfficientNetB3 int8).
- [x] Giai đoạn YOLO: detector YOLO11s 21 lớp, đếm trứng, chả giò, bánh mì
  theo số khung; classifier thịt chạy sau detector.
- [x] Mở rộng dữ liệu bài tập: 123 bài (38 Beginner, 49 Intermediate, 36
  Pro).
- [x] Progressive Overload xét 2 buổi liền nhau; biểu đồ tiến bộ từng bài.
- [x] Đổi `applicationId` sang `io.github.jimeavv.optifit`.
- [x] Tạo keystore release riêng, tự đăng APK lên GitHub Release.
- [x] Chạy thử trên điện thoại thật (build 139 đến 166): quét món, đổi ngôn
  ngữ, nhật ký, nhắc nhở.

Làm khác kế hoạch:
- [ ] Benchmark Branch & Bound so với greedy và vét cạn: chưa làm. Đã đo
  Branch & Bound có và không có cận calo trên 150 hồ sơ mỗi mục tiêu
  (`tool/bench_meal_planner.dart`).

Còn lại:
- [ ] Điền tên Người B vào `docs/PHAN_CONG.md`.
- [ ] Gộp 39 commit của `feature/contract-1.5` vào `main` để bản phát hành
  `latest` có các thay đổi từ 05/11 (chỉ làm khi người dùng bảo).
- [ ] Đổi tên file APK trên release từ `OptiFit-...` sang `MacroRunner-...`
  (`.github/workflows/release.yml`).
- [ ] Ảnh tự chụp cho tập test (contract yêu cầu ít nhất 30%), nhất là cơm
  gà, phở gà, cháo.
- [ ] Heo và gà trên ảnh cơm phần còn yếu; cần ảnh cơm phần Việt Nam có khung
  từng món.
- [ ] Đo Gemini 4 Hydrogen và 3 model Claude trên 459 ảnh cơm phần (tốn tiền
  API, chờ người dùng duyệt).
- [ ] Cân thực tế khẩu phần mặc định; đo số gam Gemini đoán với số cân thật.
- [ ] Đồng hồ nghỉ giữa hiệp chưa có thông báo khi app chạy nền.
- [ ] Thử đặt Tiết kiệm pin "Không hạn chế" cho app trên HyperOS để nhắc
  không bị giữ.
