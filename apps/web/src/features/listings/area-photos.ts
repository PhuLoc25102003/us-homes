import { areaPath } from '@homes/shared';

export interface AreaPhoto {
  src: string;
  /** Giấy phép CC BY bắt buộc ghi tên tác giả và nguồn. */
  credit?: { author: string; url: string };
}

const unsplash = (id: string) =>
  `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=1200&q=70`;

/**
 * Ảnh thành phố chọn riêng, theo đường dẫn khu vực. Thành phố chưa có ở đây dùng ảnh của nhà mới
 * nhất. Đang là ảnh mẫu (nguồn: docs/design/assets/CREDITS.md), thay bằng ảnh của khách.
 */
const PHOTOS: Record<string, AreaPhoto> = {
  '/wa/seattle': { src: '/images/areas/seattle.jpg' },
  '/tx/austin': { src: '/images/areas/austin.jpg' },
  '/ca/san-jose': {
    src: '/images/areas/san-jose.jpg',
    credit: {
      author: 'Allie Caulfield',
      url: 'https://commons.wikimedia.org/wiki/File:Valencia_Hotel,_Santana_Row,_SJ_03.jpg',
    },
  },
  '/fl/miami': {
    src: '/images/areas/miami.jpg',
    credit: {
      author: 'M McBey',
      url: 'https://commons.wikimedia.org/wiki/File:South_Beach,_Miami22.jpg',
    },
  },
  '/ca/san-francisco': { src: unsplash('1501594907352-04cda38ebc29') },
  '/ca/los-angeles': { src: unsplash('1580655653885-65763b2597d0') },
  '/tx/dallas': { src: unsplash('1545194445-dddb8f4487c6') },
  '/il/chicago': { src: unsplash('1477959858617-67f85cf4f1df') },
  '/co/denver': { src: unsplash('1546156929-a4c0ac411f47') },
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
