import { Module } from '@nestjs/common';
import { SquareModule } from '../square/square.module';
import { CatalogController } from './catalog.controller';
import { CatalogService } from './catalog.service';

@Module({
  imports: [SquareModule],
  controllers: [CatalogController],
  providers: [CatalogService],
})
export class CatalogModule {}
