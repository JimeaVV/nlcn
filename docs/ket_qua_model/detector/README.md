# Kết quả các lần train model phát hiện món trên đĩa (YOLO)

Model này tìm từng món trên đĩa: vẽ khung quanh mỗi món, mỗi khung là một
trong 21 lớp của contract mục 7. Mỗi thư mục con dưới đây là một lần train
thật, tên đặt theo dạng `<contract>_<model>_<cỡ ảnh>[_ghi chú]`.

- Bốn lần đầu: thư mục có `DETECTOR_CARD.md` lấy nguyên từ lịch sử git của
  `assets/models/DETECTOR_CARD.md`, đúng như lúc model được đưa vào app.
- Lần v18: không vào app nên không có card; thư mục có `README.md` tóm tắt
  từ nhật ký.

File trọng số (`best.pt`, `.tflite`) quá nặng nên không đưa vào git. Chúng
nằm trong output của notebook Colab hoặc Kaggle của từng lần train.

## Bảng so sánh

| Lần train | Ngày | Model, ảnh vào | Ảnh train / val / test | Epoch, máy | Test mAP50 / mAP50-95 | 459 ảnh cơm phần: tìm ra, báo sai | Trong app |
|---|---|---|---|---|---|---|---|
| 1. [YOLO11n 640](1.6_yolo11n_640) | 24–25/10 | YOLO11n, 640 px | 17.804 / 2.441 / 1.296 | 80 (62 + 18 train tiếp), Colab 2 tài khoản | 0,832 / 0,708 | 28% (214/778), 204 | APK 129 |
| 2. [Fine-tune thêm FoodInsSeg](1.6_yolo11n_finetune_foodinsseg) | 26/10 | YOLO11n từ lần 1, 640 px | 20.171 / 2.967 / 1.811 | 30, Colab | 0,632 / 0,527 | 48% (376/778), 161 | APK 135 |
| 3. [YOLO11s 512](1.6_yolo11s_512) | 27/10 | YOLO11s, 512 px | 29.284 / 2.940 / 1.819 | 40, Kaggle | 0,646 / 0,556 | khoảng 56%, khoảng 0,5 lần sai mỗi ảnh¹ | APK 137–139 |
| 4. [v17](1.7_yolo11s_512_v17) **(app đang dùng)** | 30/10–01/11 | YOLO11s, 512 px | 34.070 / 2.940 / 1.819 | 35 (khoảng 3 giờ), Kaggle | 0,748 / 0,649 | 56,2% (437/778), 183² | từ 01/11 |
| 5. [v18, thêm ảnh đĩa](1.7_yolo11s_512_v18_plates) | 02/11 | YOLO11s từ v17, 512 px | v17 + 2.203 ảnh đĩa / 2.940 / 1.819 | 30 (3 giờ 2 phút), Kaggle | 0,753 / – | 55,8% (434/778), 182 | không, vì không hơn v17 |

¹ Đo trên nửa số ảnh không dùng để chọn ngưỡng.
² Khi đo lại để so với v18, v17 tìm ra 56,4% (439/778) và báo sai 185.
Ngưỡng `dua_leo_ca_chua` sau đó được nâng lên 0,32 (CR-C1 của môn Bảo trì,
25/11).

## Dữ liệu từng lần

| Lần | Dữ liệu | Thay đổi chính |
|---|---|---|
| 1 | VietFood67 (khung), MyFood (mask đổi ra khung) | Lần đầu |
| 2 | Thêm FoodInsSeg | Model lần 1 không thấy mấy miếng thịt thái mỏng trên cơm |
| 3 | Thêm khung tự gán bằng Grounding DINO và một ít Open Images | Model lớn hơn (YOLO11s) ở 512 px |
| 4 | Như lần 3. Ảnh train của FoodInsSeg dùng 3 lần; các miếng cùng một món nằm sát nhau gộp thành một khung (25.392 khung thành 8.134) | Mỗi lớp một ngưỡng riêng |
| 5 | Thêm 2.203 ảnh đĩa MyFoodRepo và Nutrition5k | Nhắm vào gà, heo, bò, rau |

