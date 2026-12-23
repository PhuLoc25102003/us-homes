import { agentPath, areaPath, listingPath } from '@homes/shared';

/**
 * Mọi đường dẫn nội bộ của web, chưa có tiền tố ngôn ngữ (thêm bằng `localePath`, `useLocalePath`).
 * Đổi URL thì sửa ở đây. ESLint chặn việc truyền thẳng chuỗi vào các hàm trên.
 */
export const routes = {
  home: '/',
  homes: '/homes',
  sell: '/sell',
  agents: '/agents',
  areas: '/areas',
  login: '/login',
  signup: '/signup',
  forgotPassword: '/forgot-password',
  joinStaff: '/join',
  twoFactor: '/two-factor',
  account: '/account',
  overview: '/account/overview',
  savedHomes: '/account/saved',
  sentMessages: '/account/messages',
  visitNotes: (id: string) => `/account/saved/${encodeURIComponent(id)}`,
  searchTogether: '/account/saved/together',
  compareHomes: '/account/saved/compare',
  manageHomes: '/account/homes',
  newHome: '/account/homes/new',
  editHome: (id: string) => `/account/homes/${encodeURIComponent(id)}`,
  inbox: '/account/inbox',
  profile: '/account/profile',
  staff: '/account/staff',
  staffMember: (id: string) => `/account/staff/${encodeURIComponent(id)}`,
  brokerage: '/account/brokerage',
  brokerages: '/account/brokerages',
  users: '/account/users',
  user: (id: string) => `/account/users/${encodeURIComponent(id)}`,
  activity: '/account/activity',
  settings: '/account/settings',
  privacy: '/privacy',
  privacyChoices: '/privacy/choices',
  terms: '/terms',
  listing: listingPath,
  area: areaPath,
  agent: agentPath,
} as const;
