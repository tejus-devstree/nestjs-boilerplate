import { HttpStatus, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createTransport, Transporter } from 'nodemailer';
import { MESSAGE_CODE } from '../../../common/constants/message-code.enum';
import { AppException } from '../../../common/exceptions/app.exception';
import { MailService, SendMailInput } from '../mail.service';

/**
 * Sends through any SMTP server (SES SMTP, Gmail/Workspace, Mailgun, Postfix…).
 *
 * One pooled transport for the life of the process, so each email reuses an
 * open connection instead of paying a TLS handshake per send. `sendMail()`
 * rejects on a refused send, and that rejection is turned into a real
 * exception — never swallowed.
 */
@Injectable()
export class SmtpMailService extends MailService {
    private readonly logger = new Logger('SmtpMailService');
    private readonly transporter: Transporter;
    private readonly from: string;

    constructor(config: ConfigService) {
        super();
        this.from = config.get<string>('mail.from')!;

        const user = config.get<string>('mail.smtp.user');
        this.transporter = createTransport({
            pool: true,
            host: config.get<string>('mail.smtp.host'),
            port: config.get<number>('mail.smtp.port'),
            // true = TLS from the first byte (port 465); false = STARTTLS upgrade (587).
            secure: config.get<boolean>('mail.smtp.secure'),
            // Some relays accept unauthenticated mail from trusted hosts.
            auth: user ? { user, pass: config.get<string>('mail.smtp.pass') } : undefined,
        });
    }

    async send(input: SendMailInput): Promise<void> {
        try {
            const info = await this.transporter.sendMail({
                from: this.from,
                to: input.to,
                subject: input.subject,
                html: input.html,
                text: input.text,
            });
            this.logger.log(`Sent "${input.subject}" to ${input.to} (id ${info.messageId ?? 'unknown'})`);
        } catch (error) {
            // Log the server's reason; return a generic one. The caller can do
            // nothing with "535 authentication failed", and the client should
            // not be told about our mail setup.
            this.logger.error(`SMTP refused the message to ${input.to}: ${(error as Error).message}`);
            throw new AppException(MESSAGE_CODE.MAIL_SEND_FAILED, HttpStatus.SERVICE_UNAVAILABLE);
        }
    }
}
