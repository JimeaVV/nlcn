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

### 2026-11-25 · CR-A3 · Nhắc uống nước lặp hằng ngày, không hết sau 7 ngày

- **Vấn đề:** nhắc uống nước được xếp sẵn từng cái một cho 7 ngày tới
  (`waterReminderDays = 7`), vì mỗi cái mang một câu nhắc ngẫu nhiên. Không
  mở app quá 7 ngày thì hết nhắc. Màn Cài đặt phải dặn người dùng "mở app ít
  nhất 7 ngày một lần".
- **Phân tích ảnh hưởng:**
  - `water_reminder_service.dart`: `planWaterReminders` và cách hẹn giờ.
  - Bỏ câu dặn 7 ngày trong `waterRemindersBody` (vi/en).
  - `test/water_reminder_test.dart`.
  - Màn Cài đặt và nhắc bữa ăn không đổi.
- **Đặc tả:**
  - Mỗi giờ nhắc trong ngày (theo khoảng cách và khung giờ đã chọn) là một
    thông báo lặp lại mỗi ngày đúng giờ đó, không bao giờ hết.
  - Giờ đã qua hôm nay, hoặc hôm nay đã uống đủ, thì bắt đầu từ ngày mai.
  - Câu nhắc vẫn ngẫu nhiên, không trùng hai cái liền nhau. Mỗi lần mở app
    thì chọn câu mới.
- **Thiết kế:** dùng `matchDateTimeComponents: DateTimeComponents.time` của
  flutter_local_notifications. Nhắc bữa ăn vốn đã lặp hằng ngày theo cách
  này. Đổi lại, một giờ nhắc giữ nguyên một câu cho tới lần mở app sau. Số
  báo thức giảm mạnh: nhắc mỗi giờ từ 8:00 tới 22:00 từ khoảng 100 cái
  xuống 15 cái. Điều này cũng giúp CR-C3, vì ít báo thức hơn trong hạn mức
  của nhóm chờ.
- **Kiểm thử:** viết lại 4 test kế hoạch và 2 test bộ điều khiển. Test kiểm
  tra: giờ đã qua dời sang mai; uống đủ thì mọi giờ dời sang mai; 15 thông
  báo cho nhắc mỗi giờ; không tạo thông báo cho các ngày sau. 305 test qua.

### 2026-11-25 · CR-A2 · Đọc model Gemini từ `online_classes.json`

- **Vấn đề:** id model (`gemini-3.5-flash-lite`, `gemini-3.8-flash`) nằm
  trong enum `OnlineModel`. Tên hiện trên giao diện nằm cứng trong 4 chuỗi
  l10n, test ghi thẳng id và tên. Lần đổi Flash 3.8 sang Hydrogen 4 (commit
  `2f7dfe9`, nhánh NLCN) phải sửa 13 file.
- **Phân tích ảnh hưởng:**
  - `online_recognizer.dart`: enum, `OnlineSpec`, `OnlineScan`.
  - `scan_result_screen.dart`, `settings_screen.dart`.
  - `assets/models/online_classes.json`.
  - l10n: bỏ `onlineModelName`, `onlineModelNote`; sửa `scanOnlineHint`,
    `scanOnlineFellBack`; thêm `scanOnlineHintUnmeasured`.
  - `tool/eval/gemini_compare.py` (`--print-request`).
  - 3 file test và helper mới `test/helpers/online_models.dart`.
  - `docs/CHE_DO_ONLINE.md`.
- **Đặc tả:** đổi sang model Gemini khác thì chỉ sửa mục `models` trong
  `online_classes.json`. Không phải sửa code, chuỗi giao diện hay test. Lựa
  chọn model đã lưu từ bản cũ vẫn giữ.
- **Thiết kế:**
  - Enum chỉ còn 2 loại `lite` và `strong`, kèm thời gian chờ của từng loại
    (loại `strong` suy nghĩ trước nên được chờ lâu hơn).
  - Mỗi loại trong JSON có: `id`, `name` (trong câu), `short` (trên nút),
    `measured`, `thinking_level`, `note` vi/en.
  - Chuỗi giao diện nhận tên qua tham số.
  - Cài đặt lưu tên loại thay cho id. `OnlineModel.fromSaved` đổi id cũ sang
    loại tương ứng.
  - Phương án đã cân nhắc: đổi enum thành danh sách model tuỳ ý trong JSON.
    Không chọn vì app chỉ cần 2 vai trò, và thời gian chờ gắn với vai trò.
