# Cơ sở dữ liệu

PostgreSQL 17 + PostGIS (`postgis/postgis:17-3.5`). Prisma 7 với driver adapter `pg`.

## Phân loại dữ liệu

| Loại      | Bảng                                                                                                                                                                                                                                                                                                                              | Quy tắc                                                             |
| --------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| Công khai | `Listing`, `ListingPhoto`, `OpenHouse`, `Brokerage`, `AgentProfile`, `ListingViewDay`                                                                                                                                                                                                                                             | Cache được, trả qua endpoint `@Public()`.                           |
| Cá nhân   | `User`, `Lead`, `ClientThread`, `ThreadRead`, `LeadReply`, `CalendarNote`, `SavedReply`, `HomeSet`, `HomeSetItem`, `SellerRequest`, `SellerReply`, `SellerRequestRead`, `StaffInvite`, `SavedHome`, `SavedSearch`, `PriceAlert`, `SearchGroup`, `SearchGroupMember`, `Account`, `Session`, `Verification`, `TwoFactor`, `Passkey` | Không log, không trả ngoài chủ sở hữu hoặc brokerage.               |
| Nhạy cảm  | (chưa có)                                                                                                                                                                                                                                                                                                                         | Không lưu SSN, số thẻ, số tài khoản. Dùng bên thứ ba có chứng nhận. |

`AuditLog` chỉ thêm, không xoá. Việc lặp lại liên tục (`MERGED_ACTIONS`: mở hộp thư, mở hồ sơ, thêm và sửa ảnh) làm trong một giờ, cùng người, cùng IP thì cộng vào `meta.times` và `meta.count` của dòng cũ; đó là chỗ sửa duy nhất. Index `[entityId, createdAt]` cho lịch sử của một nhà hoặc một người.

`ListingPhoto.light` (`day`, `night`, có thể trống) từng dùng cho đầu trang chủ cũ. Web không còn đọc hay sửa cột này; xoá ở một lần deploy sau.

`ListingPhoto.storageKey` và `AgentProfile.photoKey` là tên file trong kho ảnh. Trống nghĩa là ảnh nằm ở nơi khác (demo, MLS). Xoá bản ghi không xoá file ngay: việc chạy mỗi ngày dọn file quá 24 giờ mà không bản ghi nào trỏ tới.

`AgentProfile` là phần công khai của một `User`: ảnh, lời giới thiệu, `isPublished` (mặc định tắt). Tên và số giấy phép lấy từ `User`. Email không bao giờ trả ra ngoài.

`Session`, `Account`, `Verification` do Better Auth ghi (ADR 0008), xoá theo `User` trừ `Verification` (tự hết hạn). `Account` là một cách đăng nhập: `credential` (mật khẩu băm argon2), `google` hoặc `apple` qua `accountId` (mã không đổi của họ, không lưu token). `User.emailVerified` chỉ là `true` khi chủ hộp thư đã mở link trong mail, hoặc Google, Apple xác nhận.

`TwoFactor` là xác thực hai lớp của một `User`, xoá theo `User`. Khoá và mã dự phòng mã hoá bằng `AUTH_SECRET`; `User.mfaEnabled` cho biết đã bật hay chưa.

`User.lockedByManager` cho biết ai đã khoá tài khoản: `true` là quản lý công ty, họ mở lại được; `false` cùng `lockedAt` có giá trị là hỗ trợ của trang khoá.

`Passkey` là khoá công khai của từng passkey, xoá theo `User`. Khoá bí mật nằm trong máy của người dùng, không bao giờ tới server.

Không còn dùng, xoá ở lần deploy sau: `RefreshSession`, `OAuthAccount`, `User.passwordHash`, `User.tokenVersion`.

`Lead.senderId` là tài khoản đang đăng nhập lúc gửi form, để họ xem lại tin và lời trả lời dù điền email khác; trống khi khách không đăng nhập.

`Lead.firstRepliedAt` là lúc tin rời trạng thái `new` lần đầu, chỉ ghi một lần. Tin có trước cột này để trống.

`SavedHome.note`, `rating`, `checks` là ghi chú, điểm và danh sách đã xem của riêng người lưu: không trả cho agent hay công ty, mất khi bỏ lưu nhà, có trong bản tải dữ liệu cá nhân.

