import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { homeMoves, moveMap, moves } from './map-motion';

const setMotion = (isReduced: boolean) =>
  vi.stubGlobal('matchMedia', () => ({ matches: isReduced }));

function addPart(name: string, top: number) {
  const part = document.createElement('div');
  part.dataset.moves = name;
  part.getBoundingClientRect = () => new DOMRect(0, top, 100, 100);
  document.body.append(part);
  return part;
}

/** Trình duyệt giả: chạy phần đổi ngay, xong chuyển động khi gọi `finish`. */
function stubTransition() {
  const finishes: (() => void)[] = [];
  const start = vi.fn((update: () => void) => {
    update();
    return { finished: new Promise<void>((resolve) => finishes.push(resolve)) };
  });
  Object.assign(document, { startViewTransition: start });
  return { start, finishes };
}

const nameOf = (part: HTMLElement) => part.style.getPropertyValue('view-transition-name');

beforeEach(() => setMotion(false));
afterEach(() => {
  document.body.replaceChildren();
  Reflect.deleteProperty(document, 'startViewTransition');
  vi.unstubAllGlobals();
});

describe('moveMap', () => {
  it('đổi ngay khi trình duyệt chưa hỗ trợ', async () => {
    const change = vi.fn();
    await moveMap(change);
    expect(change).toHaveBeenCalledOnce();
  });

  it('đổi ngay khi khách chọn giảm chuyển động', async () => {
    setMotion(true);
    const { start } = stubTransition();
    const change = vi.fn();
    await moveMap(change);
    expect(change).toHaveBeenCalledOnce();
    expect(start).not.toHaveBeenCalled();
  });

  it('chỉ đặt tên cho phần đang thấy, xong thì gỡ', async () => {
    const { finishes } = stubTransition();
    const map = addPart(moves('search-map')['data-moves'], 0);
    const seen = addPart(homeMoves('a')['data-moves'], 200);
    const below = addPart(homeMoves('b')['data-moves'], window.innerHeight + 10);

    const done = moveMap(() => undefined);
    expect([map, seen, below].map(nameOf)).toEqual(['search-map', 'home-a', '']);
    finishes[0]?.();
    await done;
    expect([map, seen, below].map(nameOf)).toEqual(['', '', '']);
  });

  it('bấm liên tiếp: lần trước xong không gỡ tên của lần sau', async () => {
    const { finishes } = stubTransition();
    const card = addPart(homeMoves('a')['data-moves'], 200);
    const first = moveMap(() => undefined);
    const second = moveMap(() => undefined);
    finishes[0]?.();
    await first;
    expect(nameOf(card)).toBe('home-a');
    finishes[1]?.();
    await second;
    expect(nameOf(card)).toBe('');
  });
});
