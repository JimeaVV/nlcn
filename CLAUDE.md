# MacroRunner – hướng dẫn cho Claude

App Android chạy offline: gợi ý thực đơn, bài tập, Progressive Overload, và
chụp ảnh món ăn để nhận diện món, ước lượng dinh dưỡng. Đồ án NLCN, nhóm 2
người (phân công ở `docs/PHAN_CONG.md`):

- **Người A** (JimeaVV): app Flutter và dữ liệu dinh dưỡng.
- **Người B**: train model nhận diện món ăn.

Tên hiển thị là MacroRunner (tên dưới icon, thanh đầu app, thông báo,
widget). Trong code vẫn giữ tên cũ OptiFit: package `optifit`, applicationId
`io.github.jimeavv.optifit`, class `OptiFitApp`. Không đổi applicationId: đổi
thì Android coi là app khác, không cài đè được và mất dữ liệu. Logo vẽ bằng
`tool/brand/make_logo.py`; file APK đặt tên `MacroRunner-...apk`.

## Cấu trúc
- `lib/`: app Flutter.
  - `screens/`: các màn hình.
  - `services/`: database, đọc dataset, model nhận diện.
    - `food_model.dart`: đọc `MODEL_CARD.md` và các file nhãn.
    - `tflite_food_recognizer.dart`: chạy model TFLite.
  - `engine/`: thuật toán gợi ý.
  - `l10n/`: bản dịch, sinh bằng `flutter gen-l10n`.
- `assets/models/`: model app đang dùng: `food_v1.tflite`, `dishes.txt`,
  `components.txt`, `MODEL_CARD.md`. Model phát hiện món trên đĩa (YOLO,
  không bắt buộc): `detector.tflite`, `detector_classes.txt`,
  `DETECTOR_CARD.md`. Model phân loại thịt chạy trên khung của nó (không
  bắt buộc): `meat_classifier.tflite`, `meat_classes.txt`, `MEAT_CARD.md`.
- `assets/data/vn_food/`: CSV món Việt, thành phần và khẩu phần, có nguồn.
- `tool/train/`: notebook train model.
  - Code gốc là `train_food_model.py`. File `.ipynb` được sinh từ đó.
  - Thử nhanh nằm trong `tool/train/test/`.
  - Model phát hiện món: `train_detector.py`, thử bằng
    `tool/train/test/smoke_detector.py` (cần `ultralytics==8.4.185`).
    Khung tự động cho nó: `autolabel_detector.py` (Grounding DINO), thử bằng
    `tool/train/test/smoke_autolabel.py` (cần thêm `transformers`).
  - Model phân loại thịt chạy trên khung detector (contract mục 9):
    `train_meat_classifier.py`, thử bằng
    `tool/train/test/smoke_meat_classifier.py`. Chọn ngưỡng và đo lợi ích
    bằng `eval_meat_classifier.py` trên khung của detector thật.
- `docs/MODEL_CONTRACT.md`: thỏa thuận giữa app và model (đang ở 1.10): danh
  sách món, thành phần, định dạng đầu vào và đầu ra, các dòng trong
  `MODEL_CARD.md`.
- `webapp/`: app web (React, TypeScript, three.js), chạy trên Vercel. Không
  dùng code Flutter. Đọc `docs/web_react/BUILD.md` trước khi sửa.
  - `src/engine/`: bản port của `lib/engine`. Sửa một bên thì sửa bên kia,
    rồi chạy `dart run tool/web/engine_parity.dart` và `npm test`.
  - `src/food/`: tra tên món trong `assets/data/foods`. Server quét dùng
    chung qua `node tool/food_db/sync_matcher.mjs`.
- `api/`, `web_relay/`: hàm quét ảnh trên Vercel (`docs/WEB_VERCEL.md`).
- `backend/`: bản Python gốc, chỉ giữ để tham khảo thuật toán. App không cần
  nó.

## Lệnh thường dùng
CI (`.github/workflows/ci.yml`) chạy các lệnh dưới đây; chạy đủ trước khi
commit code app:

```bash
flutter gen-l10n        # sau khi sửa lib/l10n/*.arb; CI báo lỗi nếu quên
flutter analyze
flutter test
python tool/check_vn_food.py   # sau khi sửa assets/data/vn_food hoặc DISHES
python tool/food_db/check.py   # sau khi sửa assets/data/foods
```

App web và server quét:

```bash
npm test                          # web_relay
npm test --prefix webapp
npm run build --prefix webapp     # kiểm tra kiểu rồi build
```

Notebook train:
- Sửa `tool/train/train_food_model.py`, rồi chạy
  `python tool/train/make_notebook.py` để sinh lại `train_food_model.ipynb`.
- Commit cả hai file.
- Kiểm tra bằng `python tool/train/test/smoke_test.py`. Cần Python có
  tensorflow 2.18 và pillow. Xem skill `train-notebook`.

Build APK cho điện thoại: xem skill `build-apk`.

Sửa giao diện: chạy skill `ui-screenshots` để vẽ các màn ra PNG trên máy
tính (`flutter test tool/ui_screenshots --update-goldens`), rồi nhờ agent
`ui-reviewer` rà các quy tắc giao diện trước khi commit.

## Quy tắc
- **Nhật ký:** mọi thay đổi đều ghi thêm một mục vào
  `docs/QUA_TRINH_THUC_HIEN.md`, bằng tiếng Việt, đặt trước dòng `---` của mục
  "3. Việc còn tồn đọng". Tiêu đề dạng `### YYYY-MM-DD · <việc đã làm>`, nội
  dung nêu vì sao, đã làm gì, đã kiểm tra thế nào. Nhật ký này dùng để viết
  báo cáo.
- **Commit:**
  - Tiêu đề tiếng Anh, thể mệnh lệnh, ngắn gọn, kèm một đoạn giải thích vì
    sao.
  - Không thêm `Co-Authored-By: Claude` vào commit, không thêm "Generated with
    Claude Code" vào PR.
  - Chỉ push hoặc merge khi được bảo.
- **Bí mật:** không đọc, in hay commit `android/key.properties`, keystore
  hoặc mật khẩu ký app.
- **Dinh dưỡng:** mọi số liệu phải có nguồn trong CSV. Số nào là ước lượng
  thì ghi rõ là ước lượng. `check_vn_food.py` kiểm tra phần này.
- **Contract:** đổi danh sách món, thành phần hay định dạng model thì phải
  cập nhật cùng lúc:
  - `docs/MODEL_CONTRACT.md` (tăng số phiên bản)
  - `DISHES` và `DISH_PARTS` trong notebook
  - các CSV trong `assets/data/vn_food`
  - `tool/vn_food_recipes.py`

  Rồi chạy `check_vn_food.py`. Agent `model-contract-reviewer` kiểm tra việc
  này.
- **Giao diện:** không dùng hình ảnh, tên hay thương hiệu của CD Projekt Red
  hoặc Cyberpunk: Edgerunners.
- **Điện thoại:** không chụp màn hình điện thoại khi chưa hỏi người dùng.
- **Train trên Kaggle hoặc Colab:** người dùng tự chạy. Claude chỉ chuẩn bị
  notebook và đọc log họ dán vào. Log Kaggle thường hiện trễ. Colab miễn phí
  ngắt sau khoảng 5 giờ; notebook tự dừng gọn và lần chạy sau train tiếp.

## Cách trả lời
Người dùng viết tiếng Việt, thường ngắn và kiểu nhắn tin. Trả lời bằng tiếng
Việt, rõ ràng, đưa con số cụ thể khi ước tính thời gian hay kết quả.
