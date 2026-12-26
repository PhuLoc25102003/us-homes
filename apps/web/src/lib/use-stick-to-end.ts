import { useEffect, useRef } from 'react';

/** Còn cách cuối chừng này thì vẫn coi là đang đọc lời mới nhất. */
const NEAR_PX = 120;

const END_GAP_PX = 20;

/** Khung tự cuộn chứa `node`, hoặc `null` khi cả trang cuộn, như trên màn hẹp. */
export function scrollerOf(node: HTMLElement): HTMLElement | null {
  for (let at = node.parentElement; at && at !== document.body; at = at.parentElement) {
    const { overflowY } = getComputedStyle(at);
    if (overflowY === 'auto' || overflowY === 'scroll') return at;
  }
  return null;
}

/** Đưa lời cuối tới sát đáy, chỉ cuộn đúng khung chứa nó. */
function showEnd(node: HTMLElement) {
  const scroller = scrollerOf(node);
  if (!scroller) {
    node.scrollIntoView({ block: 'end' });
    return;
  }
  const gap = node.getBoundingClientRect().bottom - scroller.getBoundingClientRect().bottom;
  scroller.scrollTop += gap + END_GAP_PX;
}

/**
 * Mở cuộc trò chuyện ở lời mới nhất, và giữ ở đó khi có lời mới hay ảnh tải xong. Đang lướt đọc tin cũ
 * thì không kéo đi, trừ khi chính mình vừa gửi (`ownTurnId` đổi). Gắn `ref` vào phần tử bọc các lời.
 */
export function useStickToEnd<T extends HTMLElement>(ownTurnId: string | undefined) {
  const ref = useRef<T>(null);
  const isAtEnd = useRef(true);
  const lastOwn = useRef(ownTurnId);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const onScroll = ({ target }: Event) => {
      const scroller = scrollerOf(node);
      // Khung tự cuộn thì trang hay danh sách khác cuộn không nói lên điều gì.
      if (scroller && target !== scroller) return;
      const edge = scroller ? scroller.getBoundingClientRect().bottom : window.innerHeight;
      const limit = scroller ? NEAR_PX : window.innerHeight / 2;
      isAtEnd.current = Math.abs(node.getBoundingClientRect().bottom - edge) < limit;
    };
    const follow = new ResizeObserver(() => {
      // Màn hẹp chỉ hiện một trong hai cột: cột đang ẩn thì không được cuộn trang.
      if (isAtEnd.current && node.offsetParent !== null) showEnd(node);
    });
    follow.observe(node);
    // Khung cao thấp theo màn hình thì lời cuối vẫn phải sát đáy.
    const frame = scrollerOf(node);
    if (frame) follow.observe(frame);
    document.addEventListener('scroll', onScroll, { capture: true, passive: true });
    return () => {
      follow.disconnect();
      document.removeEventListener('scroll', onScroll, { capture: true });
    };
  }, []);

  useEffect(() => {
    if (lastOwn.current === ownTurnId) return;
    lastOwn.current = ownTurnId;
    isAtEnd.current = true;
    if (ref.current) showEnd(ref.current);
  }, [ownTurnId]);

  return ref;
}
