import { ROOM_KINDS } from '@homes/shared';
import { describe, expect, it } from 'vitest';
import { feetAndInches, roomPlan } from './room-plan';

const sides = Array.from({ length: 60 }, (_, index) => 3 + index * 0.7);
const plans = ROOM_KINDS.flatMap((kind) =>
  sides.flatMap((lengthFt) =>
    sides.map((widthFt) => ({ kind, plan: roomPlan({ kind, lengthFt, widthFt }, true) })),
  ),
);

describe('roomPlan', () => {
  it('keeps every piece of furniture inside the room', () => {
    const outside = plans.filter(({ plan: { long, short, furniture } }) =>
      furniture.some(
        ({ x, y, width, height }) =>
          x < -0.001 || y < -0.001 || x + width > long + 0.001 || y + height > short + 0.001,
      ),
    );
    expect(outside).toEqual([]);
  });

  it('never puts two pieces of furniture on the same spot', () => {
    const clashing = plans.filter(({ plan: { furniture } }) =>
      furniture.some((a, index) =>
        furniture
          .slice(index + 1)
          .some(
            (b) =>
              a.x < b.x + b.width - 0.001 &&
              b.x < a.x + a.width - 0.001 &&
              a.y < b.y + b.height - 0.001 &&
              b.y < a.y + a.height - 0.001,
          ),
      ),
    );
    expect(clashing).toEqual([]);
  });

  it('draws the lines of a piece within its own outline', () => {
    const stray = plans.filter(({ plan: { furniture } }) =>
      furniture.some(({ width, height, pieces }) =>
        pieces.some((piece) => {
          const [left, top, right, bottom] =
            piece.shape === 'box'
              ? [piece.x, piece.y, piece.x + piece.width, piece.y + piece.height]
              : [
                  piece.x - piece.radius,
                  piece.y - piece.radius,
                  piece.x + piece.radius,
                  piece.y + piece.radius,
                ];
          return left < -0.001 || top < -0.001 || right > width + 0.001 || bottom > height + 0.001;
        }),
      ),
    );
    expect(stray).toEqual([]);
  });

  it('picks the bed that leaves room to walk around it', () => {
    const bedIn = (kind: 'primary_bedroom' | 'bedroom', lengthFt: number, widthFt: number) =>
      roomPlan({ kind, lengthFt, widthFt }).furniture[0]?.height;
    expect(bedIn('primary_bedroom', 18, 14)).toBe(6.3);
    expect(bedIn('primary_bedroom', 12, 10)).toBe(5);
    expect(bedIn('bedroom', 12, 8)).toBe(3.2);
    expect(bedIn('bedroom', 8, 7)).toBeUndefined();
  });

  it('parks cars whichever way holds more of them, and draws an island only when listed', () => {
    const cars = (lengthFt: number, widthFt: number) =>
      roomPlan({ kind: 'garage', lengthFt, widthFt }).furniture.length;
    expect([cars(20, 12), cars(20, 20), cars(20, 30), cars(14, 12)]).toEqual([1, 2, 3, 0]);
    const room = { kind: 'kitchen', lengthFt: 16, widthFt: 13 } as const;
    expect(roomPlan(room, true).furniture).toHaveLength(3);
    expect(roomPlan(room).furniture).toHaveLength(2);
  });
});

it('writes sizes the way plans do', () => {
  expect([14.5, 20, 11.99, 9.1].map(feetAndInches)).toEqual(['14′ 6″', '20′', '12′', '9′ 1″']);
});
