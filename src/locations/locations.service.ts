import { CACHE_MANAGER, Cache } from '@nestjs/cache-manager';
import { Inject, Injectable } from '@nestjs/common';
import { ListLocationsResponse, Location } from 'square';
import { SquareService } from '../square/square.service';
import {
  LocationItem,
  LocationsResponse,
} from './types/location-response.type';

@Injectable()
export class LocationsService {
  constructor(
    private readonly squareService: SquareService,
    @Inject(CACHE_MANAGER) private readonly cacheManager: Cache,
  ) {}

  /**
   * Returns active seller locations in the simplified API response shape.
   * Results are cached to reduce repeated Square API calls.
   */
  async listActiveLocations(): Promise<LocationsResponse> {
    const cacheKey = 'locations:active';
    const cached = await this.cacheManager.get<LocationsResponse>(cacheKey);
    if (cached) {
      return cached;
    }

    try {
      const client = this.squareService.getClient();
      const response: ListLocationsResponse = await client.locations.list();
      // API contract requires only active locations with a simplified shape.
      const locations = (response.locations ?? [])
        .filter((location) => location.status === 'ACTIVE')
        .map((location) => this.toLocationItem(location));

      const result: LocationsResponse = { data: locations };
      await this.cacheManager.set(cacheKey, result, 60_000);
      return result;
    } catch (error) {
      this.squareService.mapSquareError(error, 'Failed to fetch locations');
    }
  }

  /**
   * Normalizes a Square location object to the contract exposed by this API.
   */
  private toLocationItem(location: Location): LocationItem {
    const address = [
      location.address?.addressLine1,
      location.address?.addressLine2,
      location.address?.locality,
      location.address?.administrativeDistrictLevel1,
      location.address?.postalCode,
      location.address?.country,
    ]
      .filter(Boolean)
      .join(', ');

    return {
      id: location.id ?? '',
      name: location.name ?? 'Unnamed location',
      address,
      timezone: location.timezone ?? '',
      status: location.status === 'ACTIVE' ? 'ACTIVE' : 'INACTIVE',
    };
  }
}
