# Routing: App Router, ISR và đường dẫn tập trung

Trạng thái: chấp nhận.

## Bối cảnh

Trang chi tiết nhà và trang khu vực render động dù quy tắc yêu cầu tĩnh hoặc ISR. Đường dẫn viết rải rác ở khoảng 20 chỗ. Đã thử các tính năng mới của Next.js 16.4 trên chính repo này (22/12/2026).

## Quyết định

- Giữ App Router của Next.js. Trang công khai cần SEO và HTML dựng ở server, đổi router khác không có lợi.
- **ISR:** hai trang trên có `generateStaticParams` trả mảng rỗng. Build không cần API; lượt xem đầu dựng trang, các lượt sau lấy từ cache theo `revalidate`.
- **`lib/routes.ts`** là nơi duy nhất khai báo đường dẫn. ESLint chặn chuỗi đường dẫn truyền thẳng vào `localePath`, `useLocalePath`, `alternatesFor`, `absoluteUrl`.
- **`PageProps`, `LayoutProps`** do Next sinh từ thư mục route thay cho kiểu `params` viết tay: đổi tên thư mục mà quên sửa code thì typecheck báo lỗi.
- **`AppLink`** thay `next/link` để mọi link có báo hiệu đang chuyển trang (`useLinkStatus`).

## Đã thử và không dùng

- **`typedRoutes`:** route `[locale]/[...rest]` khớp mọi đường dẫn nên link sai vẫn qua, còn link đúng `/` lại bị báo lỗi vì tiền tố ngôn ngữ được `proxy.ts` thêm.
- **Cache Components (`use cache`):** build bắt mỗi route động có ít nhất một trang mẫu, tức API phải chạy lúc build. Next báo tính năng này sẽ bật mặc định ở bản lớn kế tiếp, nên xét lại khi nâng cấp.

## Hệ quả

Dữ liệu trang chi tiết có thể cũ tối đa 5 phút, cho tới khi có webhook `revalidateTag`.
