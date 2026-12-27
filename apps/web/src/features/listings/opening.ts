import type { ListingCard } from '@homes/shared';

/** Số khung ảnh cạnh ảnh đầu trang chủ. */
export const OPENING_FRAMES = 4;
/** Một khung đứng một mình trông như bị lỗi. */
const FEWEST = 2;

/** Căn nhà treo ở đầu trang chủ. Chỉ gồm phần cần hiện, để trang không gửi thừa xuống trình duyệt. */
export interface OpeningHome {
  id: string;
  href: string;
  photoUrl: string;
  addressLine: string;
  place: string;
  priceUsd: number;
}

/**
 * Chọn nhà cho các khung ở đầu trang, không bao giờ trùng ảnh nhau. Ưu tiên nhà khác thành phố và chưa có ở
 * phần "Nhà mới nhất" ngay bên dưới; web ít nhà thì nới dần. Không đủ thì trả về rỗng.
 */
export function pickOpening(
  homes: ListingCard[],
  newest: ListingCard[],
  hrefOf: (home: ListingCard) => string,
): OpeningHome[] {
  const below = new Set(newest.flatMap(({ id, coverPhotoUrl }) => [id, coverPhotoUrl]));
  const cities = new Set<string>();
  const picked = new Map<string, OpeningHome>();
  const isFresh = ({ id, coverPhotoUrl }: ListingCard) =>
    !below.has(id) && !below.has(coverPhotoUrl);
  const isNewCity = ({ city, state }: ListingCard) => !cities.has(`${city}, ${state}`);

  const rounds = [
    (home: ListingCard) => isFresh(home) && isNewCity(home),
    isFresh,
    isNewCity,
    () => true,
  ];
  for (const suits of rounds) {
    for (const home of [...homes, ...newest]) {
      const { id, coverPhotoUrl: photoUrl, addressLine, city, state, priceUsd } = home;
      if (picked.size === OPENING_FRAMES) break;
      if (!photoUrl || picked.has(photoUrl) || !suits(home)) continue;
      const place = `${city}, ${state}`;
      cities.add(place);
      picked.set(photoUrl, { id, href: hrefOf(home), photoUrl, addressLine, place, priceUsd });
    }
  }
  return picked.size < FEWEST ? [] : [...picked.values()];
}
