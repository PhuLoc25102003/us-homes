import {
  threadState,
  type AssignedAgent,
  type Lead,
  type Thread,
  type ThreadChanges,
} from '@homes/shared';
import type { InfiniteData, QueryClient, QueryKey } from '@tanstack/react-query';

type Item = Thread | Lead;
/** Những gì nằm dưới `leadKeys.lists`: danh sách cuộc trò chuyện, danh sách buổi hẹn, và một cuộc lẻ. */
export type InboxCache = InfiniteData<{ data: Item[] }> | Thread;

const isThread = (item: Item): item is Thread => 'leads' in item;
export const holdsLead = (item: Item, leadId: string) =>
  isThread(item) ? item.leads.some(({ id }) => id === leadId) : item.id === leadId;

/** Đổi mọi mục có chứa tin này. */
function changeItems(
  queryClient: QueryClient,
  listsKey: QueryKey,
  leadId: string,
  next: (item: Item) => Item,
) {
  const apply = (item: Item) => (holdsLead(item, leadId) ? next(item) : item);
  queryClient.setQueriesData<InboxCache>({ queryKey: listsKey }, (current) => {
    if (!current) return current;
    if (!('pages' in current)) {
      const item = apply(current);
      return isThread(item) ? item : current;
    }
    return {
      ...current,
      pages: current.pages.map((page) => ({ ...page, data: page.data.map(apply) })),
    };
  });
}

/**
 * Đổi một tin ở mọi nơi trong hộp thư. Người phụ trách là của cả cuộc trò chuyện; trạng thái và ngày gọi
 * lại của cuộc thì tính lại từ các tin.
 */
export function patchLead(
  queryClient: QueryClient,
  listsKey: QueryKey,
  leadId: string,
  change: object,
) {
  const { agent, ...rest } = change as { agent?: AssignedAgent };
  changeItems(queryClient, listsKey, leadId, (item) => {
    if (!isThread(item)) return { ...item, ...change };
    const leads = item.leads.map((lead) => (lead.id === leadId ? { ...lead, ...rest } : lead));
    const state = threadState(leads);
    return {
      ...item,
      ...(agent !== undefined && { agent }),
      leads,
      ...state,
      // Đổi trạng thái là đã lo xong việc mới, như ở API.
      isUnread: item.isUnread && !('status' in rest && state.status !== 'new'),
    };
  });
}

export function markThreadRead(queryClient: QueryClient, listsKey: QueryKey, leadId: string) {
  changeItems(queryClient, listsKey, leadId, (item) =>
    isThread(item) ? { ...item, isUnread: false } : item,
  );
}

/** Ghi phần vừa đổi vào cuộc đang mở. Tin mới chưa có trong danh sách thì đợi tải lại cả danh sách. */
export function mergeThread(
  queryClient: QueryClient,
  listsKey: QueryKey,
  leadId: string,
  { leads: changed, ...rest }: ThreadChanges,
) {
  const byId = new Map(changed.map((lead) => [lead.id, lead]));
  changeItems(queryClient, listsKey, leadId, (item) => {
    if (!isThread(item)) return { ...item, ...byId.get(leadId) };
    return {
      ...item,
      ...rest,
      leads: item.leads.map((lead) => ({ ...lead, ...byId.get(lead.id) })),
    };
  });
}
