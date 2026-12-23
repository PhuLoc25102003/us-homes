import type { Logger } from '@nestjs/common';
import { describeMailError, type Mail, type MailService } from './mail.service';

/** Chờ gửi xong để nói đúng cho nhân viên: mail hỏng thì họ phải tự gửi link cho khách. */
export async function tryDeliver(
  service: Pick<MailService, 'deliver'>,
  logger: Logger,
  mail: Mail,
): Promise<boolean> {
  try {
    await service.deliver(mail);
    return true;
  } catch (error) {
    logger.error(`Không gửi được mail cho khách: ${describeMailError(error)}`);
    return false;
  }
}
