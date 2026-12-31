# Bảo mật

## Phiên

- Phiên do Better Auth quản lý (ADR 0008), nằm trong bảng `Session`; trình duyệt giữ một cookie `httpOnly` có chữ ký. JS không giữ token.
- Phiên dài 30 ngày, tự gia hạn khi dùng (mỗi ngày một lần). Đăng xuất, khoá, xoá hoặc đổi quyền có hiệu lực ngay ở request kế tiếp.
- Request thay đổi dữ liệu bằng cookie phải có header `Origin` thuộc `CORS_ORIGINS` (chống CSRF). Route `@Public()` cũng từ chối `Origin` lạ, để trang khác không đăng nhập hộ khách vào tài khoản của họ; không có `Origin` thì cho qua vì đó không phải trình duyệt. Ngoại lệ duy nhất là `@AnyOrigin()`: Apple gọi về bằng form, và hộp thư tự bấm huỷ nhận mail.
- Đăng nhập sai nhiều lần bị chặn tạm: một IP thử một email tối đa 5 lần mỗi phút, một email tối đa 100 lần trong 15 phút tính chung mọi IP. Hết hạn mức thì vẫn vào được bằng mã qua mail, Google, Apple hoặc passkey; email lạ và mật khẩu sai trả cùng một lỗi, tốn cùng thời gian băm.
- Đường dẫn riêng của Better Auth không gắn vào API: mọi route qua controller, `common/auth/session.service.ts` là nơi duy nhất gọi thư viện.

### Xác minh email và quên mật khẩu

- Phải xác minh email mới đăng nhập được. Link sống 24 giờ, người dùng phải bấm nút trên trang nên phần mềm quét mail không xác minh hộ.
- Link đặt lại mật khẩu sống 1 giờ, dùng một lần, database chỉ giữ bản băm. Đổi xong thì mọi phiên cũ bị đăng xuất và email coi như đã xác minh.
- Đăng ký và quên mật khẩu luôn trả cùng một câu. Email đã có tài khoản thì chủ hộp thư nhận mail báo.
- Một địa chỉ nhận tối đa 3 mail mỗi loại trong 15 phút từ hai form này, tính chung mọi IP. Mail không chứa chữ do người đăng ký nhập.

### Xác thực hai lớp

- Ai cũng bật được ở "Your account": quét mã QR bằng ứng dụng, nhập mã 6 số, cất 10 mã dự phòng (mỗi mã dùng một lần).
- AGENT, BROKER_ADMIN, ADMIN **phải** bật: `RolesGuard` trả 403 `MFA_REQUIRED` ở mọi route có `@Roles()` cho tới khi bật. Route mới của nhân viên chỉ cần `@Roles()` là được bảo vệ. Chưa bật thì vẫn đăng nhập được, để có chỗ mà bật.
- Đăng nhập bằng mật khẩu, Google hay Apple đều qua bước nhập mã. Bước này sống 10 phút, sai 5 lần thì phải đăng nhập lại; sai 10 lần liên tiếp thì khoá bước này 15 phút.
- Bật, tắt và đổi mã dự phòng cần mật khẩu hiện tại, hoặc phiên mới mở trong 1 giờ nếu tài khoản không có mật khẩu (403 `LOGIN_AGAIN`), và ghi `AuditLog`: `mfa.enable`, `mfa.disable`, `mfa.backup-codes.renew`.
- `STAFF_MFA_REQUIRED=false` tắt việc bắt buộc, chỉ dùng ở máy local và E2E.
- Mất cả điện thoại lẫn mã dự phòng: BROKER_ADMIN (trong công ty mình) hoặc ADMIN gỡ ở trang "Staff", sau khi gọi điện hoặc gặp để chắc đúng người. Người bị gỡ bị đăng xuất khỏi mọi thiết bị, nhận mail báo và phải bật lại mới vào được khu làm việc. Ghi `AuditLog` `mfa.reset`.
- Không ai gỡ được cho chính mình theo cách này, và BROKER_ADMIN không gỡ được cho ADMIN. Người mua bị mất thì quản trị hệ thống xoá dòng `TwoFactor` và đặt `User.mfaEnabled = false`.

