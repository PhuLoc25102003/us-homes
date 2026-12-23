const STORAGE_KEY = 'theme';

/**
 * Chạy trong `<head>` trước khi vẽ, để trang không nháy màu. Trang công khai là trang tĩnh nên
 * không đọc được lựa chọn này ở server. Sửa nội dung thì phải sửa `THEME_SCRIPT_HASH`.
 */
export const THEME_SCRIPT =
  "try{var t=localStorage.getItem('theme');if(t==='light'||t==='dark')document.documentElement.dataset.theme=t}catch{}";
/** Cho phép đúng đoạn trên trong CSP có nonce. Test kiểm hai giá trị này khớp nhau. */
export const THEME_SCRIPT_HASH = 'sha256-xwwW3BnwZLlTX8fXPovPgfPxldKF4q3otFxaPoltQHo=';

const systemTheme = () =>
  window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';

/** Giao diện khách đang thấy. Chỉ gọi ở trình duyệt. */
export const currentTheme = () =>
  (document.documentElement.dataset.theme ?? systemTheme()) === 'dark' ? 'dark' : 'light';

function applyTheme() {
  const root = document.documentElement;
  const system = systemTheme();
  const next = currentTheme() === 'dark' ? 'light' : 'dark';
  // Trùng với máy thì bỏ lựa chọn, để sau này lại đổi theo máy.
  if (next === system) delete root.dataset.theme;
  else root.dataset.theme = next;
  try {
    if (next === system) localStorage.removeItem(STORAGE_KEY);
    else localStorage.setItem(STORAGE_KEY, next);
  } catch {
    /* Trình duyệt chặn lưu trữ: vẫn đổi được cho trang đang mở. */
  }
}

/** Đổi sáng thành tối và ngược lại, màu mới mở ra từ `origin`. */
export async function toggleTheme(origin: Element) {
  const root = document.documentElement;
  const isStill = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (isStill || typeof document.startViewTransition !== 'function') {
    applyTheme();
    return;
  }
  const { left, top, width, height } = origin.getBoundingClientRect();
  root.style.setProperty('--theme-x', `${left + width / 2}px`);
  root.style.setProperty('--theme-y', `${top + height / 2}px`);
  root.dataset.themeChanging = '';
  try {
    await document.startViewTransition(applyTheme).finished;
  } finally {
    delete root.dataset.themeChanging;
  }
}
