import type { ListingCard } from '@homes/shared';

/** Chỗ một nhãn giá cần trên màn hình, tính bằng px. */
const LABEL = { width: 72, height: 32 };
const DEGREE = Math.PI / 180;

type Place = Pick<ListingCard, 'id' | 'longitude' | 'latitude'>;

/** Vị trí theo px của phép chiếu Mercator; MapLibre vẽ cả thế giới rộng 512 px ở mức phóng 0. */
function toPixels({ longitude, latitude }: Place, zoom: number) {
  const world = 512 * 2 ** zoom;
  return {
    x: ((longitude + 180) / 360) * world,
    y: (0.5 - Math.asinh(Math.tan(latitude * DEGREE)) / (2 * Math.PI)) * world,
  };
}

/** Nhà đứng sát nhà khác tới mức nhãn giá đè lên nhau: chỉ vẽ một chấm. */
export function crowdedIds(homes: Place[], zoom: number): Set<string> {
  const spots = homes.map((home) => ({ id: home.id, ...toPixels(home, zoom) }));
  const crowded = spots.filter((spot) =>
    spots.some(
      (other) =>
        other !== spot &&
        Math.abs(other.x - spot.x) < LABEL.width &&
        Math.abs(other.y - spot.y) < LABEL.height,
    ),
  );
  return new Set(crowded.map(({ id }) => id));
}
