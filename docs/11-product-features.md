# Tính năng sản phẩm

Đánh giá ngày 23/12/2026: khách cần gì, web đã có gì, làm gì trước. Đây là đánh giá từ code đang chạy và thói quen của các trang nhà đất Mỹ, **chưa phải** kết quả hỏi người dùng thật. Có khách thật thì hỏi lại trước khi làm các mục từ D trở xuống.

Chấm điểm: **Lợi ích** là giúp chốt được nhiều giao dịch hơn hay không; **Công** là lượng code. Làm theo thứ tự các mục A đến F.

## Người mua

| Cần                                | Đã có                                 | Thiếu                                        | Lợi ích | Công | Mục |
| ---------------------------------- | ------------------------------------- | -------------------------------------------- | ------- | ---- | --- |
| Tìm nhà theo nơi, giá, phòng, loại | Có, cả bản đồ                         | Diện tích, năm xây, HOA, từ khoá             | Vừa     | Vừa  | D   |
| Biết căn nhà có hợp không          | Giá, phòng, mô tả, 3 ảnh đầu, trả góp | Loại nhà, năm xây, đất, HOA, mọi ảnh, vị trí | Cao     | Vừa  | B   |
| Hẹn xem nhà                        | Form gửi tin chung                    | Chọn ngày và buổi muốn xem                   | Cao     | Thấp | B   |
| Gửi nhà cho người thân             | Không                                 | Nút chia sẻ                                  | Vừa     | Thấp | B   |
| Không bỏ lỡ nhà mới, nhà giảm giá  | Email nhà mới theo tìm kiếm đã lưu    | Lịch sử giá, email giảm giá của nhà đã lưu   | Cao     | Vừa  | C   |
| Chọn giữa vài căn                  | Danh sách nhà đã lưu                  | So sánh cạnh nhau, ghi chú riêng             | Vừa     | Vừa  | F   |
| Đi xem nhà mở cửa                  | Không                                 | Lịch mở cửa (open house), lọc theo cuối tuần | Vừa     | Vừa  | E   |
| Tin người bán hàng                 | Danh sách agent, số giấy phép         | Trang riêng của agent với nhà đang bán       | Vừa     | Thấp | E   |

## Agent và công ty

