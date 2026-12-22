import { once } from 'node:events';
import { createServer, type AddressInfo, type Server } from 'node:net';
import { Logger } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Env } from '../src/config/env';
import { MailService } from '../src/infrastructure/mail/mail.service';

let server: Server;
let mail: MailService;
afterEach(() => {
  mail.onModuleDestroy();
  server.close();
  vi.restoreAllMocks();
});

/** Máy chủ SMTP tối thiểu. `reject` để từ chối người nhận. */
async function start({ reject = false } = {}) {
  let received = '';
  let done = () => {};
  const finished = new Promise<void>((resolve) => (done = resolve));
  server = createServer((socket) => {
    let isData = false;
    socket.write('220 test\r\n');
    socket.on('data', (chunk) => {
      const text = chunk.toString();
      received += text;
      if (isData) {
        if (!text.endsWith('\r\n.\r\n')) return;
        isData = false;
        socket.write('250 ok\r\n');
        done();
      } else if (text.startsWith('DATA')) {
        isData = true;
        socket.write('354 go\r\n');
      } else {
        socket.write(reject && text.startsWith('RCPT') ? '550 no\r\n' : '250 ok\r\n');
      }
    });
    socket.on('error', () => undefined);
  }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  const values: Partial<Env> = {
    SMTP_URL: `smtp://127.0.0.1:${(server.address() as AddressInfo).port}`,
    MAIL_FROM: 'Homes <no-reply@example.com>',
  };
  mail = new MailService({
    get: (key: keyof Env) => values[key],
  } as unknown as ConfigService<Env, true>);
  return { finished, received: () => received };
}
const URL = 'https://example.com/verify-email?token=secret-token';

describe('MailService', () => {
  it('gửi mail có người gửi, người nhận và link', async () => {
    const smtp = await start();
    mail.sendAccountMail('verifyEmail', 'ann@example.com', 'en', URL);
    await smtp.finished;
    expect(smtp.received()).toContain('MAIL FROM:<no-reply@example.com>');
    expect(smtp.received()).toContain('RCPT TO:<ann@example.com>');
    expect(smtp.received()).toContain('Subject: Confirm your email');
    expect(smtp.received().replace(/=\r\n/g, '')).toContain('secret-token');
  });

  it('mail báo nhà mới có link huỷ nhận một chạm; gửi hỏng thì báo cho nơi gọi', async () => {
    const message = { to: 'ann@example.com', subject: 'New', text: 'x', html: 'x' };
    const smtp = await start();
    await mail.deliver({ ...message, unsubscribeUrl: 'https://api.example.com/stop?token=t' });
    expect(smtp.received()).toContain('List-Unsubscribe: <https://api.example.com/stop?token=t>');
    expect(smtp.received()).toContain('List-Unsubscribe-Post: List-Unsubscribe=One-Click');
    mail.onModuleDestroy();
    server.close();
    await start({ reject: true });
    await expect(mail.deliver(message)).rejects.toThrow();
  });

  it('gửi hỏng thì không ném lỗi, log không có địa chỉ hay mã', async () => {
    const log = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    await start({ reject: true });
    mail.sendAccountMail('verifyEmail', 'ann@example.com', 'en', URL);
    await vi.waitFor(() => expect(log).toHaveBeenCalled());
    expect(JSON.stringify(log.mock.calls)).toContain('550');
    expect(JSON.stringify(log.mock.calls)).not.toMatch(/ann@|secret-token/);
  });
});
