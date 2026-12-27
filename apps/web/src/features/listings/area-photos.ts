import { areaPath } from '@homes/shared';

export interface AreaPhoto {
  src: string;
  /** Chỗ đáng xem nhất theo bề ngang, 0 là mép trái, 1 là mép phải. Khung hẹp cắt quanh chỗ này. Không ghi thì là giữa ảnh. */
  at?: number;
  /**
   * Để tên thành phố nằm sau các toà nhà ở trang chủ. `mask`: tấm che chừa phần trời, cùng khung hình với `src`.
   * `line`: chân chữ cách mép trên tấm ảnh bao nhiêu phần trăm, sao cho nhà che một phần chữ mà vẫn đọc được.
   */
  skyline?: { mask: string; line: number };
  /** Giấy phép CC BY bắt buộc ghi tên tác giả và nguồn. */
  credit?: { author: string; url: string };
}

const unsplash = (id: string) =>
  `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=2000&q=75`;

const skyline = (name: string, line: number) => ({ mask: `/images/skylines/${name}.webp`, line });

/**
 * Ảnh thành phố chọn riêng, theo đường dẫn khu vực. Thành phố chưa có ở đây dùng ảnh của nhà mới
 * nhất. Đang là ảnh mẫu (nguồn: docs/design/assets/CREDITS.md), thay bằng ảnh của khách.
 */
const PHOTOS: Record<string, AreaPhoto> = {
  '/ca/san-jose': {
    src: unsplash('1605435010177-8e96475610a4'),
    at: 0.62,
    skyline: skyline('san-jose', 55),
  },
  '/tx/austin': {
    src: unsplash('1760386129099-33a45c911394'),
    at: 0.32,
    skyline: skyline('austin', 46),
  },
  '/wa/seattle': {
    src: unsplash('1502175353174-a7a70e73b362'),
    at: 0.28,
    skyline: skyline('seattle', 53),
  },
  '/fl/miami': {
    src: unsplash('1695776333029-d47e3f0f4e63'),
    at: 0.6,
    skyline: skyline('miami', 62),
  },
  '/ca/san-francisco': { src: unsplash('1501594907352-04cda38ebc29') },
  '/ca/los-angeles': { src: unsplash('1580655653885-65763b2597d0') },
  '/tx/dallas': { src: unsplash('1545194445-dddb8f4487c6'), skyline: skyline('dallas', 42) },
  '/il/chicago': { src: unsplash('1477959858617-67f85cf4f1df') },
  '/co/denver': { src: unsplash('1546156929-a4c0ac411f47'), skyline: skyline('denver', 62) },
  '/ma/boston': { src: unsplash('1501979376754-2ff867a4f659') },
  '/nv/las-vegas': { src: unsplash('1605833556294-ea5c7a74f57d') },
  '/tn/nashville': { src: unsplash('1556033681-83abea291a96') },
  '/ga/atlanta': { src: unsplash('1575917649705-5b59aaa12e6b') },
  '/or/portland': { src: unsplash('1541457523724-95f54f7740cc') },
};

export function areaPhoto(area: {
  state: string;
  city: string;
  photoUrl: string | null;
}): AreaPhoto | null {
  const chosen = PHOTOS[areaPath(area.state, area.city)];
  return chosen ?? (area.photoUrl ? { src: area.photoUrl } : null);
}

const CENTER = 0.5;

/** Khung hẹp hơn ảnh thì cắt quanh chỗ đáng xem nhất; khung dẹt hơn thì giữ phần trời, chỗ của tiêu đề. */
export const photoPosition = ({ at = CENTER }: AreaPhoto) => ({
  objectPosition: `${at * 100}% 15%`,
});
