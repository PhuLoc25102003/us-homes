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
- **Chatbot, chat cần người trực:** gọi, email và hẹn xem nhà trả lời được cùng nhu cầu. Hộp thư trông như chat (mục AB) nhưng không hứa trả lời ngay: khách không mở web thì vẫn nhận mail.
- **Duyệt vay, tải giấy tờ tài chính:** phải giữ SSN và số tài khoản, trái quy tắc 15 trong `CLAUDE.md`.
- **Tour 3D, video:** cần dịch vụ trả phí và nội dung do agent quay. Làm khi có khách yêu cầu.
- **App điện thoại:** web đã chạy tốt trên điện thoại.
- **Đánh giá agent của khách:** chưa có khách thật; đánh giá giả là vi phạm quy định của FTC.

---

Từ đây là spec. Mỗi mục là một đợt, một issue, một PR. Mục nào cũng theo quy tắc trong `CLAUDE.md`: đủ 8 ngôn ngữ, 4 trạng thái, 360 px, sáng và tối, axe sạch, test quyền "B không đọc được của A".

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

- [x] Trang quản lý nhà có mục "Removed": tìm được, thấy ngày gỡ, bấm khôi phục. Nhà trở lại ở trạng thái "Off market", để không tự lên trang công khai khi chưa ai xem lại.
- [x] Người khôi phục được là người gỡ được: agent phụ trách, quản lý của công ty, ADMIN. Công ty khác: không thấy.
- [x] Quản lý tạm khoá và mở khoá nhân viên. Khoá thì mọi phiên bị đóng và hồ sơ công khai ẩn đi; nhà và khách giữ nguyên người phụ trách. Không tự khoá mình.
- [x] Người do hỗ trợ hệ thống khoá thì quản lý không mở được.
- [x] Quản lý sửa tên, số giấy phép và bang cấp phép của công ty; footer đổi theo ngay.
- [x] Mọi thao tác trên ghi `AuditLog` và hiện ở trang Activity.

## I. Không để lỡ khách

**Tiêu chí**

- [x] Hộp thư tìm theo tên, email, số điện thoại, địa chỉ nhà. Từ khoá là dữ liệu cá nhân nên gửi bằng POST, không nằm trên URL.
- [x] Mục "All upcoming visits" ở trang Lịch (trước đây là "Tours" trong hộp thư) liệt kê các buổi hẹn từ hôm nay, xếp theo ngày, kèm nhà, khách và cách liên hệ. Tin đã đóng thì không hiện.
- [x] Quản lý tải danh sách khách thành CSV; mỗi lần tải ghi `AuditLog`. Ô bắt đầu bằng `=`, `+`, `-`, `@` được vô hiệu để Excel không chạy công thức.
- [x] Phạm vi xem dùng lại đúng phạm vi của `GET /leads`; có test công ty B không tìm ra khách của công ty A.

---

# Đợt đánh giá thứ ba (23/12/2026)

So với Zillow và Redfin (nghiên cứu ngày 23/12/2026): họ mạnh ở dữ liệu và tìm bằng AI, web của một công ty môi giới không đua nổi. Chỗ thắng được là nói rõ tiền: thuế, bảo hiểm và sửa chữa là các khoản làm chủ nhà bất ngờ nhất sau khi mua. Làm J trước, rồi K. Tìm nhà cùng người thân ở mục N. Ý còn lại chưa làm: cổng theo dõi cho người bán.

## J. Chi phí thật của căn nhà

**Tiêu chí**

- [x] Trang nhà nói ba con số: tiền cần có ngày nhận nhà, tiền trả mỗi tháng, tổng tiền sau 5 năm (kèm phần thành vốn của mình).
- [x] Mỗi tháng gồm gốc và lãi, thuế, bảo hiểm, bảo hiểm khoản vay (khi trả trước dưới 20%), HOA. Tiền sửa chữa tách riêng, không tính là tiền phải trả.
- [x] Khoản nào lấy từ tin đăng, khoản nào là ước tính: ghi rõ từng dòng. Khách sửa được mọi con số.
- [x] Tìm nhà theo tiền trả tối đa mỗi tháng và số tiền trả trước. Không nhập tiền trả trước thì tính 20% giá nhà. Kết quả ghi tiền mỗi tháng trên từng thẻ.
- [x] Căn nào lọt qua bộ lọc thì trang nhà cũng ra số không vượt mức đó: cùng công thức, có test so database với code. Tiền trả trước được nhớ trên máy của khách, không gửi vào tài khoản.
- [x] Dùng được ở bản đồ, tìm kiếm đã lưu, email báo nhà mới, gợi ý bỏ điều kiện.

**Kỹ thuật**

- Công thức và mức ước tính nằm ở `packages/shared/src/lib/mortgage.ts`: khoản vay 30 năm lãi 6,75%; thuế 1,1%, bảo hiểm 0,6%, sửa chữa 1% giá nhà mỗi năm; bảo hiểm khoản vay 0,5% số tiền vay mỗi năm; phí làm thủ tục 3%. Đất trống không có bảo hiểm nhà và sửa chữa.
- Bốn cột tự tính trong bảng `Listing`. Trả trước `D` thì `(P − D)·k + E ≤ M` cũng là `P·k + E ≤ M + D·k`, nên chỉ cần cột `P·k + E` là lọc được với mọi `D`. Đổi lãi suất hay mức ước tính thì phải thêm migration dựng lại cột; test sẽ báo nếu quên.

