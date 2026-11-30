# Chế độ nhận diện online (tùy chọn): thiết kế

Trạng thái: **đã làm cho bản dev test** (2026-11-02). Bản làm khác thiết kế
ban đầu ở chỗ key: dùng key của nhóm đưa vào lúc build, không bắt người dùng
nhập (mục 4). Số liệu dẫn tới thiết kế này nằm trong
`docs/QUA_TRINH_THUC_HIEN.md`, mục "2026-11-02 · So detector với Gemini trên
cùng 459 ảnh cơm phần".

Trên 459 ảnh cơm phần, so ở cùng mức báo sai (khoảng 0.6 món sai mỗi ảnh):

| | Gemini 3.5 Flash-Lite | Detector |
|---|---|---|
| Món tìm được | 76.5% | 65.6% |
| Gà tìm được | 116/144 | 81/144 |

Đổi lại, Gemini cần mạng, mất khoảng 2.4 s mỗi ảnh và gửi ảnh ra khỏi máy.
Vì vậy Gemini chỉ là chế độ thêm, người dùng tự bật; app vẫn chạy offline
như cũ.

## 1. Nguyên tắc

1. **Offline là mặc định.** Khi chưa bật, app không gửi gì lên mạng, giống
   hiện nay.
2. **Ảnh chỉ rời máy khi người dùng đã đồng ý.** Phải có đủ ba điều kiện:
   công tắc đang bật, có key, và người dùng đã bấm đồng ý trong hộp thoại ở
   mục 5.
3. **Không có kết quả online thì dùng kết quả offline.** Áp dụng khi mất
   mạng, quá thời gian chờ, lỗi, hết lượt gọi hoặc JSON hỏng. Lúc đó app
   dùng kết quả của detector và báo một dòng ngắn cho người dùng.
4. **Repo không chứa key.** Key chỉ có trong bản dev test, đưa vào lúc build
   (mục 4). Bản build không có key (CI, release) không có chế độ online.
5. **Gemini chỉ cho biết tên món, không cho số dinh dưỡng.**
   - Gemini trả lớp (một trong 21 lớp của detector) và số gam.
   - Kcal và macro vẫn tính từ CSV trong `assets/data/vn_food`, qua
     `detectorFoods` như với detector.
   - Món Gemini xếp vào `other` không có số dinh dưỡng nào. App chỉ hiện tên
     món và để người dùng tự thêm.
6. **Chung contract với detector.** Gemini dùng cùng danh sách lớp
   (`detector_classes.txt`), cùng mô tả lớp và cùng câu lệnh với
   `tool/eval/gemini_compare.py`. Như vậy số đo được ở trên vẫn đúng cho
   app.

## 2. Luồng quét

`ScanResultScreen._recognize()` hiện chạy song song detector và model nhận
món. Khi bật online, có thêm việc thứ ba chạy cùng lúc:

```
chụp ảnh ─┬─ detector (≈0.2 s) ───────────────┐
          ├─ model nhận món (đĩa một món) ────┼─► dựng đĩa
          └─ Gemini (≈2.4 s, tối đa 8 s) ─────┘
```

- **Gemini trả lời kịp:** dựng đĩa bằng `ScanPlate.online(...)` (mục 3).
  - Khung của detector vẫn vẽ trên ảnh, nhưng chỉ cho những lớp mà Gemini
    cũng thấy.
  - Món chỉ Gemini thấy thì vẫn có dòng trong danh sách, chỉ không có khung.
- **Gemini lỗi hoặc quá thời gian chờ (mục 6):** dựng đĩa như hiện nay, từ
  detector. Hiện một snackbar, ví dụ "Gemini đang quá tải, đã dùng nhận diện
  trên máy".
- **Trong lúc chờ:** hiệu ứng quét vẫn chạy và có nút "Dùng kết quả
  trên máy", để người dùng không phải chờ hết thời gian khi mạng chậm. Bấm
  nút thì app cũng ngừng thử lại.
- Không hiện kết quả offline trước rồi mới thay bằng kết quả online, vì
  người dùng có thể đang sửa đĩa thì bị thay mất.
