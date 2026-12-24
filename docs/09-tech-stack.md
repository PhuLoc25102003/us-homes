# Thư viện được dùng

Mỗi nhu cầu có đúng một thư viện. Tra bảng này trước khi viết code hạ tầng hoặc thêm dependency.

## Quy tắc

1. Nhu cầu có trong bảng thì dùng đúng thư viện đó, không tự viết và không thêm thư viện thứ hai cùng việc.
2. Nhu cầu chưa có trong bảng thì đề xuất cho người dùng, được đồng ý mới cài và thêm một dòng vào bảng. Khi chạy `ship-task` thì tự chọn theo tiêu chí ở mục 3, thêm dòng vào bảng và ghi vào mục "Quyết định" của PR. Quyết định ảnh hưởng kiến trúc thì thêm ADR.
3. Tiêu chí chọn: còn được bảo trì, có kiểu TypeScript, giấy phép MIT, ISC hoặc Apache-2.0, chạy với React 19 và NestJS 11, chỉ tải phần cần dùng.
4. Tự viết nghiệp vụ riêng của dự án (mortgage, slug, JSON-LD, phân quyền theo `brokerageId`) và hàm nhỏ mà nền tảng đã hỗ trợ sẵn, như `Intl`.
5. `fastify` ở `apps/api` giữ đúng bản mà `@nestjs/platform-fastify` ghim. Lệch nhau thì npm cài hai bản, kiểu của `@fastify/cookie` không còn nhận ra. Dependabot đã bỏ qua gói này.
6. Thư viện không tự chống render thừa. Quy tắc đặt state nằm trong skill `ui-component`.

Trạng thái: **Đang dùng**; **Đã cài** (có trong `package.json`, code chưa dùng); **Đã chọn** (cài khi làm tới); **Chờ chốt** (hỏi người dùng trước).

## Web

| Nhu cầu                    | Thư viện                                      | Trạng thái                                                                                                   |
| -------------------------- | --------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| Dữ liệu server, cache      | TanStack Query                                | Đang dùng                                                                                                    |
| Gọi API có kiểu            | openapi-fetch, openapi-typescript             | Đang dùng                                                                                                    |
| Trạng thái trên URL        | nuqs                                          | Đang dùng                                                                                                    |
| Form                       | React Hook Form, Zod                          | Đang dùng                                                                                                    |
| Đa ngôn ngữ                | i18next, react-i18next                        | Đang dùng                                                                                                    |
| Style, biến thể            | Tailwind CSS 4, cva, tailwind-merge           | Đang dùng                                                                                                    |
| Icon                       | lucide-react                                  | Đang dùng                                                                                                    |
| Cờ nước                    | country-flag-icons                            | Đang dùng trong `locale-switcher.tsx`. Không dùng emoji cờ: Windows chỉ hiện hai chữ cái                     |
| Field, textarea            | Mã nguồn theo shadcn/ui trong `components/ui` | Đang dùng                                                                                                    |
| Dialog, menu, tooltip      | shadcn/ui trên Radix                          | Đang dùng alert-dialog, dialog, popover, select, slider, tooltip; loại khác khi cần                          |
| Ô gõ có gợi ý              | cmdk (Command của shadcn/ui)                  | Đang dùng                                                                                                    |
| Mã QR                      | qrcode.react                                  | Đang dùng, vẽ SVG trong trình duyệt nên khoá bí mật không ra ngoài                                           |
| Lịch tháng                 | react-day-picker                              | Đang dùng ở `features/calendar`. Không dùng FullCalendar: lưới theo giờ nặng và thừa cho vài việc mỗi ngày   |
| WebSocket, tự nối lại      | partysocket (MIT)                             | Đang dùng ở `lib/api/live.ts`, tải bằng `import()` khi đã đăng nhập                                          |
| Thêm vào lịch              | calendar-link                                 | Đang dùng ở link xem nhà: tạo file .ics và link Google Calendar                                              |
| Chuyển động                | CSS và `ViewTransition` của React             | Đang dùng, không thêm thư viện                                                                               |
| Sáng, tối                  | CSS `light-dark()` và `lib/theme.ts`          | Không dùng next-themes: script của nó cần nonce, trang công khai sẽ mất bản tĩnh                             |
| Trì hoãn ô nhập (debounce) | use-debounce                                  | Đang dùng trong `debounced-input.tsx`                                                                        |
| Toast                      | sonner                                        | Đang dùng                                                                                                    |
| Chống bot ở form           | @marsidev/react-turnstile                     | Đang dùng qua `components/common/bot-check.tsx`                                                              |
| Bản đồ                     | react-map-gl (`/maplibre`), MapLibre          | Đang dùng                                                                                                    |
| Biểu đồ                    | Recharts                                      | Đang dùng, tải bằng `next/dynamic`: `weekly-bars.tsx`, `price-line.tsx`. Màu lấy từ `--chart-1`, `--chart-2` |
| Gom cụm marker             | `cluster` của GeoJSON source MapLibre         | Đang dùng                                                                                                    |
| Danh sách rất dài          | TanStack Virtual                              | Đã chọn, chỉ dùng khi đo thấy chậm                                                                           |
| State client dùng chung    | Không có                                      | Dùng URL hoặc TanStack Query; cần store thì hỏi                                                              |

