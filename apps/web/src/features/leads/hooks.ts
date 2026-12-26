'use client';

import { useEffect } from 'react';
import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type InfiniteData,
  type QueryClient,
  type QueryKey,
} from '@tanstack/react-query';
import type {
  AddClientInput,
  AnswerTourInput,
  AssignedAgent,
  ClientTurn,
  CreateHomeSetInput,
  HomeOpinion,
  LeadReply,
  SetTourInput,
  Thread,
  Turn,
} from '@homes/shared';
import { inboxCountsKey, notificationsKey } from '@/lib/api/account-key';
import { SEND_ON_LEAVE, browserApi } from '@/lib/api/client';
import { HttpError, toHttpError } from '@/lib/api/http-error';
import { onThreadChanged, useRefreshMs } from '@/lib/api/live';
import { downloadFile } from '@/lib/download-file';
import { useLocale } from '@/lib/use-locale';
import { useFollowUp } from '@/lib/use-follow-up';
import { useReadOnOpen } from '@/lib/use-read-on-open';
import { holdsLead, markThreadRead, mergeThread, patchLead, type InboxCache } from './patch-lead';
import {
  chatOptions,
  clientKeys,
  clientThreadsOptions,
  clientTurnsOptions,
  homeSetsOptions,
  inboxCountsOptions,
  leadKeys,
  overviewOptions,
  threadChangesOptions,
  threadOptions,
  threadsOptions,
  toursOptions,
  turnsOptions,
  visitOptions,
  type InboxFilter,
} from './queries';

const isStatus = (error: Error | null, status: number) =>
  error instanceof HttpError && error.status === status;

/** Lấy phần vừa đổi của một cuộc rồi ghi vào mọi danh sách đang có nó. */
async function refreshThread(queryClient: QueryClient, leadId: string): Promise<void> {
  try {
    // Nhiều danh sách cùng mở thì vẫn chỉ hỏi API một lần.
    const changes = await queryClient.fetchQuery(threadChangesOptions(leadId, browserApi));
    mergeThread(queryClient, leadKeys.lists, leadId, changes);
    await queryClient.invalidateQueries({
      queryKey: turnsOptions(changes.id, browserApi).queryKey,
    });
  } catch {
    // Còn nguyên bản đang có; lần báo sau hoặc lần tải lại sẽ lấy.
  }
}

/**
 * Khách vừa viết lại thì cuộc đang mở có ngay lời đó. Chỉ tải đúng cuộc ấy: tải lại cả danh sách sẽ đổi
 * chỗ các dòng, mất chữ đang gõ và ghi thêm nhật ký xem khách.
 */
function useLiveConversations() {
  const queryClient = useQueryClient();
  useEffect(
    () =>
      onThreadChanged('leadId', (id) => {
        const cached = queryClient.getQueriesData<InboxCache>({
          queryKey: leadKeys.lists,
          type: 'active',
        });
        const isOpen = cached.some(([, list]) => {
          if (!list) return false;
          const items = 'pages' in list ? list.pages.flatMap(({ data }) => data) : [list];
          return items.some((item) => holdsLead(item, id));
        });
        if (!isOpen) return;
        void refreshThread(queryClient, id);
        void queryClient.invalidateQueries({ queryKey: leadKeys.allHomeSets });
      }),
    [queryClient],
  );
}

export function useThreads(filter: InboxFilter) {
  useLiveConversations();
  return useInfiniteQuery(threadsOptions(filter, browserApi));
}

/** Một cuộc mở từ link, không nằm trong phần danh sách đã tải. `null` thì không hỏi. */
export function useThread(id: string | null) {
  const thread = useQuery({ ...threadOptions(id ?? '', browserApi), enabled: id !== null });
  return { ...thread, isMissing: isStatus(thread.error, 404) } as const;
}

/** Người đang xem vừa mở cuộc này: dòng hết đậm, số chưa đọc và chuông giảm theo. */
export function useReadThread({ id, leads, isUnread }: Thread) {
  const queryClient = useQueryClient();
  const { mutate } = useMutation({
    mutationFn: async () => {
      const { error, response } = await browserApi.PUT('/api/v1/leads/threads/{id}/read', {
        ...SEND_ON_LEAVE,
        params: { path: { id } },
      });
      if (!response.ok) throw toHttpError(response.status, error);
    },
    onSuccess: () => {
      markThreadRead(queryClient, leadKeys.lists, leads[0]?.id ?? '');
      void queryClient.invalidateQueries({ queryKey: notificationsKey });
      return queryClient.invalidateQueries({ queryKey: inboxCountsKey });
    },
  });
  useReadOnOpen([id, ...leads.map((lead) => lead.id)], isUnread, mutate);
}