### Mật khẩu và thiết bị

- Đổi mật khẩu cần mật khẩu cũ. Xong thì mọi phiên khác bị đóng, trình duyệt đang dùng nhận phiên mới, chủ tài khoản nhận mail. Tài khoản chưa có mật khẩu thì nhận link qua mail, không đặt thẳng được.
- Trang tài khoản liệt kê các phiên còn hạn: chỉ tên trình duyệt, hệ điều hành và ngày dùng cuối. Không trả token, IP hay `userAgent` gốc.
- Chỉ đóng được phiên của chính mình; mã phiên của người khác coi như không tồn tại (404).
- Ghi `AuditLog`: `password.change`, `session.end`, `user.rename`. Tên người mua không chép vào nhật ký.

### Passkey

- Luôn đòi vân tay, khuôn mặt hoặc PIN của máy (`userVerification: required`), nên passkey đã là hai lớp và không hỏi thêm mã. Nhân viên vẫn phải bật xác thực hai lớp, vì mật khẩu của họ vẫn dùng được.
- Thêm passkey cần mật khẩu hiện tại. Tài khoản chỉ dùng Google, Apple thì phiên phải mở trong 1 giờ qua. Thêm xong gửi mail báo.
- Xoá chỉ cần đang đăng nhập và xác nhận trong hộp thoại: xoá không mở thêm đường vào nào.
- Tài khoản bị khoá, đã xoá hoặc chưa xác nhận email không vào được bằng passkey (chặn lúc tạo phiên trong `better-auth.ts`).
- Mã thử thách sống 5 phút, dùng một lần. Chỉ nhận `Origin` trong `CORS_ORIGINS`.
- Gỡ hai lớp cho nhân viên cũng xoá mọi passkey, vì passkey có thể nằm trong máy bị mất.
- Đặt lại mật khẩu **không** xoá passkey. Nghi bị chiếm tài khoản thì xoá cả passkey lạ.
- Ghi `AuditLog`: `passkey.add`, `passkey.remove`.

### Email báo nhà mới và giảm giá

- Mặc định tắt. Người mua tự bật: nhà mới theo từng tìm kiếm, giảm giá cho mọi nhà đã lưu. Mỗi loại tối đa một email mỗi ngày.
- Email giảm giá có địa chỉ và giá của nhà. Nhà từ MLS không được nêu trong cả hai loại email, trừ khi hợp đồng cho phép và `MLS_EMAILS_ALLOWED=true`.
- CAN-SPAM: mail luôn có địa chỉ bưu điện của công ty và link huỷ nhận dùng được mà không cần đăng nhập. Thiếu địa chỉ thì không gửi.
- Mã huỷ nhận là JWT ký bằng `AUTH_SECRET`, mỗi loại email một `aud` nên không dùng được vào việc khác, và không có hạn. Ai có mã chỉ huỷ được email của đúng người đó.
- Chỉ gửi tới email đã xác nhận, của tài khoản không bị khoá hay xoá. Log không có địa chỉ người nhận.

## Phân quyền

`AuthGuard` mặc định chặn mọi route. `@Public()` mở route. `@Roles` và `@CheckOwnership` cho vai trò và quyền sở hữu, kèm `brokerageId` để tách tenant. Mỗi route có test "B không đọc được của A".

