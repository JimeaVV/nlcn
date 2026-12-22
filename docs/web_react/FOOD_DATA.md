# Dữ liệu món ăn và so khớp khi quét (bản web)

Vì sao có phần này: quét bản cũ bắt AI chọn trong danh sách lớp của detector
rồi mới tra dinh dưỡng. Món ngoài danh sách thì mất (ly cacao) hoặc bị ép
thành món gần giống (súp thành canh chua). Bản mới để AI tự gọi tên món, rồi
tra tên đó trong 3.066 món có nguồn. Không có món thì nói là không có.

AI chỉ cho tên, mô tả và lượng (g/ml). Mọi con số dinh dưỡng lấy từ CSV.

## 1. Dữ liệu

`assets/data/foods/foods.csv`: 3.066 món, 2.843 món có tên tiếng Việt, 343 đồ
uống. Cộng 91 món và các thành phần của `assets/data/vn_food/` (không sửa).

| Nhóm | Số món | Nguồn | `basis` |
|---|---|---|---|
| USDA | 2.639 | FNDDS 2021–2023 và SR Legacy, mã FDC ghi ở từng dòng | `measured` |
| Món Việt và món thường gặp ở VN | 427 | Tính từ công thức 1 phần của nhóm | `recipe` = **ước lượng** |

- **Giấy phép:** USDA FoodData Central là phạm vi công cộng (CC0). Bảng của
  Viện Dinh dưỡng không thấy giấy phép mở, nên không tải hàng loạt; chỉ dùng
  lại các giá trị dự án đã trích dẫn từng mã trước đây.
- **Tên tiếng Việt** của món USDA do AI dịch và rà lại, chưa có người rà hết.
- **Công thức** nằm ở `tool/food_db/recipes_vi.txt`, nguyên liệu và nguồn ở
  `ingredients.csv`. Vài nguyên liệu phải thay bằng thứ gần nhất và ghi rõ
  trong tên: cùi bưởi tính như vỏ cam, lạp xưởng như xúc xích heo hun khói,
  khoai mì, mực, ốc, ếch theo số của đồ sống, ý dĩ như lúa mạch.
- `aliases` là tên khác của đúng món đó. `near` là món tương tự (Milo → sữa
  sô-cô-la): chỉ được gợi ý, không bao giờ được coi là chắc chắn. Tên chỉ khác món
  một nguyên liệu chính ("súp gà nấm" với "súp bắp gà") phải để ở `near`.
- Trình duyệt tải khoảng 166 KB (gzip), chỉ khi gọi `loadFoodIndex()`.

### Dựng lại

Tải và giải nén vào một thư mục ngoài repo, từ
`https://fdc.nal.usda.gov/fdc-datasets/<tên>.zip`:

| Tên | SHA-256 của file zip |
|---|---|
| `FoodData_Central_survey_food_csv_2024-10-31` | `5ccc25ec2777a8982fbb61378a42f415316173eb11e48c9a8ba4cb19f5a4f29c` |
| `FoodData_Central_sr_legacy_food_csv_2018-04` | `b80817294b8850530aaedf2e515c02593b1824f763a0ff356e5c2081643e6fd0` |

```bash
python tool/food_db/build.py <thư mục đã tải>   # ghi assets/data/foods/
python tool/food_db/check.py                    # năng lượng, khoảng giá trị, trùng, nguồn, khẩu phần
node tool/food_db/sync_matcher.mjs              # chép bộ so khớp sang web_relay/food/
node tool/food_db/evaluate.mjs                  # đo độ chính xác
```

Thêm món: món USDA vào `names_vi.csv`, món nấu vào `recipes_vi.txt`, tên gọi
khác vào `extra_terms.csv`, rồi chạy lại các lệnh trên. Sửa file `.ts` trong
`webapp/src/food/` hoặc `csv`, `vnFood`, `foodVariant` trong `engine/` thì phải
chạy `sync_matcher.mjs`; `npm test` báo lỗi nếu quên.

## 2. Quét v2

