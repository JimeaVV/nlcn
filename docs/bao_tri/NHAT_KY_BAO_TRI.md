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

### 2026-11-24 · CR-C3 · Tái hiện trên điện thoại

- **Máy thử:** Xiaomi `2509FPN0BC`, Android 17 (SDK 37), HyperOS 4.0. Trên
  máy đang cài build 163 (versionCode 2163). Kết nối adb không dây, chỉ đọc
  trạng thái hệ thống, không chụp màn hình.
- **Cách kiểm tra:**
  - `adb shell dumpsys alarm`: xem lịch báo thức của app và hạn mức báo thức
    theo nhóm chờ (standby bucket).
  - `adb shell am get-standby-bucket io.github.jimeavv.optifit`: xem app
    đang ở nhóm nào.
  - `adb shell dumpsys usagestats`: xem lịch sử đổi nhóm.
  - `adb shell dumpsys notification`: xem kênh thông báo.
- **Kết quả:**
  - App có quyền thông báo, hai kênh `meal_reminders` và `water_reminders`
    bật ở mức mặc định. Hệ thống đang giữ 5 báo thức của app (uid
    `u0a397`), loại `RTC_WAKEUP`, do `ScheduledNotificationReceiver` của
    flutter_local_notifications nhận. Như vậy thông báo có được hẹn.
  - `am get-standby-bucket` trả về **40 (RARE)**. Lịch sử usagestats cho
    thấy app liên tục bị chuyển giữa 10 (ACTIVE) và 40, lần gần nhất ngày
    24/11 lúc 01:59.
  - Cấu hình AlarmManager trên máy có `standby_quota_rare=1` và
    `app_standby_window=+1h`: app ở nhóm RARE chỉ được chạy **1 báo thức
    mỗi giờ**. Các báo thức tới giờ sau đó bị hoãn sang khung giờ kế tiếp.
  - Trong lịch sử báo thức có 10 báo thức của app bị huỷ cùng lúc lúc 19:49
    ngày 22/11 (`Reason=pi_cancelled`), do app xếp lại lịch khi mở. Nhắc
    uống nước hẹn từng lần một nên tạo nhiều báo thức một lúc.
- **Giải thích hiện tượng:** cả nhắc bữa ăn lẫn nhắc uống nước đều hẹn bằng
  `AndroidScheduleMode.inexactAllowWhileIdle`. Báo thức không chính xác
  vẫn bị tính vào hạn mức của nhóm chờ. Khi app ở nhóm RARE, nhắc bữa tối
  (19:30) và các nhắc uống nước tới hạn trong cùng khoảng thời gian bị hoãn
  nối tiếp nhau, rồi được giao dồn một lúc. Điều này khớp với ảnh chụp màn
  hình khoá lúc 22:49 ngày 02/11: nhắc bữa tối hiện cùng 2 nhắc uống nước.
- **Kết luận:** CR-C3 được xác nhận là lỗi. Nguyên nhân nằm ở cách hẹn giờ
  (không chính xác, không xin quyền báo thức chính xác) cộng với giới hạn
  chạy nền của Android và Xiaomi, không phải do sai múi giờ. Code đặt múi
  giờ theo máy, mặc định `Asia/Ho_Chi_Minh` (`local_notifications.dart`).
- **Cần kiểm tra thêm khi thiết kế:** hướng sửa dự kiến là dùng báo thức
  chính xác (`exactAllowWhileIdle`, xin `SCHEDULE_EXACT_ALARM`) cho nhắc bữa
  ăn, và giảm số báo thức nhắc uống nước. Phải đọc tài liệu Android để xác
  nhận báo thức chính xác có được miễn hạn mức nhóm chờ hay không, rồi thử
  lại trên máy này.

### 2026-11-24 · CR-C1 · Tái hiện trên ảnh test FoodInsSeg

- **Dữ liệu:** tải lại FoodInsSeg từ Google Drive của tác giả (file zip
  1,28 GB, id trong `train_detector.py`), để ngoài repo. Dựng phần test
  giống notebook train: ảnh trong `Test.json` có id lẻ, không có món
  thuộc `FIS_UNSURE`, có ít nhất một món của app.
