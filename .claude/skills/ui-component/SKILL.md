---
name: ui-component
description: Dùng khi tạo hoặc sửa component, trang, form, trạng thái giao diện trong apps/web của us-homes, kể cả chỉnh màu, chữ, khoảng cách, responsive và accessibility.
---

# Tạo hoặc sửa component giao diện

Đọc trước: `docs/05-ui-tokens.md` (nguồn chuẩn của token), `docs/10-design-direction.md` (phong cách, bố cục) và `docs/09-tech-stack.md` (thư viện được dùng).

## Đặt file ở đâu

| Loại                                  | Vị trí                                          |
| ------------------------------------- | ----------------------------------------------- |
| Thành phần cơ bản: nút, input, dialog | `apps/web/src/components/ui/<tên>.tsx`          |
| Dùng ở nhiều tính năng                | `apps/web/src/components/common/<tên>.tsx`      |
| Thuộc một tính năng                   | `apps/web/src/features/<tính-năng>/components/` |
| Route                                 | `apps/web/src/app/[locale]/`, chỉ gọi component |

Tên file kebab-case, tên component PascalCase. Chỉ thêm `'use client'` khi cần state, effect hoặc API trình duyệt.

## Đang có trong repo

| Cần                               | Dùng                                                                                                                                                          |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Nút, liên kết dạng nút            | `Button`: `variant` (primary, secondary, ghost, danger; trên nền tối: highlight, onBrand), `size="lg"` (trang đăng nhập), `size="icon"`, `loading`, `asChild` |
| Trường trong form                 | `Field`, `FieldLabel`, `FieldError` với `Input`, `Textarea`, `Select`                                                                                         |
| Danh sách chọn dài theo dữ liệu   | `Select` với `searchable`: hơn 20 mục thì tự có ô gõ để tìm                                                                                                   |
| Ô lọc gắn với URL                 | `DebouncedInput` trong `components/common/debounced-input.tsx`                                                                                                |
| Đầu và chân danh sách quản lý     | `ListToolbar`, `ChipFilter`, `Pagination` trong `components/common`                                                                                           |
| Hàng nút vuốt ngang được          | `ScrollRow` trong `components/common/scroll-row.tsx`, đã có sẵn trong `ChipFilter` và `TabNav`                                                                |
| Hai tới bốn nút ngang vai         | `ActionRow` trong `components/common/action-row.tsx`: một hàng đều nhau, không rớt dòng                                                                       |
| Hỏi trước khi rời form dở         | `LeaveGuard` trong `components/common/leave-guard.tsx`                                                                                                        |
| Tóm tắt vài dòng của danh sách    | `ListPanel`, `PanelRow` trong `components/common/list-panel.tsx`                                                                                              |
| Hộp thư: danh sách và tin đang mở | `MessageSplit` với `MessageRow`, `LastWords`, `TeamSection`, `ChatTurns` trong `components/common`                                                            |
| Bảng chọn mở từ nút               | `Popover`, `PopoverTrigger`, `PopoverContent`                                                                                                                 |
| Nút chọn ảnh từ máy               | `PhotoPicker`; gửi bằng `photoRequest()`, lỗi bằng `photoErrorKey()`                                                                                          |
| Mời khách đăng nhập               | `useAuthPrompt().setPrompt({ mode, reason })` trong `components/common/auth-prompt.tsx`                                                                       |
| Hộp thoại nhỏ giữa màn hình       | `Dialog`, `DialogContent`, xem `auth-dialog.tsx`                                                                                                              |
| Hộp thoại phủ kín màn hình        | `Dialog`, `FullScreenDialogContent`, xem `photo-viewer.tsx`                                                                                                   |
| Công cụ trong ô viết tin          | `ComposerTool` (chỉ biểu tượng) làm con của `MessageComposer`, xem `reply-draft.tsx`                                                                          |
| Trạng thái, ghi chú của một tin   | `FollowUp` với `useFollowUp`                                                                                                                                  |
| Thanh kéo một hay hai đầu         | `Slider`                                                                                                                                                      |
| Ô gõ có gợi ý                     | `Command`, `CommandList`, `CommandItem`; ô nơi chốn: `PlaceSearch`, `HomePlaceField` trong `features/listings/components`                                     |
| Chống bot ở form công khai        | `useBotCheck` trong `components/common/bot-check.tsx`                                                                                                         |
| Thông báo thoáng qua              | `toast()` của sonner, `Toaster` đã đặt trong `Providers`                                                                                                      |
| Giữ chỗ khi tải                   | `LoadingState` bọc `Skeleton`; danh sách nhà dùng `ListingGridSkeleton`                                                                                       |
| Không có dữ liệu, lỗi             | `EmptyState`, `ErrorState` trong `components/common/state-views.tsx`                                                                                          |
| Gộp class                         | `cn()` trong `lib/utils.ts`                                                                                                                                   |
| Tiền, số                          | `formatUsd()`, `formatNumber()` trong `lib/utils.ts`                                                                                                          |
| Link nội bộ                       | `AppLink` với `toPath(routes.x)`: `useLocalePath()`, đường dẫn khai báo ở `lib/routes.ts`                                                                     |
| Icon                              | `lucide-react`                                                                                                                                                |

## Cần thành phần chưa có

Theo thứ tự:

