# Kế hoạch bảo trì MacroRunner (Project 2, môn Bảo trì phần mềm)

## 1. Phần mềm được bảo trì
- **Tên:** MacroRunner, app Android gợi ý thực đơn, bài tập và nhận diện món
  ăn qua ảnh. Trong code vẫn là OptiFit (package `optifit`, applicationId
  `io.github.jimeavv.optifit`).
- **Mã nguồn:** <https://github.com/JimeaVV/nlcn>. Bản gốc trước bảo trì là
  commit `1b70f48` trên `main`, đánh dấu bằng tag `baotri-goc`.
- **Quy mô bản gốc:** 75 file Dart trong `lib/` (khoảng 17.600 dòng), 37
  file test, 10 màn hình, 3 model TFLite (nhận diện món, phát hiện món trên
  đĩa, phân loại thịt), chế độ Gemini online cho bản dev test.
- **Nhánh bảo trì:** `baotri/project2`. Mọi thay đổi của môn này nằm ở nhánh
  đó, có nhật ký riêng là [NHAT_KY_BAO_TRI.md](NHAT_KY_BAO_TRI.md). Nhờ vậy
  phần làm cho môn Bảo trì tách khỏi phần đã làm cho đồ án NLCN.

## 2. Quy trình cho mỗi yêu cầu thay đổi (CR)
1. **Tiếp nhận:** ghi CR vào bảng ở mục 3 kèm căn cứ (log, ảnh, đoạn code).
2. **Tái hiện:** chạy bản gốc trên điện thoại hoặc bằng test, ghi lại cách
   tái hiện và kết quả. CR nào không tái hiện được thì đổi loại hoặc bỏ.
3. **Phân tích ảnh hưởng:** liệt kê file, màn hình, test, tài liệu bị ảnh
   hưởng và rủi ro.
4. **Đặc tả:** hành vi mong muốn, viết thành tiêu chí kiểm thử được.
5. **Thiết kế:** cách sửa, phương án đã cân nhắc và lý do chọn.
6. **Cài đặt:** sửa trên nhánh `baotri/project2`, mỗi CR một hoặc vài commit
   có mã CR trong tiêu đề.
7. **Kiểm thử:** test tự động, cộng thêm thử trên điện thoại với CR có giao
   diện hoặc thông báo. CI (`flutter analyze`, `flutter test`,
   `check_vn_food.py`) phải qua.
8. **Ghi nhật ký:** mỗi CR một mục trong `NHAT_KY_BAO_TRI.md`, dùng để viết
   báo cáo Word.

## 3. Danh sách yêu cầu thay đổi
Cột "Kiểm chứng" cho biết căn cứ đã có tới đâu. CR ghi "cần tái hiện" sẽ
được thử lại ở bước 2 trước khi làm.

### 3.1. Corrective (sửa lỗi)
| Mã | Vấn đề | Căn cứ | Phần bị ảnh hưởng | Kiểm chứng |
|---|---|---|---|---|
| CR-C1 | Detector báo dưa leo, cà chua trên đĩa không có hai món này | Ngưỡng `threshold_box_dua_leo_ca_chua: 0.16` trong `assets/models/DETECTOR_CARD.md`; một ảnh thật hiện khung "Cucumber, tomato 31%" sai | `DETECTOR_CARD.md`, đo bằng `tool/eval` trên 459 ảnh test | Có ảnh lỗi; cần đo để chọn ngưỡng mới |
| CR-C2 | Hết lượt Gemini trong ngày (HTTP 429) nhưng lần quét nào app vẫn gửi request, dù đã biết sẽ bị từ chối | `docs/CHE_DO_ONLINE.md` mục 6 ghi chưa làm việc tạm ngừng tới nửa đêm giờ Thái Bình Dương; `online_recognizer.dart` chỉ ném `OnlineFailure.quota` | `lib/services/online_recognizer.dart`, màn quét | Đọc code; cần tái hiện bằng test |
| CR-C3 | Thông báo nhắc tới trễ và dồn một lúc: lúc 22:49 ngày 02/11 hiện cùng lúc nhắc bữa tối và 2 nhắc uống nước, trong khi bữa tối mặc định là 19:30 và khung nhắc nước mặc định kết thúc lúc 22:00 | Ảnh chụp màn hình khoá; lịch nhắc dùng `AndroidScheduleMode.inexactAllowWhileIdle` (`reminder_service.dart`, `water_reminder_service.dart`) | Hai service nhắc, quyền Android, màn Cài đặt | Cần tái hiện, kiểm tra giờ người dùng đã đặt |