- **Cách đo:** `docs/bao_tri/tai_hien/cr_c1_eval.py`. Script chạy detector
  qua hàm `collect()` của `tool/train/eval_meat_classifier.py`, nên ảnh
  được letterbox, lọc ngưỡng theo từng lớp và NMS giống hệt app.
- **Kiểm tra bộ ảnh:** dựng ra 460 ảnh, tìm đúng 438/779 món (56,2%), báo
  nhầm 183 lần. Số ghi trong `DETECTOR_CARD.md` là 459 ảnh, 437/778, 183.
  Lệch đúng 1 ảnh có 1 món (bản dựng của notebook bỏ thêm một ảnh), tỉ lệ
  tìm đúng và số báo nhầm không đổi. Như vậy cách đo khớp với số của card.
- **Kết quả:**
  - Với các ngưỡng hiện tại, `dua_leo_ca_chua` là lớp bị báo nhầm nhiều
    thứ 4 (26 lần), sau gà 42, heo 29, bò 27.
  - Món này có trên 125/460 ảnh. Ở ngưỡng hiện tại 0,16, detector báo có
    trên **26 trong 335 đĩa không có dưa leo hay cà chua (7,8%)**. Trong
    các lần báo có, 26/119 lần là sai (22%).
  - Đổi ngưỡng thì số tìm đúng và số báo nhầm thay đổi như sau:

    | Ngưỡng | Tìm đúng | Báo nhầm |
    |---|---|---|
    | 0,16 (hiện tại) | 93/125 | 26 |
    | 0,20 | 89/125 | 23 |
    | 0,25 | 87/125 | 17 |
    | 0,30 | 84/125 | 17 |
    | 0,35 | 82/125 | 12 |
    | 0,40 | 79/125 | 10 |
    | 0,50 | 73/125 | 8 |

  - Ảnh lỗi người dùng gặp có điểm 31%. Muốn bỏ được khung đó, ngưỡng phải
    lớn hơn 0,31.
- **Kết luận:** CR-C1 được xác nhận. Ngưỡng 0,16 thấp hơn hẳn các lớp khác
  (mặc định 0,52), nên lớp này dễ báo nhầm.
- **Lưu ý cho bước thiết kế:** không chọn ngưỡng mới trên chính 460 ảnh
  test này, vì như vậy là chấm điểm trên dữ liệu đã dùng để chỉnh. Làm như
  card đã làm: chọn ngưỡng trên nửa val (id chẵn), rồi báo kết quả trên nửa
  test. Bảng trên chỉ dùng để chứng minh lỗi và thấy được đánh đổi.

### 2026-11-24 · CR-V1 · CI chặn khoá Google API trong repo và APK phát hành

- **Vì sao:** khoá Gemini chỉ được đưa vào bản dev test qua
  `--dart-define`. Trước đây việc kiểm tra khoá không bị commit lên repo
  hay lọt vào APK phát hành đều làm bằng tay.
- **Phân tích ảnh hưởng:** chỉ thêm công cụ và bước CI, không đổi code app.
  File mới: `tool/check_secrets.py`, `tool/test_check_secrets.py`. File
  sửa: `.github/workflows/ci.yml` (thêm job `secrets`),
  `.github/workflows/release.yml` (thêm bước trước khi phát hành).
- **Đặc tả:**
  - CI thất bại khi có file nào git đang theo dõi chứa chuỗi dạng khoá Google
    API (`AIza` và 35 ký tự).
  - Bản phát hành không được đăng khi có APK nào chứa chuỗi đó.
  - Thông báo chỉ nêu tên file và 4 ký tự đầu cùng độ dài khoá, không in
    cả khoá.
- **Thiết kế:** script Python không cần thư viện ngoài. Chế độ `repo` đọc
  các file từ `git ls-files`, chế độ `apk` đọc từng file bên trong APK
  (APK là file zip). Khoá giả trong test được ghép lúc chạy, nên chính file
  test không bị script bắt.
- **Kiểm thử:**
  - `python -m unittest tool/test_check_secrets.py`: 4/4 test qua. Các test
    gồm: tìm thấy khoá và không in ra, bỏ qua `test-key`, tìm thấy khoá
    trong `libapp.so` của APK giả, repo hiện tại không có khoá.
  - `python tool/check_secrets.py repo` trên nhánh: không có khoá.
  - Thử trên APK thật: kéo bản dev build 163 đang cài trên điện thoại về
    bằng adb rồi chạy chế độ `apk`. Script báo 1 khoá trong
    `lib/arm64-v8a/libapp.so`, có che khoá, thoát với mã 1. Đây cũng là bằng
    chứng cho CR-A1 (khoá nằm trong APK). Đã xoá file APK kéo về sau khi thử.
