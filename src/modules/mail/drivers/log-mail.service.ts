import { Injectable, Logger } from '@nestjs/common';
import { MailService, SendMailInput } from '../mail.service';

/**
 * Development driver: writes the message to the log instead of sending it.
 *
 * The default, so a fresh clone can complete the signup flow with no provider
 * account and no API key. It prints secrets — verification codes travel in
 * these bodies — which is why boot warns about it and why MAIL_DRIVER must be
 * `smtp` anywhere real.
 */
@Injectable()
export class LogMailService extends MailService {
    private readonly logger = new Logger('LogMailService');

    send(input: SendMailInput): Promise<void> {
        this.logger.warn(`email to ${input.to} — ${input.subject}\n${input.text ?? input.html}`);
        return Promise.resolve();
    }
}
