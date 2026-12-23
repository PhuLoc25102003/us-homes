import { Global, Module } from '@nestjs/common';
import { AccountMailer } from '../../common/auth/account-mailer';
import { DigestService } from './digest.service';
import { MailService } from './mail.service';

@Global()
@Module({
  providers: [MailService, DigestService, { provide: AccountMailer, useExisting: MailService }],
  exports: [AccountMailer, DigestService, MailService],
})
export class MailModule {}
