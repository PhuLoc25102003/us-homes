# Định hướng thiết kế

Nguồn chuẩn cho màu, chữ và bố cục. Bản mẫu trang chủ người dùng chốt ngày 24/12/2026: [Trang chủ mới](https://claude.ai/artifact/FwPPAM4BjhiTc6vxy61A55). Bản "Ngày và đêm" trong `docs/design/a-day-night.html` và Figma là bản cũ, đã bỏ. Cách dùng token trong code: `docs/05-ui-tokens.md`.

## Khách hàng giả định

Một agent hoặc một công ty môi giới, đăng nhà của chủ cần bán để tìm người mua. Chưa được khách xác nhận. Trang chủ có hai việc: người mua tìm nhà, chủ nhà gửi địa chỉ để hỏi giá bán.

## Ý tưởng: ảnh nhà là chính

Ảnh lớn, đẹp, bo góc mềm trên nền trắng; chữ có chân nét mảnh; nhiều khoảng trống. Không có hình trang trí nào ngoài ảnh. Trang mở bằng một phòng khách ấm cúng, để khách hình dung mình sống ở đó.

Đã thử và người dùng không chịu, đừng quay lại:

- Ảnh ngày và đêm với mặt trời kéo được, khung cửa vòm, ảnh hình tròn: "sến", rập khuôn.
- Khối vuông góc cạnh, dải nền tối nặng, tiêu đề chữ không chân: "thô, xấu".

Lý do chọn màu, theo các trang đã xem ngày 22/12/2026:

| Trang              | Màu chính                   | Font tiêu đề              |
| ------------------ | --------------------------- | ------------------------- |
| Serhant            | Xanh navy `#001a72`         | Montserrat                |
| Opendoor           | Xanh cobalt `#0042e6`       | DM Serif Display, Graphik |
| Compass            | Đen, trắng                  | Không đo                  |
| Corcoran           | Đỏ san hô `#c0535c`         | Chronicle Display         |
| Village Properties | Xanh mòng két đậm `#133e45` | Bw Beto Grande            |

- Xanh dương đã được nhiều công ty lớn dùng. Xanh lá đậm vẫn cho cảm giác tin cậy mà dễ phân biệt.
- Tiêu đề dùng font có chân nét mảnh cho sang; giá và địa chỉ dùng font không chân để dễ đọc. Tiêu đề đứng thẳng trên nền trang luôn dùng font có chân (`font-display font-light`), kể cả trong khu tài khoản; tiêu đề nhỏ nằm trong khung dùng font không chân. Người dùng đã nhiều lần chỉ ra chỗ lệch.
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
| `highlight`       | `#f0c274` | `#f0c274` | Nút trên nền tối                      |
| `highlight-hover` | `#f7d394` | `#f7d394` | Rê chuột vào `highlight`              |
| `highlight-fg`    | `#231a08` | `#231a08` | Chữ trên `highlight`                  |
| `chart-1`         | `#0a7f59` | `#4aa886` | Cột thứ nhất của biểu đồ              |
| `chart-2`         | `#c4820f` | `#c98a1a` | Cột thứ hai của biểu đồ               |

- `danger`, `success`, `warning` giữ nguyên.
- Mọi cặp chữ và nền ở trên đạt ít nhất 4,5:1. Thấp nhất là `text-muted` trên `surface-muted`: 6,2:1.
- `highlight` dùng ít: nút chính trên nền tối, viền focus trên nền tối. Không tô thành mảng lớn, không làm màu chữ trên nền sáng.

## Chữ

Hai font, đều giấy phép mở OFL, nạp bằng `next/font/google` để tự host, đúng CSP `font-src 'self'`:

- **Newsreader** Light 300, có trục `opsz`: tiêu đề và tên thành phố.
- **Schibsted Grotesk**: giá, nội dung, nút, nhãn, logo.

| Vai trò           | Cỡ                              | Độ đậm   | Giãn chữ |
| ----------------- | ------------------------------- | -------- | -------- |
| Tiêu đề đầu trang | 95px ở 1440px, co theo màn hình | 300      | -0.035em |
| Tiêu đề trang     | 88px ở 1440px                   | 300      | -0.035em |
| Tiêu đề phần      | 56px ở 1440px                   | 300      | -0.035em |
| Giá ở trang chủ   | 28px ở 1440px                   | 700      | -0.025em |
| Nội dung, nhãn    | 1rem, 0.875rem                  | 400, 600 | 0        |

Không bật `tabular-nums` cho giá: font này làm dấu phẩy giãn ra.

## Bố cục trang chủ

Nền trắng, lề 64px ở 1440px; màn rộng hơn thì nội dung giữ 1312px và nằm giữa. Ảnh lớn bo 28px, ảnh trong lưới bo 16px. Nút và ô nhập dáng viên thuốc.

1. **Đầu trang:** ảnh phòng khách cách mép màn hình 8px, header trong suốt nằm trên ảnh, tiêu đề ở giữa trên mảng tường trống. Đang là ảnh mẫu. Bên cạnh là bốn khung ảnh nhỏ, mỗi khung một căn đang bán (`HomeOpening`): cột dọc thẳng mép với menu trên màn rộng, một hàng trên thanh tìm ở màn hẹp. Bấm một khung thì ảnh rời khung, nở ra phủ cả đầu trang, tiêu đề đổi thành tên đường kèm giá và nút "See this home"; bức đang treo về nằm vào khung đó, bấm lại là như cũ. Nhà trong khung không trùng ảnh nhau, ưu tiên khác thành phố và chưa có ở phần nhà mới nhất (`opening.ts`); không đủ hai căn thì ẩn các khung. Ảnh cao theo màn hình (`100svh`) để thanh tìm nhà và link hỏi giá bán nhà luôn ở màn hình đầu tiên.
2. **Tìm nhà:** thanh trắng đè mép dưới của ảnh, có nơi chốn, giá, phòng ngủ. Màn hẹp chỉ còn nơi chốn. Là form GET, chạy khi chưa có JS; có JS thì sang trang không tải lại web và ô trống không lên URL.
3. **Nhà chọn riêng cho bạn:** một hàng thẻ nhà vuốt ngang, có sẵn ngay khi mở trang, không bắt khách chọn gì. Câu dưới tiêu đề nói vì sao là nơi này; mỗi thẻ ghi khoảng cách và lý do. Vị trí và ô gõ nơi chốn nằm trong nút phụ "Change area". Mọi trạng thái giữ cùng một chiều cao để phần bên dưới không nhảy. Hàng thẻ chạy ra tới mép màn hình. Căn đã có ở phần nhà mới nhất thì không lặp lại, trừ khi còn dưới bốn căn.
4. **Nhà mới nhất:** năm căn; căn mới nhất một ảnh rộng hết trang, là điểm nhấn giữa ảnh đầu trang và chân trang; các căn còn lại một hàng bên dưới, luôn chia đều cho đầy hàng, trên điện thoại thì vuốt ngang. Giá đậm, thông số cùng hàng, địa chỉ xám; nút trái tim trên ảnh. Không có khung. Nhà khách đã xem nằm ngay dưới phần này, để bấm Back về trang chủ thì không gì bị đẩy đi.
5. **Theo khu vực:** tối đa bốn thành phố nhiều nhà nhất, có tên, số nhà và giá thấp nhất. Từ 1024 px mỗi lúc chỉ một thành phố (`AreaSkyline`): ảnh phủ cả dải cách mép màn hình 8px, tên rất lớn đứng sau các toà nhà, và một thanh trắng đè mép dưới như ở đầu trang liệt kê các nơi. Rê chuột hay Tab tới nơi nào thì ảnh nơi đó mở ra từ ngay trên tên nó, rồi tên lớn mọc lên từ sau đường chân trời; bấm tên hay bấm ảnh thì chính ảnh ấy bay lên thành đầu trang thành phố. Ảnh các nơi khác chỉ tải khi khách đưa chuột vào. Lớp che (`skyline` trong `area-photos.ts`, tệp ở `public/images/skylines/`) là ảnh đã bỏ phần trời, cùng khung hình với ảnh gốc: đổi ảnh thì phải làm lại lớp che hoặc bỏ dòng `skyline`, khi đó tên nằm trên ảnh. Không quay lại dải bốn ô đứng với tên các nơi đè lên ảnh của một nơi khác (người dùng chê chưa đủ ấn tượng, ngày 28/12/2026). Điện thoại xếp hai cột; nhiều hơn thì có link sang `/areas`. Chỉ có một thành phố thì ẩn. Ảnh khai báo ở `features/listings/area-photos.ts`, chưa có thì dùng ảnh nhà mới nhất ở đó.
6. **Bán nhà:** ảnh phòng khách có nắng một bên, form một bên, đặt thẳng trên nền. `/sell` dùng cùng phần này.
7. **Agent:** tối đa ba người trên một hàng, chân dung bo góc, tên và nơi họ bán (quá ba nơi thì nêu hai nơi rồi ghi còn bao nhiêu). Chưa có hồ sơ nào được đăng thì ẩn.
8. **Footer:** trang mở bằng ảnh ban ngày thì khép lại bằng ảnh một ngôi nhà hiện đại lúc lên đèn: tấm bo 28px cách mép màn hình 8px, ảnh tan dần vào nền `brand`. Người dùng chọn ngày 26/12/2026: chạng vạng, cửa sổ sáng đèn, nhà đẹp và hiện đại; đã chê ảnh trời mây và dãy nhà gỗ kiểu cũ. Không dùng ảnh do AI tạo. Thấp và gọn, khoảng 390px ở máy tính: từ 1024 px ngôi nhà chiếm gần nửa bên cuối, còn câu `font-display text-city` và bốn cột link nằm trên nền tối: Mua, Khu vực (2 nơi nhiều nhà nhất kèm số nhà), Bán, Tài khoản. Đèn trong nhà sáng dần theo tay cuộn (`lights-on`). Không dùng chữ rất lớn sau nhà hay tấm trắng ở đây: người dùng chê tốn diện tích và lặp lại phần khu vực (28/12/2026). Hàng cuối: tên công ty có giấy phép, số giấy phép, Equal Housing Opportunity bằng chữ, link pháp lý. Không vẽ biểu tượng ngôi nhà, không đặt mạng xã hội hay link tải app khi chưa có thật (người dùng chê bản nền xám có biểu tượng là đơn điệu, ngày 26/12/2026). Trang đăng nhập (`data-slim-footer`) và trang dùng hết bề ngang chỉ có hàng cuối, viết bằng biến thể `slim-footer:`.

Phần tính tiền trả hằng tháng chuyển sang trang chi tiết nhà.

## Đăng nhập và đăng ký

Theo kiểu ChatGPT, do người dùng chọn ngày 23/12/2026. Ở trang công khai, Log in và Sign up mở một hộp ngay trên trang đang xem, bo góc lớn, mọi nút dạng viên thuốc cùng kiểu: Google, Apple, passkey, "or", ô email, Continue. Bấm lưu nhà khi chưa đăng nhập cũng mở hộp này, kèm lý do. Màn cảm ứng không tự bật bàn phím.

Máy đã từng đăng nhập thì hộp hiện "Welcome back" với thẻ tài khoản (chữ cái đầu, tên, email, ✕ để bỏ), rồi "Log in to another account" và "Create account".

Nhập email xong thì sang trang riêng (lý do bảo mật: ADR 0006), một cột hẹp (`max-w-sm`) giữa trang, tiêu đề Newsreader, không ảnh:

- Đăng nhập: mật khẩu trước (người dùng chốt ngày 23/12/2026), "or", "Email me a code instead". Bấm vào mới gửi mã và mở "Check your inbox" với ô mã, "Resend email", "Continue with password". Xong thì người mua về lại trang cũ.
- Đăng ký: tên và mật khẩu, rồi xác nhận bằng link trong mail.

Bước email không hỏi máy chủ, và không nơi nào nói email có tài khoản hay chưa; vì vậy đăng nhập và đăng ký vẫn là hai lựa chọn riêng. Con trỏ tự vào ô đầu của mỗi bước. `/login`, `/signup` có URL riêng với cùng bố cục; email đã gõ được giữ khi sang trang kia, mật khẩu thì không. Header bỏ hai nút Log in, Sign up ở hai trang này. Các trang quên mật khẩu, mã hai lớp, xác nhận email, huỷ nhận mail dùng cùng khung. Hãng nào chưa có khoá thì nút không hiện. Chưa có đăng nhập bằng số điện thoại: cần dịch vụ SMS trả phí.

Đã thử và khách không chịu, đừng quay lại: ảnh nhà cạnh form, cảnh thành phố với chữ rất lớn, thẻ trắng có viền, vệt sáng cửa sổ, tranh ngôi nhà vẽ bằng mảng màu, chữ lớn trên một màu phẳng.

## Trang nhà

Mở như đầu trang chủ khi một căn nhà đang được xem (`HomeStage`, trên nền `Stage`): ảnh cách mép 8px, đường dẫn và nút chia sẻ, lưu ở hàng trên, địa chỉ rất lớn nằm trên ảnh, thanh trắng đè mép dưới có giá, bốn con số đầu tiên có dữ liệu (`HomeNumbers`) và nút liên hệ. Các ảnh khác treo trong khung nhỏ (từng nhóm bốn ảnh); bấm một khung thì ảnh rời khung nở ra phủ đầu trang, cùng cách với trang chủ (`photo-layers.ts`). Sang ảnh thứ hai trở đi thì địa chỉ và lớp phủ tối lui đi để thấy trọn ảnh. Vuốt hoặc bấm mũi tên cũng đổi ảnh; bấm ảnh lớn hay "See all" thì mở đúng ảnh đó trên cả màn hình. Phần xem ảnh dùng nền của trang, ảnh bo góc giữ đúng tỉ lệ, cụm nút và khung nhỏ như đầu trang: màn dọc thì ảnh ở trên và mọi ảnh thành lưới bên dưới, màn ngang thì các khung thành cột bên cạnh. Không dùng nền đen quanh ảnh. Điện thoại không có khung nhỏ. Không quay lại lưới một ảnh lớn hai ảnh nhỏ và dải số trên nền `brand`: trang nào bán nhà cũng có.

Bên dưới là giới thiệu kèm tối đa sáu điểm nổi bật, bảng thông tin chia nhóm, bản vẽ phòng, chi phí, vị trí. Mỗi phần là một ô `SHEET` (bo 28px, không viền, không bóng), tiêu đề `font-display text-h1`, ô nhập bo tròn, cùng kiểu với `/sell`. Mục không có dữ liệu thì không hiện. Bản đồ chỉ tải khi cuộn tới. Form liên hệ có ô "I want to see this home"; bật lên thì chọn sẵn sáng mai. Trên điện thoại, nút liên hệ dính ở đáy cho tới form.

- Điểm nổi bật rút ra từ dữ liệu theo thứ tự trong `home-details.ts`, mỗi điểm một icon nói đúng thứ đó. Thứ nhà nào cũng có (tủ lạnh, thảm) không tính.
- `HomeFacts` là bảng kẻ mảnh: tên nhóm một bên, thông tin một bên. Không chia mỗi nhóm một khung. Thông tin quan trọng chưa ghi (sưởi, mái, chỗ đậu xe, HOA) gom vào một dòng cuối kèm link hỏi agent, không ghi "không rõ" ở từng mục.
- `HomeRooms` vẽ các phòng như bản vẽ kiến trúc, cùng một tỉ lệ, nền kẻ ô mỗi ô một foot. Đồ đạc cỡ phổ biến ở Mỹ để thấy phòng đặt vừa giường nào, bàn mấy ghế; chỉ vẽ khi đặt vừa và còn lối đi (`room-plan.ts`). Không vẽ cửa, không ghép phòng thành mặt bằng vì tin đăng không có dữ liệu đó, và luôn ghi rõ đồ đạc không bán kèm. Đảo bếp chỉ vẽ khi tin đăng có. Chưa có số đo thì ẩn cả phần.
- Màn hai cột: dưới form là mục lục dính (`HomeNav`), tự tô mục đang đọc bằng CSS (`spy`), để cột phải không trống khi cuộn.
- Form của agent: gần trăm đặc điểm chia nhóm gập lại, mỗi dòng ghi luôn những gì đã chọn.

## Chỗ nào có khung

Người dùng thấy chữ ghi thẳng lên nền là thiếu sót khi phần ngay cạnh lại có khung. Quy tắc chung cho mọi trang:

| Có khung (`FRAME`, `PANEL` trong `components/common/frame.ts`)        | Để thẳng trên nền                                                       |
| --------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| Danh sách, bảng, form, khối số liệu của khu tài khoản và khu làm việc | Tiêu đề trang, giá và địa chỉ đầu trang, thẻ nhà, bộ lọc, link quay lại |
| Thẻ nhà có nút riêng đi kèm (`ListingWithActions`)                    | Phần dẫn bằng ảnh lớn: trang chủ, khu vực, danh sách agent              |
| Trạng thái trống và lỗi                                               | Trang đọc dài: chính sách, điều khoản                                   |

Trang giới thiệu (trang chủ, `/sell`) không dùng hộp trắng có viền và bóng: gom nội dung bằng ảnh lớn và khoảng trống.

Ở `/sell`, bảng tính tiền và các bước là ô nền `surface` bo 28px, không viền, cùng kiểu với ảnh ở trên (`SHEET` trong `frame.ts`).

Trong một cột, mọi phần cùng cấp phải cùng một kiểu. Không lồng khung trong khung.

## Khu tài khoản

Người mua không có cột menu: bốn trang của họ (nhà đã lưu, tin nhắn, bán nhà, tài khoản) nối nhau bằng hàng tab đầu trang (`TabNav`), màn hẹp là thanh dưới đáy (`BottomBar`). Saved homes là một trang như trang tìm nhà, dùng hết bề ngang. Header có hình trái tim mở "Saved homes" (rê chuột hiện tên, đang ở trang đó thì tô đầy) và nút chữ cái đầu của tên, mở ra tên, email, "Your messages", "Your account", "Log out"; trên điện thoại các mục này nằm trong menu của trang. Đăng xuất luôn hỏi lại (`LogoutDialog`).

Nhân viên vào khu làm việc từ mục "Workspace" trong menu tên (tiếng Việt: "Quản lý"), mở ra Overview. Nhân viên có khu làm việc dùng hết bề ngang màn hình (người dùng chọn ngày 24/12/2026): bảng, hộp thư, lịch và Overview giãn theo màn hình; ô nhập ở trang cài đặt, hồ sơ, công ty giữ bề ngang dễ đọc. Khu này có thanh trên riêng: sáng, thấp 61px, không có menu Buy, Sell, Areas của khách mà chỉ có nút "View website" để ra trang khách. Hai menu chồng nhau và mảng tối của trang khách từng chiếm gần một phần ba màn hình trước khi thấy việc. Tiêu đề trang vẫn là font có chân nhưng cỡ `text-work`; tiêu đề phụ trên nền là `text-h2`, tiêu đề trong khung là `text-h3` đậm. Từ 1024 px: cột menu 15rem sát mép trái, nền `surface`, dính khi cuộn, có tên và vai trò, chia hai nhóm "Work" và "Personal". Nút ở đầu cột thu gọn nó thành dải hình rộng 68px (rê chuột hiện tên); lựa chọn nhớ bằng cookie `account-nav` để server dựng đúng ngay. Lúc đóng mở, trang xếp lại một lần rồi phần nội dung trượt bằng `transform` đè lên phần tên của menu, còn hình đứng yên một chỗ. Không đổi dần `width`: bảng và biểu đồ phải vẽ lại ở từng khung hình, rất giật. Hẹp hơn: thanh dưới đáy, tối đa 5 ô; nhiều hơn thì 4 ô và "More". Mục đang mở là nút tròn nổi nằm trong khe lõm cong ở mép trên của thanh, đổi mục thì nút và khe cùng trượt sang (người dùng chọn ngày 26/12/2026, theo kiểu app từ vựng của họ). Nền là kính mờ `glass-bar` (đặc 82% để chữ đạt AA trên mọi nền), nhịp trượt `ease-liquid` 450ms; thứ gì dính ở đáy màn hình phải dùng `--above-bottom-nav` để không nằm dưới nút. Không dùng hàng tab cuộn ngang để đi giữa các trang: mục cuối bị khuất, không biết mình đang ở đâu.

- Form dùng hết bề ngang của khu làm việc. Trang sửa nhà từ 1280 px chia hai cột: form và lịch mở cửa bên trái, ảnh bên phải; hẹp hơn thì xếp một cột và có link nhảy tới từng phần. Trang thêm nhà chia giống vậy, màn hẹp thì ảnh đứng trước form.
- Hộp thoại rộng theo nội dung: đăng nhập, đăng ký, đăng xuất `max-w-md`; hỏi xác nhận `max-w-lg`; form vài ô `max-w-xl` (mặc định), ô liên quan nằm cạnh nhau; vừa chọn vừa điền thì `max-w-3xl` hai cột; danh sách dài như sổ đi xem thì `max-w-6xl` ba cột, đầu và chân hộp đứng yên. Dưới 640 px luôn một cột.
- Ảnh nhà là lưới ảnh nhỏ. Tiêu đề và nút thêm ảnh dính trên đầu khi cuộn, chọn hoặc thả nhiều ảnh một lần, ảnh đang tải hiện ngay trong lưới. Bấm một ảnh thì mở hộp thoại để ghi mô tả, đổi vị trí, xoá.
- "Manage homes" nằm trong bảng mở ra từ nút tên, không nằm riêng trên header.
- Mỗi trang một nút chính. Việc phá huỷ (gỡ nhà) là nút biểu tượng xám, đỏ khi rê chuột, luôn hỏi lại.
- Trang agent (`/agents`): mỗi người một hàng gồm ảnh nhỏ, tên, giấy phép, số nhà đang bán, thành phố và ba ảnh nhà. Không xếp ảnh chân dung lớn chồng nhau. Quá 8 người thì có ô tìm theo tên, lọc theo thành phố và nút xem thêm; mọi link vẫn nằm trong HTML.
- Trang của một agent: nền tối đầu trang có ảnh, giới thiệu và số liệu, dưới là nhà xếp theo thành phố. Màn hẹp thì mỗi thành phố là một hàng vuốt ngang.
- Trang khu vực (`/areas`): tên bang đứng cùng hàng với thành phố; cùng ngôn ngữ với phần khu vực ở trang chủ (người dùng yêu cầu ngày 28/12/2026). Từ 1024 px ảnh thành phố (`AreaStage`) phủ cả màn hình dưới header trong suốt và đứng yên khi cuộn, tên rất lớn đứng sau các toà nhà; tiêu đề, ô tìm và danh sách nằm trong một tấm `surface` nổi trên ảnh, mép ngoài thẳng với header. Mở đầu bằng nơi nhiều nhà nhất; rê hoặc Tab tới tên nào thì ảnh nơi đó tải xong mới mở ra từ sau tấm danh sách, bấm thì ảnh bay lên thành đầu trang thành phố. Chỉ tải ảnh của nơi đã xem. Ảnh chưa tách trời thì tên nằm trên ảnh tối hơn. Màn hẹp thì ảnh nằm trên, tấm danh sách đè mép dưới. Màn hẹp thì mỗi hàng có ảnh nhỏ, chưa có ảnh thì là chữ cái đầu. Từ 12 thành phố thì có ô tìm, mỗi bang chỉ hiện 5 nơi nhiều nhà nhất kèm nút xem hết, và từ 4 bang thì có ô chọn bang cạnh ô tìm, cùng kiểu với trang Our agents (hàng tên bang cuộn ngang trước đây lòi thanh kéo và giấu mất các bang phía sau). Chỉ có một thành phố thì ẩn khỏi menu.
- Trang một thành phố hoặc ZIP: mở bằng ảnh nơi đó, cùng kiểu với trang chủ (`Stage`): ảnh cách mép 8px, header trong suốt, tên lớn ở giữa phía trên, thanh trắng đè mép dưới có số nhà, giá thấp nhất, lịch mở cửa và nút xem trên bản đồ. Không quay lại mảng nền tối với ảnh vuông nhỏ một bên. Ảnh cắt giữ phần trời phía trên cho tiêu đề; chỗ đáng xem nhất của mỗi ảnh ghi ở `at` trong `area-photos.ts`. Cuối trang có ba khu vực khác, cùng bang đứng trước.
- Thẻ nhà cùng hàng luôn cao bằng nhau. Nút chọn để so sánh nằm ngay trên ảnh.
- Ghi chú chỉ là một dòng chữ, bấm vào mới thành ô nhập, rời ô thì thu lại.
- So sánh nhà: hỏi khách cần gì nhất rồi nói căn nào hợp nhất, được gì, mất gì. Chỉ dựa trên số liệu của căn nhà, không bao giờ nói về khu dân cư. Nhà hết bán không được khuyên; số nào thiếu thì nói là thiếu; bằng nhau thì nói là bằng.
- Trang quản lý nhà: agent vào là thấy nhà mình bán, chọn "All homes" mới thấy nhà đồng nghiệp (chỉ để xem). Quản lý thấy cả công ty, lọc theo từng người.
- Menu điện thoại: các trang của người đăng nhập nằm chung một khung có tên và icon, cùng thứ tự với bảng trên máy tính. Ngôn ngữ và sáng tối là một hàng dưới cùng, hai đầu.
- Không dùng icon lấp lánh (`Sparkles`) ở bất cứ đâu: nhìn như web làm bằng AI. Nhà mới đăng dùng `HousePlus`.
- Trang Activity: mỗi ngày một khung, mỗi dòng nói việc gì, với ai, đổi từ đâu sang đâu, ai làm, lúc mấy giờ. Việc quan trọng có icon màu cảnh báo và bộ lọc riêng. Lượt mở xem dữ liệu nằm riêng, không lẫn vào "All".
- Trang chi tiết một người dùng `ProfileSplit`: từ `xl`, hồ sơ và nút đứng yên ở cột đầu, nhà và lịch sử ở cột sau. Điện thoại thì mỗi thông tin một dòng.
- Hàng nút dài hơn màn hình (`ChipFilter`, `TabNav`) dùng `ScrollRow`: đầu nào còn nội dung thì đầu đó có mũi tên. Hàng ảnh truyền `discClassName`: mũi tên là nút tròn nổi trên ảnh, hàng chạy tới mép màn hình bằng `px-(--gutter)`, màn cảm ứng thì không cần nút. Nút lọc đứng cuối cùng hàng, không rớt xuống dòng dưới.
- Mọi hộp thoại có nút đóng ở góc (`DialogContent` có sẵn). Bảng lọc dài hơn màn hình nên đầu hộp đứng yên khi cuộn.
- Tìm nhà trên điện thoại, đang xem bản đồ: bản đồ kín phần dưới thanh lọc, số nhà hoặc câu "không có nhà" nổi ở một chỗ cố định trên bản đồ. Không dựng danh sách ở dưới. Danh sách theo vùng bản đồ mở 24 thẻ mỗi lần.
- Menu ở ảnh đại diện không lặp lại cột bên trái: trong khu làm việc chỉ có tên và đăng xuất; ở trang công khai, nhân viên có thêm đường vào Overview và tài khoản.
- Danh sách nhà ở khung từ 64rem là bảng có tên cột: ô chọn, ảnh, nhà, agent, lời nhắn, lượt lưu, giá và trạng thái, nút. Mọi dòng dùng chung lưới của khung (`subgrid`) nên cột luôn thẳng. Ô chọn hết nằm ở hàng tên cột (`TABLE_HEAD`). Hẹp hơn thì mỗi nhà là một thẻ. Trình đọc màn hình vẫn nghe đủ câu ("1 message"). Mỗi nhân viên là một dòng khi khung từ 42rem.
- Lịch: việc nào cũng có nền nhạt hoặc viền, màu đậm duy nhất là ngày hôm nay.
- Danh sách nhà của agent: địa chỉ trước, giá sau, vì agent tìm theo địa chỉ. Trang tìm nhà của khách thì giá trước.
- Hai danh sách của cùng một trang (khách mua, chủ nhà) dùng công tắc `TabNav`.
- Thiếu ô bắt buộc: rời ô mà để trống là báo ngay dưới ô, điền đúng thì lỗi tự mất. Bấm gửi thì con trỏ tới ô thiếu đầu tiên. Form dài (`LONG_FORM`, `FormProblems`) có thêm danh sách ô còn thiếu cạnh nút gửi, bấm tên ô là tới ô đó. Không khoá nút gửi để báo thiếu.
- Form dài đang sửa dở: thanh lưu dính ở đáy, và bấm link rời trang thì hỏi trước (`LeaveGuard`).
- Thiết bị đang đăng nhập chỉ hiện 3 dòng, bấm mới thấy hết và cuộn trong khung.
- Trang cài đặt gom các phần gần nhau vào một `SettingsPanel`, mỗi phần là một `SettingsSection` có nút nằm cùng hàng với tên. Đầu trang dùng `PageHeading`.
- Thông tin đi kèm việc chính đứng ở cột cuối bằng `AsideSplit`: bản xem trước của hồ sơ công khai, thông tin công ty cạnh danh sách nhân viên. Trang chỉ có vài ô thì gộp vào trang gần nghĩa nhất, không để riêng.
- Lịch tháng chỉ vẽ các tuần có ngày trong tháng.

Mọi danh sách quản lý có cùng phần đầu: một hàng gồm ô tìm, các ô lọc có viền và nút chính (`ListToolbar`), rồi một khung bo tròn chứa các lựa chọn chính như trạng thái hay vai trò (`ChipFilter`, `LinkFilter`). Danh sách bên dưới nằm trong một khung nền `surface` (`FRAME`), các dòng ngăn nhau bằng đường kẻ (người dùng chê bản không khung là không biết nhìn vào đâu). Mỗi dòng có một điểm neo bên trái (ảnh nhà, chữ cái đầu của tên, biểu tượng nhóm việc), tên đậm nhất, phần phụ nhỏ và xám; giá, vai trò, trạng thái nằm thành cột hoặc nhãn màu. Tìm kiếm đã lưu, bảng thông tin của một người (`FactList`), mỗi phần của form nhà và mỗi `SettingsSection` dùng cùng khung; không lồng khung trong khung. Dưới 1024 px các ô lọc gom vào một nút, khung lựa chọn vuốt ngang. Chân danh sách là `Pagination`: đang xem mục nào trên tổng số, và số trang nếu có hơn một trang.

### Hàng nút và bộ lọc trên màn hẹp

Không để nút rớt xuống dòng dưới rồi nằm lẻ một mình: người dùng chê lệch và kém thẩm mỹ.

- Hai tới bốn nút ngang vai: `ActionRow` chia đều một hàng, màn hẹp thì chữ nằm dưới icon.
- Nút chính đi một mình thì rộng hết hàng; đi cùng nút phụ thì chia đôi hàng.
- Bộ lọc của hộp thư xếp lưới hai cột, thẳng mép với danh sách bên dưới.
- Hộp thư kiểu trò chuyện (người dùng duyệt ngày 26/12/2026): từ 1536 px có cột thứ ba là thông tin khách, đóng mở bằng một nút ở cuối đầu khung trò chuyện (không đặt nút đè lên thẻ khách), cột trượt và mờ dần trong 400 ms, nhớ bằng cookie (`lib/side-panel.ts`), giống nhau ở khách mua, chủ nhà và buổi hẹn; hẹp hơn thì mở bằng nút ở đầu cuộc trò chuyện, trượt vào từ mép cuối, điện thoại trượt lên từ đáy (`SheetContent`). Dòng chưa đọc có chữ đậm, ngày màu xanh và một chấm; dòng đã đọc chữ thường. Số trên menu và tab là số cuộc chưa đọc, mở ra là giảm ngay (`lib/use-read-on-open.ts`); cuộc tự hiện ở màn rộng mà chưa bấm thì chưa tính. Không có chấm trực tuyến, "đã xem", "đang gõ" hay trợ lý AI.
- Ô trả lời là một khung: căn đang nói tới, chỗ viết, rồi một hàng công cụ (`ComposerTool`) và nút gửi tròn. Công cụ và nút ẩn hiện cột thông tin chỉ có biểu tượng, cùng một kiểu, không kèm chữ hay câu giải thích (người dùng chọn ngày 26/12/2026); tên hiện khi trỏ chuột và cho trình đọc màn hình. Ctrl hoặc Cmd + Enter để gửi.
- Ghi chú và ngày gọi lại (`FollowUp`): mỗi việc một hàng trọn vẹn trong khung, có dấu cộng khi chưa có, nên chữ dài không rớt dòng.
- Nút về đầu cuộc trò chuyện nổi ở mép trên, không che lời mới nhất.
- Hộp thư từ 1280 px cao cố định vừa cửa sổ, không đổi theo số tin hay lúc cuộn trang; danh sách và cuộc trò chuyện cuộn riêng.
- Ở trang dùng hết bề ngang, footer là một hàng mỏng nền `surface`, thẳng mép với nội dung.
- Nhiều hơn bốn việc, hoặc việc lặp ở từng dòng của danh sách, thì gom vào nút "…" (`StaffMenu`).
- Nút ở cuối hộp hỏi lại: đủ chỗ thì cùng hàng, không đủ thì mỗi nút rộng hết hàng.

### Dữ liệu nhiều thì sao

Mỗi danh sách, kể cả danh sách nhỏ, phải trả lời được câu này trước khi viết code. Thử với 0, 1, vài dòng và vài trăm dòng.

| Danh sách                                 | Khi dữ liệu nhiều                                                                                             |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| Tóm tắt, ở Overview hay trang chủ         | Vài dòng quan trọng nhất (`OVERVIEW_ROWS` = 5), tổng số, và link "See all" tới trang đầy đủ. Dùng `ListPanel` |
| Trang quản lý                             | Tìm, lọc, chia trang: `ListToolbar`, `Pagination`                                                             |
| Dòng thời gian, tin nhắn, trang công khai | Cursor, tự tải khi lướt gần tới (`LoadMore`, có sẵn trong `MessageList`)                                      |
| Ô chọn                                    | Quá khoảng 20 lựa chọn thì phải gõ để tìm (`Command`), không bắt cuộn                                         |
| Biểu đồ                                   | Số cột cố định theo thời gian; quá nhiều nhóm thì gộp phần còn lại                                            |

- Nói rõ vì sao những dòng này được chọn ("Newest first"). Việc cần xử lý gấp, như khách chưa có ai phụ trách, luôn đứng đầu để không bị cắt.
- Link "See all" mở đúng danh sách đã lọc, tổng số ở hai nơi bằng nhau. Mọi dòng đã hiện thì không có link.
- API xếp và cắt trong database, không tải hết rồi cắt ở web hay trong service.
- Test có ca nhiều hơn số dòng được hiện.
- `LoadMore` tự tải trước khoảng một màn hình (người dùng yêu cầu ngày 25/12/2026). Sau ba lượt, hoặc khi lượt vừa rồi lỗi, thì đợi khách bấm nút: chân trang có link pháp lý nên phải luôn lướt tới được. Đặt nút trong cùng khung cuộn với danh sách, nếu không nó luôn "ở gần" và tải hết một lượt.
- Không cắt bớt trước khi lọc, và không lặp `while (cursor)` để tải hết nhà hay khách rồi mới vẽ.

Ảnh và link cũng theo cách đó: ảnh lớn nhất ở đầu trang có `priority`, mọi ảnh khác để `next/image` tự tải khi lướt gần tới. `AppLink` chỉ tải trước trang đích khi khách trỏ, chạm hay Tab tới link; tải trước mọi link đang thấy từng tốn 685 KB mỗi lần mở `/areas`.

Chữ và code cũng vậy, vì layout gốc nằm trong mọi trang:

- Trang công khai chỉ nhận những nhóm bản dịch ngoài `PRIVATE_GROUPS` (`lib/i18n/config.ts`). Khu tài khoản, trang đăng nhập và trang mở từ link riêng bọc bằng `AllTexts` để có đủ. Trang công khai dùng nhầm nhóm riêng thì `public-texts.test.ts` báo tên file và tên nhóm.
- Thứ trong header mà khách chưa đăng nhập không dùng (form đăng nhập, menu tài khoản, chuông) tải bằng `next/dynamic`, có `catch` thay bằng phần đơn giản hơn: header nằm ngoài `error.tsx`, tải hỏng mà không bắt thì mất cả trang.

### Trang Overview

Mỗi vai trò có một câu hỏi, và câu trả lời nằm trong khối xanh đậm đầu trang (`FocusBand`): agent "ai đang chờ mình", quản lý "đội mình có theo kịp không", hỗ trợ hệ thống "ai chưa làm việc được". Khối đó chỉ chứa việc phải làm ngay: câu nói, đó là những ai (`FocusList`: agent thấy ba khách chờ gần nhất và đã chờ bao lâu, quản lý thấy bốn người nhiều khách chờ nhất, hỗ trợ thấy bốn người chưa bật xác thực), một nút, và câu đó gồm những phần nào (người mua, chủ nhà) hoặc đã xong bao nhiêu. Bấm một tên là mở đúng cuộc trò chuyện hay danh sách của người đó. Danh sách đã nằm trong khối này thì không lặp lại ở dưới. Biểu đồ chính của vai trò đứng ngay bên cạnh, không để ở cuối trang. Con số để theo dõi nằm ở hàng dưới, kèm số tuần trước để biết tăng hay giảm. Không lặp một con số ở hai chỗ. Không xếp bốn ô số bằng nhau ở đầu trang: người dùng chê không biết nhìn vào đâu.

Phần dưới chia 5/7 thẳng mép với đầu trang (`OverviewColumns`): danh sách việc bên hẹp, biểu đồ bên rộng. Phần không có gì để xem thì ẩn hẳn.

| Vai trò         | Biểu đồ                                                                                             |
| --------------- | --------------------------------------------------------------------------------------------------- |
| Agent           | Khách mới theo tuần; khách đi tới đâu (nhắn, được trả lời, hẹn xem, mua); lượt xem nhà của mình     |
| Quản lý         | Như trên cho cả công ty, thêm khách của từng người: vàng là đang chờ, xanh là đã liên hệ            |
| Hỗ trợ hệ thống | Tài khoản mới theo tuần; bao nhiêu nhân viên đã bật xác thực hai lớp; nhà đang bán của từng công ty |

Biểu đồ vẽ từ khách đầu tiên, luôn có tổng số và bảng số. Mỗi biểu đồ một trục: khách và lượt xem khác cỡ nên là hai biểu đồ.

## Trang theo khu vực

`/areas` liệt kê mọi thành phố, xếp theo bang rồi theo tên, nên 3 hay 300 thành phố đều một kiểu. Từ 12 thành phố thì có ô lọc. Lọc ngay trên trình duyệt, không lên URL, để HTML tĩnh có đủ link cho máy tìm kiếm.

## Ô tìm nhà ở trang chủ

Bấm vào là thấy nơi đang có nhà bán kèm số nhà, gõ thì lọc. Enter chọn gợi ý đang sáng; chưa chọn gì thì tìm mọi nơi. Vẫn là form HTML thường, dùng được khi tắt JavaScript.

## Trang tìm nhà

Người dùng chọn ngày 24/12/2026, theo thói quen của Zillow: dùng hết màn hình, không lề hai bên (`data-full-bleed="wide"`).

- **Thanh lọc** dính dưới header: ô nơi chốn, giá, phòng, loại nhà (từ 1280 px), tiền mỗi tháng (từ 1536 px), rồi nút "Filters" mở hộp chỉ gồm những điều kiện chưa có nút riêng trên thanh; số trên nút cũng chỉ đếm trong hộp. Dưới 1024 px chỉ còn ô nơi chốn và "Filters", hộp có đủ mọi điều kiện. Nút đang lọc hiện luôn điều kiện. Mỗi bảng có nút nói trước số nhà sẽ thấy ("Show 12 homes").
- **Từ 1024 px:** bản đồ bên trái, dính lại; danh sách bên phải, cuộn cùng trang nên vẫn tới được footer. "Hide map" thì bản đồ trượt ra cạnh, thẻ nhà lướt về chỗ mới và danh sách dùng hết bề ngang; đang cuộn giữa danh sách thì căn đang xem vẫn đứng nguyên chỗ. Hàng số nhà, sắp xếp và nút bản đồ dính dưới thanh lọc (người dùng yêu cầu ngày 25/12/2026); không đặt lên chính thanh lọc vì lúc đang lọc thì không đủ chỗ. Rê vào thẻ nào thì giá của căn đó sáng lên trên bản đồ.
- **Màn hẹp:** danh sách trước; nút nổi "Map" / "List" đổi qua lại, bản đồ trượt lên từ đáy. Bản đồ chỉ tải khi được mở; mở rồi thì giữ lại, tắt chỉ là ẩn đi để bật lại không khựng.
- **Trên bản đồ:** ranh giới của nơi đang tìm, giá viết gọn ("$710K"), các căn đứng sát nhau thì mỗi căn là một chấm nhỏ và hiện giá khi phóng gần, không gộp thành cụm có số (người dùng chọn ngày 24/12/2026); chấm có vùng bấm 24 px để không che chấm bên cạnh; nhà đã xem có nền nhạt, bấm vào giá hoặc chấm mở thẻ có ảnh và nút lưu, bấm lại thì đóng. Nhà có điều đáng chú ý thì mang hình riêng: mở cửa xem nhà, giảm giá, mới đăng trong 7 ngày (`home-tag.ts`, xếp theo thứ tự đó). Không có ảnh vệ tinh: đã thử nguồn miễn phí của USGS, tải chậm và hay lỗi nên người dùng bỏ (25/12/2026). Kéo bản đồ thì vẫn chỉ tìm trong nơi đã chọn, tới khi bấm "Search outside …"; "Re-center map" đưa về như cũ. Bản đồ chấm tối đa 200 căn; nhiều hơn thì ghi rõ đang hiện bao nhiêu trên tổng số.
- Điều kiện không thấy được trên thanh lọc thì hiện thành nhãn trên đầu danh sách, bấm vào là bỏ.
- Không có lớp trường học hay tội phạm: rủi ro Fair Housing, xem `docs/11-product-features.md`.

**Thẻ nhà** (`ListingCard`, dùng ở mọi danh sách và trang chủ): ảnh bo góc đứng thẳng trên nền, không hộp trắng có viền. Giá là nhãn chữ đậm vắt trên mép dưới của ảnh, cùng ý với ô tìm ở trang chủ và nhãn giá trên bản đồ; rê vào thẻ thì nhãn đổi sang màu `highlight`, đúng màu của căn đó trên bản đồ. Dưới ảnh là tên đường, thành phố, rồi phòng ngủ, phòng tắm, diện tích kèm hình. Nhà đang bán không ghi "For sale"; chỉ ghi điều khác thường (mới, giảm giá, đang chờ, đã bán). Hơn một ảnh thì có nút lướt ngay trên thẻ, điện thoại vuốt được; ảnh kế tiếp chỉ tải khi khách để ý tới thẻ. Người dùng từng chê thông tin quan trọng không nổi, và sau đó chê thẻ quá giống Zillow.

Lựa chọn trong bộ lọc: bấm lại ô đang chọn là bỏ chọn.

## Quy tắc

- Không dùng khung cửa vòm hay ảnh hình tròn để trang trí.
- Chuyển động phải trả lời một việc người dùng làm (rê, bấm, điền, sang trang). Tự chạy thì mỗi trang chỉ một lần khi mở: tiêu đề trang chủ trồi lên cùng các khung ảnh. Không có hiệu ứng theo tay cuộn.
- Ảnh là thứ nối hai trang. Bấm thẻ nhà ở bất kỳ hàng nào thì ảnh lớn dần thành ảnh đầu trang nhà, nhãn giá đi theo (`HomeTransition`); bấm Back thì ảnh thu về đúng thẻ hay đúng khung đó (`photo-return.ts`). Ảnh thành phố cũng vậy (`AreaPhotoTransition`).
- Không ẩn nội dung để chờ chuyển động. Người dùng chọn giảm chuyển động thấy đủ trang ngay.
- Không bịa đánh giá của khách, số nhà đã bán hay giải thưởng. Chưa có dữ liệu thật thì ẩn phần đó.
- Tiêu đề nói rõ nội dung. Nút là động từ và đối tượng: "Search homes", "Request a price".
- Nhiều bang bắt quảng cáo nhà đất ghi tên công ty môi giới, một số bang bắt ghi cả số giấy phép. Phải kiểm tra quy định của bang khách hoạt động trước khi lên production.

## Cần khách cung cấp

Tên thương hiệu và logo, khu vực hoạt động, ảnh agent, tên công ty và số giấy phép, ảnh nhà thật. Căn nhà đầu trang cần hai ảnh ngày và đêm chụp từ cùng một chỗ, tốt nhất đặt máy trên chân máy.