export function useTurns(threadId: string) {
  return useInfiniteQuery(turnsOptions(threadId, browserApi));
}

export function useTours(agentId: string | undefined) {
  useLiveConversations();
  return useInfiniteQuery(toursOptions(agentId, browserApi));
}

/** Tải lại các danh sách tin đang mở. */
export function useReloadLists(listsKey: QueryKey) {
  const queryClient = useQueryClient();
  return () => void queryClient.invalidateQueries({ queryKey: listsKey });
}

/** Khách của cả công ty thành một file Excel. Mỗi lần tải đều được ghi lại. */
export function useDownloadLeads() {
  const locale = useLocale();
  return useMutation({
    mutationFn: async () => {
      const { data, error, response } = await browserApi.GET('/api/v1/leads/export', {
        params: { query: { locale, format: 'xlsx' } },
        parseAs: 'blob',
      });
      if (!data) throw toHttpError(response.status, error);
      downloadFile('clients.xlsx', data);
    },
  });
}

/** Lời vừa gửi hiện ngay ở cuối cuộc trò chuyện. */
function addTurn(
  queryClient: QueryClient,
  queryKey: QueryKey,
  leadId: string,
  { fromClient, ...reply }: LeadReply,
) {
  const turn = { ...reply, kind: 'said', leadId, fromClient, isMailFailed: false } as const;
  queryClient.setQueryData<InfiniteData<{ data: (Turn | ClientTurn)[] }>>(queryKey, (current) => {
    // Tin báo tức thời có thể đã kéo lời này về trước khi lần gửi trả lời.
    const isThere = current?.pages[0]?.data.some(({ id }) => id === turn.id);
    if (!current || isThere) return current;
    return {
      ...current,
      pages: current.pages.map((page, index) =>
        index === 0 ? { ...page, data: [turn, ...page.data] } : page,
      ),
    };
  });
}

/** Phía khách: đã đăng nhập, hoặc cầm link trong mail (`token`). */
export function useClientThreads() {
  return useInfiniteQuery({
    ...clientThreadsOptions(browserApi),
    refetchInterval: useRefreshMs(),
    refetchOnWindowFocus: true,
  });
}

export function useChat(token: string) {
  const chat = useQuery({
    ...chatOptions(token, browserApi),
    refetchInterval: useRefreshMs(),
    refetchOnWindowFocus: true,
  });
  // Thiếu mã hay mã hỏng thì API cũng trả 400.
  return { ...chat, isLinkInvalid: isStatus(chat.error, 400) } as const;
}

export function useClientTurns(threadId: string, token?: string) {
  return useInfiniteQuery({
    ...clientTurnsOptions(threadId, token, browserApi),
    refetchInterval: useRefreshMs(),
    refetchOnWindowFocus: true,
  });
}

/** Khách đang nhìn cuộc này: API khỏi gửi mail, và agent biết nhà đã được xem. */
export function useMarkSeen(threadId: string, token?: string) {
  return useMutation({
    mutationFn: async () => {
      const { error, response } = token
        ? await browserApi.POST('/api/v1/chat/seen', { body: { token } })
        : await browserApi.PUT('/api/v1/users/me/threads/{id}/seen', {
            params: { path: { id: threadId } },
          });
      if (!response.ok) throw toHttpError(response.status, error);
    },
  });
}

