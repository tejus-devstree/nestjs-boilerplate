import { Global, Logger, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { MailDriver } from '../../common/constants/enum';
import { LogMailService } from './drivers/log-mail.service';
import { SmtpMailService } from './drivers/smtp-mail.service';
import { MailService } from './mail.service';

/**
 * Binds the abstract MailService to one driver, chosen at boot from MAIL_DRIVER.
 * Consumers inject `MailService` and never learn which one they got.
 *
 * @Global so feature modules don't each import it — mail is infrastructure,
 * like the database connection.
 */
@Global()
@Module({
    imports: [ConfigModule],
    providers: [
        {
            provide: MailService,
            inject: [ConfigService],
            useFactory: (config: ConfigService): MailService => {
                if (config.get<string>('mail.driver') === MailDriver.SMTP) {
                    return new SmtpMailService(config);
                }

                new Logger('MailModule').warn('MAIL_DRIVER=log — emails (including verification codes) are written to the log, not sent. Not for production.');
                return new LogMailService();
            },
        },
    ],
    exports: [MailService],
})
export class MailModule {}