**Không làm:** hỏi thu nhập, nợ, điểm tín dụng; nói khách "đủ khả năng mua"; lấy lãi suất theo từng ngân hàng.

## K. Sổ đi xem nhà

Xem vài căn trong một ngày là lẫn căn này với căn kia, và về nhà mới nhớ ra chưa mở thử vòi nước. Sổ này cho khách biết cần xem gì, ghi lại ngay tại chỗ và so sánh sau đó.

**Tiêu chí**

- [x] Mỗi nhà đã lưu có một trang ghi khi đi xem: chấm điểm 1 đến 5, danh sách các thứ cần xem (bên ngoài, bên trong, điện nước), mỗi thứ chọn "Good" hoặc "Problem", và ghi chú riêng sẵn có.
- [x] Dùng bằng một tay trên điện thoại: nút cao 44 px, bấm lần nữa là bỏ chọn, tự lưu. Mất mạng thì nói rõ và tự gửi khi có mạng lại, miễn là chưa đóng trang.
- [x] Trang nhà đã lưu hiện điểm và số vấn đề của từng căn. Bảng so sánh có thêm dòng điểm và dòng các vấn đề.
- [x] Chỉ người lưu đọc được. Bỏ lưu thì mất, bấm hoàn tác thì lấy lại đủ. Có trong bản tải dữ liệu cá nhân.
- [x] Danh sách chỉ nói về căn nhà, không hỏi về hàng xóm, trường học hay an ninh khu phố (luật Fair Housing).

**Kỹ thuật:** cột `SavedHome.rating` và `SavedHome.checks` (JSON, kiểm bằng `visitChecksSchema`). `PUT /saved-homes/:id/visit` ghi đè cả hai, nên gửi lại bao nhiêu lần cũng như một.

**Không làm:** chụp ảnh khi đi xem, chia sẻ sổ với người khác, tự chấm căn nhà thay khách. Danh sách không thay cho người kiểm định nhà (home inspector), và trang nói rõ điều đó.

## L. Trang Overview của nhân viên

Mỗi con số phải trả lời "hôm nay cần làm gì". Quản lý cần biết ai quá tải và khách nào bị bỏ quên; agent cần biết gọi ai trước.

**Tiêu chí**

- [x] Agent và quản lý có trang Overview, đứng đầu menu: khách mua chưa trả lời, chủ nhà chưa trả lời, buổi hẹn trong 7 ngày tới, thời gian trả lời đầu tiên. Bấm vào số nào thì mở đúng danh sách đó.
- [x] Biểu đồ khách mới theo tuần, 12 tuần. Kèm lượt xem nhà theo tuần, và khách mua trong 90 ngày đi tới bước nào. Có bảng số cho trình đọc màn hình.
- [x] Quản lý thấy số khách đang chờ và đang theo của từng người, ai nhiều khách chờ nhất đứng đầu. Agent không thấy số của người khác.
- [x] Năm nhà đang bán được hỏi nhiều nhất, kèm số lượt lưu.
- [x] Công ty B không thấy số của công ty A; người mua không mở được, ADMIN có trang riêng (mục M).

**Kỹ thuật:** `GET /leads/overview`, chỉ trả số đếm và tên nhân viên, không có dữ liệu của khách nên không ghi nhật ký. Cột `Lead.firstRepliedAt` ghi lúc tin rời trạng thái `new` lần đầu; tin cũ để trống và không tính. Thời gian trả lời là số trung vị của tin nhận trong 30 ngày, để một tin bị bỏ quên không kéo lệch cả con số.

**Không làm:** xếp hạng agent cho cả công ty xem, đếm lượt xem nhà, trang thống kê cho người mua.

## M. Overview cho hỗ trợ hệ thống, biểu đồ lịch sử giá

ADMIN giữ trang chạy an toàn, nên cần biết ai chưa bật xác thực hai lớp và tài khoản có tăng bất thường không. Người mua cần thấy giá một căn nhà đã đi thế nào để trả giá.

**Tiêu chí**

- [x] ADMIN có trang Overview: nhà đang bán, tài khoản mới trong tuần, nhân viên chưa bật xác thực hai lớp, tài khoản bị khoá; tài khoản mới theo tuần; quy mô từng công ty.
- [x] ADMIN thấy tên người chưa bật xác thực hai lớp để nhắc, và không thấy gì về khách của công ty.
- [x] Mỗi danh sách ở Overview hiện tối đa 5 dòng, kèm tổng số và link tới trang đầy đủ. ADMIN có trang Brokerages để tìm công ty.
- [x] Đầu trang Overview nói thành câu việc quan trọng nhất của từng vai trò: agent, quản lý, hỗ trợ hệ thống.
- [x] Trang nhà vẽ đường giá khi giá đã đổi từ hai lần, ít hơn thì chỉ có danh sách. Nhà không còn bán thì đường giá dừng ở lần đổi cuối.
- [x] Danh sách các lần đổi giá vẫn có đủ số, cho trình đọc màn hình và người không xem được hình.

**Kỹ thuật:** `GET /users/overview`, chỉ ADMIN, trả số đếm và tên nhân viên. Biểu đồ dùng Recharts, chỉ tải khi có hình để vẽ. Khách và tài khoản mới theo tuần là cột chồng; đường giá là bậc thang vì giá đứng yên giữa hai lần đổi, dữ liệu là `priceHistory` có sẵn.