### 3.2. Adaptive (thích nghi với môi trường)
| Mã | Vấn đề | Căn cứ | Phần bị ảnh hưởng | Kiểm chứng |
|---|---|---|---|---|
| CR-A1 | Khoá Gemini nằm trong APK, ai có file APK đều lấy được | `String.fromEnvironment('GEMINI_API_KEY')`; kiểm tra build 162 thấy khoá trong `libapp.so` | `online_recognizer.dart`, cách build, Cài đặt | Đã kiểm chứng |
| CR-A2 | Tên model Gemini đổi liên tục, mỗi lần đổi phải sửa code, chuỗi hiển thị, test và hợp đồng | Đổi Flash 3.8 sang Gemini 4 Hydrogen (commit `2f7dfe9`, ngoài nhánh này) chạm 13 file | `OnlineModel` enum, `online_classes.json`, l10n | Đã kiểm chứng |
| CR-A3 | Nhắc uống nước chỉ được xếp 7 ngày; không mở app quá 7 ngày thì hết nhắc | `waterReminderDays = 7`; màn Cài đặt dặn "mở app ít nhất 7 ngày một lần" | `water_reminder_service.dart` | Đã kiểm chứng; hướng sửa là lịch lặp hoặc tác vụ nền |
| CR-A4 | Thư viện cũ: 47 package có bản mới không tương thích; `tflite_flutter 0.12.1` lỗi với model INT8 | Kết quả `flutter pub get`; `MODEL_CONTRACT.md` mục 7.2 | `pubspec.yaml`, code dùng thư viện | Đã kiểm chứng |
| CR-A5 | Model online không theo kịp môi trường: Gemini 4 Hydrogen đã ra nhưng model "strong" trên nhánh này vẫn là `gemini-3.8-flash`; người dùng có khoá Claude API nhưng app chỉ gọi được Gemini | Yêu cầu của người dùng qua phiên NLCN (2026-11-30); bên NLCN đã đổi sang Hydrogen ở commit `2f7dfe9`, đo một ảnh: thinking low 3,8 s, không đặt 59,4 s | `online_recognizer.dart`, `online_classes.json`, Cài đặt, l10n, `check_secrets.py` | Đã kiểm chứng |

### 3.3. Perfective (hoàn thiện)
| Mã | Vấn đề | Căn cứ | Phần bị ảnh hưởng | Kiểm chứng |
|---|---|---|---|---|
| CR-P1 | Không có biểu đồ tiến bộ cho từng bài tập, chỉ có danh sách log Progressive Overload | `history_screen.dart` chỉ liệt kê log; biểu đồ duy nhất là cân nặng (`weight_trend_chart.dart`) | Màn Lịch sử, database | Đã kiểm chứng |
| CR-P2 | Dữ liệu bài tập ít: 96 bài, chỉ 9 bài mức Pro | `assets/data/recommendations.json` | Dữ liệu, thuật toán gợi ý bài tập | Đã kiểm chứng |
| CR-P3 | Gemini có đoán số gam nhưng app bỏ qua, người dùng phải tự chỉnh khẩu phần | Trường `grams` trong `online_recognizer.dart`; `CHE_DO_ONLINE.md` mục 8 chưa làm | Màn kết quả quét | Cần đo số gam đoán với khối lượng cân thật trước |

### 3.4. Preventive (phòng ngừa)
| Mã | Vấn đề | Căn cứ | Phần bị ảnh hưởng | Kiểm chứng |
|---|---|---|---|---|
| CR-V1 | Không có gì tự động chặn việc lộ khoá Gemini lên repo hoặc vào APK phát hành | Việc kiểm tra khoá đang làm bằng tay mỗi lần build | `.github/workflows/ci.yml`, `release.yml` | Đã kiểm chứng |
| CR-V2 | CI không kiểm tra `dart format` và không chạy ảnh golden giao diện | Lần đổi sang Hydrogen, `dart format` sắp lại cả 3 file; golden trong `tool/ui_screenshots` chỉ chạy tay | `ci.yml` | Đã kiểm chứng |
| CR-V3 | `scan_result_screen.dart` dài 1.291 dòng, khó sửa mà không làm hỏng chỗ khác | Kích thước file | Màn kết quả quét và test của nó | Đã kiểm chứng |