- **Kiểm thử:** thêm 4 test:
  - mọi loại đều có đủ thông tin trong JSON;
  - đổi `strong` sang một model giả `gemini-9-pro` chỉ bằng JSON thì app gửi
    đúng id mới và hiện đúng tên mới;
  - JSON thiếu một loại thì bị từ chối;
  - lựa chọn lưu từ bản cũ (`gemini-3.8-flash`) được giữ.

  Test giao diện đọc tên từ JSON nên không còn ghi cứng "Lite 3.5" hay
  "Flash 3.8". 300 test qua, 45 ảnh màn hình vẽ không tràn.

### 2026-11-25 · CR-A1 · Khoá Gemini không còn nằm trong APK

- **Vấn đề:** khoá được đưa vào lúc build (`--dart-define=GEMINI_API_KEY`),
  nên nằm trong mã đã biên dịch. CR-V1 đã quét build 163 và thấy khoá trong
  `libapp.so`.
- **Quyết định:** cách này đảo lại quyết định ngày 02/11 (dùng khoá của
  nhóm đưa vào lúc build, để người thử không phải biết API key là gì). Cách
  mới vẫn dùng khoá của nhóm, nhưng người thử dán một lần trong Cài đặt thay
  vì khoá nằm sẵn trong APK.
- **Phân tích ảnh hưởng:**
  - `online_recognizer.dart`: bỏ `geminiApiKey`, thêm `onlineModeBuild`,
    `OnlineKeyStore`, `setKey`, `hasKey`.
  - `settings_screen.dart`: ô dán khoá, khoá công tắc khi chưa có khoá.
  - 6 chuỗi vi/en mới.
  - Thêm package `flutter_secure_storage` 11.2.0.
  - Tài liệu: `docs/CHE_DO_ONLINE.md` mục 4, `docs/MODEL_CONTRACT.md`,
    skill `build-apk`.
  - Cách build bản dev test đổi từ `GEMINI_API_KEY=<khoá>` sang
    `ONLINE_MODE=true`. Rủi ro: ai build theo cách cũ sẽ ra bản không có
    chế độ online.
- **Đặc tả:**
  - Không bản build nào chứa khoá.
  - Bản có `ONLINE_MODE` hiện thẻ Gemini với ô dán khoá. Chỉ lưu khoá đúng
    dạng (`AIza` và 35 ký tự). Sau khi lưu chỉ hiện 4 ký tự cuối, có nút
    xoá. Chưa có khoá thì không bật được, không gửi request.
  - Bản không có `ONLINE_MODE` không hiện thẻ và không đọc khoá.
- **Thiết kế:** khoá lưu bằng `flutter_secure_storage` (mã hoá bằng khoá
  trong Android Keystore), không lưu trong SharedPreferences, vì
  SharedPreferences có thể nằm trong bản sao lưu tự động của Android.
  Phương án đã cân nhắc: một proxy giữ khoá. Không chọn vì app không có
  server.
- **Kiểm thử:** `test/online_key_test.dart`, 5 test:
  - kiểm tra dạng khoá;
  - bản không có chế độ online thì không đọc khoá;
  - chưa có khoá thì không gửi gì;
  - khoá lưu, đọc lại, gửi đúng header, xoá được;
  - màn Cài đặt: khoá sai báo lỗi, khoá đúng lưu và chỉ hiện "…abcd", xoá
    thì ô dán hiện lại.

  Khoá giả trong test được ghép lúc chạy, nên `check_secrets.py repo` vẫn
  sạch. 305 test qua.
- **Việc người dùng phải làm sau khi cài bản mới:** dán khoá Gemini vào
  Cài đặt một lần. Bản mới phải build với `--dart-define=ONLINE_MODE=true`.

### 2026-11-25 · CR-A4 · Nâng cấp thư viện

- **Trước:** `flutter pub get` báo 47 package có bản mới không tương thích.
  Nhiều package trực tiếp còn ở bản cũ trong phạm vi cho phép.
- **Đã làm:**
  - Bước 1 (`flutter pub upgrade`): 32 package lên bản mới nhất trong phạm
    vi, gồm camera 0.12.2, file_picker 13.4.1, image 4.13.1, sqflite 2.4.6,
    shared_preferences 2.5.6, archive 4.7.1.
  - Bước 2: `flutter_lints` từ 4 lên 6. Luật mới bắt 1 chỗ (dấu `<>` trong
    chú thích của `groupDiaryEntries`), đã sửa.
  - Tổng cộng so với bản gốc: 34 package đổi phiên bản, thêm 6 package của
    `flutter_secure_storage` (CR-A1).
