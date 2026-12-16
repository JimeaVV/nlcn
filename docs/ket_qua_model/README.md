# Kết quả các lần train model

App dùng 3 model, chạy offline trên điện thoại. Nhóm đã train tổng cộng
**16 lần thật**, không tính các lần chạy thử `QUICK_TEST` và các lần hỏng
giữa chừng phải chạy lại. Ba file model app đang dùng nằm trong
`assets/models`.

| Model | Việc của model | Số lần train | Ai train | Bản app đang dùng | Kết quả của bản đó | Chi tiết |
|---|---|---|---|---|---|---|
| Nhận diện món | Đoán món của cả ảnh (91 món) và thành phần | 10 | Người B: 7 (contract 1.3: B0, V2-B0, MobileNetV3; contract 1.4: B0, V2-B0, B1, MobileNetV3). Người A: 3 (MobileNetV3 1.3, B3 1.4, B3 1.5) | EfficientNetB3, contract 1.5 (`food_v1.tflite`, int8, 12,0 MB) | Test top-1 87,1%, top-3 95,0% | Mục ngay dưới |
| Phát hiện món trên đĩa (YOLO) | Khoanh từng món trên đĩa (21 lớp) | 5 | Người A | YOLO11s 512 px, v17 (`detector.tflite`, float16, 19,1 MB) | Test mAP50 0,748; tìm ra 56,2% món trên 459 ảnh cơm phần | [detector](detector) |
| Phân loại thịt | Nhìn lại từng khung thịt, nói là thịt gì (8 lớp) | 1 | Người A | MobileNetV3-Large 224 px (`meat_classifier.tflite`, float16, 6,0 MB) | Test 80,2% trên khung; cùng detector tìm ra 59,5% món | [meat_classifier](meat_classifier) |

Mọi lần train đều chạy trên Colab hoặc Kaggle, bằng GPU T4.

## Model nhận diện món ăn

Mỗi thư mục con dạng `<contract>_<cách train>_<backbone>` (ví dụ
`1.5_continue_efficientnetb3`) là một lần train thật của model này. Hai thư
mục `detector` và `meat_classifier` là của hai model kia. Trong mỗi thư mục
của model nhận diện món có:

- `results.json`: toàn bộ số đo do notebook ghi ra. Mục `dish_accuracy` là
  độ chính xác top-1 của từng món trên tập test.
- `MODEL_CARD.md`: thẻ model lúc train xong, gồm nguồn ảnh và ngưỡng.
- `training_log_head.csv`, `training_log_fine.csv`: số đo sau từng epoch.

File model (`.tflite`, `.keras`) và `splits.csv` (ảnh nào thuộc tập nào) quá
nặng nên không đưa vào git. Bản đầy đủ nằm trên Google Drive, xem cuối trang.

### Bảng so sánh

| Lần train | Contract (số món) | Ảnh vào | Train / val / test | Val top-1 | Test top-1 | Test top-3 | F1 thành phần | TFLite float16 | int8 | Thời gian train |
|---|---|---|---|---|---|---|---|---|---|---|
| [EfficientNetB0, người B](1.3_light_efficientnetb0) | 1.3 (52) | 224 | 38.677 / 8.287 / 8.287 | 69,0% | 68,8% | 83,9% | 0,497 | 8,3 MB | – | 55 phút |
| [EfficientNetV2-B0, người B](1.3_light_efficientnetv2b0) | 1.3 (52) | 224 | 38.677 / 8.287 / 8.287 | 68,5% | 68,5% | 83,1% | 0,504 | 12,0 MB | – | 53 phút |
| [MobileNetV3, người A](1.3_light_mobilenetv3_nguoiA) | 1.3 (52) | 224 | 38.677 / 8.287 / 8.287 | 67,8% | 67,4% | 82,5% | 0,482 | 6,2 MB | – | 45 phút |
| [MobileNetV3, người B](1.3_light_mobilenetv3_nguoiB) | 1.3 (52) | 224 | 38.677 / 8.287 / 8.287 | 67,7% | 67,1% | 82,2% | 0,482 | 6,2 MB | – | 53 phút |
| [EfficientNetB0, người B](1.4_full_efficientnetb0) | 1.4 (65) | 224 | 70.065 / 14.823 / 14.823 | 81,9% | 81,0% | 91,0% | 0,311 | 8,4 MB | 4,7 MB | 234 phút |
| [EfficientNetV2-B0, người B](1.4_full_efficientnetv2b0) | 1.4 (65) | 224 | 70.065 / 14.823 / 14.823 | 84,1% | 83,2% | 92,5% | 0,365 | 12,1 MB | 6,7 MB | 226 phút |
| [MobileNetV3, người B](1.4_full_mobilenetv3_nguoiB) | 1.4 (65) | 224 | 70.065 / 14.823 / 14.823 | 78,9% | 78,4% | 89,4% | 0,256 | 6,2 MB | 3,4 MB | 198 phút |
| [EfficientNetB1, người B](1.4_full_efficientnetb1) | 1.4 (65) | 240 | 70.065 / 14.823 / 14.823 | 83,7% | 83,2% | 92,4% | 0,353 | 13,4 MB | 7,5 MB | 106 phút¹ |
| [EfficientNetB3, người A](1.4_full_efficientnetb3) | 1.4 (65) | 300 | 70.065 / 14.823 / 14.823 | 86,7% | 86,0% | 94,1% | 0,468 | 21,8 MB | 11,9 MB | 630 phút |
| [EfficientNetB3 train tiếp, người A](1.5_continue_efficientnetb3) **(app đang dùng)** | 1.5 (91) | 300 | 105.693 / 22.229 / 22.229 | 87,6% | 87,1% | 95,0% | 0,589 | 21,9 MB | 12,0 MB | 261 phút |