`SavedSearch` giữ bộ lọc dạng JSON, đọc ra luôn qua `savedSearchFiltersSchema`. `filterKey` là cùng bộ lọc viết theo dạng cố định, unique theo người dùng để không lưu trùng. Nhà mới là nhà đang bán có `listedAt` sau `lastViewedAt`.

`SavedSearch.emailLocale` là ngôn ngữ của email báo nhà mới, trống là không nhận. `emailCheckedAt` là lần cuối xét tìm kiếm đó để gửi, kể cả khi không có nhà mới; nó vừa giữ nhịp một ngày, vừa là khoá để nhiều instance không gửi trùng.

`ListingPriceEvent` là lịch sử giá và trạng thái của một nhà, xoá theo nhà. Dòng đầu là lúc đăng, sau đó mỗi lần đổi một dòng, ghi trong cùng transaction với `Listing`. Mọi chỗ đổi giá phải đi qua `ListingsRepository.update`. `previousPriceUsd` là giá ngay trước đó: giá tại một mốc là `previousPriceUsd` của lần đổi đầu tiên sau mốc ấy, nên chỉ cần đọc một dòng.

`OpenHouse` là một buổi mở cửa của một nhà, xoá theo nhà. `startsAt`, `endsAt` là thời điểm tuyệt đối; `timeZone` (tên IANA) là múi giờ nơi có nhà, dùng để hiện giờ và để tính "cuối tuần này". Buổi đã qua không trả ra ngoài và không xoá.

`ListingReportLink` là link riêng để chủ nhà xem căn nhà được quan tâm ra sao. Mỗi nhà một dòng, chỉ giữ SHA-256 của mã (`tokenHash`); tạo lại là thay mã cũ.

`SearchGroup` là vài người cùng tìm nhà, tối đa 6. Chỉ giữ SHA-256 của mã mời (`inviteHash`), dùng một lần, hết hạn sau 7 ngày. `SearchGroupMember` có khoá chính là `userId`, nên mỗi người chỉ ở một nhóm; xoá theo `User`, người cuối rời đi thì xoá nhóm. Nhà của nhóm đọc thẳng từ `SavedHome`, không chép, và không bao giờ kèm `note`, `rating`, `checks` hay email.

`PriceAlert` là người đã bật email báo giảm giá, không có dòng là không nhận. `checkedAt` giữ nhịp một ngày và là khoá chống gửi trùng, như `emailCheckedAt`.

`SellerRequest` là chủ nhà hỏi giá bán, tách khỏi `Lead` vì lead luôn gắn với một nhà đang đăng. `assignedAgentId` trống là chưa ai nhận, mọi agent của công ty đều đọc được; có rồi thì chỉ người đó và quản lý đọc được. Không xoá được công ty khi còn yêu cầu (`onDelete: Restrict`).

`StaffInvite` là lời mời làm nhân viên, mỗi email một lời mời trong một công ty. Chỉ lưu SHA-256 của mã trong link (`tokenHash`). Nhận lời hoặc huỷ thì xoá dòng, lịch sử nằm ở `AuditLog`.

`Lead` và `SellerRequest` có `status` (`new`, `contacted`, `closed`) và `note`. `note` là ghi chú nội bộ về khách, nên cũng là dữ liệu cá nhân: không log, không trả cho khách. `Lead.tourDate` và `tourPart` là ngày, buổi khách muốn xem nhà, theo giờ nơi có nhà; có cả hai hoặc không có gì.

`SellerRequest.senderId` là tài khoản đã gửi yêu cầu, trống khi gửi lúc chưa đăng nhập; `listingId` là căn nhà công ty đã đăng từ yêu cầu đó, chủ nhà chỉ xem số liệu qua cột này. `SellerReply` là lời qua lại giữa chủ nhà và công ty, cùng dạng với `LeadReply`, xoá theo `SellerRequest`.

`ListingViewDay` là số lần mở trang của một nhà trong một ngày, mỗi nhà mỗi ngày một dòng. Chỉ có con số: không lưu ai xem, IP hay cookie, và không tính nhân viên đang đăng nhập.

`Listing.source` là `manual` (tự nhập), `demo` (dữ liệu mẫu) hoặc tên MLS; cùng `externalId` là khoá để nhập lại không tạo trùng. `sourceUpdatedAt` là lần sửa cuối ở MLS, trống với nhà tự nhập.