- **Không nâng, và lý do:**
  - `flutter_local_notifications` 23: cần AGP 9.1.1 (dự án đang 9.0.1),
    `compileSdk` 37 và Android platform 37 (máy mới có 35 và 36). Đây là
    nâng cấp bộ công cụ Android, cần build Gradle và thử trên máy riêng, nên
    giữ 22.3.3.
  - `tflite_flutter` đã ở bản mới nhất (0.12.1). Lỗi với model INT8 chưa có
    bản sửa, app tiếp tục dùng model float16 như card ghi.
  - `intl`, `meta`, `vector_math`, `material_color_utilities`, `test_api`
    bị Flutter SDK khoá phiên bản.
- **Sau:** còn 26 package có bản mới không tương thích, chủ yếu là các
  package Flutter SDK khoá và họ `flutter_local_notifications` 23.
- **Kiểm thử:** sau mỗi bước, `flutter analyze` sạch, 305 test qua, 45 ảnh
  màn hình vẽ không tràn, `dart format` sạch.
- **Chưa kiểm chứng:** chưa build APK và chạy trên điện thoại với các thư
  viện mới (camera, file_picker, sqflite có phần chạy trên Android).

### 2026-11-25 · CR-P1 · Biểu đồ tiến bộ cho từng bài tập

- **Vấn đề:** màn Lịch sử tập chỉ liệt kê nhật ký Progressive Overload theo
  từng dòng. Muốn biết một bài có tiến bộ không thì phải tự đọc ngày và
  số. Biểu đồ duy nhất trong app là cân nặng.
- **Phân tích ảnh hưởng:**
  - `history_screen.dart`: thêm thẻ "TIẾN BỘ THEO BÀI TẬP" phía trên nhật
    ký.
  - Widget mới `exercise_progress.dart`.
  - Tách phần vẽ của `weight_trend_chart.dart` thành `trend_chart.dart` dùng
    chung. Biểu đồ cân nặng ở màn Hồ sơ giữ nguyên giao diện.
  - 6 chuỗi vi/en.
  - Database không đổi: dùng lại bảng nhật ký bài tập sẵn có.
- **Đặc tả:**
  - Thẻ chỉ hiện khi có nhật ký.
  - Chọn bài tập bằng danh sách thả xuống, bài tập gần nhất có từ 2 lần ghi
    được chọn sẵn.
  - Bài có tạ: vẽ mức tạ theo thời gian, kèm dòng "Mức tạ: đầu → cuối kg.
    Khối lượng 3 hiệp (tạ × số lần): đầu → cuối kg".
  - Bài không tạ (hít đất, kéo xà): vẽ tổng số lần của 3 hiệp.
  - Mới 1 lần ghi thì báo cần ít nhất 2 lần.
  - Trình đọc màn hình đọc được nhãn tóm tắt của biểu đồ.
- **Thiết kế:** vẽ bằng `CustomPainter` như biểu đồ cân nặng, không thêm
  thư viện biểu đồ. Phương án đã cân nhắc: thêm `fl_chart`. Không chọn vì
  app đã có sẵn cách vẽ và không cần tương tác phức tạp.
- **Phát hiện thêm:** nhãn trình đọc màn hình của biểu đồ bị gộp vào nút
  thả xuống bên cạnh, nên không đọc được. Đã thêm `container: true` cho
  `Semantics`. Biểu đồ cân nặng dùng chung widget nên cũng được sửa.
- **Kiểm thử:** `test/exercise_progress_test.dart`, 4 test:
  - nhóm nhật ký theo bài, sắp theo lần tập gần nhất;
  - bài không tạ vẽ theo số lần, bài có tạ vẽ theo kg, đổi bài trong danh
    sách thả xuống thì vẽ lại, kiểm tra cả nhãn trình đọc màn hình;
  - 1 lần ghi thì không vẽ;
  - không có nhật ký thì không có thẻ.

  309 test qua.

### 2026-11-25 · CR-P2 · Thêm 27 bài tập mức Pro

- **Vấn đề:** dữ liệu có 96 bài, chỉ 9 bài mức Pro. Routine Pro có 9 bài,
  nên phần lớn là bài dễ hơn. Đo bằng chính engine của app, routine Pro 90
  phút có số bài Pro: Push 2/9, Pull 1/9, Legs 3/8, Core 2/9.
- **Phân tích ảnh hưởng:**
  - `backend/data/gym-ex-dataset.csv` thêm 27 dòng.
  - Sinh lại `assets/data/recommendations.json` bằng
    `tool/generate_recommendation_assets.py` (chỉ thêm, không đổi món ăn).
  - `lib/engine/fitness_engine.dart` (xem phần phát hiện thêm).
  - `test/recommendation_service_test.dart`: số bài 96 thành 123.
