import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { SquareClient, SquareError } from 'square';
import { ApiException } from '../common/exceptions/api.exception';
import { SQUARE_CLIENT } from './square.constants';

interface SquareErrorDetail {
  code?: string;
  detail?: string;
}

interface SquareErrorBody {
  errors?: SquareErrorDetail[];
}

@Injectable()
export class SquareService {
  constructor(
    @Inject(SQUARE_CLIENT)
    private readonly client: SquareClient,
  ) {}

  /**
   * Exposes the configured Square SDK client to feature services.
   */
  getClient(): SquareClient {
    return this.client;
  }

  /**
   * Converts upstream Square/transport errors into stable API exceptions.
   */
  mapSquareError(error: unknown, fallbackMessage: string): never {
    if (error instanceof SquareError) {
      const body = error.body as SquareErrorBody | undefined;
      // Surface the most actionable Square message while preserving raw details.
      const squareMessage =
        body?.errors?.[0]?.detail ?? body?.errors?.[0]?.code ?? fallbackMessage;
      throw new ApiException(
        squareMessage,
        this.mapSquareStatus(error.statusCode ?? HttpStatus.BAD_GATEWAY),
        'SQUARE_API_ERROR',
        body?.errors,
      );
    }

    if (error instanceof Error) {
      throw new ApiException(
        error.message,
        HttpStatus.BAD_GATEWAY,
        'UPSTREAM_REQUEST_FAILED',
      );
    }

    throw new ApiException(
      fallbackMessage,
      HttpStatus.BAD_GATEWAY,
      'UPSTREAM_REQUEST_FAILED',
    );
  }

  /**
   * Maps Square HTTP status codes to the outward API status semantics.
   */
  private mapSquareStatus(statusCode: number): HttpStatus {
    // Treat upstream 4xx as bad request to caller; everything else is gateway failure.
    if (statusCode >= 400 && statusCode < 500) {
      return HttpStatus.BAD_REQUEST;
    }
    return HttpStatus.BAD_GATEWAY;
  }
}
