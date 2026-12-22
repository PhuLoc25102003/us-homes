# URL SEO và phân trang cursor

Trạng thái: chấp nhận.

## Bối cảnh

Một nhà phải có đúng một URL; danh sách đổi liên tục nên offset sẽ lệch và chậm.

## Quyết định

URL `/homes/<state>/<city>/<slug>/<id>`, sai slug thì 308 về URL chuẩn. Phân trang keyset theo `(listedAt, id)`, `limit` tối đa 50.