**Không làm:** ước tính giá trị căn nhà, dự đoán giá, so với giá trung bình của khu vực.

## N. Tìm nhà cùng người thân

Ít ai mua nhà một mình. Hai vợ chồng thường gửi link qua lại trong tin nhắn rồi quên mất căn nào cả hai cùng thích. Ở đây mỗi người cứ bấm tim như thường; trang chung tự xếp căn nhiều người cùng lưu lên đầu.

**Tiêu chí**

- [x] Từ trang nhà đã lưu, một người tạo link mời và tự gửi cho người thân. Link dùng một lần, hết hạn sau 7 ngày; tạo link mới thì link cũ hết dùng được.
- [x] Người nhận thấy ai mời và những gì sẽ được chia sẻ, rồi mới bấm đồng ý. Chưa đăng nhập thì đăng nhập xong quay lại đúng lời mời.
- [x] Trang chung liệt kê nhà của cả nhóm, căn nhiều người lưu nhất lên đầu, ghi rõ ai đã lưu. Bấm tim ngay tại đó để đồng ý với người kia.
- [x] Ghi chú, điểm và sổ đi xem vẫn riêng tư. Chỉ tên và danh sách nhà được chia sẻ, không có email.
- [x] Rời nhóm lúc nào cũng được: hai bên hết thấy nhà của nhau ngay, link mời đang mở bị huỷ, nhà đã lưu của mình còn nguyên.
- [x] Dữ liệu nhiều: tối đa 6 người một nhóm, danh sách chia theo trang 24 căn.

**Kỹ thuật:** `SearchGroup` giữ SHA-256 của mã mời, `SearchGroupMember` có khoá chính là `userId` nên mỗi người chỉ ở một nhóm. Danh sách tính từ `SavedHome` lúc đọc, không chép dữ liệu.

**Không làm:** đuổi người khác khỏi nhóm (rời rồi lập nhóm mới), chat, bình chọn riêng (bấm tim đã là đồng ý), email mời do web gửi (tự gửi link thì không ai dùng web để gửi thư rác).

## O. Trang theo dõi cho chủ nhà

Chủ nhà hay gọi agent chỉ để hỏi "có ai xem nhà tôi chưa". Trang này trả lời thay: agent gửi một link riêng, chủ nhà mở lúc nào cũng thấy số mới nhất, không cần tài khoản.

**Tiêu chí**

- [x] Ở trang sửa nhà, agent hoặc quản lý tạo link cho chủ nhà và tự gửi. Mỗi nhà một link: tạo link mới thì link cũ hết chạy, ngừng chia sẻ thì hết chạy ngay.
- [x] Chủ nhà thấy số tin nhắn, số người xin đến xem, số người đã lưu, mức quan tâm theo tuần trong 12 tuần, các buổi khách xin đến, lịch mở cửa và lịch sử giá.
- [x] Chỉ có con số. Tên, email và nội dung tin của người mua không bao giờ có trong dữ liệu trả về.
- [x] Link không được Google lập chỉ mục, không lộ sang trang khác; gỡ nhà thì link ngừng chạy.
- [x] Tạo và ngừng chia sẻ đều có trong lịch sử của căn nhà.
- [x] Dữ liệu nhiều: chỉ liệt kê 5 buổi hẹn gần nhất rồi ghi còn bao nhiêu; biểu đồ luôn 12 cột. Dưới 10 lượt thì không vẽ biểu đồ.

**Kỹ thuật:** `ListingReportLink` giữ SHA-256 của mã, khoá chính là `listingId`. Số liệu đếm lúc đọc từ `Lead` và `SavedHome`.

**Không làm:** email định kỳ. Lượt xem trang và khu của chủ nhà trong tài khoản đã làm ở mục X.

# Đợt đánh giá thứ tư (24/12/2026)

Khách là một công ty nhỏ hoặc một agent tự làm. Ưu tiên việc đỡ công mỗi ngày, hạn chế thêm mục menu.

| Ai               | Vướng ở đâu                                                                          | Lợi ích | Công | Mục |
| ---------------- | ------------------------------------------------------------------------------------ | ------- | ---- | --- |
| Người mua        | Không đọc tốt tiếng Anh hay tiếng Tây Ban Nha                                        | Cao     | Vừa  | P   |
| Agent            | Hẹn xem nhà phải nhắn qua lại, quên gọi lại khách                                    | Cao     | Vừa  | Q   |
| Agent            | Mỗi khách nhiều tin rời rạc, gửi nhà phải dán từng link                              | Cao     | Vừa  | R   |
| Agent            | Đăng và sửa nhiều nhà mất công, gõ dở là mất                                         | Cao     | Vừa  | S   |
| Người bán, agent | Không biết bán xong cầm về bao nhiêu; buổi mở cửa phải chép tên bằng tay             | Cao     | Vừa  | T   |
| Mọi người        | Quên căn đã xem, thấy lại căn không thích, không biết nhà đã lưu hay khách có gì mới | Cao     | Vừa  | U   |
| Quản lý          | Agent nghỉ thì khách mới nằm chờ; không biết vì sao khách không mua                  | Cao     | Vừa  | V   |

## P. Tám ngôn ngữ, nền sáng hiện trước

Ngoài tiếng Anh, bảy thứ tiếng được nói ở nhà nhiều nhất tại Mỹ là Tây Ban Nha, Trung, Tagalog, Việt, Ả Rập, Pháp, Hàn. Tiếng Pháp thêm ngày 25/12/2026; ngày giờ viết kiểu Canada để có tên múi giờ Mỹ.

