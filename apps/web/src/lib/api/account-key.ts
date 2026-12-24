/** Phần đầu của mọi query key chứa dữ liệu riêng của người đăng nhập, để xoá hết khi đăng xuất. */
export const accountKey = ['account'] as const;

/** Số tin mới: hộp thư đọc, đổi trạng thái một tin thì phải đếm lại. */
export const inboxCountsKey = [...accountKey, 'inbox-counts'] as const;
/** Nằm dưới `inboxCountsKey`, nên đếm lại số tin mới thì trang Overview cũng tải lại. */
export const overviewKey = [...inboxCountsKey, 'overview'] as const;

/** Các khoá dưới đây cũng được tải lại khi API báo có việc mới (`lib/api/live.ts`). */
export const notificationsKey = [...accountKey, 'notifications'] as const;
export const sentMessagesKey = [...accountKey, 'sent-messages'] as const;
/** Nhà mình đang bán, cùng số liệu của từng căn. */
export const mySalesKey = [...accountKey, 'my-sales'] as const;