/** Khách nói thích một căn hay không, ngay trong tin nhắn. Thấy ngay, lỗi thì trả lại như cũ. */
export function useReceivedOpinion(
  { threadId, token }: { threadId: string; token?: string },
  { id: setId, leadId }: { id: string; leadId: string },
  listingId: string,
) {
  const queryClient = useQueryClient();
  const write = (opinion: HomeOpinion) =>
    queryClient.setQueryData(
      clientTurnsOptions(threadId, token, browserApi).queryKey,
      (current) =>
        current && {
          ...current,
          pages: current.pages.map((page) => ({
            ...page,
            data: page.data.map((turn) =>
              turn.kind === 'homes' && turn.id === setId
                ? {
                    ...turn,
                    homes: turn.homes.map((home) =>
                      home.id === listingId ? { ...home, opinion } : home,
                    ),
                  }
                : turn,
            ),
          })),
        },
    );
  return useMutation({
    // Bấm nhanh hai lần thì gửi lần lượt, lần sau cùng thắng.
    scope: { id: `received-opinion-${setId}-${listingId}` },
    mutationFn: async ({ next }: { next: HomeOpinion; previous: HomeOpinion }) => {
      const body = { listingId, opinion: next };
      const { error, response } = token
        ? await browserApi.POST('/api/v1/chat/opinion', {
            ...SEND_ON_LEAVE,
            body: { ...body, token, leadId, setId },
          })
        : await browserApi.PUT('/api/v1/users/me/messages/{id}/homes/{setId}/opinion', {
            ...SEND_ON_LEAVE,
            params: { path: { id: leadId, setId } },
            body,
          });
      if (!response.ok) throw toHttpError(response.status, error);
    },
    onMutate: ({ next }) => void write(next),
    onError: (_error, { previous }) => void write(previous),
  });
}

/** Viết lại cho agent, về căn nhà của tin `leadId`. */
export function useWriteBack(threadId: string, leadId: string, token?: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (message: string) => {
      const { data, error, response } = token
        ? await browserApi.POST('/api/v1/chat/replies', { body: { token, leadId, message } })
        : await browserApi.POST('/api/v1/users/me/messages/{id}/replies', {
            params: { path: { id: leadId } },
            body: { message },
          });
      if (!data) throw toHttpError(response.status, error);
      return data.data;
    },
    onSuccess: (reply) => {
      const { queryKey } = clientTurnsOptions(threadId, token, browserApi);
      addTurn(queryClient, queryKey, leadId, reply);
      void queryClient.invalidateQueries({ queryKey: clientKeys.root(token) });
    },
  });
}

/** Trả lời giờ xem nhà ngay trong cuộc trò chuyện, không cần link riêng của buổi hẹn. */
export function useAnswerVisit(leadId: string, token?: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: AnswerTourInput) => {
      const { data, error, response } = token
        ? await browserApi.POST('/api/v1/chat/visit', { body: { ...input, token, leadId } })
        : await browserApi.PUT('/api/v1/users/me/messages/{id}/visit', {
            params: { path: { id: leadId } },
            body: input,
          });
      if (!data) throw toHttpError(response.status, error);
    },
    // Hỏng thường vì agent vừa đổi giờ: tải lại để khách thấy giờ mới rồi trả lời.
    onSettled: () => queryClient.invalidateQueries({ queryKey: clientKeys.root(token) }),
  });
}

export function useOverview() {
  return useQuery(overviewOptions(browserApi));
}

/** Tự hỏi lại khi tab đang mở. Chỉ là vài con số, nên hỏi thường xuyên mà không ghi nhật ký. */
export function useInboxCounts() {
  return useQuery({
    ...inboxCountsOptions(browserApi),
    refetchInterval: useRefreshMs(),
    refetchOnWindowFocus: true,
  });
}

export function useLeadFollowUp(id: string) {
  return useFollowUp(
    id,
    leadKeys.lists,
    async (body) => {
      const { error, response } = await browserApi.PATCH('/api/v1/leads/{id}', {
        ...SEND_ON_LEAVE,
        params: { path: { id } },
        body,
      });
      if (!response.ok) throw toHttpError(response.status, error);
    },
    patchLead,
  );
}

/** Chuyển cả cuộc trò chuyện chứa tin này cho người khác. */
export function useAssignLead(id: string) {
  const queryClient = useQueryClient();
  return useFollowUp<{ agent: AssignedAgent }>(
    id,
    leadKeys.lists,
    async ({ agent }) => {
      // Khách luôn phải có người phụ trách.
      if (!agent) return;
      const { error, response } = await browserApi.PUT('/api/v1/leads/{id}/agent', {
        ...SEND_ON_LEAVE,
        params: { path: { id } },
        body: { agentId: agent.id },
      });
      if (!response.ok) throw toHttpError(response.status, error);
      // Người nhận đã nói chuyện với khách này thì hai cuộc nhập làm một.
      void queryClient.invalidateQueries({ queryKey: leadKeys.inbox });
    },
    patchLead,
  );
}

