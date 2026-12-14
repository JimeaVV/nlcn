# Kết quả train model phân loại thịt

Model này nhìn lại từng khung thịt mà detector tìm ra, rồi nói đó là thịt gì.
Có 8 lớp: 7 loại thịt của detector (`ga`, `thit_kho`, `thit_nuong`, `heo`,
`bo`, `ca`, `tom`) và `khac`. Model chạy sau detector và không bắt buộc
(contract mục 9). Mới train một lần; thư mục
[1.8_mobilenetv3large_224](1.8_mobilenetv3large_224) có `MEAT_CARD.md` của
lần đó, đúng như bản trong `assets/models`.

## Bảng kết quả

| Lần train | Ngày | Model, ảnh vào | Crop train / val / test | Máy, thời gian | Val / test (trên khung) | File | Trong app |
|---|---|---|---|---|---|---|---|
| [MobileNetV3-Large](1.8_mobilenetv3large_224) | 02/11 | MobileNetV3-Large, 224×224 | 160.458 (88.326 sau cân bằng) / 3.057 / 1.969 | Kaggle T4, 62 phút | 87,1% / 80,2% | float16, 6,0 MB | từ 05/11 |

- **Crop lấy từ đâu:** VietFood67 157.845, FoodInsSeg 5.879, FoodInsSeg
  không có thịt 1.312, MyFood 448. Ảnh thu nhỏ còn 512 px, mỗi khung nới
  thêm 10% mỗi cạnh.
- **Tốc độ:** 7,2 ms mỗi khung trên CPU máy train, khoảng 31 ms trên điện
  thoại test.

## Lợi ích khi chạy cùng detector v17

Đo bằng `tool/train/eval_meat_classifier.py`, trên khung của chính detector
v17, mỗi món trên ảnh tính có hoặc không:

| Bộ ảnh | Chỉ detector | Detector + model thịt |
|---|---|---|
| 470 ảnh val FoodInsSeg (dùng để chọn ngưỡng) | 59,8% món, 170 lần báo sai | 65,1%, 170 lần báo sai |
| 459 ảnh test FoodInsSeg (cơm phần) | 56,2% (437/778), 183 lần báo sai | 59,5% (463/778), 200 lần báo sai |

- Ngưỡng trong card được chọn trên tập val: tìm ra nhiều món nhất mà không
  báo sai nhiều hơn detector chạy một mình.
- Trên tập test, số món tìm ra tăng 3,3 điểm %, số lần báo sai tăng 17.
- Lý do chính: model chứng thực những khung thịt detector cho điểm hơi dưới
  ngưỡng. Model học trên chính dữ liệu của detector. Trên 246 khung thịt
  của tập test, chỉ model thịt đoán đúng 148, chỉ detector đoán đúng 155,
  còn hai model bỏ phiếu chung thì đúng 161.

Độ chính xác theo lớp trên khung test nằm trong `MEAT_CARD.md`: `heo` thấp
nhất (0,639), `thit_kho` cao nhất (1,0).

## Nguồn

`assets/models/MEAT_CARD.md` và nhật ký `docs/QUA_TRINH_THUC_HIEN.md` (mục
ngày 02/11 và 05/11/2026). Notebook Kaggle
`jimeav/macrorunner-meat-classifier`, version 1. File `.keras` và `.tflite`
gốc nằm trong output của notebook đó.