| Cần                        | Đã có               | Thiếu                                             | Lợi ích     | Công | Mục                                                         |
| -------------------------- | ------------------- | ------------------------------------------------- | ----------- | ---- | ----------------------------------------------------------- |
| Trả lời khách thật nhanh   | Hộp thư trên web    | **Email báo ngay khi có khách.** Hiện không có gì | **Rất cao** | Thấp | A                                                           |
| Không quên khách nào       | Danh sách theo ngày | Trạng thái, ghi chú, số khách chưa trả lời        | Cao         | Vừa  | A                                                           |
| Đăng nhà có ảnh            | Form đăng nhà       | Tải ảnh                                           | **Rất cao** | Cao  | [#50](https://github.com/PhuLoc25102003/us-homes/issues/50) |
| Không nhập tay nhà từ MLS  | Không               | Đồng bộ MLS                                       | Cao         | Cao  | [#52](https://github.com/PhuLoc25102003/us-homes/issues/52) |
| Biết căn nào được quan tâm | Không               | Số lượt lưu và số khách của mỗi nhà               | Vừa         | Thấp | A                                                           |

## Không làm, và lý do

- **Ước tính giá tự động kiểu Zestimate:** cần dữ liệu giao dịch phải mua; đoán sai thì mất lòng tin và có rủi ro pháp lý. Form hỏi giá để agent trả lời là đủ.
- **Điểm trường học, tội phạm, dân cư quanh nhà:** dễ thành "steering", vi phạm Fair Housing. Cần luật sư duyệt trước.
- **Chat trực tiếp, chatbot:** cần người trực. Gọi, email và hẹn xem nhà trả lời được cùng nhu cầu.
- **Duyệt vay, tải giấy tờ tài chính:** phải giữ SSN và số tài khoản, trái quy tắc 15 trong `CLAUDE.md`.
- **Tour 3D, video:** cần dịch vụ trả phí và nội dung do agent quay. Làm khi có khách yêu cầu.
- **App điện thoại:** web đã chạy tốt trên điện thoại.
- **Đánh giá agent của khách:** chưa có khách thật; đánh giá giả là vi phạm quy định của FTC.

---

Từ đây là spec. Mỗi mục là một đợt, một issue, một PR. Mục nào cũng theo quy tắc trong `CLAUDE.md`: en và es, 4 trạng thái, 360 px, sáng và tối, axe sạch, test quyền "B không đọc được của A".

## A. Khách không bị bỏ quên

Issue #56. Người nhận: agent và quản trị công ty.

**Tiêu chí**

- [x] Có tin hỏi mua: email tới agent phụ trách; nhà không có agent thì tới các quản trị của công ty. Có yêu cầu bán nhà: email tới quản trị công ty; công ty không có quản trị thì tới mọi agent của công ty.
- [x] Email chỉ có link mở hộp thư, và địa chỉ nhà đang đăng khi là tin hỏi mua. Yêu cầu bán nhà không ghi địa chỉ, vì đó là nhà riêng của khách. **Không có** tên, email, số điện thoại, nội dung của khách: dữ liệu đó chỉ xem được sau khi đăng nhập và có ghi `AuditLog`.
- [x] Gửi mail lỗi không làm hỏng việc gửi tin của khách.
- [x] Mỗi khách có trạng thái: mới, đã liên hệ, đã đóng. Đổi bằng một lần bấm, thấy kết quả ngay, lỗi thì trả lại như cũ.
- [x] Hộp thư lọc theo trạng thái, trạng thái nằm trên URL.
- [x] Số khách mới hiện cạnh "Inbox" ở menu bên và thanh dưới đáy, đọc được bằng trình đọc màn hình.
- [x] Ghi chú nội bộ tối đa 1.000 ký tự cho mỗi khách. Khách không bao giờ thấy.
- [x] Danh sách quản lý nhà hiện số lượt lưu và số khách của mỗi nhà. Không lộ ai đã lưu.
- [x] Agent khác công ty đổi trạng thái: 404. Người mua: 403. Đổi trạng thái và ghi chú ghi `AuditLog`, không ghi nội dung ghi chú.

**Kỹ thuật**

- Enum `LeadStatus { new contacted closed }`; cột `status` (mặc định `new`) và `note` (mặc định rỗng) ở `Lead`, `SellerRequest`. Chỉ thêm, không đổi cột cũ. Tin cũ thành `new`.
- `PATCH /leads/:id`, `PATCH /seller-requests/:id` với `{ status?, note? }`; `GET /leads?status=`; `GET /leads/counts` trả số mới của hai loại.
- Email viết tiếng Anh, vì chưa lưu ngôn ngữ của nhân viên.
- Quyền đọc và sửa dùng lại đúng phạm vi của `GET /leads`.
- Ghi chú có trong bản tải dữ liệu cá nhân hay không: chưa đưa vào, hỏi luật sư cùng #53.

## B. Trang nhà trả lời đủ câu hỏi

Issue #57. Người nhận: người mua.

**Tiêu chí**

- [x] Bảng thông tin: loại nhà, năm xây, diện tích, đất, giá mỗi sqft, HOA, thuế năm, số ngày trên web. Mục không có dữ liệu thì không hiện dòng đó.
- [x] Nút "See all N photos" mở toàn màn hình: phím mũi tên, vuốt, Esc, focus quay về nút, ảnh sau tải trước một tấm. Nhà có một ảnh thì không có nút.
- [x] Bản đồ vị trí, chỉ tải khi cuộn tới. Không có WebGL thì vẫn có địa chỉ và link chỉ đường.
- [x] Nút chia sẻ: dùng bảng chia sẻ của máy, không có thì chép link và báo đã chép.
- [x] Form liên hệ có lựa chọn "I want to see this home": ngày (từ mai tới 30 ngày tới) và buổi (sáng, chiều, tối). Ghi rõ đây là đề nghị, agent sẽ xác nhận.
- [x] Agent thấy ngày và buổi trong hộp thư.
- [x] Trang vẫn render tĩnh. JS tải lần đầu không tăng quá 10 KB gzip.

**Kỹ thuật**

- `Lead` thêm `tourDate Date?`, `tourPart String?`. Có một thì phải có cả hai. Ngày tính theo giờ nơi có nhà là quá chi tiết: API nới một ngày ở hai đầu để không từ chối nhầm vì lệch múi giờ.
- Hộp ảnh dùng `@radix-ui/react-dialog`, cuộn ngang bằng `scroll-snap`, không thêm thư viện carousel.
- Bản đồ dùng lại `react-map-gl` qua `next/dynamic`.

## C. Giá thay đổi

Issue #58.

**Tiêu chí**

- [x] Mỗi lần đổi giá hoặc trạng thái tạo một dòng lịch sử, trong cùng transaction. Lưu mà không đổi gì thì không tạo.
- [x] Trang nhà hiện lịch sử giá, mới nhất trước. Chỉ có lúc đăng thì không hiện phần này.
- [x] Thẻ nhà có nhãn "Price cut" kèm số tiền nếu giảm trong 14 ngày gần đây.
- [x] Người lưu nhà bật được email báo giảm giá, mặc định **tắt**, có link huỷ như email nhà mới. Tối đa một email mỗi ngày, gộp mọi nhà.
- [x] Tăng giá không gửi email. Giảm rồi tăng lại trong ngày thì không gửi.

**Kỹ thuật**

- Bảng `ListingPriceEvent(id, listingId, priceUsd, previousPriceUsd, status, createdAt)`. Migration tạo một dòng gốc cho nhà đang có, ngày là `listedAt`.
- Dùng lại lịch chạy, khoá Postgres và mẫu mail của email nhà mới. Bật được khi có `MAIL_POSTAL_ADDRESS`.

## D. Lọc sát nhu cầu hơn

Issue #59.

**Tiêu chí**

- [x] Thêm nút "More": diện tích từ, năm xây từ, HOA tối đa, từ khoá trong mô tả. Số điều kiện đang bật hiện trên nút.
- [x] Nằm trên URL, dùng được trong tìm kiếm đã lưu và trên bản đồ.
- [x] Nhà thiếu dữ liệu diện tích hay năm xây thì bị loại khi lọc theo mục đó, và có dòng chữ nói vậy. HOA trống coi như không có HOA.
- [x] Từ khoá: 2 đến 50 ký tự, không phân biệt hoa thường; ký tự `%` và `_` là chữ thường.
- [x] Không có kết quả thì gợi ý bỏ điều kiện nào.

**Kỹ thuật:** thêm trường vào `listingFiltersSchema`; tìm kiếm đã lưu cũ vẫn đọc được. Từ khoá dùng `contains` trước; trên 50.000 nhà thì thêm chỉ mục `pg_trgm`.

## E. Trang agent và lịch mở cửa

Issue #60.

**Tiêu chí**

- [x] `/agents/<tên>-<id>`: ảnh, giấy phép, giới thiệu, nhà đang bán của agent đó. Chỉ có khi hồ sơ đã đăng; gỡ thì 404. Có trong sitemap.
- [x] Trang nhà có thẻ nhỏ của agent, link tới trang đó.
- [x] Agent thêm lịch mở cửa cho nhà: ngày, giờ bắt đầu, giờ kết thúc. Lịch đã qua tự ẩn.
- [x] Hiện trên thẻ nhà, trang nhà, JSON-LD `Event`, và lọc được "Open house this weekend".
- [x] Giờ hiện theo múi giờ của căn nhà, có ghi tên múi giờ.

**Kỹ thuật:** bảng `OpenHouse(id, listingId, startsAt, endsAt, timeZone)`. Múi giờ do agent chọn, gợi ý sẵn theo bang.

## F. So sánh và ghi chú

Issue #61.

**Tiêu chí**

- [x] Ở trang nhà đã lưu, chọn 2 đến 4 căn để xem cạnh nhau: ảnh, giá, giá mỗi sqft, phòng, diện tích, năm xây, HOA, trả góp ước tính. Số tốt nhất mỗi dòng có dấu tích, giá và trả góp ghi chênh bao nhiêu, mục giống nhau gộp thành một câu.
- [x] Nút Compare ngay trên ảnh; có 2 đến 4 nhà đã lưu thì so sánh tất cả bằng một nút.
- [x] Khách chọn điều quan trọng (trả góp thấp, rộng, nhiều phòng ngủ, mới); web chỉ ra căn hợp nhất kèm điểm hơn và điểm thua. Lựa chọn nằm trên URL (`by`).
- [x] Màn hẹp: tên dòng nằm trên các số và đứng yên, các căn cuộn ngang, thấy hai căn cùng lúc. Là bảng thật, có tiêu đề hàng và cột.
- [x] Danh sách đang so sánh nằm trên URL, chỉ chứa id.
- [x] Ghi chú riêng cho mỗi nhà đã lưu, tối đa 500 ký tự, tự lưu, có trong bản tải dữ liệu cá nhân. Agent không thấy.

**Kỹ thuật:** cột `SavedHome.note`. Cần B xong trước để có đủ số liệu.

---

# Đợt đánh giá thứ hai (23/12/2026)

Các mục A đến F đã xong. Đánh giá lại từ code đang chạy: việc nào người dùng phải nhờ người khác hoặc không làm được. Làm theo thứ tự G, H, I.

| Ai        | Vướng ở đâu                                                                               | Lợi ích | Công | Mục |
| --------- | ----------------------------------------------------------------------------------------- | ------- | ---- | --- |
| Mọi người | Không sửa được tên; muốn đổi mật khẩu phải giả vờ quên; không biết máy nào đang đăng nhập | Cao     | Vừa  | G   |
| Người mua | Gửi tin xong không xem lại được đã hỏi nhà nào, hẹn ngày nào                              | Cao     | Thấp | G   |
| Quản lý   | Gỡ nhầm nhà là mất, phải nhờ kỹ thuật                                                     | Cao     | Thấp | H   |
| Quản lý   | Nhân viên mất máy hoặc nghỉ tạm: chỉ có cách gỡ hẳn, mất luôn nhà và khách                | Cao     | Thấp | H   |
| Quản lý   | Tên, số giấy phép công ty ở footer chỉ sửa được trong database                            | Cao     | Thấp | H   |
| Agent     | Khách gọi lại, không tìm được tin cũ theo tên hay số điện thoại                           | Cao     | Thấp | I   |
| Agent     | Lịch hẹn xem nhà nằm lẫn trong hộp thư, không biết ngày mai gặp ai                        | Cao     | Vừa  | I   |
| Quản lý   | Không lấy được danh sách khách ra Excel hay CRM                                           | Vừa     | Thấp | I   |

## G. Tự lo tài khoản của mình

**Tiêu chí**

- [x] Sửa tên ở trang tài khoản; header và các nơi khác đổi theo ngay.
- [x] Đổi mật khẩu: hỏi mật khẩu cũ. Xong thì mọi thiết bị khác bị đăng xuất, máy đang dùng thì không, và chủ tài khoản nhận mail báo.
- [x] Tài khoản chỉ dùng Google hoặc Apple: nút gửi link đặt mật khẩu tới email của mình.
- [x] Xem các thiết bị đang đăng nhập (trình duyệt, hệ điều hành, lần dùng cuối), đăng xuất từng máy hoặc mọi máy khác. Không trả token phiên ra ngoài.
- [x] Người mua xem lại tin đã gửi: nhà, nội dung, ngày hẹn. Chỉ khi email đã xác minh. Không thấy ghi chú hay trạng thái nội bộ của công ty.
- [x] Người dùng B không thấy và không đóng được phiên, không đọc được tin của A.

## H. Quản lý sửa được việc lỡ tay

**Tiêu chí**

- [ ] Trang quản lý nhà có mục "Removed": tìm được, thấy ngày gỡ, bấm khôi phục. Nhà trở lại ở trạng thái "Off market", để không tự lên trang công khai khi chưa ai xem lại.
- [ ] Người khôi phục được là người gỡ được: agent phụ trách, quản lý của công ty, ADMIN. Công ty khác: không thấy.
- [ ] Quản lý tạm khoá và mở khoá nhân viên. Khoá thì mọi phiên bị đóng và hồ sơ công khai ẩn đi; nhà và khách giữ nguyên người phụ trách. Không tự khoá mình.
- [ ] Người do hỗ trợ hệ thống khoá thì quản lý không mở được.
- [ ] Quản lý sửa tên, số giấy phép và bang cấp phép của công ty; footer đổi theo ngay.
- [ ] Mọi thao tác trên ghi `AuditLog` và hiện ở trang Activity.

## I. Không để lỡ khách

**Tiêu chí**

- [ ] Hộp thư tìm theo tên, email, số điện thoại, địa chỉ nhà. Từ khoá là dữ liệu cá nhân nên gửi bằng POST, không nằm trên URL.
- [ ] Mục "Tours" liệt kê các buổi hẹn từ hôm nay, xếp theo ngày, kèm nhà, khách và cách liên hệ. Tin đã đóng thì không hiện.
- [ ] Quản lý tải danh sách khách thành CSV; mỗi lần tải ghi `AuditLog`. Ô bắt đầu bằng `=`, `+`, `-`, `@` được vô hiệu để Excel không chạy công thức.
- [ ] Phạm vi xem dùng lại đúng phạm vi của `GET /leads`; có test công ty B không tìm ra khách của công ty A.