- **Đặc tả:** mỗi buổi Push và Core có đủ 9 bài Pro. Buổi Pull và Legs có
  đa số là bài Pro. Routine Beginner không bao giờ có bài Pro.
- **Thiết kế:** thêm các bài nâng cao phổ biến, chia theo buổi:
  - Push: push press, Z press, handstand push-up, paused bench press, archer
    push-up, ring dip, JM press.
  - Pull: weighted pull-up, archer pull-up, muscle-up, Pendlay row, seal
    row, deficit deadlift, rack pull, weighted chin-up.
  - Legs: pistol squat, pause back squat, barbell jump squat, Nordic
    hamstring curl, sumo deadlift.
  - Core: dragon flag, L-sit, toes-to-bar, standing ab rollout, hanging
    windshield wiper, weighted decline sit-up, landmine 180.

  Nhóm cơ, dụng cụ và mức độ do nhóm xếp theo cách phân loại thường gặp,
  nên cần người có chuyên môn xem lại. Không thêm bài "Pro" cho cẳng tay,
  bắp chân và cơ đùi trong, đùi ngoài, vì các nhóm này không có biến thể
  nâng cao rõ ràng. Engine vẫn chia lượt cho mọi nhóm cơ của buổi, nên Pull
  và Legs vẫn có vài bài không phải Pro.
- **Phát hiện thêm và đã sửa:** sau khi thêm dữ liệu, routine Beginner
  Legs 15–45 phút xuất hiện "Pistol squat" (mức Pro). Nguyên nhân là engine
  lấp thời gian còn lại bằng bất kỳ bài nào vừa thời gian, kể cả bài điểm
  0. Đã thêm luật: bỏ qua bài cao hơn mức mục tiêu từ 2 bậc trở lên. Test
  mới thất bại khi chưa có luật này và qua khi có.
- **Kết quả:** routine Pro 90 phút có số bài Pro: Push 9/9, Pull 6/9, Legs
  5/8, Core 9/9. Routine Beginner và Intermediate cho cùng kết quả như cũ,
  trừ 2 trường hợp đã giải thích (Beginner Legs được sửa bằng luật mới;
  Intermediate Core 90 phút đổi Ab bicycle thành Landmine 180, cao hơn đúng
  1 bậc, theo cách engine vẫn ưu tiên bài dùng tạ đòn).
- **Kiểm thử:** `test/exercise_data_test.dart`, 3 test:
  - tên không trùng, mức độ và dụng cụ đều là giá trị app biết;
  - routine Pro 90 phút đạt số bài Pro ở trên;
  - routine Beginner không có bài Pro, ở mọi buổi và mọi thời lượng từ 15
    tới 180 phút.

  312 test qua.

### 2026-11-25 · CR-P3 · Gợi ý số gam Gemini đoán

- **Vấn đề:** Gemini trả số gam cho từng món (`grams`), nhưng app bỏ qua.
  Người dùng luôn bắt đầu từ khẩu phần thường và phải tự bấm cộng trừ.
- **Ràng buộc:** kế hoạch ghi phải đo số gam Gemini đoán với số cân thật
  trước khi dùng (`docs/CHE_DO_ONLINE.md` mục 8). Nhóm chưa có dữ liệu cân
  thật, nên không cho app tự dùng số này.
- **Phân tích ảnh hưởng:**
  - `online_recognizer.dart`: `OnlineScan.estimatedGrams`.
  - `scan_plate.dart`: `PlateItem.estimatedGrams`, `offeredGrams`.
    `ScanPlate.online` nhận số gam đoán.
  - `scan_result_screen.dart`: nút gợi ý trong dòng món. Phần mới viết
    thành widget riêng `_EstimateChip` để file không phình thêm, vì CR-V3
    sẽ tách file này.
  - 1 chuỗi vi/en, `docs/CHE_DO_ONLINE.md`.
- **Đặc tả:**
  - Món tính theo gam mà Gemini có đoán gam thì có nút "Dùng số gam Gemini
    đoán: … g (chưa kiểm chứng)", làm tròn tới 10 g.
  - Bấm thì lượng ăn đổi theo số đó và nút ẩn đi.
  - Mặc định vẫn là khẩu phần thường.
  - Món đếm theo cái (trứng, chả giò), món Gemini không đoán gam, và món
    ngoài danh sách lớp thì không có nút.
  - Một lớp Gemini nêu hai lần thì lấy lần đầu.
