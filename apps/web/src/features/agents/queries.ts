import { infiniteQueryOptions, queryOptions } from '@tanstack/react-query';
import { agentSummarySchema, type AgentSummary, type StaffQuery } from '@homes/shared';
import { accountKey } from '@/lib/api/account-key';
import { toHttpError } from '@/lib/api/http-error';
import { orNull } from '@/lib/api/or-null';
import type { Api } from '@/lib/api/types';

/** Công ty đứng tên trang, cho footer. `null` khi chưa cấu hình hoặc không tải được. */
export async function fetchSiteBrokerage(api: Api) {
  return (await orNull(api.GET('/api/v1/brokerages/site')))?.data ?? null;
}

/** Mọi agent đã đăng hồ sơ, gọi ở server. `null` khi không tải được. */
export async function fetchAgents(api: Api): Promise<AgentSummary[] | null> {
  const agents: AgentSummary[] = [];
  let cursor: string | undefined;
  do {
    const page = await orNull(
      api.GET('/api/v1/agents', { params: { query: { limit: 50, cursor } } }),
    );
    if (!page) return null;
    agents.push(...page.data.map((agent) => agentSummarySchema.parse(agent)));
    cursor = page.meta.nextCursor ?? undefined;
  } while (cursor);
  return agents;
}

export const agentKeys = {
  profile: [...accountKey, 'agent-profile'] as const,
  staff: [...accountKey, 'staff'] as const,
  staffMember: (id: string) => [...accountKey, 'staff-member', id] as const,
  colleagues: [...accountKey, 'colleagues'] as const,
  staffInvites: [...accountKey, 'staff-invites'] as const,
  brokerage: [...accountKey, 'brokerage'] as const,
};

/** Hồ sơ của người đang đăng nhập, kể cả khi chưa đăng. */
export function agentProfileOptions(api: Api) {
  return queryOptions({
    queryKey: agentKeys.profile,
    queryFn: async ({ signal }) => {
      const { data, error, response } = await api.GET('/api/v1/agents/me', { signal });
      if (!data) throw toHttpError(response.status, error);
      return data.data;
    },
  });
}

/** Đồng nghiệp trực thay cho mình được. */
export function colleaguesOptions(api: Api) {
  return queryOptions({
    queryKey: agentKeys.colleagues,
    queryFn: async ({ signal }) => {
      const { data, error, response } = await api.GET('/api/v1/agents/me/colleagues', { signal });
      if (!data) throw toHttpError(response.status, error);
      return data.data;
    },
  });
}

/** Công ty của quản lý đang đăng nhập. */
export function brokerageOptions(api: Api) {
  return queryOptions({
    queryKey: agentKeys.brokerage,
    queryFn: async ({ signal }) => {
      const { data, error, response } = await api.GET('/api/v1/brokerages/mine', { signal });
      if (!data) throw toHttpError(response.status, error);
      return data.data;
    },
  });
}

export type StaffFilter = Pick<StaffQuery, 'text' | 'role'>;

/** Nhân viên mà người đang đăng nhập quản lý. */
export function staffOptions(api: Api, filter: StaffFilter = { text: '' }) {
  return infiniteQueryOptions({
    queryKey: [...agentKeys.staff, filter],
    initialPageParam: undefined as string | undefined,
    queryFn: async ({ pageParam, signal }) => {
      const { data, error, response } = await api.GET('/api/v1/agents/staff', {
        // Trang dài nhất: hộp gỡ người cần cả danh sách để chọn người nhận.
        params: { query: { ...filter, cursor: pageParam, limit: 50 } },
        signal,
      });
      if (!data) throw toHttpError(response.status, error);
      return data;
    },
    getNextPageParam: (last) => last.meta.nextCursor ?? undefined,
  });
}

export function staffMemberOptions(id: string, api: Api) {
  return queryOptions({
    queryKey: agentKeys.staffMember(id),
    queryFn: async ({ signal }) => {
      const { data, error, response } = await api.GET('/api/v1/agents/staff/{id}', {
        params: { path: { id } },
        signal,
      });
      if (!data) throw toHttpError(response.status, error);
      return data.data;
    },
  });
}

export function staffInvitesOptions(api: Api) {
  return queryOptions({
    queryKey: agentKeys.staffInvites,
    queryFn: async ({ signal }) => {
      const { data, error, response } = await api.GET('/api/v1/agents/staff/invites', { signal });
      if (!data) throw toHttpError(response.status, error);
      return data.data;
    },
  });
}