- Tiếng Anh là mặc định, không tự đổi theo máy. Mỗi ngôn ngữ một URL (`/vi/homes`), có hreflang và sitemap.
- Nút trên header mở danh sách ngôn ngữ, tên viết bằng chính thứ tiếng đó. Đổi ngôn ngữ giữ trang, bộ lọc và nền sáng hoặc tối.
- Tiếng Ả Rập đọc từ phải sang trái. Địa chỉ, số điện thoại, bản đồ, biểu đồ vẫn từ trái sang phải.
- Email và tên cột của file CSV theo ngôn ngữ đang dùng. Email báo khách mới cho agent vẫn là tiếng Anh.
- Chữ do người dùng nhập (mô tả nhà, lời nhắn) giữ nguyên, không tự dịch.
- Web luôn mở nền sáng, kể cả khi máy đặt nền tối. Khách bấm nút để sang tối, lần sau vẫn nhớ.
- `locales.test.ts` chặn thiếu khoá, thiếu dạng số nhiều và sai biến.

## Q. Theo dõi khách

Mất khách thường vì quên gọi lại hoặc nhắn qua nhắn lại để chốt một giờ. Mọi việc làm ngay ở tin của khách, không thêm trang mới.

**Tiêu chí**

- [x] Agent chốt ngày giờ xem nhà. Khách nhận mail theo ngôn ngữ của mình, mở link để đồng ý hoặc xin giờ khác, không cần tài khoản. Agent nhận mail khi khách trả lời.
- [x] Khách đồng ý xong thêm được buổi hẹn vào lịch của điện thoại hoặc Google Calendar.
- [x] Đổi giờ thì link cũ hết chạy. Buổi hẹn đã qua, tin đã đóng hay nhà đã gỡ thì link cũng hết chạy.
- [x] Mail không gửi được, hoặc khách không có email, thì web nói rõ và đưa link để agent tự gửi.
- [x] Đặt ngày gọi lại ở tin của người mua và của chủ nhà. Tới ngày thì có trong bộ lọc "Call back today" và trang Overview, kể cả khi đã quá ngày; đóng tin thì hết nhắc.
- [x] Bốn mẫu trả lời có sẵn tên khách và địa chỉ, sửa được, mở trong email hoặc tin nhắn của chính agent. Khách chưa đồng ý nhận tin nhắn thì không có nút nhắn tin.
- [x] Nhân viên tự lưu câu vừa viết để dùng lại (tối đa 50), tên khách và địa chỉ tự đổi. Gõ `/` trong ô trống để mở nhanh; đang viết dở thì câu được nối thêm.
- [x] Trên điện thoại, cuộc trò chuyện cuộn trong khung cao cố định, tên khách và ô trả lời đứng yên. Có nút về đầu cuộc trò chuyện.
- [x] Nhập tay khách gọi điện hoặc tới văn phòng. Agent nhập thì là khách của agent đó, quản lý nhập thì giao cho người đứng tên nhà như tin mới, có mail báo.
- [x] Dữ liệu nhiều: chọn nhà bằng ô tìm, chỉ hiện 5 căn khớp nhất; khách cần gọi lại dùng chung danh sách có cursor.

**Kỹ thuật:** giờ hẹn lưu theo UTC kèm múi giờ của căn nhà, tính theo thư viện nên đúng cả giờ mùa hè. "Hôm nay" tính theo Hawaii như lịch hẹn, nên ở bờ Đông khách tới hạn hiện từ 5 giờ sáng.

**Không làm:** web tự nhắn SMS (cần dịch vụ trả phí và đăng ký nhà mạng), đồng bộ hai chiều với lịch của agent, nhắc bằng email hằng ngày.

## R. Hồ sơ khách và gửi nhà

Một khách thường hỏi vài căn, mỗi lần một tin. Agent cần thấy hết ở một chỗ, và cần cách gọn để hỏi "bạn thích căn nào" thay vì dán từng link.

**Tiêu chí**

- [x] Bấm tên khách trong hộp thư để mở hồ sơ: cách liên hệ, nhà đã gửi, mọi tin, buổi hẹn và ghi chú.
- [x] Tin có cùng email hoặc số điện thoại là cùng một khách. Agent chỉ thấy tin giao cho mình, quản lý thấy của cả công ty.
- [x] Chọn 1 đến 10 căn đang bán của công ty, kèm lời nhắn. Khách nhận mail theo ngôn ngữ của mình; không có email thì agent tự gửi link.
- [x] Khách bấm "I like it" hoặc "Not for me" từng căn, đổi ý được, không cần tài khoản. Agent thấy ngay ở hồ sơ, và nhận một mail khi khách bắt đầu trả lời.
- [x] Hộp chọn nhà báo căn nào đã gửi trước đây. Căn đã gỡ tự biến khỏi trang của khách, căn đã bán vẫn hiện kèm nhãn.
- [x] Link chạy 60 ngày, hoặc tới khi đóng tin. Trang của khách không có tên hay cách liên hệ của khách.
- [x] Dữ liệu nhiều: tìm nhà bằng ô gõ, hiện 5 căn khớp nhất; tin và các lần gửi đều có cursor.

**Kỹ thuật:** không có bảng khách riêng, hồ sơ mở từ một tin bất kỳ và gom theo email, số điện thoại. Hai người dùng chung số điện thoại sẽ nằm chung hồ sơ.

