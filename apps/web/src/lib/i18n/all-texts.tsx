import 'server-only';
import type { ReactNode } from 'react';
import { textsFor, type Locale } from './config';
import { MoreTexts } from './provider';
import { getT } from './server';

/**
 * Bọc trang cần nhiều chữ hơn trang công khai: khu tài khoản, trang đăng nhập, trang mở từ link riêng.
 * Các trang khác chỉ nhận những nhóm ngoài `PRIVATE_GROUPS`, để khách không phải tải chữ của nhân viên.
 */
export async function AllTexts({ locale, children }: { locale: Locale; children: ReactNode }) {
  const { resources } = await getT(locale);
  return <MoreTexts resources={textsFor(false, resources)}>{children}</MoreTexts>;
}