/** Thêm khách bằng tay, rồi tải lại hộp thư để thấy khách vừa thêm. */
export function useAddClient() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: AddClientInput) => {
      const { error, response } = await browserApi.POST('/api/v1/leads/clients', { body: input });
      if (!response.ok) throw toHttpError(response.status, error);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: leadKeys.lists }),
  });
}

/** Chốt giờ xem nhà. Tin nằm yên trong danh sách đang lọc, dù trạng thái đã đổi. */
export function useSetTour(id: string) {
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: async (input: SetTourInput) => {
      const { data, error, response } = await browserApi.PUT('/api/v1/leads/{id}/tour', {
        params: { path: { id } },
        body: input,
      });
      if (!data) throw toHttpError(response.status, error);
      return data.data;
    },
    onSuccess: ({ tour }) => {
      patchLead(queryClient, leadKeys.lists, id, { tour, status: 'contacted' });
      return queryClient.invalidateQueries({ queryKey: inboxCountsKey });
    },
  });
  const isWrongTime = isStatus(mutation.error, 422);
  return { ...mutation, isWrongTime };
}

/** Viết cho khách, về căn nhà của tin `leadId`. API gửi mail sau, nếu khách chưa đọc trên web. */
export function useReplyLead(threadId: string, leadId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (message: string) => {
      const { data, error, response } = await browserApi.POST('/api/v1/leads/{id}/replies', {
        params: { path: { id: leadId } },
        body: { message },
      });
      if (!data) throw toHttpError(response.status, error);
      return data.data;
    },
    onSuccess: (reply) => {
      addTurn(queryClient, turnsOptions(threadId, browserApi).queryKey, leadId, reply);
      // Một lời trả lời cho mọi câu đang chờ, và từ đây được thấy ảnh khách.
      void refreshThread(queryClient, leadId);
      return queryClient.invalidateQueries({ queryKey: inboxCountsKey });
    },
  });
}

/** Gửi lại mail đã hỏng của một lời. */
export function useRetryMail(threadId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, leadId }: Pick<Turn, 'id' | 'leadId'>) => {
      const { error, response } = await browserApi.PUT(
        '/api/v1/leads/{id}/replies/{replyId}/mail',
        {
          params: { path: { id: leadId, replyId: id } },
        },
      );
      if (!response.ok) throw toHttpError(response.status, error);
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: turnsOptions(threadId, browserApi).queryKey }),
  });
}

export function useHomeSets(clientId: string) {
  return useInfiniteQuery(homeSetsOptions(clientId, browserApi));
}

/** Gửi khách một bộ nhà. Trả mã trong link, chỉ có một lần này. */
export function useSendHomes(clientId: string) {
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: async (input: CreateHomeSetInput) => {
      const { data, error, response } = await browserApi.POST('/api/v1/leads/{id}/home-sets', {
        params: { path: { id: clientId } },
        body: input,
      });
      if (!data) throw toHttpError(response.status, error);
      return data.data;
    },
    onSuccess: () => {
      patchLead(queryClient, leadKeys.lists, clientId, { status: 'contacted' });
      void refreshThread(queryClient, clientId);
      return Promise.all([
        queryClient.invalidateQueries({ queryKey: leadKeys.allHomeSets }),
        queryClient.invalidateQueries({ queryKey: inboxCountsKey }),
      ]);
    },
  });
  /** Có căn vừa bán hoặc vừa gỡ trong lúc chọn. */
  const isHomeGone = isStatus(mutation.error, 404);
  return { ...mutation, isHomeGone };
}

export function useVisit(token: string) {
  const visit = useQuery(visitOptions(token, browserApi));
  // Thiếu mã hay mã hỏng thì API cũng trả 400.
  const isLinkInvalid = isStatus(visit.error, 400);
  return { ...visit, isLinkInvalid } as const;
}

export function useReplyVisit(token: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: AnswerTourInput) => {
      const { data, error, response } = await browserApi.POST('/api/v1/visit/reply', {
        body: { ...input, token },
      });
      if (!data) throw toHttpError(response.status, error);
      return data.data;
    },
    onSuccess: (visit) => queryClient.setQueryData(leadKeys.visit(token), visit),
  });
}
