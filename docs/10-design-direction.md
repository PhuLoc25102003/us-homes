# Định hướng thiết kế

Nguồn chuẩn cho màu, chữ và bố cục trang chủ. Bản mẫu: `docs/design/home.html` (mở bằng trình duyệt). Token đang chạy trong code nằm ở `docs/05-ui-tokens.md`; hai bên khớp nhau sau khi xong đợt "Trang chủ mới" trong `docs/07-progress.md`.

## Ba phương án đang chờ chọn

Bản mẫu cho màn hình 1440px, cùng dữ liệu demo. Chọn xong thì giữ một bản, xoá hai bản kia và cập nhật các mục bên dưới theo bản được chọn. Màu và chữ bên dưới đang khớp phương án A.

| Phương án                                         | Ý tưởng                                                                                           | Màu                        | Font                         | Cần thêm khi làm                                                             |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------- | -------------------------- | ---------------------------- | ---------------------------------------------------------------------------- |
| A. Ngày và đêm (`docs/design/a-day-night.html`)   | Một căn nhà, nửa ngày nửa đêm, kéo vạch để so sánh. Nửa sáng cho người mua, nửa tối cho người bán | Xanh lá đậm, vàng hổ phách | Schibsted Grotesk            | Hai ảnh cùng góc của căn nhà đầu trang. Thiếu thì dùng một ảnh, bỏ vạch kéo  |
| B. Phòng tranh (`docs/design/b-gallery.html`)     | Nhà được treo như tranh, có nhãn tường. Tìm kiếm là một câu điền chỗ trống                        | Đỏ rượu vang, trắng xám    | Bodoni Moda, Instrument Sans | Ảnh chụp đẹp cho mọi căn. Câu tìm kiếm phải viết riêng cho tiếng Tây Ban Nha |
| C. Mặt bằng nhà (`docs/design/c-floor-plan.html`) | Cả trang là bản vẽ mặt bằng, mỗi phần là một phòng, qua cửa để sang phần sau                      | Đen, xám nhạt, vàng đồng   | Jost                         | Bố cục riêng cho điện thoại, vì các phòng phải xếp dọc                       |

Đề xuất: **A**. Tách rõ hai nhóm khách, có tương tác dễ nhớ và chuyển sang điện thoại đơn giản nhất.

## Khách hàng giả định

Một agent hoặc một công ty môi giới, đăng nhà của chủ cần bán để tìm người mua. Chưa được khách xác nhận. Trang chủ có hai việc: người mua tìm nhà, chủ nhà gửi địa chỉ để hỏi giá bán.

## Ý tưởng: ngôi nhà lúc lên đèn

Xanh lá đậm như cánh cửa, vàng hổ phách như đèn hiên. Màu vàng chỉ xuất hiện ở chỗ quan trọng nhất, nên luôn được nhìn thấy đầu tiên.

Lý do chọn, theo các trang đã xem ngày 22/12/2026:

| Trang              | Màu chính                   | Font tiêu đề              |
| ------------------ | --------------------------- | ------------------------- |
| Serhant            | Xanh navy `#001a72`         | Montserrat                |
| Opendoor           | Xanh cobalt `#0042e6`       | DM Serif Display, Graphik |
| Compass            | Đen, trắng                  | Không đo                  |
| Corcoran           | Đỏ san hô `#c0535c`         | Chronicle Display         |
| Village Properties | Xanh mòng két đậm `#133e45` | Bw Beto Grande            |

- Xanh dương đã được nhiều công ty lớn dùng. Xanh lá đậm vẫn cho cảm giác tin cậy mà dễ phân biệt.
- Nhiều trang dùng font có chân. Ta dùng một font không chân, đậm, để giá và địa chỉ dễ đọc.
- Bốn trong năm trang (trừ Village Properties) có ô nhập địa điểm hoặc địa chỉ ngay đầu trang. Ta giữ thói quen đó.

## Màu