| Việc                                 | AGENT                             | BROKER_ADMIN | ADMIN                          |
| ------------------------------------ | --------------------------------- | ------------ | ------------------------------ |
| Xem nhà để quản lý                   | Cả công ty                        | Cả công ty   | Mọi nhà                        |
| Sửa, gỡ nhà                          | Nhà mình đứng tên                 | Cả công ty   | Mọi nhà                        |
| Đọc khách hỏi mua                    | Khách gửi cho mình                | Cả công ty   | Không được                     |
| Đọc yêu cầu bán nhà                  | Của mình và chưa ai nhận          | Cả công ty   | Không được                     |
| Giao nhà cho agent khác              | Không được                        | Cả công ty   | Mọi nhà, trong công ty của nhà |
| Giao khách, yêu cầu bán nhà          | Chỉ nhận hoặc trả yêu cầu bán nhà | Cả công ty   | Không được                     |
| Xem nhân viên, gỡ hai lớp            | Không được                        | Cả công ty   | Mọi người                      |
| Mời, gỡ người                        | Không được                        | Cả công ty   | Không được                     |
| Đổi vai trò người trong công ty      | Không được                        | Cả công ty   | Mọi người trừ ADMIN            |
| Xem mọi tài khoản, đổi công ty, khoá | Không được                        | Không được   | Mọi người trừ ADMIN            |
| Lịch sử thay đổi                     | Nhà mình đứng tên                 | Cả công ty   | Cả trang                       |

Mỗi lần đọc hộp thư ghi `AuditLog`. ADMIN là hỗ trợ kỹ thuật nên không đọc thông tin cá nhân của khách. Nhà không tồn tại trả 404 cho mọi vai trò.

Lời mời làm nhân viên:

- Mã trong mail là 32 byte ngẫu nhiên, dùng một lần, 7 ngày. Database chỉ có bản băm; mã gửi bằng POST nên không nằm trong log của API.
- Cầm mã nghĩa là chủ hộp thư, nên người đã có tài khoản không cần đăng nhập để nhận lời. Nhận lời không mở phiên: vẫn phải đăng nhập và bật hai lớp.
- Email có tài khoản **chưa xác minh** thì có thể do người khác tạo trước. Nhận lời sẽ đặt lại tên, mật khẩu và xoá mọi phiên, cách đăng nhập, passkey cũ.
- Quản lý không đổi vai trò hay gỡ chính mình, nên không tự làm công ty mất quản lý cuối cùng. `ADMIN` chỉ đặt trong database, không giao được qua API.
- Gỡ một người thì họ bị đăng xuất, hồ sơ công khai ẩn đi, và phải chọn người nhận nhà với khách của họ.

ADMIN đổi quyền ở trang "Users":

- Không đổi, khoá được tài khoản ADMIN nào, kể cả của mình, và không phong ai làm ADMIN: chỉ làm trong database.
- Chỉ trao quyền nhân viên cho email đã xác minh. Đổi quyền có hiệu lực ngay, vì API đọc vai trò từ database ở mỗi request.
- Rời công ty hoặc bị khoá thì mọi phiên bị đóng.
- Quản lý chỉ tạm khoá người trong công ty mình, không tự khoá, và không mở được người do ADMIN khoá. Gỡ khỏi công ty thì khoá của quản lý hết hiệu lực, khoá của ADMIN thì còn.

Nhật ký (`AuditLog`):

- Mọi thao tác khai báo ở `ACTIVITY_ACTIONS` trong `@homes/shared`; thao tác chưa khai báo thì không biên dịch được.
- Sửa nhà, đổi vai trò lưu `meta.changes`: trường nào, giá trị cũ, giá trị mới. Bấm lưu mà không đổi gì thì không ghi.
- Mở xem dữ liệu khách vẫn luôn được ghi: mở lại trong một giờ thì tăng số lần của dòng cũ, máy khác (IP khác) thì thành dòng mới. Tải file khách và đổi quyền thì mỗi lần một dòng.
- API lịch sử không trả IP, tên hay nội dung tin của khách, và nằm trong phạm vi công ty của dòng nhật ký.

Hết phiên khi đang ở `/account` thì chuyển sang `/login`. Đăng xuất ở `/account` tải lại hẳn trang để dữ liệu khách rời bộ nhớ.

### Hộp đăng nhập trên trang công khai

Hộp có Google, Apple, passkey và ô email, không có ô mật khẩu (ADR 0006). Email và địa chỉ trang đang xem sang trang nhập mã qua `sessionStorage`, đọc xong xoá ngay, không lên URL. Địa chỉ quay về chỉ nhận đường dẫn trong web.

