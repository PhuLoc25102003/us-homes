import { areaPath } from '@homes/shared';

export interface AreaPhoto {
  src: string;
  /** Chỗ đáng xem nhất theo bề ngang, 0 là mép trái, 1 là mép phải. Khung hẹp cắt quanh chỗ này. Không ghi thì là giữa ảnh. */
  at?: number;
  /**
   * Để tên thành phố nằm sau các toà nhà. `mask`: tấm che chừa phần trời, cùng khung hình với `src`. `peak`: nóc nhà cao nhất và `line`: chân
   * chữ nằm ở đâu theo bề cao tấm ảnh (0 tới 1), sao cho nhà che một phần chữ mà vẫn đọc được. `ratio`: rộng chia cao.
   */
  skyline?: { mask: string; peak: number; line: number; ratio: number };
  /** Giấy phép CC BY bắt buộc ghi tên tác giả và nguồn. */
  credit?: { author: string; url: string };
}

const unsplash = (id: string) =>
  `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=2000&q=75`;

const skyline = (name: string, peak: number, line: number, ratio = 1.5) => ({
  mask: `/images/skylines/${name}.webp`,
  peak,
  line,
  ratio,
});

/**
 * Ảnh thành phố chọn riêng, theo đường dẫn khu vực. Thành phố chưa có ở đây dùng ảnh của nhà mới
 * nhất. Đang là ảnh mẫu (nguồn: docs/design/assets/CREDITS.md), thay bằng ảnh của khách.
 */
const PHOTOS: Record<string, AreaPhoto> = {
  '/ca/san-jose': {
    src: unsplash('1605435010177-8e96475610a4'),
    at: 0.62,
    skyline: skyline('san-jose', 0.27, 0.411),
  },
  '/tx/austin': {
    src: unsplash('1760386129099-33a45c911394'),
    at: 0.32,
    skyline: skyline('austin', 0.19, 0.352),
  },
  '/wa/seattle': {
    src: unsplash('1502175353174-a7a70e73b362'),
    at: 0.28,
    skyline: skyline('seattle', 0.26, 0.47, 1.94),
  },
  '/fl/miami': {
    src: unsplash('1695776333029-d47e3f0f4e63'),
    at: 0.6,
    skyline: skyline('miami', 0.37, 0.457),
  },
  '/ca/san-francisco': { src: unsplash('1501594907352-04cda38ebc29') },
  '/ca/los-angeles': { src: unsplash('1580655653885-65763b2597d0') },
  '/tx/dallas': {
    src: unsplash('1545194445-dddb8f4487c6'),
    skyline: skyline('dallas', 0.07, 0.326),
  },
  '/il/chicago': { src: unsplash('1477959858617-67f85cf4f1df') },
  '/co/denver': {
    src: unsplash('1546156929-a4c0ac411f47'),
    skyline: skyline('denver', 0.4, 0.456),
  },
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

/** Phần thừa bị cắt ở mép trên khi khung dẹt hơn ảnh. */
const CROP_TOP = 0.15;

/** Khung hẹp hơn ảnh thì cắt quanh chỗ đáng xem nhất; khung dẹt hơn thì giữ phần trời, chỗ của tiêu đề. */
export const photoPosition = ({ at = CENTER }: AreaPhoto) => ({
  objectPosition: `${at * 100}% ${CROP_TOP * 100}%`,
});

/** Chân chữ của tên cách mép trên khung bao nhiêu phần trăm, khi khung dẹt hơn ảnh và ảnh đặt theo `photoPosition`. */
export function nameLine(photo: AreaPhoto | null, frameRatio: number) {
  if (!photo?.skyline) return 60;
  const { line, ratio } = photo.skyline;
  const scale = frameRatio / ratio;
  return (line * scale - CROP_TOP * (scale - 1)) * 100;
}

/** Tên ngắn thì chữ lớn, tên dài thì nhỏ lại để luôn trọn trong ảnh. Phần trăm bề ngang dành cho tên. */
export const nameSize = (city: string) => Math.min(23, 172 / city.length);

/**
 * Tấm ảnh nguyên khung hình, phủ kín một khung `container-type: size`, có `--zoom` lần bề ngang khung. Chỗ đáng
 * xem nhất đặt ở `--focal` (0 là mép trái khung, 1 là mép phải), để không nằm khuất sau tấm danh sách.
 */
export function photoFrame({ at = CENTER, skyline }: AreaPhoto) {
  const ratio = skyline?.ratio ?? 1.5;
  const width = `max(var(--zoom) * 100cqw, 100cqh * ${ratio})`;
  const height = `${width} / ${ratio}`;
  const top = `${-CROP_TOP} * (${height} - 100cqh)`;
  return {
    frame: {
      width: `calc(${width})`,
      height: `calc(${height})`,
      left: `calc(-1 * clamp(0px, ${width} * ${at} - var(--focal) * 100cqw, ${width} - 100cqw))`,
      top: `calc(${top})`,
    },
    /** Chân chữ của tên, tính từ mép trên khung. Chữ ở đây nhỏ hơn dải trang chủ nên lùi sau nhà ít hơn (`--depth`). */
    line: skyline
      ? `${top} + ${height} * (${skyline.peak} + ${(skyline.line - skyline.peak).toFixed(3)} * var(--depth))`
      : '50cqh',
  };
}
