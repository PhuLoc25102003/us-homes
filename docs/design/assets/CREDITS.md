# Nguồn ảnh mẫu

Chỉ dùng cho bản mẫu. Thay bằng ảnh thật của khách trước khi lên production.

| File                            | Tác giả          | Giấy phép        | Nguồn                                                                                                 |
| ------------------------------- | ---------------- | ---------------- | ----------------------------------------------------------------------------------------------------- |
| house-night.jpg, house-noon.jpg | Unsplash         | Unsplash License | photo-1600585154340-be6161a56a0c, photo-1600607688969-a5bfcd646154 (ảnh trưa đã nắn cho khớp ảnh đêm) |
| area-seattle.jpg                | CommunistSquared | CC0              | https://commons.wikimedia.org/wiki/File:Seattle_Kerry_Park_Skyline.jpg (đã cắt)                       |
| area-austin.jpg                 | Rish0203         | CC0              | https://commons.wikimedia.org/wiki/File:Lady_Bird_Lake_in_Austin,_Texas.jpg (đã cắt)                  |
| area-miami.jpg                  | M McBey          | CC BY 2.0        | https://commons.wikimedia.org/wiki/File:South_Beach,_Miami22.jpg (đã cắt)                             |
| area-san-jose.jpg               | Allie Caulfield  | CC BY 2.0        | https://commons.wikimedia.org/wiki/File:Valencia_Hotel,_Santana_Row,_SJ_03.jpg (đã cắt)               |

Ảnh tải thẳng từ Unsplash (Unsplash License): đầu trang chủ `photo-1618221195710-dd6b41faaea6` (`home-hero.tsx`), phần bán nhà `photo-1600210492486-724fe5c67fb0` (`sell-panel.tsx`).

Chân trang (`site-footer.tsx`) dùng `photo-1600585154340-be6161a56a0c` (Unsplash License), đã chỉnh màu sang chạng vạng, chép về `apps/web/public/images/demo/house-dusk.jpg`.

Từ ngày 27/12/2026 bốn thành phố đầu trong `area-photos.ts` (San Jose, Austin, Seattle, Miami) cũng dùng ảnh rộng lấy thẳng từ Unsplash, vì ảnh mở ra phủ hết bề ngang trang; bốn ảnh cũ `apps/web/public/images/areas/` không còn dùng.

`apps/web/public/images/skylines/*.webp` là lớp che (chỉ có kênh trong suốt) tự làm từ chính các ảnh thành phố ở trên: phần trời bị khoét đi để tên thành phố nằm sau các toà nhà (`area-skyline.tsx`).

Ảnh của các thành phố khác trong `area-photos.ts` và ảnh nhà của `prisma:seed:more` lấy thẳng từ Unsplash (giấy phép Unsplash, không bắt buộc ghi tên); mã ảnh nằm ngay trong code.
