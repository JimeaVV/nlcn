# Detector v18: thêm ảnh đĩa MyFoodRepo và Nutrition5k (không đưa vào app)

Lần train này không ra `DETECTOR_CARD.md` trong repo, vì model không thay
v17 trong `assets/models`. Số liệu dưới đây lấy từ nhật ký
`docs/QUA_TRINH_THUC_HIEN.md` (nhánh `claude/detector-weak-classes-data-5f855b`,
mục ngày 02/11/2026).

- **Mục đích:** v17 hay sót gà, heo, bò, rau trên ảnh cơm phần. Trong 144 ảnh
  có gà, có 50 ảnh model không đưa ra khung gà nào, kể cả khi hạ điểm xuống
  0,05. Vì vậy cần thêm dữ liệu, hạ ngưỡng không đủ.
- **Cách train:** fine-tune từ v17, thêm 2.203 ảnh đĩa từ MyFoodRepo (Food
  Recognition 2022, CC BY 4.0) và Nutrition5k. Khung của MyFoodRepo được
  tính lại từ viền món, vì ô `bbox` trong file nhãn gốc bị sai.
- **Máy:** Kaggle, notebook `jimeav/macrorunner-detector-v18-train` (Version
  1), GPU T4 x2. 30 epoch trong 3 giờ 2 phút.
- **Tập test chung (1.819 ảnh):**

  | | mAP50 | precision | recall |
  |---|---|---|---|
  | v18 | 0,753 | 0,776 | 0,703 |
  | v17 | 0,748 | 0,780 | 0,676 |

  mAP50 theo lớp, v18 (v17 trong ngoặc):
  - gà 0,557 (0,537)
  - bò 0,614 (0,586)
  - heo 0,521 (0,535)
  - rau 0,619 (0,630)
- **459 ảnh cơm phần FoodInsSeg** (cách app dùng: mỗi món trên ảnh tìm ra
  hay không):
  - **Mỗi model dùng ngưỡng trong thẻ của nó:** v18 tìm ra 55,8% món
    (434/778), báo sai 182 món. v17 tìm ra 56,4% (439/778), báo sai 185.
  - **Chỉnh ngưỡng để hai model báo sai cùng số lần:** hai model chênh nhau
    dưới 1 điểm %.
  - **Theo lớp:** heo không khá hơn ở ngưỡng nào (dưới 12/61 ảnh). Bò tìm
    thêm được vài ảnh nhưng cũng báo sai nhiều hơn.
- **Kết luận:** giữ v17 trong app. Ảnh MyFoodRepo và Nutrition5k là món kiểu
  Âu, nên gà, heo, bò trông khác hẳn trong cơm phần. Lỗi chính vẫn là nhầm
  loại thịt, phần này giao cho model phân loại thịt (`../../meat_classifier`).
- **Trọng số:** nằm trong output của notebook Kaggle ở trên, không có trong
  git.
