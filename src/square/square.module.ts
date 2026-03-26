import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SquareClient } from 'square';
import { SQUARE_CLIENT } from './square.constants';
import { SquareService } from './square.service';

@Module({
  providers: [
    {
      provide: SQUARE_CLIENT,
      inject: [ConfigService],
      useFactory: (configService: ConfigService): SquareClient => {
        const env = configService.getOrThrow<string>('SQUARE_ENVIRONMENT');
        const token = configService.getOrThrow<string>('SQUARE_ACCESS_TOKEN');
        // Keep environment mapping explicit so production/sandbox selection is deterministic.
        const environment =
          env === 'sandbox'
            ? 'https://connect.squareupsandbox.com'
            : 'https://connect.squareup.com';

        return new SquareClient({
          token,
          baseUrl: environment,
        });
      },
    },
    SquareService,
  ],
  exports: [SquareService],
})
export class SquareModule {}
