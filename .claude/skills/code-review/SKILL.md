---
name: code-review
description: Dùng để tự review thay đổi của us-homes trước khi commit hoặc mở PR, theo Definition of Done và checklist bảo mật, rồi báo cáo danh sách đạt và chưa đạt.
---

# Tự review trước khi commit

Skill này chỉ kiểm tra và báo cáo. Không tự sửa code hay commit, trừ khi người dùng yêu cầu.

## Các bước

1. Xem phạm vi: `git status --short`, `git diff`, `git diff --cached`, và đọc cả file mới chưa được track.
2. Đọc toàn bộ file đã đổi khi diff không đủ ngữ cảnh.
3. Đối chiếu `docs/06-conventions.md` (Definition of Done) và `docs/04-security.md` (checklist bảo mật). Mục không liên quan ghi "Không áp dụng".
4. Chạy `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`. Không có test thì ghi rõ là chưa có, không tính là đạt.
5. Quét nhanh:

```bash
git diff HEAD -- '*.tsx' | grep -nE '^\+.*(#[0-9a-fA-F]{3,8}\b|(bg|text|border)-(white|black|[a-z]+-[0-9]{2,3})\b|text-(xs|sm|base|lg|[2-9]?xl)\b)'
git diff HEAD -- '*.ts' '*.tsx' | grep -nE '^\+.*(: any\b|as any\b|@ts-ignore|dangerouslySetInnerHTML)'
git diff --cached --name-only | grep -E '(^|/)\.env$|src/generated'
```

Kết quả quét chỉ là gợi ý, phải đọc lại ngữ cảnh trước khi kết luận.

## Tiêu chí

**Kiến trúc**

- Controller → Service → Repository. Prisma chỉ xuất hiện trong repository và `infrastructure/prisma`.
- Schema và type dùng chung nằm ở `@homes/shared`. `packages/*` không import `apps/*`.
- Component không gọi `fetch` hay tự viết `queryKey`, `app/` không chứa nghiệp vụ.
- Không tự viết thứ đã có thư viện trong `docs/09-tech-stack.md`, không thêm dependency ngoài bảng đó.
- Đổi endpoint thì `apps/web/src/lib/api/schema.d.ts` đã sinh lại bằng `npm run api:contract`.

**Bảo mật**

- Route mới cần đăng nhập, trừ chỗ có lý do rõ ràng để dùng `@Public()`.
- Có kiểm tra vai trò và sở hữu bằng guard. Query không tin `id` một mình.
- Input được validate và giới hạn độ dài. Không nhận `role`, `agentId`, `brokerageId` từ client.
- Có test "người dùng B không đọc được dữ liệu của A" cho mọi dữ liệu có chủ.
- Không lộ secret, token, mật khẩu trong code, log hoặc response. Log không chứa email, SĐT, nội dung lead.
- Hành động nhạy cảm ghi `AuditLog`.

**Giao diện**

- Chỉ dùng token trong `docs/05-ui-tokens.md`. Không có chữ cứng trong JSX, đủ key ở cả 7 ngôn ngữ.
- Đủ loading, empty, error, success. Đúng ở light, dark và 360 px.
- Dùng được bằng bàn phím, focus rõ, vùng bấm tối thiểu 44 px.

**Chất lượng**

- Không `any`. Có test cho 401, 403, trường hợp thành công và logic thuần.
- Không render thừa: theo mục "Tránh render thừa" của skill `ui-component`.
- Migration an toàn. `docs/` đã cập nhật. Commit theo Conventional Commits.

## Mẫu báo cáo

```markdown
## Kết quả: Chưa đạt (2 việc phải sửa)

### Chưa đạt

- `apps/api/src/modules/listings/listings.controller.ts:85`: `PATCH /listings/:id` thiếu `@CheckOwnership('listing')`, agent khác có thể sửa listing.
- `apps/web/src/features/listings/components/saved-homes.tsx:20`: thiếu trạng thái error, người dùng thấy trang trống khi API lỗi.

### Đạt

- Kiến trúc Controller → Service → Repository
- Validate bằng schema từ `@homes/shared`

### Không áp dụng

- Migration: không đổi schema

### Lệnh đã chạy

- `npm run lint`: qua
- `npm test`: 12 test qua
```

Mỗi mục "Chưa đạt" phải có vị trí, vấn đề và hậu quả. Xếp lỗi nghiêm trọng lên đầu. Không ghi "Đạt" cho thứ chưa kiểm tra.
