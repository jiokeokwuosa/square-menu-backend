import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { ApiErrorResponse } from '../types/api-error-response.type';

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const payload = exception.getResponse();
      response.status(status).json(payload);
      return;
    }

    const fallback: ApiErrorResponse = {
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      message: 'Internal server error',
      code: 'INTERNAL_SERVER_ERROR',
      details:
        exception instanceof Error
          ? { name: exception.name, message: exception.message }
          : undefined,
    };

    // Keep this log simple and structured for centralized log collection.
    console.error(
      JSON.stringify({
        level: 'error',
        path: request.path,
        method: request.method,
        error: fallback,
      }),
    );

    response.status(HttpStatus.INTERNAL_SERVER_ERROR).json(fallback);
  }
}