- **Còn lại:** script chỉ quét các file hiện có, không quét lịch sử commit.
  Bản dev build vẫn chứa khoá theo thiết kế hiện tại; CR-A1 sẽ xử lý.

### 2026-11-24 · CR-V2 · CI kiểm tra `dart format` và vẽ thử các màn hình

- **Vì sao:** CI không chạy `dart format`. Trên bản gốc có **14 file chưa
  format** (`dart format --set-exit-if-changed` báo đổi 14 trên 116 file).
  Hậu quả là lần sửa sau chạy format sẽ sắp lại cả file, làm diff của chính
  nó bị lẫn. Ảnh màn hình trong `tool/ui_screenshots` cũng chỉ chạy bằng
  tay.
- **Phân tích ảnh hưởng:** `ci.yml` thêm 3 bước trong job `flutter`. Format
  lại 14 file (chỉ đổi khoảng trắng và xuống dòng, commit riêng).
- **Đặc tả:**
  - CI thất bại khi có file trong `lib`, `test`, `tool` chưa format.
  - CI thất bại khi một màn hình chính bị tràn layout hoặc ném lỗi lúc vẽ, ở
    mọi giao diện, ở 360 px và cỡ chữ ×1,3.
  - Ảnh vẽ ra được giữ 14 ngày để xem lại.
- **Thiết kế:** bước vẽ màn hình chạy `flutter test tool/ui_screenshots
  --update-goldens`. Không so từng điểm ảnh với ảnh mẫu đã commit, vì font
  vẽ khác nhau giữa Windows và Linux. Cách này bắt được tràn layout và lỗi,
  còn ảnh được tải lên làm artifact `ui-screenshots`.
- **Kiểm thử:**
  - Sau khi format: `flutter analyze` sạch, `flutter test` 286 test đều
    qua.
  - Bước format: thêm tạm một dòng sai format vào `scan_plate.dart` thì
    lệnh thoát mã 1, bỏ dòng đó thì thoát mã 0.
  - `flutter test tool/ui_screenshots --update-goldens`: 45 ảnh, đều qua,
    khoảng 20 giây.
  - Kiểm tra cú pháp YAML của `ci.yml` và `release.yml`.
- **Phát hiện thêm khi làm:** `flutter analyze` báo cảnh báo ở file tái
  hiện CR-C2 (`docs/bao_tri/tai_hien`), vì nằm ngoài `test/` nên analyzer
  không biết đó là test. Đã thêm `ignore_for_file` để CI không đỏ.
- **Chưa kiểm chứng:** các bước mới chưa chạy trên GitHub Actions. Workflow
  chỉ chạy với pull request vào `main`, sẽ thấy khi mở pull request cho
  nhánh này.

### 2026-11-24 · CR-C2 · Sửa: ngừng gọi Gemini sau 429 tới khi hạn mức đặt lại

- **Phân tích ảnh hưởng:**
  - `lib/services/online_recognizer.dart`: thêm `quotaResumesAt`,
    `nextPacificMidnight` và mốc tạm ngừng cho từng model. `recognize` kiểm
    tra mốc trước khi đọc ảnh, `_ask` ghi mốc khi gặp 429.
  - Màn quét không phải sửa: lần quét bị chặn vẫn ném
    `OnlineFailure.quota`, nên màn hình vẫn báo hết lượt và dùng kết quả
    offline như cũ.
  - `docs/CHE_DO_ONLINE.md` mục 6 cập nhật theo.
  - Rủi ro: chặn quá lâu nếu đọc sai loại hạn mức, nên trường hợp không rõ
    chỉ chặn 1 phút.
- **Đặc tả:**
  - Sau 429, các lần quét tiếp theo với cùng model không gửi request tới
    khi hạn mức đặt lại.
  - 429 theo ngày chặn tới nửa đêm giờ Los Angeles. 429 có `retryDelay`
    chặn đúng khoảng đó. 429 không rõ loại chặn 1 phút.
  - Mốc được giữ khi mở lại app. Mỗi model có mốc riêng.
