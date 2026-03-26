import { Controller, Get, Query } from '@nestjs/common';
import { CatalogService } from './catalog.service';
import { LocationIdQueryDto } from './dto/location-id-query.dto';
import {
  CatalogCategoriesResponse,
  CatalogResponse,
} from './types/catalog-response.type';

@Controller('catalog')
export class CatalogController {
  constructor(private readonly catalogService: CatalogService) {}

  /**
   * Returns catalog items grouped by category for the requested location.
   */
  @Get()
  getCatalog(@Query() query: LocationIdQueryDto): Promise<CatalogResponse> {
    return this.catalogService.getCatalogByLocation(query.location_id);
  }

  /**
   * Returns only categories that contain items at the requested location.
   */
  @Get('categories')
  getCategories(
    @Query() query: LocationIdQueryDto,
  ): Promise<CatalogCategoriesResponse> {
    return this.catalogService.getCategoriesByLocation(query.location_id);
  }
}
