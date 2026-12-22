import { Injectable } from '@nestjs/common';
import type { CursorPagination } from '@homes/shared';
import { cursorPage, decodeCursor } from '../../common/base/pagination';
import { BrokeragesService } from '../brokerages/brokerages.service';
import { AgentsRepository } from './agents.repository';

@Injectable()
export class AgentsService {
  constructor(
    private readonly agents: AgentsRepository,
    private readonly brokerages: BrokeragesService,
  ) {}

  /** Agent của công ty đứng tên trang. Cursor hỏng thì trả từ đầu, như danh sách nhà. */
  async list({ cursor, limit }: CursorPagination) {
    const brokerage = await this.brokerages.findSite();
    const after = cursor ? decodeCursor(cursor) : null;
    const rows = brokerage
      ? await this.agents.listPublished({
          brokerageId: brokerage.id,
          after: after ? { name: String(after.name), id: String(after.id) } : null,
          take: limit + 1,
        })
      : [];
    const page = cursorPage(rows, limit, ({ displayName, id }) => ({ name: displayName, id }));
    return {
      ...page,
      data: page.data.map(({ id, displayName, licenseNumber, agentProfile }) => ({
        id,
        name: displayName,
        photoUrl: agentProfile?.photoUrl ?? null,
        bio: agentProfile?.bio ?? '',
        licenseNumber,
      })),
    };
  }
}
