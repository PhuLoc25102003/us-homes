import type { IncomingMessage } from 'node:http';
import type { BeforeApplicationShutdown } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Interval } from '@nestjs/schedule';
import { WebSocketGateway, WebSocketServer, type OnGatewayConnection } from '@nestjs/websockets';
import { LIVE_PATH, type LiveSignal } from '@homes/shared';
import type { Server, WebSocket } from 'ws';
import { parseCorsOrigins, type Env } from '../../config/env';
import { LiveService } from './live.service';

const TICKET_WAIT_MS = 10_000;
const PING_MS = 30_000;
/** Mã đóng "vi phạm chính sách" của RFC 6455. */
const REFUSED = 1008;

/** Guard của HTTP không chạy ở đây: nơi gọi và vé được kiểm ngay trong `handleConnection`. */
@WebSocketGateway({ path: LIVE_PATH, maxPayload: 2048 })
export class LiveGateway implements OnGatewayConnection<WebSocket>, BeforeApplicationShutdown {
  @WebSocketServer() private readonly server!: Server;
  private readonly trustedOrigins: Set<string>;
  /** Đường đã trả lời lần hỏi thăm gần nhất. */
  private readonly alive = new WeakSet<WebSocket>();

  constructor(
    private readonly live: LiveService,
    config: ConfigService<Env, true>,
  ) {
    this.trustedOrigins = new Set(parseCorsOrigins(config.get('CORS_ORIGINS', { infer: true })));
  }

  handleConnection(socket: WebSocket, request: IncomingMessage): void {
    if (!this.trustedOrigins.has(request.headers.origin ?? '')) {
      socket.close(REFUSED);
      return;
    }
    this.alive.add(socket);
    socket.on('pong', () => this.alive.add(socket));
    const timer = setTimeout(() => socket.close(REFUSED), TICKET_WAIT_MS);
    socket.on('close', () => {
      clearTimeout(timer);
      this.live.leave(socket);
    });
    // Chỉ tin đầu tiên có nghĩa: sau đó đường này chỉ đi từ server xuống.
    socket.once('message', (data: Buffer) => {
      clearTimeout(timer);
      void this.admit(socket, data.toString());
    });
  }

  private async admit(socket: WebSocket, ticket: string): Promise<void> {
    const member = await this.live.readTicket(ticket);
    // Có thể đã đóng trong lúc kiểm vé.
    if (socket.readyState !== socket.OPEN) return;
    if (!member) {
      socket.close(REFUSED);
      return;
    }
    this.live.join(socket, member);
    const signal = JSON.stringify({ type: 'ready' } satisfies LiveSignal);
    socket.send(signal);
  }

  /** Giữ đường mở qua proxy, và dọn đường của máy đã tắt hay mất mạng. */
  @Interval(PING_MS)
  ping(): void {
    for (const socket of this.server.clients) {
      if (this.alive.delete(socket)) socket.ping();
      else socket.terminate();
    }
  }

  beforeApplicationShutdown(): void {
    for (const socket of this.server.clients) socket.terminate();
  }
}