- **Kiểm thử:** thêm 2 test vào `test/scan_online_test.dart`:
  - cơm đoán 263 g hiện nút "260 g", tôm đoán 0 g không có nút, bấm nút rồi
    lưu thì nhật ký ghi 260 g;
  - `estimatedGrams` giữ số đầu tiên của mỗi lớp, bỏ món ngoài danh sách.

  Test cũ "dùng khẩu phần thường, không dùng 300 g của Gemini" vẫn qua. 314
  test qua, 45 ảnh màn hình vẽ không tràn.
- **Còn lại:** đo sai số số gam Gemini đoán với số cân thật (mục 8 của
  `CHE_DO_ONLINE.md`), rồi mới quyết định có cho app tự dùng hay không.

### 2026-11-25 · CR-V3 · Tách file màn kết quả quét

- **Vấn đề:** `lib/screens/scan_result_screen.dart` dài 1.322 dòng (lúc lập
  kế hoạch là 1.291, CR-P3 thêm vào). Một file chứa cả state của màn hình,
  thẻ món, khung phát hiện món trên ảnh, thẻ thành phần và thanh tổng. Sửa
  một phần dễ làm hỏng phần khác. Đây cũng là file hay phải sửa nhất khi
  thêm tính năng quét.
- **Phân tích ảnh hưởng:**
  - Chỉ đổi cấu trúc, không đổi hành vi.
  - File mới trong `lib/screens/scan_result/`: `dish_card.dart` (180 dòng),
    `detection_boxes.dart` (178), `components_card.dart` (339),
    `total_bar.dart` (173). Màn hình còn 494 dòng.
  - `test/box_labels_test.dart` đổi import sang `detection_boxes.dart`, nơi
    có hàm `placeBoxLabels`.
  - Không file nào khác import các phần này.
- **Thiết kế:**
  - Mỗi thẻ là một thư viện riêng, có widget công khai `ScanDishCard`,
    `DetectionBoxes`, `ScanComponentsCard`, `ScanTotalBar`, và có tham số
    `key` như luật lint yêu cầu.
  - Các phần chỉ dùng trong một thẻ vẫn để riêng tư trong file đó, ví dụ
    `_ComponentRow`, `_EstimateChip`, `_Badge`, `_BoxesPainter`, `_Totals`,
    `_MacroSplit`, `_portions`, `_seconds`.
  - Mỗi file chỉ import thứ nó dùng, nên nhìn import là biết thẻ đó phụ
    thuộc vào đâu.
  - Phương án đã cân nhắc: dùng `part`/`part of` để giữ nguyên tên riêng
    tư. Không chọn vì các phần vẫn dính chung một thư viện, không tách được
    phụ thuộc.
- **Kiểm thử (chứng minh không đổi hành vi):**
  - `flutter analyze` sạch, `dart format` sạch.
  - 314 test qua, gồm `scan_flow_test`, `scan_plate_test`,
    `scan_online_test`, `box_labels_test`.
  - Vẽ 45 ảnh màn hình (`tool/ui_screenshots`) bằng code trước khi tách và
    sau khi tách, rồi so từng byte: **45/45 ảnh giống hệt nhau**.

### 2026-11-25 · Build 165 trên điện thoại

- **Bản build:** build 165 (versionCode 2165) từ `4bdd6a6`, có
  `ONLINE_MODE=true`, không truyền khoá. Phiên NLCN build, ký release và cài
  đè lúc 16:46.
  - `check_secrets.py apk` sạch. Phiên NLCN dò đúng khoá của người dùng trong
    mọi file của APK và không thấy. Vậy CR-A1 có tác dụng trên bản thật.
  - Dữ liệu giữ nguyên. Mở app lần đầu không crash: logcat không có lỗi
    Flutter, `MissingPluginException` hay `PlatformException` sau khi nâng
    thư viện (CR-A4).
- **Lịch báo thức đọc bằng adb lúc 16:5x:**
  - Còn quyền báo thức chính xác. App có 10 báo thức, tất cả `window=0`
    (chính xác).
  - Nhắc uống nước (CR-A3): 8 giờ nhắc mỗi ngày (8:00 tới 22:00, cách 2
    giờ), không còn xếp sẵn 7 ngày. Hôm nay còn 18:00, 20:00, 22:00, ngày mai
    bắt đầu từ 8:00. Trước đó build 164 có 56 báo thức.
  - Nhắc bữa ăn: còn 19:30 hôm nay và 8:00 ngày mai. Nhắc bữa trưa (14:15
    trong lịch lúc build 164) **không còn trong lịch**.
