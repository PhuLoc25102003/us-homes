import { agentPath, areaPath, listingPath } from '@homes/shared';

/**
 * Mọi đường dẫn nội bộ của web, chưa có tiền tố ngôn ngữ (thêm bằng `localePath`, `useLocalePath`).
 * Đổi URL thì sửa ở đây. ESLint chặn việc truyền thẳng chuỗi vào các hàm trên.
 */
export const routes = {
  home: '/',
  homes: '/homes',
  openHousesThisWeekend: '/homes?openHouse=weekend',
  sell: '/sell',
  agents: '/agents',
  areas: '/areas',
  login: '/login',
  signup: '/signup',
  forgotPassword: '/forgot-password',
  joinStaff: '/join',
  homeReport: '/home-report',
  visit: '/visit',
  chat: '/chat',
  homesForYou: '/homes-for-you',
  twoFactor: '/two-factor',
  account: '/account',
  overview: '/account/overview',
  savedHomes: '/account/saved',
  sentMessages: '/account/messages',
  sentMessage: (id: string) => `/account/messages?message=${encodeURIComponent(id)}`,
  sales: '/account/selling',
  sale: (id: string) => `/account/selling?message=${encodeURIComponent(id)}`,
  saleReport: (id: string) => `/account/selling/${encodeURIComponent(id)}`,
  homeNotes: (id: string) => `/account/saved?notes=${encodeURIComponent(id)}`,
  searchTogether: '/account/saved/together',
  compareHomes: '/account/saved/compare',
  manageHomes: '/account/homes',
  newHome: '/account/homes/new',
  copyHome: (id: string) => `/account/homes/new?from=${encodeURIComponent(id)}`,
  editHome: (id: string) => `/account/homes/${encodeURIComponent(id)}`,
  flyer: (id: string) => `/account/homes/${encodeURIComponent(id)}/flyer`,
  openHouseSign: (id: string) => `/account/homes/${encodeURIComponent(id)}/flyer?sheet=sign`,
  inbox: '/account/inbox',
  inboxSellers: '/account/inbox?tab=sellers',
  inboxSeller: (id: string) => `/account/inbox?tab=sellers&message=${encodeURIComponent(id)}`,
  /** Lịch của riêng một người khi có `agentId`. */
  calendar: (agentId?: string) =>
    `/account/calendar${agentId ? `?agent=${encodeURIComponent(agentId)}` : ''}`,
  /** Mọi buổi xem nhà sắp tới, gần nhất trước. */
  calendarVisits: (agentId?: string) =>
    `/account/calendar?view=visits${agentId ? `&agent=${encodeURIComponent(agentId)}` : ''}`,
  /** Mã của một tin, hoặc của cả cuộc trò chuyện. */
  client: (id: string) => `/account/inbox?message=${encodeURIComponent(id)}`,
  profile: '/account/profile',
  staff: '/account/staff',
  staffMember: (id: string) => `/account/staff/${encodeURIComponent(id)}`,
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
