import { infiniteQueryOptions, queryOptions } from '@tanstack/react-query';
import type { Agent } from '@homes/shared';
import { accountKey } from '@/lib/api/account-key';
import { toHttpError } from '@/lib/api/http-error';
import { orNull } from '@/lib/api/or-null';
import type { Api } from '@/lib/api/types';

/** Công ty đứng tên trang, cho footer. `null` khi chưa cấu hình hoặc không tải được. */
export async function fetchSiteBrokerage(api: Api) {
  return (await orNull(api.GET('/api/v1/brokerages/site')))?.data ?? null;
}

/** Mọi agent đã đăng hồ sơ, gọi ở server. `null` khi không tải được. */
export async function fetchAgents(api: Api): Promise<Agent[] | null> {
  const agents: Agent[] = [];
  let cursor: string | undefined;
  do {
    const page = await orNull(
      api.GET('/api/v1/agents', { params: { query: { limit: 50, cursor } } }),
    );
    if (!page) return null;
    agents.push(...page.data);
    cursor = page.meta.nextCursor ?? undefined;
  } while (cursor);
  return agents;
}

export const agentKeys = {
  profile: [...accountKey, 'agent-profile'] as const,
  staff: [...accountKey, 'staff'] as const,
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

/** Nhân viên mà người đang đăng nhập quản lý. */
export function staffOptions(api: Api) {
  return infiniteQueryOptions({
    queryKey: agentKeys.staff,
    initialPageParam: undefined as string | undefined,
    queryFn: async ({ pageParam, signal }) => {
      const { data, error, response } = await api.GET('/api/v1/agents/staff', {
        params: { query: { cursor: pageParam } },
        signal,
      });
      if (!data) throw toHttpError(response.status, error);
      return data;
    },
    getNextPageParam: (last) => last.meta.nextCursor ?? undefined,
  });
}
