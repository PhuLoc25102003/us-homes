import { areaPath } from '@homes/shared';

export interface AreaPhoto {
  src: string;
  /** Giấy phép CC BY bắt buộc ghi tên tác giả và nguồn. */
  credit?: { author: string; url: string };
}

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
};

export function areaPhoto(area: {
  state: string;
  city: string;
  photoUrl: string | null;
}): AreaPhoto | null {
  const chosen = PHOTOS[areaPath(area.state, area.city)];
  return chosen ?? (area.photoUrl ? { src: area.photoUrl } : null);
}
