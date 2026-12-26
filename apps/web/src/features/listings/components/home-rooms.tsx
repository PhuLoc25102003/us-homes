import type { HomeRoom, ListingDetail, RoomKind } from '@homes/shared';
import {
  Bath,
  BedDouble,
  BedSingle,
  Car,
  CookingPot,
  DoorOpen,
  LampDesk,
  Sofa,
  Tv,
  Utensils,
  WashingMachine,
  type LucideIcon,
} from 'lucide-react';
import { SHEET } from '@/components/common/frame';
import type { Translate } from '@/lib/i18n/server';
import { formatNumber } from '@/lib/utils';
import { roomLevels } from '../home-details';

const ICONS: Record<RoomKind, LucideIcon> = {
  living_room: Sofa,
  family_room: Tv,
  dining_room: Utensils,
  kitchen: CookingPot,
  primary_bedroom: BedDouble,
  bedroom: BedSingle,
  bathroom: Bath,
  office: LampDesk,
  laundry: WashingMachine,
  garage: Car,
  other: DoorOpen,
};

/** Một foot dài bao nhiêu rem. Phòng rất dài thì cả bản vẽ thu nhỏ để vẫn lọt màn điện thoại. */
const REM_PER_FOOT = 0.55;
const WIDEST_REM = 15;

function Room({ room, scale, t }: { room: HomeRoom; scale: number; t: Translate }) {
  const [short, long] = [room.widthFt, room.lengthFt].toSorted((a, b) => a - b) as [number, number];
  const Icon = ICONS[room.kind];
  return (
    <li className="flex flex-col gap-2">
      <div
        aria-hidden
        className="grid place-items-center rounded-sm border-2 border-primary bg-primary-soft text-primary"
        style={{ width: `${long * scale}rem`, height: `${short * scale}rem` }}
      >
        <Icon className="size-5" strokeWidth={1.75} />
      </div>
      <p className="max-w-40">
        <span className="block font-medium">{t(`rooms.kinds.${room.kind}`)}</span>
        <span className="block text-small text-text-muted">
          {t('rooms.size', {
            length: formatNumber(room.lengthFt),
            width: formatNumber(room.widthFt),
          })}
        </span>
      </p>
    </li>
  );
}

/** Các phòng vẽ cùng một tỉ lệ, để thấy ngay phòng nào rộng hơn. Chưa có số đo thì ẩn cả phần. */
export function HomeRooms({ listing: { rooms }, t }: { listing: ListingDetail; t: Translate }) {
  if (rooms.length === 0) return null;
  const longest = Math.max(...rooms.flatMap(({ widthFt, lengthFt }) => [widthFt, lengthFt]));
  const scale = Math.min(REM_PER_FOOT, WIDEST_REM / longest);
  const levels = roomLevels(rooms);
  return (
    <section aria-labelledby="rooms-title" className={SHEET}>
      <h2 id="rooms-title" className="font-display text-h1 font-light text-balance">
        {t('rooms.title')}
      </h2>
      <p className="mt-1 text-text-muted">{t('rooms.intro')}</p>
      {levels.map(({ level, rooms: onLevel }) => (
        <div key={level} className="mt-6 border-t border-border pt-5">
          {levels.length > 1 ? (
            <h3 className="mb-4 text-h3 font-semibold">
              {level === 0 ? t('rooms.basement') : t('rooms.level', { number: level })}
            </h3>
          ) : null}
          <ul className="flex flex-wrap items-end gap-x-6 gap-y-6">
            {onLevel.map((room, index) => (
              <Room key={index} room={room} scale={scale} t={t} />
            ))}
          </ul>
        </div>
      ))}
      <p className="mt-6 max-w-[65ch] text-small text-text-muted">{t('rooms.note')}</p>
    </section>
  );
}