## Lần nào so được với lần nào

- **Số mAP trên tập test:** chỉ so được giữa các lần **cùng tập test**.
  - Lần 1 test trên 1.296 ảnh, chỉ VietFood67 và MyFood.
  - Từ lần 2, tập test có thêm khoảng 500 ảnh FoodInsSeg khó hơn. mAP của
    lần 2 thấp hơn lần 1 là vì vậy, không phải vì model kém đi.
  - Lần 4 gộp các miếng sát nhau thành một khung, nên số khung test của
    nhiều lớp khác lần 2 và 3. Lần 2 test trên 1.811 ảnh, lần 3 và 4 trên
    1.819 ảnh, nên ba lần này gần như cùng ảnh.
- **Số trên 459 ảnh cơm phần FoodInsSeg** (phần test) là phép đo chung cho
  mọi lần:
  - đo đúng như cách app dùng: mỗi món trên ảnh, model có báo ra hay không;
  - mỗi model dùng ngưỡng ghi trong card của nó;
  - chỉ có số này mới cho biết model nào tốt hơn với người dùng.
- Từ lần 1 tới v17, số món tìm ra tăng từ 28% lên 56%, còn số lần báo sai
  giảm từ 204 xuống 183. Thêm model phân loại thịt (`../meat_classifier`)
  thì lên 59,5%.

## mAP50 theo từng lớp (tập test của từng lần)

Mỗi cột đo trên tập test của lần đó. Cột lần 1 dùng tập test khác hẳn, nên
không so với các cột còn lại. Lần 2 và lần 3 gần như cùng ảnh, so được với
nhau. Cột v17 cũng gần như cùng ảnh, nhưng nhiều lớp đã gộp khung (xem mục
trên).

| Lớp | Lần 1 | Lần 2 | Lần 3 | v17 (app) |
|---|---|---|---|---|
| `com` | 0,942 | 0,700 | 0,760 | 0,836 |
| `bun` | 0,881 | 0,896 | 0,929 | 0,939 |
| `mi` | 0,906 | 0,928 | 0,911 | 0,928 |
| `banh_mi_o` | 0,913 | 0,920 | 0,942 | 0,934 |
| `ga` | 0,742 | 0,323 | 0,318 | 0,537 |
| `thit_kho` | 0,924 | 0,901 | 0,925 | 0,900 |
| `thit_nuong` | 0,882 | 0,762 | 0,634 | 0,728 |
| `heo` | 0,781 | 0,309 | 0,323 | 0,535 |
| `bo` | 0,849 | 0,405 | 0,392 | 0,586 |
| `ca` | 0,828 | 0,642 | 0,679 | 0,791 |
| `tom` | 0,845 | 0,460 | 0,473 | 0,656 |
| `muc` | 0,822 | 0,798 | 0,804 | 0,822 |
| `trung` | 0,796 | 0,659 | 0,661 | 0,652 |
| `dau_hu` | 0,713 | 0,394 | 0,423 | 0,673 |
| `cha` | 0,607 | 0,573 | 0,648 | 0,612 |
| `cha_gio` | 0,758 | 0,728 | 0,836 | 0,810 |
| `rau` | 0,751 | 0,365 | 0,389 | 0,630 |
| `dua_leo_ca_chua` | 0,731 | 0,372 | 0,374 | 0,551 |
| `do_chua` | 0,934 | 0,944 | 0,952 | 0,899 |
| `khoai_tay_chien` | 0,956 | 0,296 | 0,317 | 0,809 |
| `canh` | 0,902 | 0,898 | 0,865 | 0,877 |

## Nguồn

- Card từng lần: lịch sử git của `assets/models/DETECTOR_CARD.md` (commit
  `79e987e`, `450b4a5`, `52b7323`, `d3370a3`).
- Số đo trên 459 ảnh cơm phần, số epoch và thời gian: nhật ký
  `docs/QUA_TRINH_THUC_HIEN.md`, các mục từ 25/10 tới 02/11/2026.
