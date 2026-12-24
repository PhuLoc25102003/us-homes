const STORAGE_KEY = 'theme';

/**
 * Chạy trong `<head>` trước khi vẽ, để trang không nháy màu. Trang công khai là trang tĩnh nên
 * không đọc được lựa chọn này ở server. Sửa nội dung thì phải sửa `THEME_SCRIPT_HASH`.
 */
export const THEME_SCRIPT =
  "try{if(localStorage.getItem('theme')==='dark')document.documentElement.dataset.theme='dark'}catch{}";
/** Cho phép đúng đoạn trên trong CSP có nonce. Test kiểm hai giá trị này khớp nhau. */
export const THEME_SCRIPT_HASH = 'sha256-afvewSbc14goDOlporuRuxdjukuLJgDDNoXGkYGKirc=';

/** Giao diện khách đang thấy: ai cũng thấy sáng trước, kể cả khi máy để tối. Chỉ gọi ở trình duyệt. */
export const currentTheme = () =>
  document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';

/** Chỉ lựa chọn tối mới cần nhớ. */
function applyTheme() {
  const root = document.documentElement;
  const isDark = currentTheme() === 'dark';
  if (isDark) delete root.dataset.theme;
  else root.dataset.theme = 'dark';
  try {
    if (isDark) localStorage.removeItem(STORAGE_KEY);
    else localStorage.setItem(STORAGE_KEY, 'dark');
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
