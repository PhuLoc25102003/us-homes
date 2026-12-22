import type { Agent } from '@homes/shared';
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
