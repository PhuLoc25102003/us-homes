import { slugify, type ListingCard } from '@homes/shared';

export interface CityHomes {
  /** Dùng làm `id` của phần trong trang. */
  id: string;
  city: string;
  state: string;
  homes: ListingCard[];
}

/** Gom nhà theo thành phố, nhiều nhà trước; trong mỗi thành phố giữ thứ tự nhận vào. */
export function groupByCity(homes: ListingCard[]): CityHomes[] {
  const groups = new Map<string, CityHomes>();
  for (const home of homes) {
    const id = slugify(`${home.city} ${home.state}`);
    const group = groups.get(id);
    if (group) group.homes.push(home);
    else groups.set(id, { id, city: home.city, state: home.state, homes: [home] });
  }
  return [...groups.values()].sort((a, b) => b.homes.length - a.homes.length);
}