Bốn cột `Listing.monthly…Usd` do PostgreSQL tự tính (`GENERATED ALWAYS AS … STORED`), để lọc nhà theo tiền trả mỗi tháng; Prisma chỉ đọc, không ghi. Công thức giống `packages/shared/src/lib/mortgage.ts`. Đổi `DEFAULT_LOAN` hoặc `COST_RATES` thì thêm migration xoá và tạo lại các cột; test ở `listings.integration.test.ts` so hai bên và báo nếu quên.

Thông tin chi tiết của nhà: `stories`, `garageSpaces`, `renovatedYear`, `roofYear` là số, trống nghĩa là tin đăng chưa ghi. `Listing.features` là danh sách mã trong `HOME_FEATURES` (`packages/shared/src/schemas/home-features.ts`); bỏ hay đổi tên một mã thì nhà cũ tự mất mục đó lúc đọc, không hỏng trang. `Listing.rooms` là JSON theo `homeRoomSchema`: loại phòng, tầng (`0` là tầng hầm), hai cạnh tính bằng foot. Chỉ mô tả căn nhà, không thêm mục nào về khu dân cư hay người nên ở đó (luật Fair Housing).

`ListingSync` là tiến độ lấy nhà của một nguồn MLS, mỗi nguồn một dòng. `modifiedSince` là mốc đã nhập tới, lưu sau mỗi trang dữ liệu. `lockedBy`, `lockedUntil` là khoá để chỉ một máy chủ chạy, tự hết hạn sau 10 phút nếu máy đó chết. Muốn đọc lại toàn bộ nguồn thì đặt `modifiedSince` về trống.

`Lead.tourStartsAt` và `tourTimeZone` là giờ xem nhà agent đã chốt; có giờ thì `tourDate`, `tourPart` luôn khớp với nó. `tourReply` (`waiting`, `accepted`, `declined`) và `tourReplyNote` là câu trả lời của khách. `tourTokenHash` là SHA-256 của mã trong link gửi khách, đổi giờ thì mã cũ hết dùng.

`remindOn` của `Lead` và `SellerRequest` là ngày cần gọi lại. `Lead.email` trống được, vì khách nhập tay có thể chỉ có số điện thoại; `contactConsent` khi đó là `false` nên web không mời nhắn tin. `Lead.locale` là ngôn ngữ khách dùng lúc gửi tin, để viết mail đúng tiếng.

`HomeSet` là vài căn nhà nhân viên chọn cho khách của một `Lead`, ai xem được `Lead` thì xem được. Chỉ giữ SHA-256 của mã trong link; link chạy tới `expiresAt` hoặc khi tin đóng. `HomeSetItem.opinion` (`liked`, `passed`, trống) là câu trả lời của khách. `answeredAt` là lần trả lời đầu tiên, để chỉ báo mail cho agent một lần.

`User.notificationsSeenAt` là mốc đã xem chuông thông báo; `Lead.tourRepliedAt` là lần khách trả lời giờ hẹn gần nhất. `NotificationRead` là dấu đã đọc từng thông báo của một người, tự dọn sau 30 ngày. Không có bảng thông báo: module `notifications` đọc từ `ListingPriceEvent`, `OpenHouse`, `Lead`, `HomeSet`, `SellerRequest`.

`ClientThread` là cuộc trò chuyện của một khách với một nhân viên, `Lead.threadId` trỏ về đó. Cùng tài khoản hoặc cùng email thì cùng cuộc; chỉ trùng số điện thoại thì không gộp, vì có thể là người nhà. Chuyển khách cho người khác thì cả cuộc đi theo, nhập vào cuộc đã có của người nhận. Tin chưa có cuộc (tin cũ, hoặc do bản API cũ ghi trong lúc deploy) được xếp dần, mỗi phút một mẻ. Gộp ở một chỗ: `modules/leads/place-lead.repository.ts`.

`ThreadRead` và `SellerRequestRead` ghi nhân viên nào đã mở cuộc nào, theo từng người: quản lý đọc thì agent vẫn thấy chưa đọc. Khách có việc mới (viết, trả lời giờ hẹn, chọn nhà) thì `isCurrent` của mọi người về `false`, còn `readAt` giữ lại để chuông biết việc nào đã xem. Chưa đọc là: có tin `new` hoặc `hasNews`, và người đó không có dòng `isCurrent`. Công ty trả lời hoặc đổi trạng thái thì `hasNews` về `false`, nên không ai còn phải đọc. Đã đọc khác với đã trả lời: trang Overview vẫn đếm theo trạng thái `new`.

