import { ViewTransition, type ReactNode } from 'react';

/** Mỗi lần sang trang khác, trang cũ mờ đi và trang mới trượt nhẹ lên. Kiểu ở `globals.css`. */
export default function PageTemplate({ children }: { children: ReactNode }) {
  return (
    <ViewTransition enter="page" exit="page" default="none">
      {children}
    </ViewTransition>
  );
}