**Không làm:** gộp yêu cầu bán nhà vào hồ sơ (form đó không hỏi email), nêu địa chỉ nhà trong mail (nhiều MLS không cho).

## S. Đăng nhà nhanh, sửa nhiều nhà

Agent đăng nhà thường gõ lại những thứ giống nhau, và mỗi lần đổi giá phải mở cả trang sửa. Công ty mới dùng web thì đã có sẵn danh sách nhà trong bảng tính.

**Tiêu chí**

- [x] Form thêm nhà tự giữ chữ đang gõ trong trình duyệt, riêng từng tài khoản. Mở lại thì hiện lại kèm nút làm lại từ đầu. Lưu xong thì xoá nháp. Ảnh không giữ được.
- [x] "Add a similar home" ở trang sửa nhà mở form điền sẵn mọi thứ trừ địa chỉ và ảnh.
- [x] Bấm giá trong danh sách để đổi giá và trạng thái ngay tại chỗ.
- [x] Chọn nhiều nhà (tối đa một trang) để đổi trạng thái, đổi người phụ trách (quản lý) hoặc gỡ. Có một nhà không được phép thì không nhà nào đổi.
- [x] Lọc nhà đang rao cần xem lại: thiếu ảnh, thiếu thông tin, 30 ngày không có tin nhắn.
- [x] Tải CSV đúng những nhà đang lọc. Thêm tối đa 500 nhà bằng CSV: kiểm tra trước, báo rõ dòng nào sai cột nào, dòng đúng vẫn thêm được, đưa lại cùng file không sinh nhà trùng.
- [x] File tải về và file mẫu là `.xlsx`, mở đúng cột ở Excel mọi nước; đưa lên được cả `.xlsx` và `.csv`. File mẫu có ô chọn loại nhà, trạng thái và một trang ví dụ.
- [x] Dữ liệu nhiều: CSV được thêm theo nhóm 10 nhà, có số đang chạy; danh sách dòng lỗi cuộn trong khung riêng.

**Kỹ thuật:** không đổi database. Tên cột và giá trị trong CSV luôn là tiếng Anh, để file tải về ở ngôn ngữ nào cũng đưa lên lại được. Cột Latitude, Longitude trống thì tìm theo địa chỉ.

**Không làm:** ảnh trong CSV, sửa nhà có sẵn bằng CSV (dễ ghi đè nhầm), đổi giá hàng loạt (mỗi nhà một giá).

## T. Tiền chủ nhà nhận về, tờ in và mã QR

Câu đầu tiên của người bán là "bán xong tôi cầm về bao nhiêu". Ở buổi mở cửa, agent vẫn đưa giấy và để khách viết tên bằng tay rồi gõ lại.

**Tiêu chí**

- [x] Trang bán nhà và trang theo dõi của chủ nhà có phần ước tính: giá bán, tiền còn nợ, phí agent, phí thủ tục, sửa chữa. Thiếu tiền thì nói cần bù bao nhiêu.
- [x] Số nhập vào chỉ nằm trong trình duyệt, không gửi đi. Ghi rõ phí agent thương lượng được và chưa tính thuế trên tiền lời.
- [x] Từ trang sửa nhà, agent in tờ giới thiệu hoặc bảng đặt ở cửa. Mỗi tờ vừa một trang, luôn nền trắng, có công ty, giấy phép và "Equal Housing Opportunity".
- [x] Tờ in theo ngôn ngữ đang chọn; mã QR mở trang nhà cùng ngôn ngữ đó.
- [x] Quét mã ở bảng mở cửa thì tới thẳng form, tin nhắn điền sẵn là đã ghé. Khách vào hộp thư của agent như mọi tin khác.

**Kỹ thuật:** không đổi API hay database. Công thức ở `packages/shared/src/lib/sale.ts`, mức điền sẵn ở `DEFAULT_SALE`. Phần khung trang ẩn khi in bằng `print:hidden`.

**Không làm:** tính thuế trên tiền lời (tuỳ từng người, cần kế toán), tự thiết kế tờ in, theo dõi từng lượt quét.

## U. Nhà vừa xem, câu hỏi soạn sẵn, chuông thông báo

**Tiêu chí**

- [x] Trang chủ hiện 6 nhà vừa xem với giá mới nhất, xoá được. Thẻ nhà đã mở có nhãn "Đã xem" ở trang tìm. Không cần tài khoản.
- [x] Form liên hệ có bốn câu hỏi bấm là thêm vào tin nhắn, giữ chữ đang gõ.
- [x] Chuông trên header cho người đã đăng nhập. Nhà đã lưu: giảm giá, đổi trạng thái, ngày mở cửa mới. Nhân viên: khách mới, người bán mới, khách trả lời giờ hẹn hoặc nhà đã gửi.
- [x] Chuông lọc được theo chưa đọc, nhà đã lưu, khách hàng; mỗi dòng ghi thuộc nhóm nào. Mở chuông thì số về 0, còn từng việc chỉ thành đã đọc khi bấm vào hoặc đánh dấu tất cả. Nhà đổi trạng thái nhiều lần chỉ báo lần mới nhất. Không ai thấy việc của người khác hay công ty khác.

**Kỹ thuật**

