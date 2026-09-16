export interface SendMailInput {
    to: string;
    subject: string;
    html: string;
    /** Plain-text alternative. Worth sending: some clients prefer it, and spam filters like seeing it. */
    text?: string;
}

/**
 * The mail seam. Everything that sends email — verification codes today,
 * password resets and invites later — depends on THIS class, never on a
 * provider SDK.
 *
 * One abstract class, a driver per backend, and
 * the binding chosen once at boot from config. Swapping SMTP for an HTTP API, or
 * running with no provider at all, touches one file and no caller.
 *
 * Implementations must treat a provider failure as a thrown error. A send that
 * quietly does nothing is worse than one that fails loudly, because the user is
 * left waiting for a code that was never going to arrive.
 */
export abstract class MailService {
    abstract send(input: SendMailInput): Promise<void>;
}