- **Thông báo đã hiện hôm nay** (`dumpsys usagestats`,
  `NOTIFICATION_INTERRUPTION`):
  - 11:27:21: nhắc bữa ăn, ngay sau khi cài build 164. Báo thức quá giờ được
    plugin đặt lại khi cập nhật app, nên hiện ngay.
  - 12:44:50: nhắc uống nước, đúng lúc app được chuyển lên nhóm ACTIVE. Lúc
    này chưa có quyền báo thức chính xác, khớp với lỗi CR-C3.
  - 16:03:35: nhắc uống nước 16:00, sau khi đã có quyền. Trễ 3,5 phút, thay
    vì trễ hàng giờ như trước. Lúc đó app ở nhóm WORKING_SET (20), chưa phải
    RARE.
  - Không có bản ghi cho nhắc nước 14:00 và nhắc trưa 14:15. Có một lần
    người dùng xem thông báo lúc 14:03:47.
- **Nhận xét:**
  - CR-C3 cải thiện rõ: thông báo quan sát được sau khi cấp quyền trễ vài
    phút, không còn trễ hàng giờ. Vẫn chưa thấy trường hợp app ở nhóm RARE.
  - **Vấn đề mới:** nhắc bữa ăn chỉ được đặt khi người dùng đổi cài đặt.
    Mở app không đặt lại (khác nhắc uống nước). Sau khi cập nhật app, Android
    xoá báo thức, chỉ còn plugin đặt lại từ bộ nhớ đệm của nó. Lần này nhắc
    trưa bị mất mà không rõ lý do.
  - Hướng sửa đề xuất: đặt lại nhắc bữa ăn mỗi lần mở app, giống nhắc uống
    nước. Cách này cũng xử lý trường hợp người dùng thu hồi quyền báo thức
    chính xác.

### 2026-11-25 · Theo dõi thông báo buổi tối trên build 165

- **Người dùng báo:** "thấy thông báo ok rồi báo đúng lúc" (khoảng 22:07).
- **Đối chiếu bằng adb** (`dumpsys usagestats`, `logcat -b all` từ 19:25,
  `dumpsys alarm`):

  | Giờ hẹn | Loại | Hiện lúc | Ghi chú |
  |---|---|---|---|
  | 14:15 (bữa trưa) | Bữa ăn | 16:52:39 | Quá giờ, hiện khi người dùng mở app. Sau đó được hẹn lại 14:15 ngày mai |
  | 18:00 | Uống nước | 18:01:05 | Trễ khoảng 1 phút |
  | 19:30 (bữa tối) | Bữa ăn | không hiện | Không có trong logcat, không còn trong lịch |
  | 20:00 | Uống nước | không hiện | Không có trong logcat, không còn trong lịch |
  | 22:00 | Uống nước | 22:00:00 | Đúng giờ. Logcat: AlarmManager gửi báo thức, app khởi động bằng broadcast, thông báo id 1007 được đăng trong 0,4 giây |

- **Kết luận tạm:**
  - Khi báo thức chính xác chạy, thông báo tới đúng giờ (22:00:00) hoặc gần
    đúng (18:01). Không còn trễ hàng giờ như lỗi CR-C3 ban đầu.
  - Bữa trưa không bị mất như ghi ở mục trước. Nó quá giờ (không chạy lúc
    14:15 trước khi cập nhật app), hiện khi mở app rồi được hẹn lại.
  - **Vấn đề còn mở:** nhắc bữa tối 19:30 và nhắc nước 20:00 biến khỏi lịch
    trong khoảng 16:5x tới 19:25 mà không chạy. Bộ đếm của AlarmManager cho
    app tăng từ 6 lên 9, khớp với 16:52, 18:00, 22:00. Chưa rõ nguyên nhân:
    app chỉ huỷ báo thức nhắc nước khi xếp lại, và HyperOS có đóng băng tiến
    trình app (`freezeUid`).
  - Cần theo dõi thêm, và cân nhắc xếp lại cả nhắc bữa ăn mỗi khi mở app.

### 2026-11-26 · CR-C3 · Vì sao nhắc 19:30 và 20:00 không hiện