Hộp nhớ tối đa 3 tài khoản từng đăng nhập trên máy này trong `localStorage`: tên, email, cách vào (email, Google, Apple). Không có mật khẩu hay token, chọn lại vẫn phải xác thực. Người dùng bỏ từng tài khoản bằng nút ✕; đăng xuất không xoá, để lần sau còn chọn.

### Mã đăng nhập gửi qua mail

Mã 6 số, dùng một lần, sống 10 phút, sai 3 lần thì huỷ, mã mới thay mã cũ. Database chỉ giữ hash.

- Kết quả giống hệt nhau dù email có tài khoản hay không. Email lạ nhận mail mời đăng ký, không tự thành tài khoản.
- Tài khoản bật hai lớp vẫn phải nhập mã trong ứng dụng.
- Tài khoản chưa xác minh email mà vào bằng mã thì được xác minh, và mật khẩu cũ bị xoá: có thể người khác đã đăng ký trước bằng email này. Chủ thật đặt mật khẩu mới bằng quên mật khẩu.
- Mỗi địa chỉ nhận tối đa 3 mã trong 15 phút. Hết lượt thì vẫn vào được bằng mật khẩu.

### Google và Apple

Đăng nhập ngoài dùng `openid-client`, kiểm `state`, `nonce` và PKCE (Apple không hỗ trợ PKCE). Lượt đăng nhập nằm trong cookie `httpOnly` 10 phút, dùng một lần. Cookie của Apple là `SameSite=None; Secure` vì Apple gọi về bằng POST từ trang của họ. Lỗi đưa về `/login?error=<mã>`; địa chỉ quay về chỉ lấy từ `CORS_ORIGINS`.

- Nhận người dùng theo `subject`, không theo email.
- Email phải được Google hoặc Apple xác minh.
- Email đã có tài khoản **đã xác minh** thì nối vào tài khoản đó. Chưa xác minh thì người khác có thể đã đăng ký trước để chờ chủ thật, nên chủ thật nhận lại tài khoản: đặt lại tên, email thành đã xác minh, xoá mật khẩu, passkey, hai lớp và mọi phiên cũ. Muốn có mật khẩu lại thì dùng quên mật khẩu. Chỉ áp dụng cho `BUYER`; tài khoản nhân viên chưa xác minh hoặc đã xoá thì báo `email_in_use`.
- Tài khoản tạo theo cách này luôn là `BUYER`.

### WebSocket báo tin mới

- Guard của HTTP không chạy cho WebSocket, nên `live.gateway.ts` tự kiểm: `Origin` phải thuộc `CORS_ORIGINS`, và tin đầu tiên phải là vé hợp lệ trong 10 giây.
- Vé là JWT ký bằng `AUTH_SECRET`, có `audience` riêng, sống 30 giây, lấy bằng phiên đăng nhập. Gửi trong tin, không đặt trên URL để không lọt vào log.
- Tín hiệu không kèm nội dung hay thông tin khách, nhiều nhất là mã của cuộc trò chuyện vừa đổi, và chỉ gửi mã này cho công ty. Vì vậy đường còn mở sau khi tài khoản bị khoá cũng không lộ gì: mọi dữ liệu vẫn đi qua API có kiểm quyền.
- Mỗi người tối đa 10 đường, mỗi tin tối đa 2 KB.

## CSP

Trang công khai: CSP trong `next.config.ts` (cho `unsafe-inline` để vẫn tĩnh). `/account`, đăng nhập, đăng ký, xác minh email và quên mật khẩu: `src/proxy.ts` đặt CSP nonce + `strict-dynamic`, cho phép thêm đúng một đoạn script chọn sáng tối bằng mã băm (`lib/theme.ts`). Xem ADR 0006.

## Pháp lý (cần luật sư duyệt trước khi ra mắt)