## API

| Nhu cầu                              | Thư viện                                                   | Trạng thái                                                                                                                                                                          |
| ------------------------------------ | ---------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Framework                            | NestJS 11, Fastify                                         | Đang dùng                                                                                                                                                                           |
| Database                             | Prisma 7, PostGIS                                          | Đang dùng                                                                                                                                                                           |
| Validate                             | Zod với `ZodValidationPipe`                                | Đang dùng                                                                                                                                                                           |
| Rate limit                           | @nestjs/throttler                                          | Đang dùng                                                                                                                                                                           |
| Băm mật khẩu                         | argon2                                                     | Đang dùng                                                                                                                                                                           |
| Tên trình duyệt từ `userAgent`       | `bowser` (MIT)                                             | Đang dùng, ở danh sách thiết bị đang đăng nhập. Tự viết biểu thức thì luôn thiếu trình duyệt mới                                                                                    |
| File Excel                           | `write-excel-file` (API), `read-excel-file` (web) (MIT)    | Đang dùng: file tải về và file nhà đưa lên. Người dùng nhận `.xlsx` vì Excel ở nước dùng dấu chấm phẩy dồn CSV vào một cột. File mẫu là `apps/web/public/files/homes-template.xlsx` |
| File CSV                             | `csv-stringify`, `csv-parse` 6 (MIT)                       | Đang dùng, ở file khách của quản lý, file nhà tải về và đưa lên. Có sẵn `escape_formulas` chống công thức Excel do khách gõ vào                                                     |
| Phiên, xác minh email, quên mật khẩu | Better Auth                                                | Đang dùng (ADR 0008), chỉ có bản ESM nên nạp bằng `import()`                                                                                                                        |
| Gửi mail                             | nodemailer qua SMTP                                        | Đang dùng. Production: Resend; local, CI: Mailpit                                                                                                                                   |
| WebSocket                            | @nestjs/websockets, @nestjs/platform-ws 11 (MIT)           | Đang dùng ở `infrastructure/live`. Không dùng Socket.IO: chỉ cần một tín hiệu một chiều. Giữ bản 11 cùng NestJS                                                                     |
| Đăng nhập Google, Apple              | openid-client                                              | Đang dùng, chỉ có bản ESM nên nạp bằng `import()`                                                                                                                                   |
| Xác thực hai lớp                     | Better Auth (plugin `two-factor`)                          | Đang dùng                                                                                                                                                                           |
| Passkey                              | `@better-auth/passkey`; web dùng `@simplewebauthn/browser` | Đang dùng                                                                                                                                                                           |
| Log                                  | nestjs-pino, Pino                                          | Đang dùng                                                                                                                                                                           |
| Redis                                | @upstash/redis                                             | Đang dùng                                                                                                                                                                           |
| Tìm toạ độ từ địa chỉ                | US Census Geocoder qua `fetch`                             | Đang dùng, API công khai miễn phí, không cần gói                                                                                                                                    |
| Đọc nhà từ MLS (RESO Web API)        | `fetch` và Zod trong `modules/mls`                         | Đang dùng, chỉ đọc một bảng nên không cần thư viện OData                                                                                                                            |
| Việc chạy định kỳ                    | `@nestjs/schedule` 6                                       | Đang dùng. Bản 12 chỉ có ESM. Chống chạy trùng bằng Postgres                                                                                                                        |
| Nhận và xử lý ảnh                    | `@fastify/multipart`, `sharp`, `p-limit` 3                 | Đang dùng. `p-limit` từ bản 4 chỉ có ESM                                                                                                                                            |
| Kho ảnh                              | `@aws-sdk/client-s3`                                       | Đang dùng với mọi kho S3-compatible; gợi ý Cloudflare R2. Chưa cần Cloudinary hay imgix vì `next/image` đã đổi cỡ và định dạng                                                      |
| Đổi giờ địa phương theo múi giờ      | `@date-fns/tz`                                             | Đang dùng cho lịch mở cửa; web hiện giờ bằng `Intl`, không cần gói                                                                                                                  |
| Hàng đợi                             | BullMQ                                                     | Chờ chốt, nhập MLS chưa cần (`@nestjs/schedule` và khoá Postgres đủ dùng; xem lại khi một lượt quá 10 phút hoặc có nhiều nguồn): cần Redis qua TCP, hiện chỉ dùng Upstash REST      |