- Nhà vừa xem (tối đa 50) chỉ nằm trong `localStorage`, quá giới hạn thì bỏ căn cũ nhất: `features/listings/local-homes.ts`.
- Chuông không có bảng riêng, đọc thẳng từ dữ liệu gốc trong 30 ngày, tối đa 20 việc, nên không lệch và không phải dọn. `NotificationRead` chỉ giữ dấu đã đọc. Không xoá được từng thông báo. Web hỏi lại mỗi 2 phút khi tab đang mở.
- Thông báo không nêu tên hay liên hệ của khách. Muốn xem thì mở hộp thư, nơi có ghi nhật ký.

**Không làm:** thông báo đẩy của trình duyệt, tắt từng loại thông báo, ẩn nhà khỏi kết quả tìm (đã làm rồi bỏ: ít ai hiểu nút con mắt, nút lưu là đủ).

## V. Tự chia khách, báo nghỉ, kết quả từng khách

**Tiêu chí**

- [x] Quản lý bật "Tự chia khách mới" ở trang Công ty (chung với Nhân viên), mặc định tắt. Khách mới tới agent của căn nhà; người đó nghỉ, bị khoá hoặc nhà chưa có agent thì tới agent đang ít khách chưa đóng nhất, bằng nhau thì lần lượt. Yêu cầu bán nhà cũng được chia.
- [x] Không bật thì như cũ: khách đứng tên agent của nhà. Người đó nghỉ thì các quản lý nhận mail để chia.
- [x] Agent báo nghỉ ở trang hồ sơ, quản lý báo hộ ở trang nhân viên, chọn ngày đầu và ngày cuối, hẹn trước được. Qua ngày đó tự đi làm lại.
- [x] Lúc báo nghỉ chọn được người trực thay cùng công ty. Người này nhận khách mới, kể cả khách hẹn xem nhà vào ngày nghỉ; không chọn thì chia như hai dòng trên.
- [x] Khách đang có vẫn đứng tên người nghỉ. Người trực thay thấy, ghi chú, hẹn giờ được tới hết kỳ nghỉ, và nhận thêm mail khi khách trả lời. Không có người trực thay thì quản lý nhận thêm mail.
- [x] Trang hồ sơ và trang nhân viên ghi số lịch xem nhà, cuộc gọi lại trúng kỳ nghỉ. Các ô chọn người ghi ai đang nghỉ tới ngày nào.
- [x] Gửi tin xong, khách thấy tên người sẽ trả lời nếu người đó có hồ sơ công khai.
- [x] Đóng một khách mua thì chọn được kết quả: mua qua mình, mua căn khác, giá cao, không vay được, ngừng tìm, không trả lời, lý do khác. Mở lại thì kết quả bị xoá.
- [x] Trang Overview cộng kết quả 90 ngày qua: agent thấy của mình, quản lý thấy cả công ty. File CSV có thêm cột kết quả.

**Kỹ thuật**

- `BrokeragesService.receiver` là nơi duy nhất quyết định khách mua mới tới tay ai. Hai khách tới cùng một lúc có thể vào cùng một người.
- Chỉ chia cho vai trò Agent. Khi `STAFF_MFA_REQUIRED` bật thì bỏ qua người chưa bật xác thực hai lớp, vì họ chưa mở được hộp thư.
- "Hôm nay" tính theo Hawaii như mọi nơi khác, nên ở bờ đông agent trở lại muộn vài giờ.
- Khách đóng trước khi có cột `closedAt` không nằm trong số liệu.

**Không làm:** chia theo khu vực hay tỉ lệ, tự đổi người phụ trách của khách đang có khi agent nghỉ, lịch nghỉ nhiều đợt.

## W. Trả lời khách trong web, hộp thư gọn, lịch công việc

Trước đây nút trả lời là link `mailto:`: máy chưa gắn ứng dụng mail thì bấm vào không có gì xảy ra.

**Tiêu chí**

- [x] Agent, quản lý và người trực thay viết và gửi mail cho khách ngay trong tin. Khách bấm trả lời thì mail về hộp thư của người gửi.
- [x] Lời đã gửi nằm dưới tin của khách như một cuộc trò chuyện, ghi rõ ai gửi, lúc nào. Người công ty khác không đọc, không gửi được.
- [x] Khách gửi lúc đang đăng nhập, hoặc bằng đúng email đã xác minh của tài khoản, thấy lời trả lời ngay dưới tin của mình ở trang tin nhắn, và chuông báo. Khách không có tài khoản nhận qua mail.
- [x] Khách viết lại và trả lời giờ hẹn ngay ở trang tin nhắn. Tin quay về trạng thái chờ, chuông báo, agent nhận một mail cho tới khi trả lời.
- [x] Lần trả lời thứ hai của agent mở ô trống, không điền lại lời chào mẫu.
- [x] Gửi hỏng thì báo rõ, chữ đã viết còn nguyên để thử lại hoặc chép ra.
- [x] Hộp thư: danh sách gọn bên trái, tin đang mở bên phải. Điện thoại hiện một trong hai, nút Back quay lại danh sách. Phần chỉ công ty thấy tách riêng.
- [x] Chuông, hộp thư và trang tin nhắn của khách nhận tin ngay qua WebSocket, không cần tải lại trang. Hộp thư có tin mới thì hiện nút để xem. Không tự chen vào danh sách, để không mất chữ đang gõ.
- [x] Khách thấy từng cuộc trò chuyện với từng agent, kèm nhà agent gửi, và bấm thích ngay tại đó. Agent gửi xong là xong: chỉ khi mail không đi được (khách không để lại email) mới hiện link để tự nhắn.
- [x] Trong khung tin chỉ phần lời cuộn. Tên, căn nhà và ô nhập hay nút trả lời đứng yên; mở ra là ở lời mới nhất.
- [x] Trang Lịch: tháng lớn, giờ và tên khách ghi thẳng trong từng ô, không phải mở từng ngày; điện thoại có chấm và danh sách các ngày có việc bên dưới. Bấm một ngày mở hộp thấy đủ buổi xem nhà, cuộc gọi lại, buổi mở cửa, ngày nghỉ theo giờ. Cuộc gọi lại quá hạn dồn về hôm nay.
- [x] Mỗi người tự thêm ghi chú vào ngày, chỉ mình thấy. Quản lý xem lịch cả công ty hoặc của một người.
- [x] Dữ liệu nhiều: tin tải dần, mỗi tin hiện 10 lời trả lời mới nhất, mỗi ô lịch hiện 3 việc và ghi còn bao nhiêu, mỗi ngày tối đa 100 việc và báo khi còn nữa.