| Token             | Light     | Dark      | Dùng cho                                      |
| ----------------- | --------- | --------- | --------------------------------------------- |
| `bg`              | `#f5f8f6` | `#0c1411` | Nền trang                                     |
| `surface`         | `#ffffff` | `#141f1a` | Khối nổi, ô nhập, header                      |
| `surface-muted`   | `#e8eeea` | `#1c2a24` | Nền phụ, khung chờ                            |
| `border`          | `#d5dfd9` | `#2a3b33` | Đường kẻ trang trí                            |
| `border-strong`   | `#7d8f86` | `#64786e` | Viền ô nhập, nút phụ (đạt 3:1)                |
| `text`            | `#10201a` | `#ebf2ee` | Chữ chính                                     |
| `text-muted`      | `#4a5a53` | `#a5b6ad` | Chữ phụ                                       |
| `primary`         | `#14523f` | `#7fcfae` | Nút chính, link, focus                        |
| `primary-hover`   | `#0e3d2f` | `#a0e0c6` | Rê chuột vào nút chính                        |
| `primary-fg`      | `#ffffff` | `#06241a` | Chữ trên `primary`                            |
| `primary-soft`    | `#d8eae1` | `#1a3a2e` | Nền nhấn nhẹ, nhãn "For sale"                 |
| `brand`           | `#103a2e` | `#143c30` | Dải bán nhà, footer                           |
| `brand-fg`        | `#f1f7f3` | `#f1f7f3` | Chữ trên `brand`                              |
| `brand-muted`     | `#b5cbc0` | `#b5cbc0` | Chữ phụ trên `brand`                          |
| `highlight`       | `#f5b840` | `#f5b840` | Nhãn giá trên ảnh đầu trang, nút trên `brand` |
| `highlight-hover` | `#ffca5e` | `#ffca5e` | Rê chuột vào `highlight`                      |
| `highlight-fg`    | `#2a1c00` | `#2a1c00` | Chữ trên `highlight`                          |

- `danger`, `success`, `warning` giữ nguyên. Bỏ `accent` (cam) nếu không còn chỗ dùng.
- Mọi cặp chữ và nền ở trên đạt ít nhất 4,5:1. Thấp nhất là `text-muted` trên `surface-muted`: 6,2:1.
- `highlight` tối đa một chỗ trong một màn hình, không dùng làm màu chữ trên nền sáng.

## Chữ

Một font: **Schibsted Grotesk** (giấy phép mở OFL), nạp bằng `next/font/google` để tự host, đúng CSP `font-src 'self'`.

| Vai trò           | Cỡ                                        | Độ đậm   | Giãn chữ |
| ----------------- | ----------------------------------------- | -------- | -------- |
| Tiêu đề đầu trang | `clamp(2.25rem, 1.2rem + 4.2vw, 4.75rem)` | 700      | -0.03em  |
| Tiêu đề phần      | `clamp(1.75rem, 1.2rem + 2vw, 3rem)`      | 700      | -0.025em |
| Tên thành phố     | `clamp(1.75rem, 1rem + 3.4vw, 3.75rem)`   | 700      | -0.03em  |
| Giá trên card     | 1.25rem, card lớn 2rem                    | 700      | -0.02em  |
| Nội dung, nhãn    | 1rem, 0.875rem                            | 400, 600 | 0        |

Không bật `tabular-nums` cho giá: font này làm dấu phẩy giãn ra.

## Bố cục trang chủ

Khung rộng 80rem. Bo góc 8px cho nút và ô nhập, 12px cho ảnh và khối. Không đổ bóng cho card nhà ở trang chủ.

1. **Đầu trang:** ảnh một nhà đang bán, cao hết màn hình đầu. Nhãn giá vàng là link tới chính nhà đó. Khung tìm kiếm ở mép dưới, là form GET, chạy khi chưa có JS.
2. **Nhà mới nhất:** một nhà lớn và bốn nhà nhỏ. Màn hẹp xếp một cột.
3. **Theo thành phố:** tên thành phố cỡ lớn, kèm giá thấp nhất đang bán.
4. **Tiền trả hằng tháng:** nhập giá, trả trước, lãi suất; con số lớn đổi theo.
5. **Bán nhà:** dải xanh đậm, chủ nhà gửi địa chỉ, nút vàng.
6. **Agent:** ảnh thật, tên, số giấy phép, tên công ty.
7. **Footer:** tên công ty có giấy phép, số giấy phép, Equal Housing Opportunity.

## Quy tắc

- Chuyển động chỉ khi rê chuột: ảnh phóng 1.03, nhãn giá nâng 2px. Không cho phần nào hiện dần khi cuộn.
- Không bịa đánh giá của khách, số nhà đã bán hay giải thưởng. Chưa có dữ liệu thật thì ẩn phần đó.
- Tiêu đề nói rõ nội dung. Nút là động từ và đối tượng: "Search homes", "Request a price".
- Nhiều bang bắt quảng cáo nhà đất ghi tên công ty môi giới, một số bang bắt ghi cả số giấy phép. Phải kiểm tra quy định của bang khách hoạt động trước khi lên production.

## Cần khách cung cấp

Tên thương hiệu và logo, khu vực hoạt động, ảnh agent, tên công ty và số giấy phép, ảnh nhà thật.
