import { Module } from '@nestjs/common';
import { CacheModule } from '@nestjs/cache-manager';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { LoggerModule } from 'nestjs-pino';
import * as Joi from 'joi';
import { redisStore } from 'cache-manager-redis-yet';
import { randomUUID } from 'crypto';
import type { IncomingMessage, ServerResponse } from 'http';
import { LocationsModule } from './locations/locations.module';
import { CatalogModule } from './catalog/catalog.module';
import { SquareModule } from './square/square.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validationSchema: Joi.object({
        PORT: Joi.number().default(3000),
        SQUARE_ACCESS_TOKEN: Joi.string().required(),
        SQUARE_ENVIRONMENT: Joi.string()
          .valid('sandbox', 'production')
          .required(),
        REDIS_URL: Joi.string().uri().optional(),
        CORS_ORIGIN: Joi.string().optional(),
      }),
    }),
    LoggerModule.forRoot({
      pinoHttp: {
        level: 'info',
        customAttributeKeys: {
          responseTime: 'duration',
        },
        serializers: {
          req: (req: IncomingMessage & { url?: string; method?: string }) => ({
            method: req.method,
            path: req.url,
          }),
          res: (res: ServerResponse & { statusCode?: number }) => ({
            statusCode: res.statusCode,
          }),
        },
        // Prevent logging full req/res objects.
        redact: {
          paths: [
            'req.headers',
            'req.remoteAddress',
            'req.remotePort',
            'res.headers',
          ],
          remove: true,
        },
        genReqId: (req, res) => {
          const incoming = req.headers['x-request-id'];
          const requestId = Array.isArray(incoming)
            ? incoming[0]
            : (incoming ?? randomUUID());
          res.setHeader('x-request-id', requestId);
          return requestId;
        },
      },
    }),
    CacheModule.registerAsync({
      isGlobal: true,
      inject: [ConfigService],
      useFactory: async (configService: ConfigService) => {
        const redisUrl = configService.get<string>('REDIS_URL');
        if (redisUrl) {
          // Prefer Redis when configured so cache survives process restarts.
          return {
            store: await redisStore({ url: redisUrl }),
            ttl: 60_000,
          };
        }
        // Fallback for local/dev environments without Redis.
        return {
          ttl: 60_000,
          max: 500,
        };
      },
    }),
    SquareModule,
    LocationsModule,
    CatalogModule,
  ],
})
export class AppModule {}
