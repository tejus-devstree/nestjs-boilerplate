import { Controller, Get, Header } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiExcludeEndpoint } from '@nestjs/swagger';
import { Public } from '../../../common/decorators/public.decorator';
import { resetPasswordPage } from './reset-password.page';

/**
 * Serves the page the emailed reset link opens.
 *
 * Sits outside the API prefix (see `excludePaths` in main.ts) so the link is a
 * clean `/reset-password?token=…`, is @Public() because whoever clicks it is by
 * definition logged out, and returns raw HTML rather than the response
 * envelope — a browser is the client here, not an app.
 */
@Controller()
export class ResetPasswordPageController {
    private readonly html: string;

    constructor(config: ConfigService) {
        // Rendered once: the page has no per-request content — the token stays
        // in the URL and is read by the browser.
        this.html = resetPasswordPage(`/${config.get<string>('apiPrefix')!}`);
    }

    @Public()
    @Get('reset-password')
    @ApiExcludeEndpoint()
    @Header('Content-Type', 'text/html; charset=utf-8')
    // A page carrying a single-use token should not sit in a shared cache.
    @Header('Cache-Control', 'no-store')
    page(): string {
        return this.html;
    }
}