Số món chưa tính lớp `khac` (món không có trong app). Mọi lần đều train trên
Colab hoặc Kaggle bằng GPU T4.

¹ Không phải tổng thời gian: log của lần này chỉ còn 10 epoch cuối (20–29),
nên 106 phút nhiều khả năng chỉ là phiên chạy cuối. Không dùng để so thời
gian train.

### Lần nào so được với lần nào

Chỉ so trực tiếp các lần **cùng contract và cùng cách train**, vì khi đó các
lần dùng cùng ảnh và cùng cách chia train / val / test (seed 42).

- **Nhóm contract 1.3, cách train `light`** (4 lần đầu): so sánh backbone
  trên cùng dữ liệu.
  - Chỉ fine-tune 40% lớp trên cùng của backbone, learning rate cố định, 15
    epoch.
  - EfficientNetB0 được chọn vì val top-1 cao nhất. Hai lần MobileNetV3 độc
    lập chỉ lệch nhau 0,1 điểm %, nên khoảng cách 1,1 điểm % (val) giữa B0 và
    MobileNetV3 là thật, không phải do may rủi.
- **Nhóm contract 1.4, cách train `full`** (5 lần: B0, V2-B0, B1, B3,
  MobileNetV3): phép so backbone chính, dùng để chọn model cho app.
  - Fine-tune toàn bộ backbone, có warm-up và cosine learning rate, label
    smoothing, nhiều ảnh hơn cho mỗi món, 30 epoch.
  - Năm lần dùng cùng bốn bộ ảnh, cùng seed 42 và cùng số ảnh train / val /
    test. File `splits.csv` của năm lần trên Drive nặng đúng bằng nhau
    (11.635.754 byte); báo cáo niên luận ghi mã SHA-256 của chúng trùng
    nhau. Kích thước ảnh vào khác nhau (224, 240, 300), nên đây là so từng
    cấu hình, không chỉ riêng backbone.
  - B3 đứng đầu cả bốn chỉ số. Val top-1 của B3 là 86,7%, hơn V2-B0 2,6
    điểm %, B1 3,1, B0 4,8 và MobileNetV3 7,9.
  - V2-B0 và B1 gần như ngang nhau trên tập test (cùng 83,2%); V2-B0 có file
    nhỏ hơn.
  - Đổi lại B3 nặng và chậm nhất: file int8 11,9 MB, so với 3,4 MB của
    MobileNetV3 và 6,7 MB của V2-B0.
  - `compare_results.py` chọn B3 vì val top-1 cao hơn lần đứng thứ hai quá
    0,5 điểm %.
- **Không so nhóm 1.4 với nhóm 1.3:** cùng một backbone, nhóm 1.4 cao hơn
  khoảng 11–15 điểm % test top-1, nhưng khác cả cách train lẫn dữ liệu (13 món mới, gán nhãn "không có" theo
  công thức món) và tập test. F1 thành phần của nhóm 1.4 thấp hơn vì ngưỡng
  tick chọn theo precision ≥ 85% (tick sai là ghi thêm món người dùng không
  ăn), không chọn theo F1.
- **EfficientNetB3 1.5**:
  - Train tiếp 8 epoch từ bản 1.4, có thêm 26 món, ảnh Food-101 và MyFood.
    Ảnh được chia lại, nên một phần ảnh test lần này model 1.4 đã thấy lúc
    train, và điểm test có thể cao hơn thực tế.
  - Không dùng để so backbone; chỉ cho biết model app đang dùng tốt cỡ nào.
- **CPU / ảnh** trong `results.json` đo trên máy Colab, mỗi phiên một máy
  khác, nên chỉ để so tương đối. Tốc độ thật phải đo trên điện thoại.

#### Chạy lại phép so

```bash
python tool/train/compare_results.py docs/ket_qua_model/1.4_full_*
```

Muốn thêm một backbone thì train bằng **notebook contract 1.4** với
`RECIPE = 'full'`, `EXPERIMENT = 'finetune'`, cùng bốn bộ ảnh và seed 42. Rồi
chép 4 file kết quả vào một thư mục `1.4_full_<backbone>` và thêm một dòng
vào bảng.

### Bản đầy đủ trên Google Drive

Thư mục Drive chung `Ket_qua_cac_mo_hinh` của người B có 13 trong 16 lần
train. Mỗi lần một thư mục, tên theo dạng `<backbone>_finetune`,
`detector_...` hoặc `meat_classifier_...`:

- người B: 4 lần contract 1.4 (`efficientnetb0_finetune`,
  `efficientnetv2b0_finetune`, `efficientnetb1_finetune`,
  `mobilenetv3_finetune`);
- người A: cả 9 lần. `mobilenetv3_finetune_nguoiA` là lần contract 1.3.

Ba lần contract 1.3 của người B không có trong thư mục chung. Các thư mục
`_quick` là lần chạy thử, không tính.

Bản gốc của từng lần:

| Lần train | Tài khoản | Thư mục |
|---|---|---|
| Nhóm 1.3 | Người B và người A | Drive của từng người (`macrorunner_train/<backbone>_finetune`) |
| B0, V2-B0, B1, MobileNetV3 1.4 | Người B | `Ket_qua_cac_mo_hinh/<backbone>_finetune` |
| B3 1.4 | `giangthegamer69` | `macrorunner_train/efficientnetb3_finetune` |
| B3 1.5 | tài khoản chạy epoch 8 | `macrorunner_train/efficientnetb3_continue` |

Các thư mục này có thêm `checkpoint.keras` (để train tiếp), `last.keras`,
`splits.csv` và cả hai file `.tflite`.