- **Thiết kế:** đọc lỗi theo định dạng `google.rpc` của Google (`details`
  gồm `QuotaFailure.violations[].quotaId` và `RetryInfo.retryDelay`). Mốc
  lưu trong SharedPreferences, khoá `online_quota_until_<model>`. Đồng hồ
  được truyền vào (`clock`) để test được. Phương án đã cân nhắc: luôn chặn
  tới nửa đêm. Không chọn vì Flash còn giới hạn 5 lần một phút, 429 kiểu đó
  mà chặn cả ngày là sai.
- **Kiểm thử:** `test/online_quota_test.dart`, 6 test:
  - nửa đêm Thái Bình Dương đúng cả giờ mùa đông (PST) lẫn mùa hè (PDT);
  - đọc đúng 3 loại lỗi 429;
  - 5 lần quét sau 429 theo ngày chỉ gửi 1 request, qua nửa đêm thì gọi
    lại;
  - 429 theo phút chỉ chặn 37 giây;
  - mở lại app vẫn chặn;
  - Flash bị chặn thì Lite vẫn gọi được.

  Test tái hiện `docs/bao_tri/tai_hien/cr_c2_quota_test.dart` trước đây
  thất bại (5 request), nay qua. Toàn bộ `flutter test` qua.
- **Chưa kiểm chứng:** chưa gặp 429 thật sau khi sửa. Định dạng lỗi lấy theo
  chuẩn `google.rpc` của Google, chưa đối chiếu với một phản hồi 429 thật
  của Interactions API. Muốn thử thì phải dùng hết 20 lượt Flash trong
  ngày.

### 2026-11-24 · CR-C3 · Sửa: nhắc nhở dùng báo thức chính xác khi được phép

- **Tra cứu:** tài liệu Android (power-details) ghi nhóm RARE giới hạn "1 per
  hour" cho báo thức, nhưng không nói rõ báo thức chính xác có được miễn hay
  không. Tài liệu cũng ghi `SCHEDULE_EXACT_ALARM` không được cấp sẵn cho
  app cài mới nhắm Android 13 trở lên. Còn `USE_EXACT_ALARM` dành cho app
  báo thức và lịch, app này không được dùng.
- **Phân tích ảnh hưởng:**
  - `local_notifications.dart`: thêm `canScheduleExact`, `requestExact`,
    `scheduleMode`.
  - Hai service nhắc lấy chế độ hẹn giờ từ `scheduleMode()` thay cho
    `inexactAllowWhileIdle` cố định.
  - `ReminderScheduler` có thêm `exactAllowed` và `requestExact`.
    `ReminderController` có thêm `exactAllowed` và `allowExact`.
  - `settings_screen.dart`: thẻ Nhắc ghi bữa hiện dòng báo và nút "Cho
    phép" khi nhắc đang bật mà máy chưa cho báo thức chính xác. Cho phép
    xong thì xếp lại cả nhắc bữa ăn lẫn nhắc uống nước.
  - `AndroidManifest.xml` thêm quyền `SCHEDULE_EXACT_ALARM`. Thêm 2 chuỗi
    vi/en và sinh lại `lib/l10n`.
  - Rủi ro: người dùng thu hồi quyền thì Android huỷ các báo thức chính xác
    của app. Lần mở Cài đặt sau sẽ thấy lại dòng báo.
- **Đặc tả:**
  - Khi máy cho phép, mọi nhắc nhở hẹn bằng `exactAllowWhileIdle`. Khi chưa
    cho phép, vẫn hẹn kiểu không chính xác như cũ, không lỗi.
  - Khi nhắc đang bật mà chưa có quyền, Cài đặt báo "Nhắc có thể tới trễ…"
    và có nút xin quyền.
- **Kiểm thử:**
  - `test/settings_reminders_test.dart` thêm 4 test: chưa có quyền thì hiện
    dòng báo, bấm Cho phép thì xếp lại 3 nhắc bữa và nhắc nước, dòng báo
    biến mất; từ chối thì dòng báo còn; có quyền hoặc tắt nhắc thì không
    hiện; mở app đọc lại trạng thái quyền.
  - `flutter analyze` sạch, `flutter test` 296 test qua, 45 ảnh màn hình vẽ
    không tràn.
