# Định hướng thiết kế

Nguồn chuẩn cho màu, chữ và bố cục trang chủ. Bản mẫu: `docs/design/a-day-night.html` (mở bằng trình duyệt, kéo được mặt trời) và [file Figma](https://www.figma.com/design/j1YzJP4POXccfdhwS3iCGo) để chỉnh sửa (khung "Trang chủ A - bản 4"). Hai bản khác nhau thì theo Figma. Cách dùng token trong code: `docs/05-ui-tokens.md`.

## Khách hàng giả định

Một agent hoặc một công ty môi giới, đăng nhà của chủ cần bán để tìm người mua. Chưa được khách xác nhận. Trang chủ có hai việc: người mua tìm nhà, chủ nhà gửi địa chỉ để hỏi giá bán.

## Ý tưởng: mặt trời là ô cửa

Người dùng chọn hướng "Ngày và đêm" ngày 22/12/2026. Đầu trang là căn nhà ban đêm. Một mặt trời vàng nằm trên ảnh, nhìn qua đó thấy đúng căn nhà ấy lúc giữa trưa; kéo mặt trời tới đâu, chỗ đó thành ban ngày. Hình tròn đó lặp lại ở ảnh phần bán nhà.

Học từ ERA Residence (vòng tròn lớn chuyển cảnh) và Elyse Residence (ảnh đêm tràn màn hình, chữ rất lớn), không chép bố cục hay hình của họ. Elyse dùng cùng ảnh mẫu nhà ban đêm với ta, nên phải thay bằng ảnh nhà thật trước khi lên production.

Lý do chọn màu, theo các trang đã xem ngày 22/12/2026:

| Trang              | Màu chính                   | Font tiêu đề              |
| ------------------ | --------------------------- | ------------------------- |
| Serhant            | Xanh navy `#001a72`         | Montserrat                |
| Opendoor           | Xanh cobalt `#0042e6`       | DM Serif Display, Graphik |
| Compass            | Đen, trắng                  | Không đo                  |
| Corcoran           | Đỏ san hô `#c0535c`         | Chronicle Display         |
| Village Properties | Xanh mòng két đậm `#133e45` | Bw Beto Grande            |

- Xanh dương đã được nhiều công ty lớn dùng. Xanh lá đậm vẫn cho cảm giác tin cậy mà dễ phân biệt.
- Tiêu đề dùng font có chân nét mảnh cho sang; giá và địa chỉ dùng font không chân để dễ đọc.
- Bốn trong năm trang (trừ Village Properties) có ô nhập địa điểm hoặc địa chỉ ngay đầu trang. Ta giữ thói quen đó.

## Màu

| Token             | Light     | Dark      | Dùng cho                              |
| ----------------- | --------- | --------- | ------------------------------------- |
| `bg`              | `#f5f8f6` | `#0c1411` | Nền trang                             |
| `surface`         | `#ffffff` | `#141f1a` | Khối nổi, ô nhập                      |
| `surface-muted`   | `#e8eeea` | `#1c2a24` | Nền phụ, khung chờ                    |
| `border`          | `#d5dfd9` | `#2a3b33` | Đường kẻ trang trí                    |
| `border-strong`   | `#7d8f86` | `#64786e` | Viền ô nhập, nút phụ (đạt 3:1)        |
| `text`            | `#10201a` | `#ebf2ee` | Chữ chính                             |
| `text-muted`      | `#4a5a53` | `#a5b6ad` | Chữ phụ                               |
| `primary`         | `#14523f` | `#7fcfae` | Nút chính, link, focus                |
| `primary-hover`   | `#0e3d2f` | `#a0e0c6` | Rê chuột vào nút chính                |
| `primary-fg`      | `#ffffff` | `#06241a` | Chữ trên `primary`                    |
| `primary-soft`    | `#d8eae1` | `#1a3a2e` | Nền nhấn nhẹ, nhãn "For sale"         |
| `brand`           | `#071a17` | `#071a17` | Header, dải tìm kiếm, khu vực, footer |
| `brand-fg`        | `#f1f7f3` | `#f1f7f3` | Chữ trên `brand`                      |
| `brand-muted`     | `#b5cbc0` | `#b5cbc0` | Chữ phụ trên `brand`                  |
| `brand-border`    | `#6f877c` | `#6f877c` | Đường kẻ, viền ô nhập trên `brand`    |
| `highlight`       | `#f0c274` | `#f0c274` | Mặt trời, nút trên nền tối            |
| `highlight-hover` | `#f7d394` | `#f7d394` | Rê chuột vào `highlight`              |
| `highlight-fg`    | `#231a08` | `#231a08` | Chữ trên `highlight`                  |

- `danger`, `success`, `warning` giữ nguyên.
- Mọi cặp chữ và nền ở trên đạt ít nhất 4,5:1. Thấp nhất là `text-muted` trên `surface-muted`: 6,2:1.
- `highlight` là ánh sáng, nên dùng ít: viền mặt trời, nửa sau tiêu đề đầu trang, nút trên nền tối. Không tô thành mảng lớn, không làm màu chữ trên nền sáng.

## Chữ

Hai font, đều giấy phép mở OFL, nạp bằng `next/font/google` để tự host, đúng CSP `font-src 'self'`:

- **Newsreader** Light 300, có trục `opsz`: tiêu đề và tên thành phố.
- **Schibsted Grotesk**: giá, nội dung, nút, nhãn, logo.

| Vai trò           | Cỡ                               | Độ đậm   | Giãn chữ |
| ----------------- | -------------------------------- | -------- | -------- |
| Tiêu đề đầu trang | 122px ở 1440px, co theo màn hình | 300      | -0.035em |
| Tiêu đề phần      | 88px ở 1440px                    | 300      | -0.035em |
| Tên thành phố     | 56px ở 1440px                    | 300      | -0.035em |
| Giá ở trang chủ   | 44px ở 1440px                    | 500      | -0.045em |
| Nội dung, nhãn    | 1rem, 0.875rem                   | 400, 600 | 0        |

Không bật `tabular-nums` cho giá: font này làm dấu phẩy giãn ra.

## Bố cục trang chủ

Lề 64px ở 1440px; màn rộng hơn thì nội dung giữ 1312px và nằm giữa, ảnh vẫn chạm mép. Ảnh nhà vuông góc, được chạm mép màn hình. Nút bo tròn hết cỡ.

1. **Đầu trang:** ảnh đêm, mặt trời kéo được, giá và link tới chính nhà đó. Phải dùng được bằng bàn phím (phím mũi tên). Nhà được chọn là nhà đang bán mới nhất có đủ ảnh ngày và đêm (`ListingPhoto.light`). Chưa nhà nào có đủ thì hiện ảnh của nhà mới nhất, bỏ mặt trời.
2. **Tìm nhà:** dải tối nối liền ảnh đầu trang, là form GET, chạy khi chưa có JS.
3. **Nhà mới nhất:** một nhà lớn, hai nhà nhỏ, thẳng lề. Giá rồi địa chỉ luôn nằm ngay dưới ảnh, canh trái. Màn hẹp xếp một cột.
4. **Theo khu vực:** danh sách thành phố kèm số nhà và giá thấp nhất; rê chuột hoặc focus thì đổi ảnh. Không cố định thành phố: lấy từ nhà đang bán, xếp theo số nhà giảm dần, tối đa 6. Chỉ có một thành phố thì ẩn phần này. Ảnh: ảnh khu vực khách cung cấp, chưa có thì dùng ảnh nhà mới nhất ở đó. Khai báo ở `features/listings/area-photos.ts`.
5. **Bán nhà:** form bên trái, ảnh phòng khách có nắng trong hình tròn bên phải.
6. **Agent:** tối đa ba người, ảnh dọc 4:5, tên, số giấy phép, giới thiệu. Chưa có hồ sơ nào được đăng thì ẩn.
7. **Footer:** tên công ty có giấy phép, số giấy phép, Equal Housing Opportunity.

Phần tính tiền trả hằng tháng chuyển sang trang chi tiết nhà.

## Đăng nhập và đăng ký

Một nửa màn hình là cảnh thành phố với bầu trời kéo dài, trên trời là hai chữ Newsreader rất lớn (`text-mega`): "Log in" và "Sign up". Chính hai chữ đó là nút chuyển: chữ đang chọn phóng to, chữ kia thu nhỏ. Đăng nhập là hoàng hôn ở Seattle, đăng ký là ban ngày ở Austin; chuyển trang thì hai cảnh hoà vào nhau. Nửa còn lại là form nằm thẳng trên nền trang, ô nhập chỉ có đường kẻ dưới, theo đúng giao diện sáng hoặc tối mà khách chọn (giao diện tối chỉ làm ảnh dịu đi).

Header bỏ hai nút Log in, Sign up ở hai trang này vì trùng với hai chữ lớn. Chữ phải nằm trọn trên trời, không đè lên toà nhà. Đổi ảnh thì lấy lại màu trời (`sky-dusk`, `sky-noon`) từ mép trên của ảnh mới; ảnh CC BY thì phải ghi tên tác giả.

Đã thử và khách không chịu (22/12/2026), đừng quay lại: ảnh nhà đóng khung cạnh form, thẻ trắng ở giữa, vệt sáng cửa sổ đổi trang sáng thành tối, tranh ngôi nhà vẽ bằng mảng màu, chữ lớn trên một màu phẳng. Học từ Travel Next Level (hai chữ đứng cạnh nhau, một nửa trang là hình) và Inigo (chữ serif lớn đặt trên ảnh), không chép bố cục.

Chuyển trang: chữ lớn, câu giới thiệu, ô nhập và nút trượt tới chỗ mới trong cùng 0,7 giây (`auth-part` trong `globals.css`), không phần nào biến mất rồi hiện lại. Mỗi trang có URL riêng; email đã gõ được giữ, mật khẩu thì không. Màn hẹp: cảnh thành phố nằm trên, cao bằng nhau ở hai trang.

Link quên mật khẩu nằm cùng hàng với nhãn mật khẩu, nhưng trong thứ tự Tab thì đứng sau ô nhập. Các trang quên mật khẩu, mã hai lớp, xác nhận email, huỷ nhận mail dùng cùng bố cục, tiêu đề nằm trên trời Seattle.

Nút Google và Apple đứng trên form email, cùng cỡ, giữ màu và logo của hãng. Hãng nào chưa có khoá thì nút không hiện.

## Ô tìm nhà ở trang chủ

Bấm vào là thấy nơi đang có nhà bán kèm số nhà, gõ thì lọc. Enter chọn gợi ý đang sáng; chưa chọn gì thì tìm mọi nơi. Vẫn là form HTML thường, dùng được khi tắt JavaScript. Đang nhập thì đường gạch dưới sáng màu `highlight`, không vẽ khung quanh chữ.

## Trang tìm nhà

Một ô nơi chốn hiểu thành phố, bang và ZIP: gõ thẳng vào ô, bên dưới là gợi ý kèm số nhà, giống ô ở trang chủ. Giá, phòng, loại nhà là nút mở bảng chọn; giá là thanh kéo hai đầu, thả tay mới tìm, có ô để gõ số chính xác; đang lọc thì nút hiện luôn điều kiện. Sắp xếp nằm cạnh kết quả, ẩn khi xem bản đồ. Nút lưu tìm kiếm và nút xoá chỉ hiện khi đang lọc.

## Quy tắc

- Hình tròn mặt trời chỉ dùng khi nhìn qua nó thấy ảnh ban ngày như ở trang chủ. Không dán hình tròn tô màu lên ảnh.
- Chuyển động phải trả lời một việc người dùng làm (rê, bấm, điền, sang trang). Tự chạy thì mỗi trang chỉ một lần khi mở: trang chủ mặt trời mở ra và tiêu đề trồi lên. Ảnh lớn được mở dần theo tay cuộn (`unveil`); chữ, thẻ và nút thì không.
- Không ẩn nội dung để chờ chuyển động. Người dùng chọn giảm chuyển động thấy đủ trang ngay.
- Không bịa đánh giá của khách, số nhà đã bán hay giải thưởng. Chưa có dữ liệu thật thì ẩn phần đó.
- Tiêu đề nói rõ nội dung. Nút là động từ và đối tượng: "Search homes", "Request a price".
- Nhiều bang bắt quảng cáo nhà đất ghi tên công ty môi giới, một số bang bắt ghi cả số giấy phép. Phải kiểm tra quy định của bang khách hoạt động trước khi lên production.

## Cần khách cung cấp

Tên thương hiệu và logo, khu vực hoạt động, ảnh agent, tên công ty và số giấy phép, ảnh nhà thật. Căn nhà đầu trang cần hai ảnh ngày và đêm chụp từ cùng một chỗ, tốt nhất đặt máy trên chân máy.
