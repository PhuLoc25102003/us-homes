/** Hỏi người dùng trước khi rời trang có chữ chưa lưu, rồi tự đi tới `href` nếu họ đồng ý. */
type AskToLeave = (href: string) => void;

let current: AskToLeave | null = null;

/** Trang đang mở có chữ chưa lưu. Trả về hàm gỡ. */
export function guardLeaving(ask: AskToLeave) {
  current = ask;
  return () => {
    if (current === ask) current = null;
  };
}

/** `true` khi trang đang hỏi lại, nên link chưa được chuyển trang. */
export function askBeforeLeaving(href: string) {
  current?.(href);
  return current !== null;
}
