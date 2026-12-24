import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import type { LiveSignal } from '@homes/shared';
import type { WebSocket } from 'ws';
import type { Env } from '../../config/env';

const AUDIENCE = 'live';
const TICKET_SECONDS = 30;
/** Mỗi tab một đường. Nhiều hơn mức này thì đường cũ nhất nhường chỗ. */
const MAX_PER_USER = 10;

export interface LiveMember {
  userId: string;
  brokerageId: string | null;
}

interface LiveNews {
  brokerageId?: string | null;
  userIds?: string[];
  leadId?: string;
  requestId?: string;
}

/**
 * Báo "có việc mới" tới trình duyệt đang mở, trong chính tiến trình này. Trình duyệt vẫn tự hỏi lại
 * theo chu kỳ, nên mất một tín hiệu thì chỉ thấy tin muộn hơn, không mất tin.
 */
@Injectable()
export class LiveService {
  private readonly logger = new Logger(LiveService.name);
  private readonly tokens = new JwtService();
  private readonly members = new Map<WebSocket, LiveMember>();

  constructor(private readonly config: ConfigService<Env, true>) {}

  /** Cookie phiên không tới được API khi web nằm ở tên miền khác, nên đường này dùng vé riêng. */
  ticket({ userId, brokerageId }: LiveMember): Promise<string> {
    return this.tokens.signAsync(
      { brokerageId },
      {
        secret: this.config.get('AUTH_SECRET', { infer: true }),
        subject: userId,
        audience: AUDIENCE,
        expiresIn: TICKET_SECONDS,
      },
    );
  }

  /** `null` khi vé sai, hết hạn hoặc là mã của việc khác. */
  async readTicket(ticket: string): Promise<LiveMember | null> {
    const payload = await this.tokens
      .verifyAsync<{ sub?: unknown; brokerageId?: unknown }>(ticket, {
        secret: this.config.get('AUTH_SECRET', { infer: true }),
        audience: AUDIENCE,
      })
      .catch(() => null);
    if (typeof payload?.sub !== 'string') return null;
    const { sub, brokerageId } = payload;
    return { userId: sub, brokerageId: typeof brokerageId === 'string' ? brokerageId : null };
  }

  join(socket: WebSocket, member: LiveMember): void {
    const mine = [...this.members].filter(([, { userId }]) => userId === member.userId);
    if (mine.length >= MAX_PER_USER) mine[0]![0].close();
    this.members.set(socket, member);
  }

  leave(socket: WebSocket): void {
    this.members.delete(socket);
  }

  /** Nhân viên của công ty, cùng những người được nêu tên. */
  changed({ brokerageId, userIds = [], leadId, requestId }: LiveNews) {
    const signal = JSON.stringify({ type: 'changed', leadId, requestId } satisfies LiveSignal);
    for (const [socket, member] of this.members) {
      const isColleague = Boolean(brokerageId) && member.brokerageId === brokerageId;
      if (isColleague || userIds.includes(member.userId)) socket.send(signal);
    }
  }

  /**
   * Báo những người mà `find` chọn trong số đang mở web. Không ai mở thì không hỏi database. Việc
   * chính đã lưu xong rồi, nên hỏng ở đây chỉ ghi log.
   */
  async changedFor(find: (onlineIds: string[]) => Promise<string[]>): Promise<void> {
    const onlineIds = [...new Set([...this.members.values()].map(({ userId }) => userId))];
    if (onlineIds.length === 0) return;
    try {
      this.changed({ userIds: await find(onlineIds) });
    } catch (error) {
      this.logger.error(
        'Không báo được việc mới',
        error instanceof Error ? error.stack : undefined,
      );
    }
  }
}
