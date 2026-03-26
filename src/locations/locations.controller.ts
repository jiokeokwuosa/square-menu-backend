import { Controller, Get } from '@nestjs/common';
import { LocationsService } from './locations.service';
import { LocationsResponse } from './types/location-response.type';

@Controller('locations')
export class LocationsController {
  constructor(private readonly locationsService: LocationsService) {}

  /**
   * Returns active seller locations in a frontend-friendly shape.
   */
  @Get()
  getLocations(): Promise<LocationsResponse> {
    return this.locationsService.listActiveLocations();
  }
}
