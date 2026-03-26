import { HttpException, HttpStatus } from '@nestjs/common';
import { ApiErrorResponse } from '../types/api-error-response.type';

export class ApiException extends HttpException {
  constructor(
    message: string,
    statusCode: HttpStatus,
    code: string,
    details?: unknown,
  ) {
    const body: ApiErrorResponse = {
      statusCode,
      message,
      code,
      details,
    };
    super(body, statusCode);
  }
}
