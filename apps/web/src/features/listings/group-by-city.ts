import { slugify, type ListingCard } from '@homes/shared';

export interface CityHomes {
  /** Dùng làm `id` của phần trong trang. */
  id: string;
  city: string;
  state: string;
  homes: ListingCard[];
}

export const cityId = ({ city, state }: Pick<CityHomes, 'city' | 'state'>) =>
  slugify(`${city} ${state}`);

/**
 * Gom nhà theo thành phố; trong mỗi thành phố giữ thứ tự nhận vào. Thành phố xếp theo `areas` khi có, vì
 * `homes` có thể mới là trang đầu; nơi khác xếp sau, nhiều nhà trước.
 */
export function groupByCity(
  homes: ListingCard[],
  areas: Pick<CityHomes, 'city' | 'state'>[] = [],
): CityHomes[] {
  const groups = new Map<string, CityHomes>();
  for (const home of homes) {
    const id = cityId(home);
    const group = groups.get(id);
    if (group) group.homes.push(home);
    else groups.set(id, { id, city: home.city, state: home.state, homes: [home] });
  }
  const order = areas.map(cityId);
  const rank = ({ id }: CityHomes) => (order.includes(id) ? order.indexOf(id) : order.length);
  return [...groups.values()].sort((a, b) => rank(a) - rank(b) || b.homes.length - a.homes.length);
}