## Chất lượng và vận hành

| Nhu cầu             | Thư viện                                 | Trạng thái |
| ------------------- | ---------------------------------------- | ---------- |
| Unit, integration   | Vitest, Testing Library, supertest       | Đang dùng  |
| E2E, accessibility  | Playwright, axe                          | Đang dùng  |
| Giả lập API ở web   | MSW, khai báo trong `src/test/server.ts` | Đang dùng  |
| Ranh giới import    | eslint-plugin-boundaries                 | Đang dùng  |
| Code thừa           | knip                                     | Đang dùng  |
| Sinh khung code     | @turbo/gen                               | Đang dùng  |
| Kiểm tra commit     | commitlint, husky, lint-staged           | Đang dùng  |
| Ngân sách hiệu năng | Lighthouse CI                            | Đã chọn    |
| Theo dõi lỗi        | `@sentry/nextjs`, `@sentry/nestjs` 11    | Đang dùng  |
| Cờ tính năng        | Tự viết (`FEATURE_FLAGS`), không cần gói | Đang dùng  |

## Gói runtime được phép

`npm run lint` so danh sách này với `dependencies` của từng `package.json` (`scripts/check-tech-stack.mjs`). Thêm hoặc gỡ gói thì sửa ở đây cùng commit.

- **apps/web:** `@hookform/resolvers`, `@marsidev/react-turnstile`, `@radix-ui/react-alert-dialog`, `@radix-ui/react-dialog`, `@radix-ui/react-popover`, `@radix-ui/react-select`, `@radix-ui/react-slider`, `@radix-ui/react-slot`, `@radix-ui/react-tooltip`, `@sentry/nextjs`, `@simplewebauthn/browser`, `@t3-oss/env-nextjs`, `@tanstack/react-query`, `calendar-link`, `class-variance-authority`, `clsx`, `cmdk`, `country-flag-icons`, `csv-stringify`, `i18next`, `lucide-react`, `maplibre-gl`, `next`, `nuqs`, `openapi-fetch`, `partysocket`, `qrcode.react`, `react`, `react-day-picker`, `react-dom`, `react-hook-form`, `react-i18next`, `react-map-gl`, `read-excel-file`, `recharts`, `server-only`, `sonner`, `tailwind-merge`, `use-debounce`, `zod`
- **apps/api:** `@aws-sdk/client-s3`, `@better-auth/passkey`, `@date-fns/tz`, `@fastify/compress`, `@fastify/cookie`, `@fastify/helmet`, `@fastify/multipart`, `@fastify/static`, `@nestjs/common`, `@nestjs/config`, `@nestjs/core`, `@nestjs/jwt`, `@nestjs/platform-fastify`, `@nestjs/platform-ws`, `@nestjs/schedule`, `@nestjs/swagger`, `@nestjs/throttler`, `@nestjs/websockets`, `@prisma/adapter-pg`, `@prisma/client`, `@sentry/nestjs`, `@upstash/redis`, `argon2`, `better-auth`, `bowser`, `csv-parse`, `csv-stringify`, `dotenv`, `fastify`, `nestjs-pino`, `nodemailer`, `openid-client`, `p-limit`, `pino`, `pino-http`, `reflect-metadata`, `rxjs`, `sharp`, `write-excel-file`, `ws`, `zod`
- **packages/shared:** `zod`
