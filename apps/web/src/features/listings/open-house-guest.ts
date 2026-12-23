import { useSyncExternalStore } from 'react';

/** Mã QR ở cửa buổi mở cửa dẫn tới đây: form liên hệ biết người này đang đứng trong nhà. */
export const OPEN_HOUSE_ANCHOR = 'open-house';

const onHashChange = (onChange: () => void) => {
  window.addEventListener('hashchange', onChange);
  return () => window.removeEventListener('hashchange', onChange);
};

/** Trang nhà nằm trong cache nên chỉ trình duyệt mới biết khách tới từ mã nào. */
export const useIsOpenHouseGuest = () =>
  useSyncExternalStore(
    onHashChange,
    () => window.location.hash === `#${OPEN_HOUSE_ANCHOR}`,
    () => false,
  );
