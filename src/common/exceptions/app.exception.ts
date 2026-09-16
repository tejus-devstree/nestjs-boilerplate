import { HttpException, HttpStatus } from '@nestjs/common';
import { MESSAGE_CODE } from '../constants/message-code.enum';

// Throw a MESSAGE_CODE with a status instead of a hard-coded English string —
// GlobalExceptionFilter resolves the code to text on the way out.
//   throw new AppException(MESSAGE_CODE.INVALID_CREDENTIALS, HttpStatus.UNAUTHORIZED);
export class AppException extends HttpException {
    constructor(code: MESSAGE_CODE | string, status: HttpStatus = HttpStatus.BAD_REQUEST, errors?: unknown) {
        super({ message: code, ...(errors ? { errors } : {}) }, status);
    }
}
