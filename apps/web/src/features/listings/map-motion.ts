import { useSyncExternalStore } from 'react';
import { flushSync } from 'react-dom';

/**
 * Đánh dấu phần chuyển động riêng khi tắt, bật bản đồ: `<div {...moves('search-map')}>`. Kiểu của từng
 * phần nằm ở `globals.css`, mục "Tắt, bật bản đồ".
 */
export const moves = (name: string) => ({ 'data-moves': name });
/** Thẻ nhà: cùng một căn thì lướt từ chỗ cũ sang chỗ mới. */
export const homeMoves = (id: string) => ({ 'data-moves': `home-${id}` });

const CARDS = '[data-moves^="home-"]';
/** Lần chuyển động mới nhất, `null` khi đứng yên. */
let running: object | null = null;
const watchers = new Set<() => void>();

function setRunning(next: object | null) {
  running = next;
  for (const notify of watchers) notify();
}

function watch(notify: () => void) {
  watchers.add(notify);
  return () => watchers.delete(notify);
}

/** Bản đồ đang trượt: việc nặng, như dựng bản đồ lần đầu, đợi trượt xong mới làm để không khựng. */
export const useIsMapMoving = () =>
  useSyncExternalStore(
    watch,
    () => running !== null,
    () => false,
  );

const allMoves = () => [...document.querySelectorAll<HTMLElement>('[data-moves]')];

function clearNames() {
  for (const element of allMoves()) {
    element.style.removeProperty('view-transition-name');
    element.style.removeProperty('view-transition-class');
  }
}

/** Chỉ đặt tên cho phần đang thấy: mỗi tên là một ảnh chụp, danh sách có thể dài hàng trăm căn. */
function nameVisible() {
  clearNames();
  for (const element of allMoves()) {
    const { top, bottom, width } = element.getBoundingClientRect();
    if (width === 0 || bottom <= 0 || top >= window.innerHeight) continue;
    // Bản đồ đang tắt vẫn còn trong trang, chỉ là không thấy.
    if (getComputedStyle(element).visibility === 'hidden') continue;
    element.style.setProperty('view-transition-name', element.dataset.moves ?? 'none');
    if (element.matches(CARDS)) element.style.setProperty('view-transition-class', 'home-card');
  }
}

/** Căn đầu tiên còn thấy trọn mép trên, và chỗ của nó, để đổi số cột xong khách vẫn đang xem căn đó. */
function firstCard() {
  if (window.scrollY === 0) return null;
  const card = [...document.querySelectorAll<HTMLElement>(CARDS)].find(
    (element) => element.getBoundingClientRect().top >= 0,
  );
  return card ? { card, top: card.getBoundingClientRect().top } : null;
}

/**
 * Tắt hoặc bật bản đồ: bản đồ trượt đi hay trượt vào, thẻ nhà lướt về chỗ mới. `change` đổi state.
 * Trình duyệt chưa hỗ trợ, hoặc khách chọn giảm chuyển động, thì đổi ngay.
 */
export async function moveMap(change: () => void) {
  const isStill = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const update = () => {
    const anchor = firstCard();
    flushSync(change);
    if (anchor?.card.isConnected && anchor.card.offsetWidth > 0) {
      window.scrollBy({ top: anchor.card.getBoundingClientRect().top - anchor.top });
    }
  };
  if (isStill || typeof document.startViewTransition !== 'function') {
    update();
    return;
  }
  const turn = {};
  setRunning(turn);
  nameVisible();
  const transition = document.startViewTransition(() => {
    update();
    nameVisible();
  });
  try {
    await transition.finished;
  } finally {
    // Bấm liên tiếp thì lần sau đã đặt lại tên, không được xoá của nó.
    if (running === turn) {
      clearNames();
      setRunning(null);
    }
  }
}