`LeadReply.mail` là trạng thái mail của lời nhân viên gửi: `pending`, `sending`, `sent`, `read` (khách đã đọc trên web nên không gửi), `failed`. `User.image` là ảnh từ Google, lấy lại mỗi lần đăng nhập; `User.sharesPhoto` là khách có cho agent xem ảnh hay không.

`LeadReply` là lời trao đổi sau tin đầu, xoá theo `Lead`: mail nhân viên gửi cho khách từ web, hoặc lời khách viết lại trên web (`fromClient`). Người gửi rời đi thì `senderId` trống. Khách trả lời bằng mail thì thư về thẳng hộp thư của người gửi, web không giữ. `CalendarNote` là ghi chú riêng trên lịch, chỉ người viết đọc được, xoá theo `User`. Mọi việc khác trên lịch đọc từ `Lead`, `SellerRequest`, `OpenHouse`, `User`, không có bảng sự kiện.

`User.awayUntil` là ngày nghỉ cuối cùng, tính cả ngày đó; đã qua thì coi như không nghỉ. `User.awayFrom` là ngày nghỉ đầu tiên, trống là nghỉ ngay; chưa tới thì vẫn nhận khách. `User.awayCoverId` là đồng nghiệp trực thay, chỉ có tác dụng khi đang nghỉ, cả hai cùng công ty và người trực đang hoạt động; rời công ty thì bị xoá. `Brokerage.autoAssign` bật tự chia khách mới. `Lead.outcome` và `closedAt` chỉ có khi `status` là `closed`; mở lại thì xoá cả hai.

## PostGIS

Migration đầu tạo `CREATE EXTENSION postgis` và index GiST trên biểu thức `geography(Point)` từ `latitude/longitude`. Truy vấn theo khung bản đồ (`/listings/map`) dùng `$queryRaw` trong `ListingsRepository` vì Prisma không biết kiểu này. Khung có hơn 1.000 nhà thì so thẳng `longitude`, `latitude`: không bao giờ cắt bớt nhà trước khi lọc, vì sẽ mất nhà khớp bộ lọc.

Thử tải ngày 26/12/2026 với 100.000 nhà, 500.000 ảnh, 30.000 tin nhắn trên một máy: từ khoảng 100 lên 290 lượt mỗi giây sau khi thêm các index dưới đây. Lúc đó API dùng hết một nhân CPU, nên bước tiếp theo là chạy thêm bản API chứ không phải thêm index.

- `Listing_description_idx` (GIN, `pg_trgm`): lọc theo từ trong mô tả. Từ dưới 3 ký tự không dùng được index này.
- `[status, priceUsd, id]`: xếp theo giá khi chưa chọn nơi.
- `Listing_active_city_idx`: viết tay trong migration, chỉ gồm nhà đang bán. `activeCities` đếm và lấy căn mới nhất của từng thành phố chỉ bằng index; điều kiện hai bên phải khớp nhau. Prisma có sinh lệnh xoá index này thì bỏ dòng đó.
- `Listing_features_idx` (GIN): lọc nhà có đủ mọi đặc điểm đã chọn (`hasEvery`).
- Ô tìm trong khu quản lý (địa chỉ, tên khách) chưa có index chữ: đã giới hạn theo công ty nên với 20.000 nhà vẫn dưới 0,2 giây.

Thử lại ngày 31/12/2026 với 100.000 nhà, 60.000 tin nhắn, 40.000 cuộc trò chuyện, có hai câu chậm vì cách viết chứ không vì thiếu index:

- Đếm cuộc chưa đọc (`ThreadsRepository.countUnread`) đi từ `Lead` lên `ClientThread`. Đi từ cuộc xuống tin thì quản lý một công ty lớn phải chờ khoảng 0,5 giây, mà mọi nhân viên cùng hỏi lại mỗi khi có tin.
- `_count` trong `select` của một danh sách làm Prisma đếm cả bảng con rồi mới ghép với vài dòng của trang. Bảng con lớn thì lấy trang trước, rồi `groupBy` với `id in (…)` của trang đó: xem `ListingsRepository.interestIn`.

## Quy tắc migration

- Chỉ thêm. Đổi tên hoặc xoá cột chia hai lần deploy.
- Tạo bằng `npm run db:migrate -- --name ten` rồi đọc SQL trước khi commit.
- Index mới trên bảng lớn tạo `CONCURRENTLY` trong migration riêng.
