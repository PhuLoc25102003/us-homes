import { Global, Module } from '@nestjs/common';
import { AccountMailer } from '../../common/auth/account-mailer';
import { MailService } from './mail.service';

@Global()
@Module({
  providers: [{ provide: AccountMailer, useClass: MailService }],
  exports: [AccountMailer],
})
export class MailModule {}
