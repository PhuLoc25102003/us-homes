/**
 * Bấm Back ở trang nhà: ảnh lớn thu về đúng thẻ của căn đó. React vẽ trang cũ ngay trong lúc xử lý Back nên
 * bỏ qua `ViewTransition`; phần này thay chỗ đó bằng một bản sao của ảnh nằm trên trang.
 */
const FLIGHT_MS = 460;
const EASE = 'cubic-bezier(0.16, 1, 0.3, 1)';
const FADE_MS = 140;
/** Back quá lâu mới xong (phải tải lại trang) thì thôi, ảnh bay lúc đó chỉ gây giật mình. */
const FRESH_MS = 2000;
/** Trình duyệt trả lại vị trí cuộn sau khi trang hiện, thường trong hai khung hình. */
const SETTLE_FRAMES = 6;

/** Đánh dấu ảnh của một căn trên trang danh sách, để biết ảnh bay về đâu. */
export const homePhoto = (id: string) => ({ 'data-home-photo': id });

const now = () => performance.now();
let wentBackAt = -Infinity;

/** Phần dùng tới của Navigation API: TypeScript chưa có sẵn kiểu. */
interface LeaveEvent extends Event {
  navigationType: 'push' | 'replace' | 'reload' | 'traverse';
  destination: { index: number };
  hasUAVisualTransition?: boolean;
}
interface NavigationTarget {
  currentEntry: { index: number } | null;
  addEventListener: (type: 'navigate', listener: (event: LeaveEvent) => void) => void;
  removeEventListener: (type: 'navigate', listener: (event: LeaveEvent) => void) => void;
}

/**
 * Nhớ lúc khách bấm Back. Dùng Navigation API vì `popstate` tới sau khi React đã gỡ trang; trình duyệt chưa có
 * thì trang cũ hiện ngay như thường. iPhone vuốt để quay lại đã có chuyển động của máy thì không thêm nữa.
 */
export function watchBack() {
  const { navigation } = window as { navigation?: NavigationTarget };
  const onNavigate = (event: LeaveEvent) => {
    // Next ghi lại URL ngay trong lúc quay về.
    if (event.navigationType === 'replace') return;
    const isBack =
      event.navigationType === 'traverse' &&
      event.destination.index < (navigation?.currentEntry?.index ?? 0);
    wentBackAt = isBack && !event.hasUAVisualTransition ? now() : -Infinity;
  };
  navigation?.addEventListener('navigate', onNavigate);
  return () => navigation?.removeEventListener('navigate', onNavigate);
}

const isOnScreen = ({ top, bottom, left, right, width }: DOMRect) =>
  width > 0 && bottom > 0 && top < window.innerHeight && right > 0 && left < window.innerWidth;

/** Cùng một căn có thể đứng ở nhiều chỗ: lấy ảnh to nhất đang thấy. */
function landingFor(id: string) {
  const [best] = [...document.querySelectorAll<HTMLElement>(`[data-home-photo="${id}"]`)]
    .map((element) => ({ element, box: element.getBoundingClientRect() }))
    .filter(({ box }) => isOnScreen(box))
    .sort((a, b) => b.box.width - a.box.width);
  return best ?? null;
}

const windowAt = (box: DOMRect, radius: string) =>
  `inset(${box.top}px ${window.innerWidth - box.right}px ${window.innerHeight - box.bottom}px ${box.left}px round ${radius})`;

const nextFrame = () => new Promise((resolve) => requestAnimationFrame(resolve));

/** Đợi trang đứng yên: vị trí cuộn không đổi giữa hai khung hình và đã thấy thẻ. */
async function findLanding(id: string) {
  let scroll = -1;
  for (let frame = 0; frame < SETTLE_FRAMES; frame += 1) {
    await nextFrame();
    const landing = landingFor(id);
    if (landing && scroll === window.scrollY) return landing;
    scroll = window.scrollY;
  }
  return null;
}

/** Gọi lúc trang nhà sắp bị gỡ. `frame` là khung ảnh lớn, còn trong trang. */
export function returnPhoto(id: string, frame: HTMLElement) {
  const isBack = now() - wentBackAt < FRESH_MS;
  wentBackAt = -Infinity;
  if (!isBack || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  // Ảnh đang xem là ảnh duy nhất có mô tả.
  const photo = frame.querySelector<HTMLImageElement>('img:not([alt=""])');
  const from = frame.getBoundingClientRect();
  if (!photo?.naturalWidth || !isOnScreen(from)) return;
  void fly(id, photo, from, getComputedStyle(frame).borderTopLeftRadius);
}

async function fly(id: string, photo: HTMLImageElement, from: DOMRect, radius: string) {
  const { naturalWidth, naturalHeight } = photo;
  // Hai ảnh đều `object-cover` và căn giữa nên chỉ cần đổi tỉ lệ là trùng khít.
  const cover = (box: DOMRect) => Math.max(box.width / naturalWidth, box.height / naturalHeight);
  const centerOf = (box: DOMRect) => [box.left + box.width / 2, box.top + box.height / 2] as const;
  const scale = cover(from);
  const [x, y] = centerOf(from);

  const pane = document.createElement('div');
  pane.setAttribute('aria-hidden', 'true');
  // Dưới header (`z-30`), trên mọi thứ khác của trang.
  pane.className = 'pointer-events-none fixed inset-0 z-25';
  pane.style.clipPath = windowAt(from, radius);
  const image = new Image();
  image.decoding = 'sync';
  image.src = photo.currentSrc || photo.src;
  image.className = 'absolute max-w-none';
  Object.assign(image.style, {
    width: `${naturalWidth * scale}px`,
    height: `${naturalHeight * scale}px`,
    left: `${x - (naturalWidth * scale) / 2}px`,
    top: `${y - (naturalHeight * scale) / 2}px`,
  });
  pane.append(image);
  document.body.append(pane);

  const fade = () => pane.animate({ opacity: 0 }, { duration: FADE_MS, fill: 'forwards' }).finished;
  try {
    const landing = await findLanding(id);
    if (landing) {
      const { element, box } = landing;
      const [toX, toY] = centerOf(box);
      const timing = { duration: FLIGHT_MS, easing: EASE, fill: 'forwards' } as const;
      element.style.opacity = '0';
      image.animate(
        { transform: `translate(${toX - x}px, ${toY - y}px) scale(${cover(box) / scale})` },
        timing,
      );
      await pane
        .animate({ clipPath: windowAt(box, getComputedStyle(element).borderTopLeftRadius) }, timing)
        .finished.finally(() => element.style.removeProperty('opacity'));
    }
    await fade();
  } finally {
    pane.remove();
  }
}