- **Bằng chứng (adb, khoảng 00:19):**
  - `dumpsys alarm`: lịch chỉ còn 9 báo thức của app, nhưng dòng
    "Pending alarms per uid" ghi `u0a397:11`. Lúc 16:47 lịch có 10 báo thức
    và bộ đếm cũng là 11 (báo thức thứ 11 là bữa trưa 14:15 đang bị giữ).
  - "Removal history" của app: 10 lần huỷ gần nhất đều lúc 16:46:55 (app
    xếp lại nhắc nước khi mở). Không có lần huỷ nào sau đó, nên 19:30 và
    20:00 không bị app huỷ. Chúng cũng không được giao: không có
    `am_proc_start` hay thông báo nào lúc 19:30, 20:00.
  - `dumpsys greezer` (bộ đóng băng của HyperOS): báo nhắc 18:00 khởi động
    tiến trình app lúc 18:01; 7 giây sau HyperOS đóng băng nó
    (`FZ ... reason : new process`). Tiến trình nằm đóng băng tới 20:27:53
    thì bị dọn. Giờ 19:30 và 20:00 rơi đúng vào khoảng đó, và HyperOS không
    rã đông app cho báo thức. Nó chỉ rã đông cho báo thức của
    `com.miui.cleanmaster`.
  - Bữa trưa cũng vậy: 14:00 báo nhắc nước khởi động tiến trình, tiến
    trình bị đóng băng tới 15:08, nên báo thức 14:15 bị giữ. Nó chỉ hiện lúc
    16:52:39, 1 giây sau khi người dùng mở lại app (`THAW ... reason :
    activity_start`).
- **Kiểm chứng:** 00:22 mở app bằng adb, tiến trình mới bị đóng băng lúc
  00:23:12. Mở lại lúc 00:24:24 làm HyperOS rã đông, và 2 giây sau hai
  thông báo bị giữ hiện ra cùng lúc: id 102 (bữa tối 19:30) và id 1006
  (nước 20:00). Bộ đếm giảm về đúng số báo thức trong lịch.
- **Nguyên nhân:** sau mỗi lần nhắc, HyperOS đóng băng tiến trình app và để
  yên vài giờ. Báo thức nào tới trong lúc đó bị giữ lại, không phát, tới
  khi app được rã đông (người dùng mở app). Báo thức tới khi tiến trình đã
  bị dọn thì vẫn chạy đúng giờ (22:00, 18:00). Đây là hành vi của hệ điều
  hành, không phải lỗi hẹn giờ của app.
- **App làm được gì:**
  - Đã sửa: nhắc bữa ăn được xếp lại mỗi lần mở app, như nhắc nước
    (`TodayScreen` gọi `ReminderController.refresh` một lần sau khung hình
    đầu). Trước đây báo thức bị giữ không có ngày kế tiếp cho tới khi được
    thả ra. `refresh` giờ chạy lần lượt như bên nhắc nước, để hai lần xếp
    lại không chen nhau. Văn bản nhắc bữa ăn chuyển thành
    `mealReminderTexts` dùng chung cho Settings và màn Hôm nay.
  - Test mới `test/meal_reminder_refresh_test.dart` (3 test): mở app xếp lại
    nhắc bữa ăn một lần, kể cả khi số liệu ngày không tải được; tải lại
    ngày không xếp lại lần nữa; nhắc đã tắt thì không xếp; hai lần
    `refresh` chạy lần lượt. 317 test qua, `flutter analyze` sạch.
  - Phần app không tự làm được: HyperOS không đóng băng các app người dùng
    đặt **Tiết kiệm pin → Không hạn chế** (`dumpsys greezer` ghi Zalo là
    `NO_RESTRICT_APP` nên được để yên). Đây là cài đặt hệ thống, người dùng
    tự đổi. Chưa thử với MacroRunner; nếu thử thấy hiệu quả thì thêm một dòng
    hướng dẫn trong Settings cho máy Xiaomi.

### 2026-11-30 · CR-A5 · Gemini 4 Hydrogen và ba model Claude

- **Tiếp nhận:** người dùng nhờ phiên NLCN chuyển việc sang nhánh này vì
  thuộc môn Bảo trì: đưa Gemini 4 Hydrogen lại thành model "strong", thêm
  lựa chọn model Claude (người dùng đã có khoá Claude API). Xếp loại thích
  ứng, lý do ghi trong kế hoạch mục 3.2. Người phụ trách: Giang (vùng Gemini
  online). Phụ thuộc CR-A1 (khoá không nằm trong APK) và CR-A2 (model khai
  báo trong `online_classes.json`).
- **Hiện trạng (tái hiện bằng đọc code):** `online_classes.json` ghi
  `strong` là `gemini-3.8-flash`; `OnlineRecognizer` chỉ có một khoá
  (Gemini) và chỉ gọi Interactions API của Google.
