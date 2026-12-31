# Tiến độ

Khung sườn đã dựng và chạy được: lint, typecheck, test, build, E2E đều qua (22/12/2026). Việc còn lại (theo playbook), đánh `[x]` khi xong kèm số PR.

## Thứ tự làm

Đang làm lần lượt mục G, H, I ở `docs/11-product-features.md`. Việc mới thì viết spec ở `docs/11-product-features.md` hoặc trong issue rồi thêm vào đây.

Đang chờ khách hoặc luật sư: tên MLS, hợp đồng IDX và khoá để bật nhập nhà (xem `docs/08-deploy.md`), xoá tài khoản và tin đã gửi (#53), xoá bảng đăng nhập cũ (#54), khoá, nội dung và văn bản pháp lý (#55).

## Việc tiếp theo

- [x] Xác minh khung sườn: `npm install`, migrate, seed, `api:contract`, lint, typecheck, test, build, E2E.
- [x] Integration test API: luồng auth, saved-homes, leads, listings, kể cả ca "B không đọc được của A".
- [x] Rào chắn tự động: luật ESLint cho token và React Compiler, danh sách thư viện, commitlint, `npm run gen`.

## Trang chủ mới

Theo `docs/10-design-direction.md`. Mỗi đợt một PR, làm theo thứ tự. Hướng làm: khách là agent hoặc công ty môi giới (chưa xác nhận).

Đợt 1 (issue #12):

- [x] Bảng màu, font, header và footer mới cho toàn web (#15).
- [x] Trang chủ: đầu trang có mặt trời kéo được, tìm kiếm, nhà mới nhất, theo khu vực (lấy từ nhà đang bán) (#15).

Đợt 2 (issue #13):

- [x] Yêu cầu bán nhà: bảng, API, form trên trang chủ và trang riêng (#16).
- [x] Hồ sơ agent công khai; tên công ty và số giấy phép ở footer (#16).

Đợt 3 (issue #14):

- [x] Agent quản lý nhà: thêm, sửa, đổi trạng thái, gỡ; trang công khai làm mới ngay (#17).
- [x] Hộp thư khách mua và chủ nhà cần bán (#17).
- [x] Tải ảnh nhà và ảnh agent: mã hoá lại để bỏ GPS, sắp thứ tự, ảnh ngày đêm, dọn file (#65). Bật ở production cần khoá R2, xem `docs/08-deploy.md`.
- [x] Lịch sử giá ở trang nhà, nhãn giảm giá trên thẻ nhà, email báo giảm giá các nhà đã lưu (#66).

Đợt 4 (issue #19):

- [x] Agent tự sửa hồ sơ công khai; thiếu số giấy phép thì không đăng được (#20).
- [x] Trang đăng nhập làm lại: cân hai cột, có nút hiện mật khẩu, nhà lên đèn khi điền form (#20).
- [x] Trang đăng ký bằng email (#20).
- [x] Bộ lọc tìm nhà mới: một ô nơi chốn có gợi ý, bảng chọn giá và phòng (#20).
- [x] Chuyển động toàn web, tắt khi người dùng chọn giảm chuyển động (#20).

Đợt 5 (issue #21):

- [x] Nút đổi giao diện sáng, tối (#22).
- [x] Đăng ký và đăng nhập bằng Google, Apple; nút hiện khi có khoá (#22).
- [x] Ảnh trang đăng nhập làm lại: bỏ hình tròn, đặt trong khung, giao diện tối dùng ảnh đêm (#22).
- [x] Header dính khi cuộn, menu điện thoại sắp lại; mọi danh sách chọn cùng một kiểu (#22).
- [x] Ô nơi chốn ở trang chủ và trang tìm nhà: gõ thẳng, gợi ý nơi đang có nhà bán (#22).
- [ ] Lấy khoá Google và Apple theo `docs/08-deploy.md` rồi thử với tài khoản thật (cần khách).

Đợt 6 (issue #23):

- [x] Trang khu vực theo ZIP, link qua lại với trang thành phố (#24).
- [x] Sitemap: mục lục và các sitemap con chia lô, có trang thành phố và ZIP, bỏ nhà đã bán hoặc đã gỡ (#24).

Đợt 7 (issue #25):

- [x] Lưu tìm kiếm ở trang tìm nhà, xem lại và xoá ở trang đã lưu (#26).
- [x] Đếm nhà mới của mỗi tìm kiếm từ lần xem cuối (#26).

Đợt 8 (issue #27):

- [x] Turnstile ở form liên hệ, form bán nhà và đăng ký; tắt khi chưa có khoá (#28).
- [x] Trang tài khoản cho mọi vai trò, có nút tải dữ liệu của mình (#28).

Đợt 9 (issue #49):

- [x] Đăng nhập và đăng ký làm lại: một cột ở giữa, hai bước email rồi mật khẩu, không ảnh (#62).
- [x] Khu tài khoản: menu bên chia việc công ty và đồ cá nhân, thanh dưới đáy ở điện thoại, bỏ hàng tab (#62).
- [x] Trang `/areas`: mọi thành phố có nhà bán, xếp theo bang, có ô lọc (#62).
- [x] Mọi trang chung một lề với header, tiêu đề chung một kiểu chữ; nút liên hệ dính đáy ở trang nhà trên điện thoại (#62).
- [x] Đánh giá tính năng và spec cho sáu đợt tiếp theo (#62).
- [x] Email báo agent và quản lý khi có khách, không kèm dữ liệu của khách (#63).
- [x] Trạng thái, ghi chú nội bộ, bộ lọc và số tin mới trong hộp thư; số khách và số lượt lưu của mỗi nhà (#63).
- [x] Trang nhà: thông tin căn nhà, xem mọi ảnh toàn màn hình, bản đồ, chỉ đường, chia sẻ (#64).
- [x] Hẹn ngày và buổi xem nhà trong form liên hệ; sửa lỗi bỏ trống số điện thoại thì không gửi được tin (#64).

## Chuyển sang thư viện chuẩn

Theo `docs/09-tech-stack.md`.

- [x] Bản đồ dùng react-map-gl, không tạo lại bản đồ khi `listings` đổi, gắn vào trang tìm kiếm (#11).
- [x] Redis dùng @upstash/redis; log dùng nestjs-pino (#11).
- [x] Field, select, textarea theo shadcn/ui; thông báo dùng sonner. Dialog thêm khi có màn hình cần (#11).
- [x] Trì hoãn ô nhập chữ trong `search-filters.tsx`; nút lưu nhà lấy dữ liệu bằng `select` (#11).
- [x] Chốt Better Auth hay mở rộng auth hiện có: dùng Better Auth (ADR 0008) (#11).
- [x] Nhiều nhà nằm sát nhau thì mỗi căn là một chấm nhỏ, phóng gần mới hiện giá (thay cho gom cụm ở #20).
- [x] Routing: ISR cho trang nhà và khu vực, đường dẫn tập trung (ADR 0007) (#11).
- [x] Loading đồng bộ toàn web: khung chờ chung, thanh tiến trình khi chuyển trang (#11).

## Bảo mật và pháp lý

- [x] Chuyển đăng nhập sang Better Auth theo ADR 0008, kèm liên kết Google và Apple (#36).
- [ ] Lần deploy sau: xoá `RefreshSession`, `OAuthAccount`, `User.passwordHash`, `User.tokenVersion` (mất dữ liệu cũ, cần khách xác nhận).
- [x] Xác thực hai lớp (TOTP), bắt buộc với AGENT, BROKER_ADMIN, ADMIN (#38).
- [x] Quản trị công ty gỡ xác thực hai lớp cho nhân viên bị mất điện thoại (#42).
- [x] Passkey: thêm, xoá, đăng nhập (#46).
- [x] Turnstile widget ở form liên hệ, form bán nhà và đăng ký (#28).
- [ ] Lấy khoá Turnstile thật theo `docs/08-deploy.md` (cần khách).
- [x] Quên mật khẩu, xác minh email (#36).
- [x] Google vào được tài khoản chưa xác minh email: chủ hộp thư nhận lại, mật khẩu cũ bị xoá.
- [ ] Tạo tài khoản Resend và tên miền gửi mail theo `docs/08-deploy.md` (cần khách).
- [x] CCPA: trang "Do Not Sell or Share" đọc Global Privacy Control (#44).
- [x] Fair Housing: nhắc khi mô tả listing có từ ngữ dễ phân biệt, không chặn lưu (#20).
- [ ] Fair Housing: luật sư duyệt danh sách từ trong `packages/shared/src/lib/fair-housing.ts`.
- [ ] Văn bản pháp lý thật (privacy, terms) do luật sư duyệt.
- [x] Người dùng tự tải dữ liệu cá nhân của mình (#28).
- [ ] Xoá tài khoản và dữ liệu cá nhân theo yêu cầu (cần luật sư chốt thời hạn giữ bằng chứng TCPA và nhật ký).
- [x] Tải tin đã gửi agent, theo email đã xác minh (#44).
- [ ] Xoá tin đã gửi qua form công khai (cần luật sư chốt thời hạn giữ bằng chứng TCPA).
- [x] Siết bảo mật sau đợt rà soát 29/12/2026: chặn đăng nhập từ trang lạ, hạn mức thử mật khẩu theo email, hỏi lại khi đổi xác thực hai lớp ở tài khoản không có mật khẩu, mật khẩu riêng cho bản demo tạo mới.
- [ ] Kiểm `TRUSTED_PROXIES` của bản demo trên Render thật, cách làm ở `docs/08-deploy.md`.

## Dữ liệu và hạ tầng

- [x] Nhập nhà từ MLS theo chuẩn RESO, đồng bộ tăng dần theo `source`, `externalId` (#71). Chưa chạy với MLS thật: chờ khách có hợp đồng IDX và khoá.
- [x] Trang nhà có thông tin chi tiết: gần 100 đặc điểm, số đo từng phòng, năm sửa và thay mái; agent nhập trong form, MLS tự điền phần đặc điểm. File CSV chưa mang các mục này (#151).
- [ ] Theo hợp đồng của MLS: câu miễn trừ, logo, và chép ảnh về kho của mình nếu họ yêu cầu.
- [x] Webhook `revalidateTag` khi listing đổi (#17).
- [x] Sitemap chia lô khi >50.000 URL (#24).
- [x] Theo dõi lỗi bằng Sentry ở web và API, cờ tính năng (#67). Chờ khách tạo tài khoản Sentry để bật.
- [x] Nâng thư viện: MapLibre 6, knip 6, tsup 9, Next 16.5 và các bản nhỏ (#30).
- [x] MSW cho test web, kèm test tự gia hạn phiên. Không dùng Testcontainers: `docker compose` và service Postgres của CI đã đủ (#30).
- [x] Ảnh qua CDN: kho S3-compatible (#65). Chờ khách tạo kho R2 để bật.

## Trải nghiệm

- [x] Đăng nhập, đăng ký bằng hộp nhỏ ngay trên trang đang xem, xong thì về lại trang đó; nhớ tài khoản cũ trên máy; vào bằng mã gửi qua mail (#73).
- [x] Đăng nhập hỏi mật khẩu trước, mã gửi qua mail là cách phụ; đăng xuất có hộp hỏi lại; trang của người mua bỏ cột menu tài khoản, chuyển vào menu ở header (#75).
- [x] Quản lý mời người qua email, đổi vai trò và gỡ người, chuyển nhà với khách sang người khác; tài khoản mẫu và test cho hỗ trợ hệ thống; trang sửa nhà dùng hết bề ngang (#77).
- [x] Hỗ trợ hệ thống tìm, đổi vai trò, đổi công ty, khoá tài khoản; quản lý xem chi tiết từng nhân viên; lịch sử thay đổi có giá trị cũ và mới (#79).
- [x] Thêm ảnh ngay lúc tạo nhà, chọn nhiều ảnh một lần, lưới ảnh gọn với nút thêm luôn trong tầm tay (#79).
- [x] Đổi người phụ trách một căn nhà, một khách; giao hoặc tự nhận yêu cầu bán nhà; hỗ trợ hệ thống phải chọn agent khi tạo nhà (#81).
- [x] Trang agent gọn trên điện thoại, có nhà đang bán ngay trong danh sách; tìm và lọc khi công ty đông người (#83).
- [x] So sánh nhà chỉ ra căn hợp nhất với điều khách cần, kèm điểm hơn và điểm thua (#83).
- [x] Trang khu vực và trang thành phố đồng bộ với trang chủ, có ảnh, số liệu và khu vực khác (#83).
- [x] Nhà đã lưu: thẻ cao bằng nhau, ghi chú tự thu lại, chọn so sánh ngay trên ảnh (#83).
- [x] Khu quản lý tìm, lọc, sắp xếp và chia trang được: nhà, tài khoản, nhân viên, hộp thư; sửa xong quay lại đúng chỗ (#85).
- [x] Trang khu vực theo giao diện sáng hoặc tối, không còn nền tối cố định (#85).
- [x] Tự lo tài khoản: đổi tên, mật khẩu, xem thiết bị đang đăng nhập, xem lại tin đã gửi (mục G ở `docs/11-product-features.md`) (#87).
- [x] Quản lý sửa được việc lỡ tay: khôi phục nhà đã gỡ, tạm khoá nhân viên, sửa thông tin công ty (mục H) (#87).
- [x] Không để lỡ khách: tìm trong hộp thư, lịch hẹn xem nhà, tải danh sách khách (mục I) (#87).
- [x] Chi phí thật của căn nhà ở trang nhà; tìm nhà theo tiền trả mỗi tháng và tiền trả trước (mục J) (#93).
- [x] Sổ đi xem nhà: chấm điểm, danh sách cần xem, hiện ở nhà đã lưu và bảng so sánh (mục K) (#95).
- [x] Trang Overview cho agent và quản lý, ghi giờ trả lời đầu tiên; test trình duyệt trên CI chạy hai phần song song (mục L) (#97).
- [x] Overview riêng cho từng vai trò, danh sách gọn khi dữ liệu nhiều; biểu đồ lịch sử giá ở trang nhà, dùng Recharts (mục M) (#99).
- [x] Ô chọn công ty, người phụ trách, khu vực: gõ để tìm khi có hơn 20 lựa chọn (#101).
- [x] Tìm nhà cùng người thân: mời bằng link, thấy nhà đã lưu của nhau, căn cùng thích lên đầu (mục N) (#101).
- [x] Trang theo dõi cho chủ nhà: agent gửi link riêng, chủ nhà xem số tin nhắn, lượt lưu, buổi hẹn (mục O) (#103).
- [x] Đổi ngôn ngữ giữ nguyên giao diện sáng hoặc tối và bộ lọc đang chọn (#103).
- [x] Rà soát mọi trang với 30.000 căn: bản đồ không sót nhà khớp bộ lọc, trang agent tải từng phần, trang 404 đúng ngôn ngữ, form thêm nhà vừa khung (#106).
- [x] Thêm tiếng Trung, Tagalog, Việt, Ả Rập (đọc từ phải sang trái), Hàn cho web, email và file CSV; nền sáng hiện trước (mục P) (#110).
- [x] Bảng tính nhà và khách tải về dạng Excel, file mẫu không còn dồn vào một cột (#125).
- [x] Cờ cạnh tên ngôn ngữ ở nút trên header và menu điện thoại (#125).
- [x] Mọi phần của trang chi tiết, nhà đã lưu, so sánh nhà, ghi chú đi xem có khung cùng kiểu (#125).
- [x] Trang chủ và `/sell` theo hình ô cửa: nhà mới nhất là dãy cửa vòm mở ra khi rê chuột, khu vực trong mặt trời (cả ở `/areas` và trang thành phố), bán nhà cạnh ô cửa vòm (#125).
- [x] Hẹn trước kỳ nghỉ từ ngày đến ngày; tên của agent chỉ sửa ở hồ sơ công khai (#125).
- [x] Nhà đã lưu: ghi chú, điểm và danh sách kiểm tra gộp vào một hộp mở tại chỗ (#125).
- [x] So sánh nhà: điều không đủ số liệu thì tắt nút và nói vì sao (#125).
- [x] Agent vào quản lý nhà là thấy nhà của mình, không thấy số khách của đồng nghiệp; menu tài khoản không lặp cột bên trái (#125).
- [x] Đã đăng nhập thì `/login`, `/signup` chuyển thẳng về trang của người đó (#125).
- [x] Theo dõi khách: chốt giờ xem nhà bằng link, nhắc gọi lại, mẫu tin trả lời, thêm khách bằng tay (mục Q) (#112).
- [x] Hồ sơ khách gom mọi tin của một người; gửi khách một bộ nhà bằng link để khách nói thích căn nào (mục R) (#114).
- [x] Đăng nhà nhanh: giữ nháp, chép nhà, đổi giá trong danh sách, sửa nhiều nhà, CSV, lọc nhà cần xem lại (mục S) (#116).
- [x] Ước tính tiền chủ nhà nhận về, tờ giới thiệu và bảng mở cửa để in kèm mã QR (mục T) (#118).
- [x] Nhà vừa xem, ẩn nhà, câu hỏi soạn sẵn, chuông thông báo (mục U) (#120).
- [x] Tự chia khách mới, báo nghỉ, kết quả từng khách (mục V) (#122).
- [x] Người trực thay khi agent nghỉ: nhận khách mới, thấy và trả lời khách đang có; nhắc lịch trúng ngày nghỉ (mục V) (#128).
- [x] Trả lời khách bằng mail ngay trong web, hộp thư hai cột, lịch công việc theo ngày (mục W) (#130).
- [x] Lịch tháng lớn ghi thẳng việc trong ô; chuông lọc được, có đã đọc và chưa đọc; nút ẩn nhà có giải thích và danh sách xem lại; hộp thư tự báo tin mới; khách thấy lời trả lời trên web; sửa form liên hệ không gửi được khi có số điện thoại (mục U, W) (#131).
- [x] Khách và agent nhắn qua lại trên web, khách trả lời giờ hẹn không cần link; trang tin nhắn của khách có danh sách từng cuộc trò chuyện với từng agent; nhà agent gửi nằm ngay trong cuộc trò chuyện ở cả hai phía, khách bấm thích tại đó; bỏ nút ẩn nhà; khung tin chỉ cuộn phần lời, tên và ô nhập đứng yên; chuông và tin nhắn báo ngay qua WebSocket (mục W) (#132).
- [x] Khu của người bán trong tài khoản khách: theo dõi yêu cầu, nhắn tin với agent, số liệu căn nhà đang bán, đếm lượt xem trang nhà (mục X) (#138).
- [x] Rà soát luồng: hộp thư gom tin cùng khách và trả lời ngay dưới cuộc trò chuyện, nhắn agent từ trang của họ, hỏi trước khi rời trang sửa nhà, bản đồ cạnh danh sách, nút và bộ lọc trên điện thoại không rớt dòng (mục Y) (#141).
- [x] Trang tìm nhà toàn màn hình với bộ lọc và bản đồ mới, thẻ nhà nổi bật thông tin chính, khu làm việc của nhân viên hết bề ngang (mục Z).
- [x] Trang chủ làm lại theo mẫu người dùng chốt: ảnh phòng khách lớn, thanh tìm nhà đè mép ảnh, nền trắng; bỏ mặt trời kéo được, khung cửa vòm và ảnh tròn ở mọi trang.
- [x] Trang chi tiết nhà cùng kiểu với thẻ nhà và `/sell`, có mũi tên chuyển ảnh; hộp thư giữ một kích thước; dữ liệu demo nhiều thành phố (`prisma:seed:more`).
- [x] Thẻ nhà kiểu mới, lướt ảnh ngay trên thẻ (`photoUrls`, tối đa 5 ảnh), nhãn nhiều loại trên bản đồ, bấm lại để tắt, hộp Filters hết lặp điều kiện; bỏ ảnh vệ tinh.
- [x] Menu cùng một vị trí ở mọi trang; `/sell` đồng bộ một kiểu; `/areas` gọn trong một màn hình; hộp thư giữ nút thêm khách ở cả hai tab; hết bản nháp nhà rỗng hiện lại sau khi bấm "Start over".
- [x] Thêm tiếng Pháp (8 ngôn ngữ); trang hoạt động có bộ lọc và chia trang; hồ sơ công khai, tài khoản và trang công ty làm lại; quản lý chỉ còn một trang công ty kèm nhân viên.
- [x] Trả lời khách nhanh hơn: tự lưu câu hay dùng, gõ `/` để mở, tên khách và địa chỉ tự đổi; khung trò chuyện trên điện thoại cao cố định và cuộn bên trong.
- [x] Trang chủ tự gợi ý nhà cho từng khách theo điều họ đã xem, lưu, tìm; khách mới cũng có ngay, không phải chọn gì (mục AA).
- [x] Tải nhẹ hơn: danh sách dài tự tải khi lướt gần tới, chỉ tải trước trang khi khách trỏ vào link, khách chưa đăng nhập không gọi API nhà đã lưu, ảnh đầu trang tải ngay còn lại tải khi lướt tới.
- [x] `/areas` từ 1024 px có ảnh thành phố cao gần hết màn hình, đứng yên khi cuộn, có tên và số nhà trên ảnh; danh sách gọn hơn, hết khoảng trống bên trái.
- [x] Thử tải với 100.000 nhà, thêm index tìm chữ, index giá và index thành phố: chịu gấp khoảng 3 lần số lượt gọi (`docs/02-database.md`).
- [x] Lọc nhà theo 16 đặc điểm hay tìm (hồ bơi, sạc xe điện…), chỗ garage, nhà một tầng; dùng được trên bản đồ, tìm kiếm đã lưu và email báo nhà mới. Bảng so sánh thêm garage, số tầng, năm sửa, năm thay mái và đặc điểm chỉ một số căn có.
- [x] Footer mới; mọi form có sao đỏ ở ô bắt buộc, báo ô còn thiếu và đưa tới đúng ô khi bấm gửi.
- [x] Hộp thư kiểu trò chuyện: mỗi khách một cuộc dù hỏi mấy căn, ba cột trên màn rộng, ảnh khách sau lần trả lời đầu, khách vãng lai mở cuộc bằng link trong mail, gộp các lời gửi liền nhau thành một mail (mục AB) (#157).
- [x] Hộp thư: người bán cùng bố cục với người mua, cột thông tin ẩn hiện được, công cụ chỉ có biểu tượng; đã đọc và chưa đọc theo từng người, số và chuông giảm ngay khi mở (#157).
- [x] Trang chủ làm lại: khung ảnh nhà đang bán ở đầu trang, bấm là ảnh nở ra phủ đầu trang; ảnh nối liền giữa các trang và thu về đúng thẻ khi bấm Back; căn mới nhất làm điểm nhấn, điện thoại ngắn hơn một phần tư.
- [x] Trang nhà và trang thành phố mở bằng ảnh phủ đầu trang như trang chủ; khu vực ở trang chủ là bốn ô ảnh mở ra khi rê tới; số đo phòng thành bản vẽ có đồ đạc đúng tỉ lệ.
- [x] Khu quản lý làm lại: khung làm việc sáng và gọn, bảng thật cho nhà và nhân viên, Tổng quan nêu tên người đang chờ và tải nhẹ hơn; trình xem ảnh cùng kiểu trang nhà (#161).
- [x] Khu vực ở trang chủ và trang `/areas`: tên thành phố rất lớn đứng sau đường chân trời, danh sách nổi trên ảnh phủ màn hình; footer thấp hơn hẳn, đèn trong nhà sáng dần khi cuộn tới (#161).
- [x] Nhẹ hơn khi nhiều dữ liệu: đếm tin chưa đọc và danh sách nhà quản lý không còn quét cả hệ thống; trang công khai không tải chữ của khu nhân viên, form đăng nhập, menu tài khoản và chuông khi chưa cần.
- [ ] Xoá các route cũ của hộp thư (đánh dấu `deprecated` trong OpenAPI: `GET /leads`, `POST /leads/search`, `GET /leads/:id`, `/leads/:id/conversation`, `GET /users/me/messages` và `…/homes`) ở lần deploy sau.
- [ ] Fair Housing: luật sư xem lại việc cho agent thấy ảnh khách sau lần trả lời đầu.
- [ ] Xoá cột `ListingPhoto.light` và trường `light` trong API ở lần deploy sau khi trang chủ mới đã chạy.
- [ ] Nhờ người bản ngữ đọc lại 5 bản dịch mới, nhất là câu đồng ý gọi điện (TCPA), tiền vay và pháp lý, trước khi ra mắt (cần khách).
- [ ] Hỗ trợ hệ thống tạo công ty mới và mời quản lý đầu tiên, làm khi có công ty thứ hai dùng web.
- [x] Trang dưới `/account` không còn chớp khung chờ khi mở; link chia sẻ luôn có ảnh (#40).
- [x] Bản đồ: tìm khi kéo (`/listings/map` theo bbox) (#20).
- [x] View Transitions: nối chuyển cảnh ảnh card → chi tiết (#20).
- [x] Trang riêng của agent, thẻ agent ở trang nhà, lịch mở cửa và lọc theo cuối tuần (#69).
- [x] So sánh 2 đến 4 nhà đã lưu, ghi chú riêng tự lưu (#70). Bật ở production bằng cờ `compareHomes`, xem `docs/08-deploy.md`.
- [x] Lọc theo diện tích, năm xây, HOA, từ khoá; không có nhà thì gợi ý bỏ điều kiện nào (#68).
- [x] Tìm kiếm đã lưu, số nhà mới hiện trên web (#26).
- [x] Email báo nhà mới cho tìm kiếm đã lưu, có link huỷ nhận (#48).
- [ ] Đặt `MAIL_POSTAL_ADDRESS` là địa chỉ thật của công ty để bật email báo nhà mới (cần khách).
- [x] Trang khu vực lấy tên thành phố thật từ API, đúng với St. Louis, McAllen (#20).
- [x] Nhà tương tự ở trang chi tiết (#20).
- [x] Khu vực theo ZIP (#24).
