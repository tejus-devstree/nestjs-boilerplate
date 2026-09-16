import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { Request } from 'express';

/**
 * Per-request client context, read from headers instead of query params:
 *   Accept-Language → language   (base code, e.g. "en" from "en-US,en;q=0.9")
 *   App-Version     → appVersion (e.g. "1.4.2")
 */
export interface ClientContextData {
    language: string;
    appVersion: string | null;
}

const DEFAULT_LANGUAGE = 'en';

// "en-US,en;q=0.9" → "en". Falls back to the default when absent/unparseable.
export function parseAcceptLanguage(header?: string): string {
    if (!header) return DEFAULT_LANGUAGE;
    const first = header.split(',')[0]?.split(';')[0]?.trim();
    const base = first?.split('-')[0]?.toLowerCase();
    return base || DEFAULT_LANGUAGE;
}

function headerValue(raw: string | string[] | undefined): string | null {
    const value = Array.isArray(raw) ? raw[0] : raw;
    const trimmed = value?.trim();
    return trimmed ? trimmed : null;
}

export const ClientContext = createParamDecorator((_data: unknown, ctx: ExecutionContext): ClientContextData => {
    const headers = ctx.switchToHttp().getRequest<Request>().headers;
    return {
        language: parseAcceptLanguage(headers['accept-language']),
        appVersion: headerValue(headers['app-version']),
    };
});