- **Chưa kiểm chứng trên điện thoại:** cần cài bản build mới, cho phép báo
  thức chính xác, rồi đọc `dumpsys alarm` xem báo thức của app còn bị giới
  hạn nhóm RARE hay không và nhắc có tới đúng giờ không. Bản build trong
  worktree ký bằng key debug, không cài đè được lên app đang có trên máy.

### 2026-11-24 · CR-C1 · Chọn ngưỡng trên nửa val: chỉ đổi ngưỡng không đủ

- **Cách làm:** `docs/bao_tri/tai_hien/cr_c1_tune.py`. Chạy detector trên
  470 ảnh val (id chẵn), thử ngưỡng của `dua_leo_ca_chua` từ 0,10 tới 0,60,
  bước 0,02. Chọn ngưỡng có F1 cao nhất trên val, rồi báo kết quả trên 460
  ảnh test (id lẻ), là phần không dùng để chọn.
- **Kết quả trên val** (món có trên 137 ảnh):

  | Ngưỡng | Tìm đúng | Báo nhầm | F1 |
  |---|---|---|---|
  | 0,16 (card) | 105 | 15 | 0,817 |
  | 0,18 (F1 cao nhất) | 105 | 14 | 0,820 |
  | 0,28 | 98 | 11 | 0,797 |
  | 0,32 | 96 | 10 | 0,790 |
  | 0,42 | 91 | 9 | 0,768 |
  | 0,50 | 90 | 8 | 0,766 |

- **Kết quả trên test với ngưỡng 0,18:**
  - Riêng món này: tìm đúng 91/125 (trước 93), báo nhầm 24 (trước 26).
  - Mọi món, detector đứng riêng: 436/779, 181 báo nhầm (trước 438/779,
    183).
  - Toàn bộ quy trình của app, có classifier thịt: 462/779, 198 báo nhầm
    (trước 464/779, 200). Số "trước" khớp với `MEAT_CARD.md` (463/778,
    200), lệch 1 ảnh như đã ghi.
- **Nhận xét:**
  - Ngưỡng 0,16 trong card vốn đã gần tối ưu theo F1. Tăng ngưỡng chỉ đổi
    món tìm đúng lấy bớt báo nhầm: cứ bớt khoảng 1 lần báo nhầm thì mất
    khoảng 1 món tìm đúng.
  - Tính thêm F0,5 (coi báo nhầm nặng gấp đôi bỏ sót) trên val cũng gần như
    bằng nhau, khoảng 0,85 cho mọi ngưỡng từ 0,18 tới 0,32. Không có ngưỡng
    nào tốt hẳn.
  - Vậy hướng sửa trong kế hoạch ("đo để chọn ngưỡng mới") không đem lại cải
    thiện rõ. Lỗi nằm ở chính model: lớp `dua_leo_ca_chua` có mAP50 0,551,
    thuộc nhóm thấp nhất trong card.
- **Chưa đổi gì trong app.** Phải chọn một trong ba hướng:
  1. Đổi sang 0,18 (F1 cao nhất trên val). Thay đổi rất nhỏ.
  2. Ưu tiên ít báo nhầm, ví dụ 0,32. Đây là quyết định sản phẩm: báo nhầm
     làm cộng sai calo, bỏ sót thì người dùng tự thêm món.
  3. Sửa tận gốc bằng cách train lại với thêm ảnh không có dưa leo, cà chua.
     Việc này lớn hơn phạm vi một CR.

### 2026-11-25 · CR-C1 · Sửa: tăng ngưỡng dưa leo, cà chua lên 0,32

- **Quyết định:** nhóm chọn hướng 2, ưu tiên ít báo nhầm. Lý do: báo nhầm
  một món làm cộng sai calo vào nhật ký mà người dùng có thể không để ý,
  còn bỏ sót thì người dùng thấy ngay và tự thêm món được.
- **Phân tích ảnh hưởng:**
  - Chỉ đổi dòng `threshold_box_dua_leo_ca_chua` trong
    `assets/models/DETECTOR_CARD.md`. App đọc ngưỡng từ card lúc chạy, nên
    không phải sửa code. Model và các lớp khác giữ nguyên.
  - Ghi thêm một dòng vào card giải thích thay đổi.
  - `test/plate_detection_test.dart` kiểm tra app đọc đúng ngưỡng 0,32 từ
    card thật.
