const KEY = 'auth-handoff';

/** Trang đăng nhập mở thẳng bước hai. Chỉ là số bước: email không bao giờ nằm trên URL. */
export const SECOND_STEP = 'step=2';

export interface Handoff {
  email: string;
  /** Trang đang xem khi mở hộp đăng nhập, để quay lại sau khi vào được. */
  returnTo: string;
}

/** Chỉ nhận đường dẫn trong web này. */
const isLocalPath = (path: unknown): path is string =>
  typeof path === 'string' && /^\/(?![/\\])/.test(path);

/** Gửi email từ hộp đăng nhập sang trang nhập mật khẩu, qua một lần tải trang. */
export function leaveHandoff(handoff: Handoff): void {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(handoff));
  } catch {
    /* trình duyệt chặn lưu: trang sau hỏi lại email */
  }
}

/** Đọc xong là xoá, để email không ở lại trong máy dùng chung. */
export function takeHandoff(): Handoff | null {
  try {
    const stored = sessionStorage.getItem(KEY);
    sessionStorage.removeItem(KEY);
    const { email, returnTo } = JSON.parse(stored ?? '{}') as Partial<Handoff>;
    return typeof email === 'string' && isLocalPath(returnTo) ? { email, returnTo } : null;
  } catch {
    return null;
  }
}