`POST /api/scan` với `{"v": 2, "model", "image"}`; mã mời, giới hạn ngày và cỡ
ảnh như cũ. Không có `v` thì vẫn chạy bản cũ. Trả về `{v: 2, model, items}`,
mỗi món gồm `name_vi, name_en, terms, kind, prep, parts, amount, unit, iced,
cue, confidence, choice`.

1. AI đặt tên tự do cho từng món. `ml` tính cả đá, kèm `iced`.
2. Món nào bộ so khớp chưa chắc thì relay tìm tối đa 8 món gần nhất, đưa lại
   cho AI cùng ảnh; AI chọn một món hoặc "không món nào". Bước này chỉ chạy
   khi còn đủ giờ (dưới 17 giây kể từ đầu, chờ tối đa 8 giây). Lỗi hoặc quá
   giờ thì trả kết quả bước 1.

Trên web: `parseScan(answer)` rồi `resolveScan(index, vn, items)`. Mỗi món có
`confidence`:

| Mức | Nghĩa | Màn hình nên làm |
|---|---|---|
| `sure` | Tên trùng rõ | Điền sẵn, cho sửa |
| `check` | Gần giống, hoặc AI không chắc | Bắt người dùng xác nhận |
| `none` | Không có trong dữ liệu | Không hiện số; đưa món gần nhất và ô nhập tay |

Món trong `vn_food` vẫn kèm thành phần và số gam (`parts`).

**Chi phí (tính trên giấy, chưa đo):** Claude Haiku 5.5 giá $0,10/triệu token
vào và $0,50/triệu token ra
([nguồn](https://platform.claude.com/docs/en/models/haiku-5-5/overview)); ảnh
1024×768 là 1.036 token
([nguồn](https://platform.claude.com/docs/en/build-with-claude/vision)). Bước 1
khoảng $0,0005, bước 2 khoảng $0,0003: dưới **$0,001 một lần quét**.

## 3. Độ chính xác

360 câu thử (`eval_queries.jsonl`) do một AI khác viết, giả làm câu trả lời
của bước 1, và gán nhãn mà không xem mã so khớp. 142 câu để riêng, không dùng
để chỉnh. Số dưới đây chỉ đo bộ so khớp, **chưa có bước 2**.

| | Để riêng (142) | Dùng để chỉnh (218) |
|---|---|---|
| Đúng ngay món đầu | 123/133 = 92,5% | 193/198 = 97,5% |
| Đúng trong 3 món đầu | 127/133 = 95,5% | 197/198 = 99,5% |
| Báo `sure` | 81/133 = 60,9% | 127/198 = 64,1% |
| Sai mà báo `sure` | 0/142 | 0/218 |
| Món không có, không báo `sure` | 9/9 | 20/20 |
| Món không có, báo `none` ngay | 5/9 | 16/20 |

- Cột "dùng để chỉnh" cao hơn thực tế vì đã thêm món và tên theo các câu đó.
- Số của phần để riêng đã được xem vài lần trong lúc làm (lần đầu 93,2%),
  nhưng câu và lỗi của phần này không được xem.
- Sau khi thêm món, AI gán nhãn đã cập nhật nhãn cho cả hai phần.
- 0 lỗi trên 142 câu vẫn có thể ứng với tỉ lệ thật tới khoảng 2%.
- Hai lỗi người dùng báo (ly cacao, súp thành canh chua) có test riêng.

`npm test` báo lỗi nếu phần để riêng xuống dưới 90% (món đầu), 95% (3 món đầu)
hoặc sai-mà-chắc trên 1%.

## 4. Giới hạn

- Chưa thử với ảnh thật và chưa gọi API thật: chưa biết AI đặt tên đúng bao
  nhiêu, ước lượng lượng lệch bao nhiêu, và bước 2 chậm thêm bao lâu.
- Món tính theo công thức có thể lệch nhiều so với từng quán.
- Còn thiếu vài món vì chưa có nguồn mở, ví dụ quả cóc, vú sữa, măng cụt và
  chôm chôm tươi (chỉ có loại ngâm si-rô), khô mực, tía tô, củ kiệu.