**Kỹ thuật**

- Gửi mail trước rồi mới lưu, nên lời hiện trong web là lời đã đi.
- WebSocket chỉ báo "có việc mới", không kèm nội dung; web tải lại qua API như thường. Đường này đứt thì web tự nối lại và hỏi lại mỗi 20 giây, đang nối thì 5 phút hỏi một lần để phòng sót.
- Tín hiệu đi trong một tiến trình API. Chạy từ hai instance trở lên thì tin ở instance khác tới chậm, tối đa 5 phút; lúc đó cần kênh chung như `LISTEN/NOTIFY` của Postgres. Nhà đổi giá qua đồng bộ MLS cũng đi theo nhịp 5 phút.
- Lịch không có bảng sự kiện: đọc thẳng từ khách, nhà và ngày nghỉ, nên không bao giờ lệch.
- Giờ xem nhà và mở cửa theo nơi có nhà, kèm tên múi giờ.

**Không làm:** kéo thư khách trả lời về web (cần tên miền và dịch vụ nhận mail), đồng bộ hai chiều với Google Calendar, kéo thả lịch theo giờ.

## X. Khu của người bán

Người bán gửi form xong thì chỉ biết chờ điện thoại, và công ty không có cách nhắn cho họ trên web.

**Tiêu chí**

- [x] Không có vai trò riêng: người bán dùng chung tài khoản với khách mua. Không muốn tạo tài khoản thì vẫn gửi form như cũ, và công ty gọi điện.
- [x] Gửi form lúc đăng nhập thì có trang "Homes you are selling": đã nhận, ai phụ trách, nhà đã lên trang chưa.
- [x] Chủ nhà và agent nhắn qua lại ngay trên web, hai bên thấy tức thì, có chuông và mail báo.
- [x] Agent gắn căn nhà đã đăng vào yêu cầu. Chủ nhà mở xem lượt xem, lượt lưu, tin nhắn, buổi hẹn, lịch mở cửa mà không cần link riêng. Tên người mua vẫn được giấu.
- [x] Lượt xem chỉ là con số theo ngày, mỗi trình duyệt tính một lần mỗi phiên, không tính nhân viên.
- [x] Dữ liệu nhiều: danh sách tải dần, mỗi cuộc trò chuyện hiện 10 lời mới nhất; mở từ chuông mà yêu cầu nằm sâu thì web tự tải tiếp tới 100 dòng.

**Kỹ thuật:** dùng lại khung trò chuyện, ô nhập và báo cáo chủ nhà đã có. Yêu cầu gửi lúc chưa đăng nhập không tự nối vào tài khoản về sau, vì form không hỏi email nên không chứng minh được là của ai.

**Không làm:** chủ nhà tự đăng hay tự sửa nhà, gửi giấy tờ, ký tên trên web.

## Y. Rà soát luồng dùng hằng ngày

Đi lại từng việc của khách, chủ nhà, agent và quản lý, sửa chỗ phải bấm thừa hoặc dễ mất việc đang làm.

**Tiêu chí**

- [x] Hộp thư gom tin của cùng một khách thành một dòng (cách gom hiện nay: mục AB). Ô trả lời nằm sẵn bên dưới, chữ viết dở được giữ khi mở tin khác rồi quay lại.
- [x] Đã đăng nhập thì form liên hệ có sẵn tên, email; gửi xong có đường tới cuộc trò chuyện. Chưa đăng nhập thì được mời tạo tài khoản.
- [x] Nhắn được cho agent từ trang của họ, chọn căn muốn hỏi.
- [x] Khách và chủ nhà nhắn tối đa 20 lời mỗi phút, đủ cho người gõ từng câu ngắn.
- [x] Rời trang sửa nhà khi chưa lưu thì được hỏi; trang có đường sang bản khách xem. Người phụ trách mở trang công khai thấy nút sửa thay cho form liên hệ.
- [x] Lịch tự cập nhật khi khách đổi giờ. Đặt giờ xem nhà trước 8:00 hoặc sau 20:00 thì nhắc kiểm tra lại.
- [x] Nhật ký gộp việc giống hệt làm liền nhau; quản lý mở được khách từ nhật ký, còn tên khách thì không nằm trong nhật ký.
- [x] Nhân viên: mọi việc của một người nằm trong một nút "…".
- [x] Dữ liệu nhiều: chỉ gom những tin đã tải, tải thêm thì gom tiếp; hộp chọn nhà ở trang agent gồm trang nhà đầu tiên.

