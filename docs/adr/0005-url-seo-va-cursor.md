# URL SEO và phân trang cursor

Trạng thái: chấp nhận.

## Bối cảnh

Một nhà phải có đúng một URL; danh sách đổi liên tục nên offset sẽ lệch và chậm.

## Quyết định

URL `/homes/<state>/<city>/<slug>/<id>`, sai slug thì 308 về URL chuẩn. Phân trang keyset theo `(listedAt, id)`, `limit` tối đa 50.

## Bổ sung 22/12/2026: sitemap chia lô

`/sitemap.xml` là mục lục, trỏ tới `/sitemaps/pages.xml` (trang chung, thành phố, ZIP) và `/sitemaps/homes-<n>.xml` (5.000 nhà mỗi file). Không dùng `generateSitemaps` của Next: hàm đó gọi API lúc build và không tạo mục lục. Chỉ đưa vào trang được lập chỉ mục: nhà đang bán hoặc đang chờ, khu vực có từ 3 nhà.