- **Phân tích ảnh hưởng:**
  - `lib/services/online_recognizer.dart`: thêm `OnlineProvider`, ba loại
    model `haiku`, `sonnet`, `opus` (kèm thời gian chờ và model dự phòng
    `fallback`), trường `provider`, `effort`, `server_fallback` trong
    `OnlineModelInfo`, `OnlineSpec.claudeSchema`, khoá Claude
    (`setClaudeKey`, `hasClaudeKey`, `hasKeyFor`), `_askClaude`,
    `OnlineFailure.refused`. `consentVersion` lên 2 vì lời đồng ý giờ nhắc
    cả Anthropic.
  - `assets/models/online_classes.json`: `strong` thành Hydrogen, thêm ba
    model Claude.
  - `lib/screens/settings_screen.dart`: ô dán khoá Claude riêng, chọn model
    bằng chip (5 model không vừa một hàng ở 360 px), dòng "Model này cần
    khoá …".
  - l10n vi/en: bỏ chữ "Gemini" ghi cứng ở các chuỗi chung, thêm 4 chuỗi.
  - `tool/check_secrets.py`: bắt cả khoá Claude (`sk-ant-…`).
  - Tài liệu: `docs/CHE_DO_ONLINE.md`, `docs/MODEL_CONTRACT.md`.
  - Không đổi: cách ghép đĩa, số dinh dưỡng (vẫn lấy từ CSV), database.
  - Rủi ro: gọi Claude tốn tiền thật; chưa đo trên bộ ảnh thử.
- **Đặc tả:**
  - Chọn được 5 model: Lite 3.5, Hydrogen 4, Haiku 5.5, Sonnet 5.5, Opus
    5.5. Lựa chọn Flash 3.8 đã lưu thành Hydrogen.
  - Model Claude cần khoá Claude, dán trong Cài đặt, lưu tách khỏi khoá
    Gemini; thiếu khoá của model đang chọn thì không bật được.
  - Claude trả cùng schema (21 lớp + `other`, `name`, `grams`). Từ chối
    (`refusal`) hay bị cắt (`max_tokens`) thì báo rõ và dùng kết quả trên
    máy.
  - Không khoá nào nằm trong repo hay APK.
- **Thiết kế:**
  - Gọi `POST https://api.anthropic.com/v1/messages` bằng HTTP thô (Dart
    không có SDK chính thức), header `x-api-key`,
    `anthropic-version: 2026-10-21`. Ảnh là content block `image` base64,
    đặt trước câu lệnh. Ép JSON bằng `output_config.format`
    (`json_schema`), không prefill, không `temperature`, `max_tokens` 4096.
  - `effort: low` cho cả ba model (Opus 5.5 không tắt được suy nghĩ). Sonnet
    và Opus gửi `fallbacks: "default"` với header
    `server-side-fallback-2026-07-01`, theo skill claude-api; Haiku 5.5
    không có fallback phía server.
  - Quá tải (500, 503, 529, hết giờ): hỏi lại rồi chuyển sang model nhanh
    hơn cùng nhà cung cấp (Sonnet, Opus sang Haiku), để không cần khoá
    khác. 429: tạm ngừng model đó 1 phút. 401, 403: báo khoá sai.
  - Phương án đã cân nhắc: dự phòng sang Gemini Lite khi Claude quá tải.
    Không chọn vì người thử có thể chỉ có khoá Claude.
- **Kiểm thử:**
  - `test/online_claude_test.dart`, 12 test: model đọc từ JSON; request
    đúng URL, header, ảnh, câu lệnh, schema đóng, effort, không prefill;
    Sonnet, Opus có fallback; đọc câu trả lời; refusal; max_tokens; 429 tạm
    ngừng; 529 hỏi lại rồi Haiku trả lời; khoá sai; khoá Claude tách khoá
    Gemini; cần đúng khoá của model; lời đồng ý cũ phải hỏi lại.
  - `test/online_recognizer_test.dart`: test mới "a saved Flash 3.8 choice
    becomes Hydrogen 4"; `test/online_key_test.dart`: ô khoá Claude trong
    Cài đặt.
  - `tool/test_check_secrets.py`: thêm test khoá Claude (5/5 qua).
  - `flutter gen-l10n`, `flutter analyze` sạch, `dart format` sạch,
    `flutter test` 330 test qua (trước 317), 45 ảnh màn hình vẽ không tràn,
    `python tool/check_vn_food.py` OK, `check_secrets.py repo` sạch.
- **Chưa làm:** chưa gọi API thật (chưa có khoá trên máy này, và đo tốn
  tiền). Đề xuất đo Hydrogen và ba model Claude trên 459 ảnh test như đã đo
  Lite; ước tính thô Haiku khoảng 0,1 USD, Sonnet 2–3 USD, Opus từ 5 USD.
  Chờ người dùng duyệt.