Tổng cộng 3 corrective, 5 adaptive, 3 perfective, 3 preventive. Đề bài cần
tối thiểu 3, 3, 3, 2, nên còn dư để bỏ CR nào không tái hiện được hoặc quá
lớn.

CR-A5 thêm ngày 2026-11-30, sau khi 13 CR đầu đã xong. Xếp vào thích ứng
(adaptive), không phải hoàn thiện, vì nguyên nhân nằm ở môi trường bên
ngoài: Google ra model Gemini mới, và có thêm một nhà cung cấp AI người dùng
đã có khoá. Chức năng của app (nhận món từ ảnh, số gam, số dinh dưỡng lấy từ
CSV) giữ nguyên; chỉ nơi gửi ảnh và cách gọi thay đổi theo môi trường. Đây
cũng là phần tiếp nối CR-A1 (khoá không nằm trong APK) và CR-A2 (model khai
báo trong `online_classes.json`).

## 4. Thứ tự làm đề xuất
1. Tái hiện CR-C1, C2, C3 trên bản gốc. Đây là phần "cài đặt, sử dụng, tìm
   hạn chế" của đề bài.
2. Làm CR-V1 và CR-V2 sớm, để các CR sau được CI kiểm tra.
3. Corrective, rồi adaptive, rồi perfective.
4. CR-V3 làm trước CR-P3, vì P3 sửa đúng màn kết quả quét.

## 5. Việc nhóm cần chốt
- Thầy đồng ý cho dùng một app vừa là đồ án NLCN vừa là project môn Bảo trì.
- Xác nhận phân công ở mục 6 (hai thành viên như Project 1, có thể đổi
  người giữa hai phần).
- Hạn nộp báo cáo và ngày thuyết trình, để chia mốc thời gian.

## 6. Phân công
CR được chia theo vùng code, để hai người ít sửa chung một file và mỗi
người đều có đủ bốn loại bảo trì để trình bày.

| Thành viên | Vùng code | CR phụ trách |
|---|---|---|
| Nguyễn Chí Trường Giang (B2303868) | Gemini online và màn quét: `online_recognizer.dart`, `scan_result_screen.dart`, cách build, CI chặn lộ khoá | C2, A1, A2, A5, P3, V1, V3 (7 CR: 1 sửa lỗi, 3 thích nghi, 1 hoàn thiện, 2 phòng ngừa) |
| Nguyễn Khánh Vinh (B2303908) | Model nhận diện, thông báo nhắc, bài tập, thư viện, CI chung: `assets/models`, `tool/eval`, hai service nhắc, `history_screen.dart`, `recommendations.json`, `pubspec.yaml`, `ci.yml` | C1, C3, A3, A4, P1, P2, V2 (7 CR: 2 sửa lỗi, 2 thích nghi, 2 hoàn thiện, 1 phòng ngừa) |

Lý do ghép như vậy:
- C2, A1, A2, V1 cùng sửa phần Gemini, một người làm thì không đụng nhau. V1
  kiểm tra đúng việc A1 làm (khoá không còn trong APK).
- V3 tách `scan_result_screen.dart` trước, rồi P3 sửa trên màn đã tách, nên
  để cùng một người.
- C3 và A3 cùng sửa hai service nhắc.
- A4 nâng thư viện là CR rủi ro nhất. Người làm A4 cũng làm V2 (CI kiểm tra
  format và golden), để có CI bắt lỗi khi nâng thư viện.
- Giang ít CR hơn nhưng V3 là phần tách file lớn nhất.

Việc chung của cả hai:
- Mỗi người tái hiện CR sửa lỗi của mình trên bản gốc (`baotri-goc`).
- Mỗi người viết phần báo cáo cho CR của mình: phân tích ảnh hưởng, đặc tả,
  thiết kế, kiểm thử.
- Cả hai cùng làm kế hoạch bảo trì, slide, kịch bản demo và thuyết trình.
- Thứ tự chung: V1 (Giang) và V2 (Vinh) làm trước để CI kiểm tra các CR sau.
  Khi A4 đổi `pubspec.yaml`, Giang cập nhật nhánh theo trước khi làm tiếp.
