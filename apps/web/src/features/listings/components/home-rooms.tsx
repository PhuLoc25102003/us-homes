import type { HomeRoom, ListingDetail } from '@homes/shared';
import type { CSSProperties } from 'react';
import { SHEET } from '@/components/common/frame';
import type { Translate } from '@/lib/i18n/server';
import { cn, formatNumber } from '@/lib/utils';
import { roomLevels } from '../home-details';
import { feetAndInches, roomPlan, type Furniture } from '../room-plan';

/** Đường ghi số đo: hai vạch chặn ở hai đầu tường, số nằm giữa. */
function Measure({ feet, isUpright = false }: { feet: number; isUpright?: boolean }) {
  const line = cn('flex-1 bg-border-strong', isUpright ? 'w-px' : 'h-px');
  return (
    <span
      className={cn(
        'flex items-center gap-1.5 text-tiny text-text-muted tabular-nums',
        isUpright
          ? 'w-4 flex-col border-y border-border-strong'
          : 'h-4 border-x border-border-strong',
      )}
    >
      <span className={line} />
      <span
        className={cn('whitespace-nowrap', isUpright && 'rotate-180 [writing-mode:vertical-rl]')}
      >
        {feetAndInches(feet)}
      </span>
      <span className={line} />
    </span>
  );
}

function Drawing({ x, y, pieces }: Furniture) {
  return (
    <g transform={`translate(${x.toFixed(2)} ${y.toFixed(2)})`}>
      {pieces.map((piece, index) =>
        piece.shape === 'disc' ? (
          <circle key={index} cx={piece.x} cy={piece.y} r={piece.radius} />
        ) : (
          <rect
            key={index}
            x={piece.x}
            y={piece.y}
            width={piece.width}
            height={piece.height}
            rx={piece.radius}
          />
        ),
      )}
    </g>
  );
}

function Room({ room, hasIsland, t }: { room: HomeRoom; hasIsland: boolean; t: Translate }) {
  const { long, short, furniture } = roomPlan(room, hasIsland);
  const steps = (end: number) =>
    Array.from({ length: Math.ceil(end) - 1 }, (_, index) => index + 1);
  const grid = [
    ...steps(long).map((x) => `M${x} 0V${short}`),
    ...steps(short).map((y) => `M0 ${y}H${long}`),
  ].join('');
  return (
    <li className="flex flex-col gap-3">
      <div aria-hidden dir="ltr" className="grid w-fit grid-cols-[auto_auto] gap-1.5">
        <span />
        <Measure feet={long} />
        <Measure feet={short} isUpright />
        <svg
          viewBox={`0 0 ${long} ${short}`}
          className="overflow-visible *:[vector-effect:non-scaling-stroke]"
          style={{ width: `calc(${long} * var(--ft))`, height: `calc(${short} * var(--ft))` }}
        >
          <path d={grid} className="fill-none stroke-border/60" strokeWidth={1} />
          <g
            className="fill-primary-soft stroke-primary *:*:[vector-effect:non-scaling-stroke]"
            strokeWidth={1.25}
          >
            {furniture.map((item, index) => (
              <Drawing key={index} {...item} />
            ))}
          </g>
          <rect width={long} height={short} className="fill-none stroke-text" strokeWidth={4} />
        </svg>
      </div>
      <p className="ps-5.5 font-display text-h3 rtl:ps-0">
        {t(`rooms.kinds.${room.kind}`)}
        {/* Bản vẽ đã ghi số đo; người nghe trang thì cần câu này. */}
        <span className="sr-only">
          {t('rooms.size', {
            length: formatNumber(room.lengthFt),
            width: formatNumber(room.widthFt),
          })}
        </span>
      </p>
    </li>
  );
}

/**
 * Các phòng vẽ như bản vẽ kiến trúc, cùng một tỉ lệ, có đồ đạc cỡ thường để thấy ngay phòng đặt vừa những gì.
 * Chưa có số đo thì ẩn cả phần.
 */
export function HomeRooms({
  listing: { rooms, features },
  t,
}: {
  listing: ListingDetail;
  t: Translate;
}) {
  if (rooms.length === 0) return null;
  const longest = Math.max(...rooms.flatMap(({ widthFt, lengthFt }) => [widthFt, lengthFt]));
  const levels = roomLevels(rooms);
  return (
    <section aria-labelledby="rooms-title" className={SHEET}>
      <h2 id="rooms-title" className="font-display text-h1 font-light text-balance">
        {t('rooms.title')}
      </h2>
      <p className="mt-1 text-text-muted">{t('rooms.intro')}</p>
      <div
        className="@container"
        // Một foot dài bao nhiêu (`--ft`): điện thoại vẽ nhỏ lại để hai phòng thường đứng cạnh nhau, và phòng dài
        // nhất vẫn lọt màn.
        style={{ '--longest': longest } as CSSProperties}
      >
        <div className="[--ft:min(0.75rem,2.84cqi,calc((100cqi-1.5rem)/var(--longest)))]">
          {levels.map(({ level, rooms: onLevel }) => (
            <div key={level} className="mt-6 border-t border-border pt-5">
              {levels.length > 1 ? (
                <h3 className="mb-4 text-h3 font-semibold">
                  {level === 0 ? t('rooms.basement') : t('rooms.level', { number: level })}
                </h3>
              ) : null}
              <ul className="flex flex-wrap items-end gap-x-5 gap-y-7 sm:gap-x-6">
                {onLevel.map((room, index) => (
                  <Room
                    key={index}
                    room={room}
                    hasIsland={features.includes('kitchen_island')}
                    t={t}
                  />
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
      <p className="mt-6 max-w-[65ch] text-small text-text-muted">{t('rooms.note')}</p>
    </section>
  );
}