1. Tìm trong `components/ui` và `components/common`.
2. Lấy từ shadcn/ui: đọc mã nguồn component đó, đặt vào `components/ui/<tên>.tsx`, đổi toàn bộ class sang token của dự án. Giữ nguyên phần Radix vì nó lo bàn phím, focus và ARIA. Repo chưa có `components.json`, nên chưa chạy lệnh `shadcn add`; không để công cụ này sửa `globals.css`.
3. Tra `docs/09-tech-stack.md` cho nhu cầu lớn hơn: bản đồ, toast, danh sách dài.
4. Không có ở cả ba nơi thì hỏi người dùng trước khi tự viết.

Dialog, select tuỳ biến, combobox, menu, tooltip, date picker, carousel không tự viết từ đầu.

## Tránh render thừa

- React Compiler đã bật: không viết `useMemo`, `useCallback`, `memo`.
- Đặt state ở component nhỏ nhất cần nó. Giá trị tính được từ props hoặc query thì tính khi render, không lưu vào state và không đồng bộ bằng `useEffect`.
- Component lặp trong danh sách chỉ lấy phần cần từ query bằng `select`, ví dụ `select: (homes) => homes.some((home) => home.id === id)`.
- Ô nhập chữ gắn với URL hoặc API: giữ chữ đang gõ ở state của riêng ô đó, chỉ ghi lên URL sau 300 ms ngừng gõ. Dùng `DebouncedInput`. Tuỳ chọn `limitUrlUpdates` của `nuqs` không đủ, vì nó chỉ trì hoãn URL còn state vẫn đổi theo từng phím.
- Thư viện nặng như bản đồ tải bằng `next/dynamic`, xem `listing-map.tsx`.

## Loading

| Lúc chờ                      | Dùng                                                  |
| ---------------------------- | ----------------------------------------------------- |
| Tải dữ liệu lần đầu          | Skeleton đúng hình nội dung, bọc trong `LoadingState` |
| Đổi bộ lọc, đã có dữ liệu cũ | Giữ dữ liệu cũ, làm mờ và đặt `aria-busy`             |
| Bấm nút gửi, lưu             | `loading` của `Button`                                |
| Chuyển trang                 | Có sẵn trong `AppLink`                                |

Không đặt `loading.tsx` ở route có trang con gọi `notFound()`: trang không tồn tại sẽ trả 200. Dùng `Suspense` trong trang.

## Quy tắc thiết kế

- Màu, cỡ chữ, bo góc, bóng: chỉ class sinh từ token trong `docs/05-ui-tokens.md`. Không có token phù hợp thì đề xuất thêm, không tự viết giá trị.
- Chữ hiển thị đi qua `t('...')`, thêm key vào cả 8 ngôn ngữ. Client dùng `useTranslation()`, Server Component dùng `await getT(locale)`. Nhóm key chỉ dùng ở khu tài khoản thì thêm vào `PRIVATE_GROUPS` trong `lib/i18n/config.ts`.
- Nút nói rõ việc sẽ xảy ra: "Save home", không dùng "OK" hay "Submit". Một hành động giữ một tên.
- Lỗi nói sai gì và cách sửa. Trang trống mời một hành động.

## Mẫu

Danh sách đủ bốn trạng thái, rút gọn từ `features/listings/components/saved-homes.tsx`:

```tsx
export function SavedHomes() {
  const { t } = useTranslation();
  const saved = useSavedHomes();

  if (saved.isPending) {
    return (
      <LoadingState label={t('states.loading')}>
        <Skeleton className="h-72" />
      </LoadingState>
    );
  }
  if (saved.isError) {
    return (
      <ErrorState
        title={t('errors.title')}
        description={t('errors.hint')}
        onRetry={() => void saved.refetch()}
      />
    );
  }
  if (saved.data.length === 0) {
    return <EmptyState title={t('saved.emptyTitle')} description={t('saved.emptyHint')} />;
  }
  return (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {saved.data.map((home) => (
        <li key={home.id}>
          <ListingCard listing={home} />
        </li>
      ))}
    </ul>
  );
}
```

Form dùng React Hook Form với `zodResolver` và schema từ `@homes/shared`: xem `features/listings/components/contact-agent-form.tsx`.

## Checklist cuối

- [ ] Không có hex, class màu mặc định, cỡ chữ mặc định, `style={{ color }}`
- [ ] Không có chữ cứng, đủ key ở cả 8 ngôn ngữ
- [ ] Có loading, empty, error, success nếu component hiển thị dữ liệu
- [ ] Danh sách vẫn dùng được khi có vài trăm dòng (`docs/10-design-direction.md`, mục "Dữ liệu nhiều thì sao")
- [ ] Đúng ở light và dark (sáng là mặc định, bấm nút trên header để sang tối)
- [ ] Dùng được bằng bàn phím, vòng focus thấy rõ, thứ tự tab hợp lý
- [ ] Vùng bấm tối thiểu 44 × 44 px
- [ ] Không tràn ngang ở 360 px, kể cả tiếng Tagalog dài hơn và tiếng Ả Rập đọc từ phải sang trái (`ms`, `pe`, `start`, `text-end`, không dùng `ml`, `right`)
- [ ] Với `prefers-reduced-motion`, chuyển động về 0 và chức năng vẫn đủ
- [ ] Input có `label`, lỗi nối bằng `aria-describedby`, nút chỉ có icon có `aria-label`
- [ ] Trạng thái có icon hoặc chữ, không chỉ dựa vào màu
- [ ] Đã xem trên trình duyệt thật
