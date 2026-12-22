import { Global, Module } from '@nestjs/common';
import { AccountMailer } from '../../common/auth/account-mailer';
import { MailService } from './mail.service';

@Global()
@Module({
  providers: [MailService, { provide: AccountMailer, useExisting: MailService }],
  exports: [AccountMailer, MailService],
})
export class MailModule {}
