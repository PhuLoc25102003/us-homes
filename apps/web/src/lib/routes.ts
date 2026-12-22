import { areaPath, listingPath } from '@homes/shared';

/**
 * Mọi đường dẫn nội bộ của web, chưa có tiền tố ngôn ngữ (thêm bằng `localePath`, `useLocalePath`).
 * Đổi URL thì sửa ở đây. ESLint chặn việc truyền thẳng chuỗi vào các hàm trên.
 */
export const routes = {
  home: '/',
  homes: '/homes',
  sell: '/sell',
  agents: '/agents',
  login: '/login',
  savedHomes: '/account/saved',
  privacy: '/privacy',
  privacyChoices: '/privacy/choices',
  terms: '/terms',
  listing: listingPath,
  area: (state: string, city: string) => areaPath(state, city),
} as const;
