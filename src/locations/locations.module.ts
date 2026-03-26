import { Module } from '@nestjs/common';
import { SquareModule } from '../square/square.module';
import { LocationsController } from './locations.controller';
import { LocationsService } from './locations.service';

@Module({
  imports: [SquareModule],
  controllers: [LocationsController],
  providers: [LocationsService],
})
export class LocationsModule {}