- TCPA: lead có SĐT và mọi yêu cầu bán nhà phải có checkbox đồng ý, lưu nguyên văn, thời điểm, IP do server ghi.
- CCPA/CPRA: web hiện không bán hay chia sẻ dữ liệu, không có công cụ quảng cáo hay đo lường. Sentry (theo dõi lỗi, khi bật) là bên xử lý dữ liệu thay mình: chính sách quyền riêng tư phải nêu tên (issue #55). Trang "Do Not Sell or Share" cho biết trình duyệt có gửi Global Privacy Control không. Thêm công cụ của bên thứ ba thì phải tắt nó khi `navigator.globalPrivacyControl` là `true` hoặc request có `Sec-GPC: 1`.
- Agent thấy nhà của đồng nghiệp cùng công ty nhưng không sửa được, và không thấy số khách hỏi hay số lượt lưu (API trả `null`, file tải về để trống). Quản lý thấy hết của công ty mình.
- Fair Housing: không dùng từ phân biệt trong mô tả listing (web nhắc khi viết, không chặn).
- IDX: hiển thị nguồn và môi giới niêm yết (đã có ở trang chi tiết). Câu miễn trừ, logo và quy định riêng của từng MLS chỉ thêm được khi có hợp đồng.
- Nhà từ MLS: không ai sửa hay xoá được trên web, kể cả `ADMIN` (`canManageListing`). Người bán không cho đăng nhà hoặc không cho hiện địa chỉ thì ẩn cả trang, vì địa chỉ nằm trong URL, bản đồ và dữ liệu cho Google.
- Khoá MLS chỉ gửi tới `MLS_API_URL` và `MLS_TOKEN_URL`: không theo chuyển hướng, không theo link trang sau trỏ sang máy chủ khác. Lỗi lưu lại và log không có khoá hay nội dung nhà.

## Chống lạm dụng

Rate limit (throttler, lưu ở Redis qua Upstash REST khi có), Turnstile cho `/leads`, `/seller-requests`, đăng ký, quên mật khẩu và xin mã đăng nhập, giới hạn kích thước body, API công khai giới hạn `limit` 50.

Turnstile bật khi có `TURNSTILE_SECRET` (API) và `NEXT_PUBLIC_TURNSTILE_SITE_KEY` (web), đặt cả hai hoặc không đặt. Form chỉ tải script của Cloudflare khi khách bắt đầu điền, hoặc khi mở bước nhập mã. Cloudflare lỗi thì API từ chối, không cho qua.

## Dữ liệu cá nhân

### Cuộc trò chuyện và ảnh khách

- Link `/chat?token=` trong mail là mã ký (JWT, 30 ngày) cho đúng một cuộc: đọc, viết lại, trả lời giờ hẹn, bấm thích nhà. Không trả tên, email, số điện thoại hay ghi chú. Trang có CSP nonce, `no-referrer`, không cho máy tìm kiếm.
- Ai cũng gõ được email của người khác vào form. Tin gửi lúc chưa đăng nhập bằng email của một tài khoản vẫn vào đúng cuộc, nhưng agent thấy câu nhắc kiểm tra lại người gửi.
- Ảnh khách có thể lộ chủng tộc, giới tính, tuổi. API chỉ trả ảnh sau khi công ty đã trả lời khách ít nhất một lần, khách có tài khoản và không tắt trong cài đặt. Khách vãng lai không bao giờ có ảnh. Cần luật sư về Fair Housing xem lại trước khi ra mắt.
- Chỉ nhận ảnh từ `lh3.googleusercontent.com`, tải qua `next/image` nên trình duyệt của agent không gọi thẳng Google.

`GET /users/me/threads` (và `/users/me/messages`) cho người mua xem lại tin đã gửi và lời công ty trả lời (đã mail tới chính địa chỉ đó), chỉ với tin gửi lúc đang đăng nhập (`Lead.senderId`), hoặc gửi bằng email mà tài khoản đã xác minh. Cùng điều kiện đó mới viết lại hay trả lời giờ hẹn được. Người khác có thể gõ nhầm email đó vào form, nên không trả tên và số điện thoại; trạng thái và ghi chú là việc nội bộ của công ty, cũng không trả.

`GET /users/me/export` trả bản sao dữ liệu của chính người đang đăng nhập và ghi `AuditLog`. Không có trong file:

- Hash mật khẩu, hash token, mã tài khoản Google và Apple.
- Yêu cầu bán nhà: form không hỏi email nên không biết là của ai.
- Tên, số điện thoại, IP trong tin gửi agent. Tin được tìm theo email **đã xác minh** của tài khoản, nhưng form không cần đăng nhập nên có thể người khác gõ nhầm email.
- Dữ liệu công việc của agent (nhà, khách hỏi mua): thuộc công ty, có thông tin của người khác.

### Vị trí của khách

Dùng cho phần nhà gợi ý ở trang chủ:

- Không cần vị trí vẫn có gợi ý. Chưa biết gì về khách thì chỉ dùng múi giờ của máy, tính ngay ở trình duyệt; không tra địa chỉ IP.
- Vị trí chính xác hơn là tuỳ khách: trình duyệt chỉ hỏi quyền khi họ mở "Change area" rồi bấm nút. Từ chối thì gõ thành phố hoặc ZIP.
- Toạ độ được làm tròn còn 2 số lẻ (khoảng 1 km) trước khi rời máy, API làm tròn lại lần nữa.
- Gửi bằng `POST /listings/nearby`, nên không có trên URL hay trong log truy cập. API không lưu và không ghi log.
- Nơi đã chọn (`homes.nearby`), nhà đã xem (`homes.seen`) và 5 nơi tìm gần nhất (`homes.searched`, không giữ từ khoá) chỉ nằm trong `localStorage`. "Clear my area and history" xoá cả ba.
- Fair Housing: thứ tự chỉ dựa vào khoảng cách, giá, số phòng ngủ, loại nhà, và chính những nhà khách đã xem, đã lưu, đã tìm. Không dùng hay suy đoán đặc điểm nhân khẩu, không dùng số liệu dân cư. Việc xếp theo sở thích chạy ở trình duyệt, server chỉ nhận nơi cần tìm.

## Theo dõi lỗi (Sentry)

Tắt hoàn toàn khi không có DSN. Khi bật, dữ liệu cá nhân bị chặn ở ba lớp:

- SDK bị tắt mọi loại thu thập (`COLLECT_NOTHING` trong `@homes/shared`): IP, cookie, header, body, query string, tham số SQL, biến cục bộ. Bản 11 mặc định gửi hết những thứ này và không còn `sendDefaultPii`. Thư viện thêm loại mới thì typecheck báo lỗi.
- API chỉ gửi những gì Pino đã ghi (đã che theo `config/logger.ts`): log từ `warn`, sự cố từ `error`. Lỗi 4xx không lên. Đừng đưa nội dung lead vào câu log.
- Mọi gói tin qua `scrub()`: bỏ email, số điện thoại, query string, trường có tên nhạy cảm, và phần dữ liệu mà Prisma in vào câu lỗi. `scrub()` không nhận ra tên người hay địa chỉ viết trong câu lỗi.

Không ghi màn hình, không ghi tên nút đã bấm. Trình duyệt bật Global Privacy Control thì không tải SDK. Mã trace chỉ gửi sang API của mình. CSP mở đúng một máy chủ, lấy từ DSN.

## File tải lên

- Chỉ nhân viên tải được ảnh. API đọc nội dung thật của file, không tin tên file hay `Content-Type`; chỉ mở bộ đọc JPEG, PNG, WebP của `sharp`, SVG và PDF không bao giờ được đọc.
- Mọi ảnh được mã hoá lại ở API: bỏ EXIF (có toạ độ GPS), không giữ byte nào của file gốc. Vì vậy trình duyệt không tải thẳng lên kho.
- Tối đa 15 MB và 120 triệu điểm ảnh, mã hoá hai ảnh cùng lúc.
- Tên file ngẫu nhiên, không lộ địa chỉ nhà hay tên người. Kho chỉ cho đọc công khai, không cho liệt kê.
