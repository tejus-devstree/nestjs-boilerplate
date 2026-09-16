import { INestApplication, Logger, ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { apiReference } from '@scalar/nestjs-api-reference';
import figlet from 'figlet';
import { GlobalExceptionFilter } from './filters/global-exception.filter';
import { LoggingInterceptor } from './interceptors/logging.interceptor';

export interface BootstrapOptions {
    title: string;
    description?: string;
    version?: string;
    globalPrefix?: string; // default 'api/v1'
    docsPath?: string; // Swagger UI, default 'docs'
    scalarPath?: string; // Scalar API Reference, default 'reference'
    jsonPath?: string; // raw OpenAPI JSON, default 'openapi.json'
    healthPath?: string; // excluded from the prefix, default 'health_check'
    // Extra controller routes to serve outside the global prefix, given as
    // prefix-less paths exactly as setGlobalPrefix's `exclude` takes them.
    excludePaths?: string[];
    corsOrigins?: string[];
}

/**
 * Where setupApp() actually mounted things. Returned so main.ts can print the
 * URLs once the port is known — the paths live here, the port lives there, and
 * neither has to guess at the other's value.
 */
export interface AppEndpoints {
    globalPrefix: string;
    healthPath: string;
    docsPath: string;
    scalarPath: string;
    jsonPath: string;
}

// Applies every app-wide convention in one place: banner, prefix, validation,
// error filter, request logging, CORS, and the three doc surfaces. main.ts
// stays three lines; nothing here is per-feature.
export function setupApp(app: INestApplication, opts: BootstrapOptions): AppEndpoints {
    // Cosmetic startup banner; a missing font must never stop the app booting.
    try {
        console.log(figlet.textSync(opts.title, { font: 'DOS Rebel' }));
    } catch {
        console.log(opts.title);
    }

    const prefix = opts.globalPrefix ?? 'api/v1';
    const health = opts.healthPath ?? 'health_check';
    const docsPath = opts.docsPath ?? 'docs';
    const scalarPath = opts.scalarPath ?? 'reference';
    const jsonPath = opts.jsonPath ?? 'openapi.json';

    app.setGlobalPrefix(prefix, { exclude: [health, ...(opts.excludePaths ?? [])] });

    app.enableCors({
        origin: opts.corsOrigins?.length ? opts.corsOrigins : true,
        credentials: true,
    });

    app.useGlobalPipes(
        new ValidationPipe({
            whitelist: true, // strip properties with no DTO decorator
            forbidNonWhitelisted: true, // ...and 400 when the client sent one
            transform: true, // hand handlers real DTO instances
            transformOptions: { enableImplicitConversion: false },
        }),
    );

    // The envelope itself is per-route via @ApiResponseDto (so a raw-JSON route
    // stays possible); only errors and logging are wired globally.
    app.useGlobalFilters(new GlobalExceptionFilter());
    app.useGlobalInterceptors(new LoggingInterceptor());

    // SIGTERM from the process manager closes the DB pool before the process exits.
    app.enableShutdownHooks();

    const config = new DocumentBuilder()
        .setTitle(opts.title)
        .setDescription(opts.description ?? '')
        .setVersion(opts.version ?? '0.0.1')
        .addBearerAuth({ type: 'http', scheme: 'bearer', bearerFormat: 'JWT' }, 'bearer')
        // Auth is global, so the spec marks EVERY operation as secured; the
        // @Public() decorator clears the requirement on the routes that are
        // genuinely open. Spec and guard therefore always agree.
        .addSecurityRequirements('bearer')
        .addGlobalParameters(
            { name: 'Accept-Language', in: 'header', required: false, schema: { type: 'string', example: 'en' } },
            { name: 'App-Version', in: 'header', required: false, schema: { type: 'string', example: '1.0.0' } },
        )
        .build();

    // ONE spec, generated once from the DTOs and decorators, feeds all three
    // surfaces below — so Swagger UI, Scalar and the raw JSON can never drift.
    const document = SwaggerModule.createDocument(app, config);

    // Swagger UI at /<docsPath>, raw spec at /<jsonPath>. Both mount at
    // absolute paths, unaffected by the global prefix.
    SwaggerModule.setup(docsPath, app, document, {
        jsonDocumentUrl: jsonPath,
        customSiteTitle: `${opts.title} API — Swagger`,
        swaggerOptions: {
            // Keep the bearer token across reloads; re-pasting it after every
            // refresh is the main reason people stop using the UI.
            persistAuthorization: true,
            // Endpoints collapsed and alphabetical — the spec marks every route
            // as secured, so the list is long from day one.
            docExpansion: 'none',
            tagsSorter: 'alpha',
            operationsSorter: 'alpha',
            displayRequestDuration: true,
            filter: true,
        },
    });

    // Scalar API Reference at /<scalarPath>.
    //
    // Pointed at the JSON URL rather than handed the document object: with
    // `content` Scalar inlines the entire spec into its HTML, so a browser that
    // caches that page keeps serving a frozen snapshot and new endpoints appear
    // in Swagger (which fetches the spec) but not here. Fetching the same URL
    // both surfaces use makes the two incapable of disagreeing.
    app.use(
        `/${scalarPath}`,
        apiReference({
            url: `/${jsonPath}`,
            theme: 'purple',
            metaData: { title: `${opts.title} API Reference` },
            // Ready-to-paste examples in the language a client dev is using.
            hiddenClients: ['unirest', 'httpie'],
        }),
    );

    return { globalPrefix: prefix, healthPath: health, docsPath, scalarPath, jsonPath };
}

/**
 * Prints every URL the service exposes, once it is actually listening. Saves
 * guessing at the docs path, and makes a changed API_PREFIX obvious in the
 * first lines of the log rather than in a 404 later.
 */
export function logEndpoints(endpoints: AppEndpoints, port: number, host = 'localhost'): void {
    const logger = new Logger('Bootstrap');
    const base = `http://${host}:${port}`;

    logger.log(`API             ${base}/${endpoints.globalPrefix}`);
    logger.log(`Health check    ${base}/${endpoints.healthPath}`);
    logger.log(`Swagger UI      ${base}/${endpoints.docsPath}`);
    logger.log(`Scalar docs     ${base}/${endpoints.scalarPath}`);
    logger.log(`OpenAPI JSON    ${base}/${endpoints.jsonPath}`);
}