**Không làm:** chặn nút Back của trình duyệt khi form chưa lưu, vì Next.js không cho chặn an toàn.

## Z. Tìm nhà toàn màn hình, bản đồ nhiều việc hơn

Người nhận: người mua, và nhân viên ở khu làm việc.

**Tiêu chí**

- [x] Trang tìm nhà dùng hết màn hình, bản đồ cạnh danh sách, mọi điều kiện lọc trong một hộp, biết trước số nhà.
- [x] Tổng số nhà là số thật, không phải số đã tải.
- [x] Bản đồ có ranh giới bang, thành phố, ZIP; thẻ nhà có ảnh; nút căn lại; nhớ nhà đã xem.
- [x] Thẻ nhà nổi bật giá, số phòng và diện tích.
- [x] Khu làm việc của nhân viên dùng hết bề ngang.
- [x] Dữ liệu nhiều: danh sách tải dần, bản đồ tối đa 200 căn và nói rõ còn bao nhiêu.

**Không làm:** lớp trường học, tội phạm (Fair Housing); tự vẽ vùng tìm; chọn nhiều loại nhà một lúc; Street View (trả phí).

## AA. Nhà chọn riêng cho từng khách

Người nhận: người mua, kể cả chưa đăng nhập.

**Tiêu chí**

- [x] Mở trang chủ là có nhà gợi ý ngay, không phải chọn hay cho phép gì. Mỗi căn ghi khoảng cách và lý do.
- [x] Tự học từ việc khách làm: nhà đã lưu, tìm kiếm đã lưu, lần tìm gần đây, nhà đã xem. Từ đó đoán khu vực, giá, số phòng ngủ và loại nhà, nên mỗi người thấy thứ tự khác nhau.
- [x] Khách mới tinh: bắt đầu ở thành phố nhiều nhà nhất cùng múi giờ với máy, hoặc nhiều nhà nhất nếu không có, và nói rõ như vậy.
- [x] Ai muốn chỉnh thì bấm "Change area": dùng vị trí, hoặc gõ thành phố hay ZIP. Trình duyệt chỉ hỏi quyền khi bấm nút vị trí.
- [x] Ít nhà ở gần thì tìm rộng hơn và nói rõ rộng bao nhiêu.
- [x] Xoá được mọi điều máy nhớ. Vị trí không nằm trên URL, không lưu ở server.
- [x] Dữ liệu nhiều: server trả tối đa 50 căn gần nhất, trang hiện 8 căn và có link tới mọi nhà ở thành phố đó.

**Kỹ thuật**

- Server tìm theo khoảng cách bằng PostGIS và chỉ biết nơi cần tìm. Trình duyệt chấm điểm trong 50 căn đó: `features/listings/nearby.ts`. Nhà đã lưu nặng 3, mỗi lần tìm nặng 2, nhà đã xem nặng 1. Không phải máy học.
- Căn khách đã biết xếp sau cùng, nhường chỗ cho căn mới.
- Sở thích đọc một lần mỗi khi mở trang, để thẻ không đổi chỗ lúc khách vừa bấm lưu.
- Múi giờ so với `longitude` của từng thành phố trong `/listings/areas`.
- Quyền riêng tư và Fair Housing: `docs/04-security.md`, mục "Vị trí của khách".

**Không làm:** đoán vị trí từ địa chỉ IP, theo dõi vị trí liên tục, lưu vị trí vào tài khoản.

## AB. Hộp thư kiểu trò chuyện

Người nhận: agent, quản lý và người mua.

**Tiêu chí**

- [x] Một khách hỏi nhiều căn của cùng một agent thì là một cuộc trò chuyện, theo thứ tự thời gian, có ngăn ngày. Mỗi câu hỏi kèm ảnh, giá và địa chỉ căn nhà. Trả lời một lần là hết chờ ở mọi căn.
- [x] Khách hỏi nhà của hai agent thì là hai cuộc. Chuyển khách là chuyển cả cuộc.
- [x] Cùng tài khoản hoặc cùng email thì gộp. Chỉ trùng số điện thoại thì gợi ý "có thể cùng khách".
- [x] Cột thông tin: cách liên hệ, từng căn đã hỏi với trạng thái, buổi hẹn, ghi chú và ngày gọi lại. Thay cho trang hồ sơ khách.
- [x] Khách vãng lai: chữ cái đầu tên, trả lời qua mail; mail có link riêng 30 ngày mở đúng cuộc đó. Khách có tài khoản: ảnh Google sau khi agent trả lời lần đầu, tắt được trong cài đặt.
- [x] Khách chỉ có số điện thoại và chưa cho nhắn tin: không có ô viết, chỉ có nút gọi.
- [x] Vài lời gửi liền nhau chỉ thành một mail, sau khoảng một phút. Đã đọc trên web thì không gửi. Mail hỏng thì báo ngay dưới lời đó, gửi lại được.
- [x] Chốt giờ xem nhà bằng hàng ngày và vài giờ hay dùng, vẫn nhập được giờ khác. Giờ hẹn cần cả hai bên: đổi giờ thì khách phải đồng ý lại.
- [x] Dữ liệu nhiều: danh sách và lời cũ tải dần, chỗ đang đọc đứng yên khi tải thêm lời cũ.

**Không làm:** chấm trực tuyến, "đã xem" cho lời nhắn, "đang gõ", chat nhóm. Khách trả lời bằng mail thì thư vẫn về hộp mail riêng của agent, web không giữ.