- Kết quả ghi rõ model đã trả lời ("Lite 3.5 thấy 2 món", "Hydrogen 4 thấy
  2 món", "Haiku 5.5 thấy 2 món"), vì 76,5% là số của Lite, các model khác
  chưa đo. Nếu model đã chọn không trả lời được thì ghi model nào đã nhận
  thay.
- Ghi nhật ký ăn vẫn dùng `FoodLogSource.camera`, không cần sửa database.

## 3. Từ câu trả lời của Gemini tới đĩa

Câu trả lời có dạng `{"foods": [{"class", "name", "grams"}]}`, đúng schema
đã đo. Không thêm trường nào, để câu hỏi giữ nguyên như lúc đo.

`ScanPlate.online(data, codes, detection)` làm giống `ScanPlate.detected`.
`codes` là các lớp Gemini nêu, mỗi lớp một lần. `detection` là kết quả của
detector chạy cùng lúc.

- `class` được đổi sang thành phần bằng `detectedComponent()`, vẫn qua
  `detectorFoods` và `detectorVariantFoods`. Món trùng chỉ giữ một dòng.
- Lượng ăn:
  - **Bản đầu dùng `typicalPortion` như detector, không dùng số gam của
    Gemini.** Số gam của Gemini chưa được đo.
  - Từ CR-P3 (`docs/bao_tri`), món tính theo gam có thêm nút "Dùng số gam
    Gemini đoán: … g (chưa kiểm chứng)", làm tròn tới 10 g. Mặc định vẫn là
    khẩu phần thường, người dùng bấm thì mới dùng số của Gemini. Món đếm
    theo cái và món Gemini không đoán gam thì không có nút.
  - Khi đã so số gam Gemini đoán với số cân thật của Nutrition5k (mục 8), và
    sai số nhỏ hơn `typicalPortion`, thì mới dùng số gam Gemini, giới hạn
    trong khoảng 0.25–3 lần khẩu phần thường. Lúc đó số này vẫn ghi là "ước
    lượng" và người dùng sửa được.
  - Món đếm theo cái (`trung`, `cha_gio`, `banh_mi_o`, contract §7.3)
    lấy số khung của detector nếu detector cũng thấy món đó, không thì lấy
    khẩu phần thường.
  - Nếu sau này muốn Gemini đếm, phải thêm trường `count` vào schema, đo lại
    và tăng phiên bản contract.
- `confidence`: Gemini không trả điểm tin cậy, nên để `null`. Không tự đặt ra
  một điểm số.
- Món loại `other` hiện thành một dòng "Gemini còn thấy: …", chỉ có tên,
  không có số kcal nào. Muốn ghi thì người dùng thêm bằng tay như mọi món.
- Gemini trả lời nhưng không nêu lớp nào của detector (chỉ có `other`, hoặc
  danh sách rỗng): app dùng đĩa của detector như khi không có câu trả lời,
  nhưng không báo lỗi.
- Khung vẽ trên ảnh vẫn là khung của detector, nhưng chỉ vẽ cho các lớp
  Gemini cũng nêu.

## 4. Key Gemini

**Từ CR-A1 (`docs/bao_tri`, 2026-11-25), không bản build nào chứa key.**
Trước đó key của nhóm được đưa vào lúc build (người dùng quyết định ngày
2026-11-02, vì người dùng thường không biết API key là gì). Cách đó có rủi
ro: ai có file APK cũng lấy được key ra. CR-V1 đã kiểm chứng điều này: quét
build 163 thấy key nằm trong `libapp.so`.

- Bản dev test build với cờ bật chế độ online, cờ này không phải bí mật:

  ```
  flutter build apk --dart-define=ONLINE_MODE=true
  ```

- Trong Cài đặt, thẻ nhận diện online có ô dán key Gemini và, từ CR-A5,
  ô dán key Claude riêng. Người thử dán key của nhóm (hoặc key của mình)
  một lần.
  - Key Claude kiểm tra dạng `sk-ant-…`, lưu bằng `flutter_secure_storage`
    dưới tên riêng (`claude_api_key`), tách khỏi key Gemini: xoá key này
    không đụng key kia.
  - Công tắc gửi ảnh chỉ mở khi đã có key của nhà cung cấp chạy model đang
    chọn; thiếu thì Cài đặt ghi "Model này cần khoá Claude/Gemini".
  - App kiểm tra key đúng dạng của Google (`AIza` và 35 ký tự) rồi mới lưu.
  - Key lưu bằng `flutter_secure_storage`: dữ liệu được mã hoá bằng khoá
    trong Android Keystore, nằm ngoài SharedPreferences và ngoài file sao
    lưu của app.
  - Sau khi lưu, app chỉ hiện 4 ký tự cuối, có nút xoá key.
  - Chưa có key thì công tắc gửi ảnh bị khoá.
- Build không có `ONLINE_MODE` (CI, release) thì thẻ Gemini bị ẩn, app không
  đọc key và không gọi mạng.
- Key vẫn là của project miễn phí: bị lộ thì xoá key trong AI Studio, tạo
  key mới rồi dán lại trên các máy thử, không phải build lại.
- Hạn mức Flash-Lite là 15 lần gọi một phút và 500 lần một ngày, tính
  chung cho mọi máy dùng cùng key.

## 5. Quyền riêng tư

- **Hộp thoại đồng ý** hiện khi người dùng bật công tắc lần đầu, và hiện lại
  nếu nội dung hộp thoại đổi. Nội dung nói rõ:
  - ảnh món ăn được gửi tới Google (Gemini API);
  - với key miễn phí, Google có thể dùng ảnh để cải thiện sản phẩm của họ;
  - app không gửi vị trí hay thông tin cá nhân nào;
  - có thể tắt bất cứ lúc nào trong Cài đặt.

  Bấm "Hủy" thì công tắc vẫn tắt. Đã đồng ý rồi thì tắt, bật lại không hỏi
  nữa; đổi `OnlineRecognizer.consentVersion` thì hỏi lại.
- **Ảnh gửi đi đã được xử lý lại.**
  - Ảnh được xoay đúng chiều (`bakeOrientation`), thu về cạnh dài tối đa
    1024 px, rồi lưu lại thành JPEG mới bằng package `image`.
  - Nhờ vậy mọi EXIF (vị trí GPS, máy chụp) bị bỏ đi.
  - Ảnh gốc không rời máy.
- Request gửi kèm `store: false`, để Google không giữ cuộc hội thoại.
- **Quyền INTERNET:**
  - Trước đây `android/app/src/main/AndroidManifest.xml` không xin quyền này,
    nên bản release hoàn toàn offline.
  - Nay đã thêm, vì chế độ online cần.
  - Báo cáo cần ghi rõ: app có quyền mạng, nhưng chỉ dùng khi bản build có
    key và người dùng bật chế độ online.

## 6. Gọi API

- Gọi thẳng Interactions API qua REST:
  `POST https://generativelanguage.googleapis.com/v1beta/interactions`, key
  đặt trong header `x-goog-api-key`.
- Dùng `dart:io` `HttpClient`, nên không cần thêm package `http`. Trong test
  thì thay bằng client giả.
- Model `gemini-3.5-flash-lite` là model đã đo và là mặc định
  (`OnlineModel.lite`).
- Từ CR-A2 (`docs/bao_tri`), mục `models` trong
  `assets/models/online_classes.json` ghi mỗi loại (`lite`, `strong`) là
  model Gemini nào: id gửi lên API, tên hiện trong app, đã đo hay chưa,
  `thinking_level` và ghi chú vi/en. Đổi sang model Gemini mới thì chỉ sửa
  mục này; code, chuỗi giao diện và test đều đọc từ đây.
- Trong Cài đặt có thể đổi sang `gemini-4-hydrogen` (`OnlineModel.strong`,
  CR-A5 trong `docs/bao_tri`, 2026-11-30; trước đó là `gemini-3.8-flash`).
  - Người dùng muốn thử Gemini 4, dù chưa được đo trên bộ ảnh thử.
  - Model này suy nghĩ trước khi trả lời, nên app gửi
    `thinking_level: low` và chờ tối đa 20 giây thay cho 8 giây. Với một ảnh
    test (request giống app), đặt `low` thì trả lời sau 3,8 giây và nhận ra
    cơm, gà; không đặt thì mất 59,4 giây.
  - Giá và giới hạn gói miễn phí: chưa đo.
  - Ai đã chọn Flash 3.8 (lưu id `gemini-3.8-flash` hoặc loại `strong`) thì
    app tự chuyển sang Hydrogen.
  - Muốn đo thì chạy `gemini_compare.py --model gemini-4-hydrogen --thinking
    low`.
- **Model Claude (CR-A5):** có thể chọn `claude-haiku-5-5`,
  `claude-sonnet-5-5`, `claude-opus-5-5` (`OnlineModel.haiku`, `sonnet`,
  `opus`). Khai báo trong `online_classes.json` như model Gemini, thêm
  `"provider": "anthropic"`, `effort` và `server_fallback`. Chưa model nào
  được đo.
  - Gọi Messages API bằng HTTP thô (Dart không có SDK chính thức):
    `POST https://api.anthropic.com/v1/messages`, header `x-api-key`,
    `anthropic-version: 2026-10-21`, `content-type: application/json`.
  - Request: ảnh (content block `image`, base64 JPEG) rồi đúng câu lệnh của
    Gemini. Câu trả lời bị ép theo schema bằng `output_config.format`
    (`json_schema`), cùng 21 lớp + `other`, `name`, `grams`; mọi object có
    `additionalProperties: false`. Không prefill câu trả lời, không gửi
    `temperature`. `max_tokens` 4096 để đủ chỗ cho phần suy nghĩ.
  - `output_config.effort: low` cho cả ba model. Opus 5.5 không tắt được
    suy nghĩ, effort thấp giúp nó trả lời nhanh hơn.
  - Sonnet và Opus gửi `fallbacks: "default"` (header
    `anthropic-beta: server-side-fallback-2026-07-01`): khi model từ chối vì
    lý do an toàn, API tự chạy lại bằng model dự phòng Anthropic khuyên
    dùng. Haiku 5.5 không có fallback phía server.
  - App đọc `stop_reason` trước khi đọc nội dung: `refusal` thì báo "Claude
    từ chối ảnh này" (`OnlineFailure.refused`), `max_tokens` thì báo lỗi; cả
    hai đều chuyển sang kết quả offline.
  - Lỗi: 429 thì tạm ngừng gọi model đó 1 phút (Claude không có hạn mức
    theo ngày như Gemini); 500, 503, 529 là quá tải; 401, 403 là khoá sai.
  - Giá (mỗi 1 triệu token vào/ra): Haiku 0,10/0,50 USD, Sonnet 2/10 USD,
    Opus 4/20 USD.
- **Quá tải (503, 529 hoặc quá thời gian chờ):** Flash 3.8 từng gặp liên tục,
  đo ở `docs/QUA_TRINH_THUC_HIEN.md` (2026-11-04).
  - App hỏi lại cùng model, tối đa 2 lần, cách 1 giây rồi 3 giây, nếu còn
    đủ ít nhất 4 giây.
  - Vẫn lỗi thì chuyển sang model nhanh hơn của cùng nhà cung cấp (cùng
    khoá): Hydrogen sang Lite, Sonnet hoặc Opus sang Haiku. Lựa chọn trong
    Cài đặt không đổi.
  - Tổng thời gian chờ: Lite 20 giây, Hydrogen 30 giây, Haiku 25 giây,
    Sonnet 35 giây, Opus 45 giây. Phần thời gian của model dự phòng được
    giữ lại cho nó.
- **Không gửi lại khi gặp 429:** báo hết lượt và chuyển ngay sang kết quả
  offline, kể cả khi model dự phòng còn lượt.
  - Sau 429, model đó tạm ngừng gọi (CR-C2, `docs/bao_tri`). Các lần quét
    sau báo hết lượt và dùng kết quả offline ngay, không gửi request.
    Thời điểm gọi lại đọc từ lỗi của Google (`quotaResumesAt`):
    - hạn mức theo ngày (`quotaId` có `PerDay`): tới nửa đêm giờ Los
      Angeles, lúc Google đặt lại hạn mức;
    - có `retryDelay` (ví dụ hạn mức theo phút): sau khoảng đó;
    - không đọc được: sau 1 phút.
  - Mỗi model có mốc riêng, lưu trong SharedPreferences nên mở lại app vẫn
    giữ. Flash hết lượt thì chuyển sang Lite trong Cài đặt vẫn gọi được.
- Mỗi lần gọi Lite chờ tối đa 8 giây (trung vị đo được là 2.4 s). Ảnh đã nén
  còn khoảng 100–300 KB.

## 7. Contract và file chung

- **Contract:** đã thêm mục 10 vào `docs/MODEL_CONTRACT.md` và tăng lên
  1.9, vì số 1.8 đã dành cho nhánh model phân loại thịt.
- **Một nguồn cho mô tả lớp:** chuyển `DESCRIPTIONS` từ
  `gemini_compare.py` sang file asset mới
  `assets/models/online_classes.json`.
  - Nội dung file: mô tả tiếng Việt và tiếng Anh của từng lớp, cùng phần
    hướng dẫn trong câu lệnh.
  - Cả app lẫn script đều đọc file này, nên câu lệnh trong app luôn trùng
    câu lệnh đã đo.
  - `python tool/eval/gemini_compare.py --print-request
    test/fixtures/gemini_request.json` xuất câu lệnh và schema.
    `test/online_recognizer_test.dart` kiểm tra app dựng ra đúng như vậy.
  - App báo lỗi nếu file thiếu một lớp nào trong `detector_classes.txt`.
- Agent `model-contract-reviewer` rà phần này trước khi commit.

## 8. Đo thêm trước khi tin số gam

Nutrition5k có số cân thật của từng đĩa; nhánh dữ liệu detector đã tải một
phần về ổ D.

- Chạy `gemini_compare.py` trên các đĩa đó (thêm một chế độ chấm số gam).
- So sai số trung bình theo gam của hai cách:
  - số gam Gemini đoán;
  - `typicalPortion`.
- Cách nào sai ít hơn thì dùng cách đó (mục 3). Có hạn mức 500 lần một ngày
  nên đo được khoảng 400 đĩa trong một ngày.

## 9. Đã làm

| Phần | File |
|---|---|
| Gọi Gemini, nén ảnh, đọc JSON, lưu công tắc và đồng ý | `lib/services/online_recognizer.dart` |
| Đĩa từ câu trả lời Gemini | `lib/models/scan_plate.dart` (`ScanPlate.online`) |
| Chạy song song, chuyển sang offline, nút bỏ chờ, nhãn nguồn | `lib/screens/scan_result_screen.dart` |
| Mục "Nhận diện online (dev test)" và hộp thoại đồng ý | `lib/screens/settings_screen.dart` |
| Chữ tiếng Việt và tiếng Anh | `lib/l10n/*.arb` |
| Quyền mạng | `android/app/src/main/AndroidManifest.xml` |
| Mô tả lớp dùng chung | `assets/models/online_classes.json`, `tool/eval/gemini_compare.py` |
| Contract | `docs/MODEL_CONTRACT.md` mục 10 |

Test đã có:

- `test/online_recognizer_test.dart`:
  - câu lệnh trùng câu đã đo;
  - không có key hoặc chưa đồng ý thì không có request nào;
  - đọc đúng câu trả lời, kể cả lớp lạ và món `other`;
  - phân biệt mất mạng, quá giờ, hết lượt và lỗi khác;
  - ảnh gửi đi không còn EXIF và cạnh dài không quá 1024 px.
- `test/scan_online_test.dart`:
  - đĩa dựng theo các món Gemini nêu, dinh dưỡng lấy từ CSV, khẩu phần
    thường;
  - hết lượt thì dùng đĩa của detector và báo cho người dùng;
  - bấm "Dùng kết quả offline" thì thôi chờ Gemini;
  - chưa đồng ý thì không gửi ảnh.
- Golden `scan_online` và `settings_online` trong `tool/ui_screenshots`.

Chưa làm:

- đo số gam của Gemini (mục 8);
- tạm ngừng gọi sau khi hết lượt trong ngày (mục 6).
