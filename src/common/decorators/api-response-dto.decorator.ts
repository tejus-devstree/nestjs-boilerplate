import { applyDecorators, HttpCode, HttpStatus, UseInterceptors } from '@nestjs/common';
import { ApiExtraModels, ApiResponse, getSchemaPath } from '@nestjs/swagger';
import { ResponseType } from '../constants/response-type.enum';
import { BaseResponseDto } from '../dtos/base-response.dto';
import { getMessage, MESSAGE_CODE } from '../constants/message-code.enum';
import { ResponseDtoInterceptor } from '../interceptors/response.interceptor';

// Documented body for each error status, using the same wording the
// GlobalExceptionFilter would actually send.
const MESSAGE_CODE_BY_STATUS: Partial<Record<HttpStatus, MESSAGE_CODE>> = {
    [HttpStatus.BAD_REQUEST]: MESSAGE_CODE.BAD_REQUEST,
    [HttpStatus.UNAUTHORIZED]: MESSAGE_CODE.UNAUTHORIZED,
    [HttpStatus.FORBIDDEN]: MESSAGE_CODE.FORBIDDEN,
    [HttpStatus.NOT_FOUND]: MESSAGE_CODE.NOT_FOUND,
    [HttpStatus.CONFLICT]: MESSAGE_CODE.CONFLICT,
    [HttpStatus.TOO_MANY_REQUESTS]: MESSAGE_CODE.TOO_MANY_REQUESTS,
    // Only one thing answers 423: a login or verification on a disabled account.
    [HttpStatus.LOCKED]: MESSAGE_CODE.ACCOUNT_SUSPENDED,
    [HttpStatus.INTERNAL_SERVER_ERROR]: MESSAGE_CODE.INTERNAL_ERROR,
};

// An example error envelope for a status, mirroring GlobalExceptionFilter's
// output shape: { success, statusCode, message, errors?, path }.
function errorEnvelopeExample(status: HttpStatus): Record<string, unknown> {
    const example: Record<string, unknown> = {
        success: false,
        statusCode: status,
        message: getMessage(MESSAGE_CODE_BY_STATUS[status] ?? MESSAGE_CODE.INTERNAL_ERROR),
        path: '/api/v1/...',
    };
    // 400s from the validation pipe carry a field-level errors array.
    if (status === HttpStatus.BAD_REQUEST) {
        example.errors = ['field must not be empty'];
    }
    return example;
}

function apiErrorResponse(status: HttpStatus) {
    return ApiResponse({
        status,
        description: HttpStatus[status],
        schema: { type: 'object', example: errorEnvelopeExample(status) },
    });
}

/**
 * Single decorator wiring a route's outbound path: status code, envelope
 * serialization (interceptor) and Swagger docs.
 *
 *   @ApiResponseDto(UserProfileResponseDto, HttpStatus.OK, MESSAGE_CODE.SUCCESS)
 *
 * A route WITHOUT it returns raw JSON — that's the escape hatch for redirects,
 * file streams and health checks.
 */
export const ApiResponseDto = <T extends new (...args: any[]) => any>(
    dto: T,
    status: HttpStatus,
    messageCode: string,
    responseType: ResponseType = ResponseType.OBJECT,
    possibleErrors: HttpStatus[] = [],
) => {
    const dataSchema =
        responseType === ResponseType.ARRAY || responseType === ResponseType.PAGINATED
            ? { type: 'array', items: { $ref: getSchemaPath(dto) } }
            : { $ref: getSchemaPath(dto) };

    const decorators = [
        HttpCode(status),
        UseInterceptors(new ResponseDtoInterceptor(dto, messageCode)),
        ApiExtraModels(BaseResponseDto, dto),
        ApiResponse({
            status,
            schema: {
                allOf: [{ $ref: getSchemaPath(BaseResponseDto) }, { properties: { data: dataSchema } }],
            },
        }),
    ];

    // 401 is always documented: authentication is global, so every route that
    // isn't @Public() can return it. Plus any route-specific errors.
    const errorStatuses = Array.from(new Set<HttpStatus>([HttpStatus.UNAUTHORIZED, ...possibleErrors]));
    for (const err of errorStatuses) {
        decorators.push(apiErrorResponse(err));
    }

    return applyDecorators(...decorators);
};