- **Đặc tả:** detector chỉ báo dưa leo, cà chua khi điểm từ 0,32 trở lên.
  Ảnh lỗi người dùng gặp (31%) sẽ không còn hiện khung này.
- **Kết quả**, trên 470 ảnh val và 460 ảnh test FoodInsSeg:

  | | Val 0,16 | Val 0,32 | Test 0,16 | Test 0,32 |
  |---|---|---|---|---|
  | Dưa leo, cà chua: tìm đúng | 105/137 | 96/137 | 93/125 | 84/125 |
  | Dưa leo, cà chua: báo nhầm | 15 | 10 | 26 | **13** |
  | Mọi món, detector: tìm đúng | 478/800 | 469/800 | 438/779 | 429/779 |
  | Mọi món, detector: báo nhầm | 170 | 165 | 183 | 170 |
  | Quy trình của app: tìm đúng | 521/800 | 512/800 | 464/779 | 455/779 |
  | Quy trình của app: báo nhầm | 170 | 165 | 200 | 187 |

  Trên ảnh test (phần không dùng để chọn), số lần báo nhầm dưa leo, cà chua
  giảm một nửa, từ 26 xuống 13 (từ 7,8% xuống 3,9% số đĩa không có món
  này). Đổi lại, số món này tìm được giảm từ 93 xuống 84.
- **Kiểm thử:** `flutter test` 296 test qua (có thêm kiểm tra ngưỡng 0,32),
  `flutter analyze` sạch, `dart format` sạch.
- **Còn lại:** chưa quét lại đúng ảnh lỗi người dùng gặp trên điện thoại,
  vì không có ảnh gốc. Sửa tận gốc (train lại với thêm ảnh không có dưa
  leo, cà chua) nằm ngoài CR này.

### 2026-11-25 · CR-C3 · Kiểm tra trên điện thoại với build 164

- **Bản build:** build 164 (versionCode 2164) từ `a8f2638`, bản dev test,
  ký bằng chứng chỉ release. Phiên NLCN build và cài đè lên máy, dữ liệu app
  giữ nguyên (`firstInstallTime` vẫn là 22/10).
- **Trước khi cấp quyền** (`appops`: `SCHEDULE_EXACT_ALARM` ở chế độ
  default, tức là chưa cấp):
  - App có 62 báo thức (nhắc bữa ăn và nhắc uống nước cho 7 ngày).
  - Tất cả đều không chính xác: `window=+1h0m0s`, ví dụ nhắc bữa tối hẹn
    19:30 có `maxWhenElapsed` trễ thêm 1 giờ, tức là Android được phép dời
    tới 20:30.
  - App chạy bình thường, không lỗi khi chưa có quyền.
- **Người dùng bấm "Cho phép"** trong thẻ Nhắc ghi bữa, bật quyền "Báo thức
  và lời nhắc", rồi quay lại app.
- **Sau khi cấp quyền:**
  - `appops` báo `SCHEDULE_EXACT_ALARM: allow`.
  - App xếp lại 56 báo thức. Tất cả đều có `window=0`,
    `exactAllowReason=permission`, `flags=0x5` (allow while idle), và
    `maxWhenElapsed` bằng `whenElapsed`, tức là Android không được dời giờ.
    Ví dụ nhắc bữa tối 19:30 giờ là báo thức chính xác lúc 19:30.
  - Số báo thức giảm từ 62 xuống 56 vì lần xếp lại bắt đầu từ giờ hiện tại,
    các nhắc nước đã qua giờ trong buổi sáng không còn.
- **Kết luận:** luồng xin quyền chạy đúng trên máy thật. Có quyền thì nhắc
  nhở là báo thức chính xác, không còn khung trễ 1 giờ.
- **Chưa kiểm chứng:** lúc kiểm tra, app đang ở nhóm ACTIVE (10) vì vừa
  mở, nên chưa thấy được báo thức chính xác có thoát hạn mức nhóm RARE hay
  không. Cách kiểm: sau vài giờ không mở app, đọc lịch sử báo thức xem nhắc
  14:00 và 19:30 có tới đúng giờ không.
