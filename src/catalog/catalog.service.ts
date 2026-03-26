import { CACHE_MANAGER, Cache } from '@nestjs/cache-manager';
import { Inject, Injectable } from '@nestjs/common';
import { CatalogObject, SearchCatalogObjectsResponse } from 'square';
import { SquareService } from '../square/square.service';
import {
  CatalogCategoriesResponse,
  CatalogCategoryResponseItem,
  CatalogGroup,
  CatalogItemVariationView,
  CatalogItemView,
  CatalogResponse,
} from './types/catalog-response.type';

type ItemObject = Extract<CatalogObject, { type: 'ITEM' }>;
type CategoryObject = Extract<CatalogObject, { type: 'CATEGORY' }>;
type ImageObject = Extract<CatalogObject, { type: 'IMAGE' }>;
type ItemVariationObject = Extract<CatalogObject, { type: 'ITEM_VARIATION' }>;

@Injectable()
export class CatalogService {
  constructor(
    private readonly squareService: SquareService,
    @Inject(CACHE_MANAGER) private readonly cacheManager: Cache,
  ) {}

  /**
   * Returns catalog items available at the requested location, grouped by category.
   * Uses cache first, then hydrates category/image metadata from related objects.
   */
  async getCatalogByLocation(locationId: string): Promise<CatalogResponse> {
    const cacheKey = `catalog:grouped:${locationId}`;
    const cached = await this.cacheManager.get<CatalogResponse>(cacheKey);
    if (cached) {
      return cached;
    }

    const { items, categories, images } =
      await this.fetchCatalogObjectsWithPagination();

    // Group by category id first, then convert map to a stable, sorted response.
    const groupsMap = new Map<string, CatalogGroup>();
    for (const item of items) {
      if (!this.isPresentAtLocation(item, locationId)) {
        continue;
      }

      const itemData = item.itemData;
      if (!itemData) {
        continue;
      }

      const categoryId = itemData.categoryId ?? 'uncategorized';
      const categoryName =
        categories.get(categoryId)?.categoryData?.name ?? 'Uncategorized';
      const imageId = itemData.imageIds?.[0] ?? null;
      const imageUrl = imageId
        ? (images.get(imageId)?.imageData?.url ?? null)
        : null;

      const view: CatalogItemView = {
        id: item.id ?? '',
        name: itemData.name ?? 'Unnamed Item',
        description: itemData.description ?? null,
        category: categoryName,
        image_url: imageUrl,
        variations: this.getVariations(item),
      };

      const group = groupsMap.get(categoryId);
      if (group) {
        group.items.push(view);
      } else {
        groupsMap.set(categoryId, {
          category_id: categoryId,
          category_name: categoryName,
          items: [view],
        });
      }
    }

    const result: CatalogResponse = {
      location_id: locationId,
      groups: Array.from(groupsMap.values()).sort((a, b) =>
        a.category_name.localeCompare(b.category_name),
      ),
    };
    await this.cacheManager.set(cacheKey, result, 60_000);
    return result;
  }

  /**
   * Returns only categories that have at least one item at the given location.
   * Category counts are derived from the grouped catalog response.
   */
  async getCategoriesByLocation(
    locationId: string,
  ): Promise<CatalogCategoriesResponse> {
    const grouped = await this.getCatalogByLocation(locationId);
    const categories: CatalogCategoryResponseItem[] = grouped.groups
      .filter((group) => group.items.length > 0)
      .map((group) => ({
        id: group.category_id,
        name: group.category_name,
        item_count: group.items.length,
      }))
      .sort((a, b) => a.name.localeCompare(b.name));

    return {
      location_id: locationId,
      categories,
    };
  }

  /**
   * Fetches all catalog ITEM objects from Square by traversing pagination cursors.
   * Collects related CATEGORY and IMAGE objects for enrichment.
   */
  private async fetchCatalogObjectsWithPagination(): Promise<{
    items: ItemObject[];
    categories: Map<string, CategoryObject>;
    images: Map<string, ImageObject>;
  }> {
    const items: ItemObject[] = [];
    const relatedObjects = new Map<string, CatalogObject>();

    try {
      const client = this.squareService.getClient();
      let cursor: string | undefined;

      do {
        // Pull only ITEM objects and include related objects to resolve categories/images.
        const response: SearchCatalogObjectsResponse =
          await client.catalog.search({
            objectTypes: ['ITEM'],
            includeRelatedObjects: true,
            cursor,
            limit: 100,
          });

        for (const object of response.objects ?? []) {
          if (isItemCatalogObject(object)) {
            items.push(object);
          }
        }

        for (const rel of response.relatedObjects ?? []) {
          if (rel.id) {
            relatedObjects.set(rel.id, rel);
          }
        }

        // Continue until Square stops returning a cursor.
        cursor = response.cursor ?? undefined;
      } while (cursor);
    } catch (error) {
      this.squareService.mapSquareError(error, 'Failed to fetch catalog');
    }

    const categories = new Map<string, CategoryObject>();
    const images = new Map<string, ImageObject>();

    for (const related of relatedObjects.values()) {
      if (!related.id) continue;
      if (isCategoryCatalogObject(related)) {
        categories.set(related.id, related);
      }
      if (isImageCatalogObject(related)) {
        images.set(related.id, related);
      }
    }

    return { items, categories, images };
  }

  /**
   * Evaluates whether an item is available at the requested location.
   */
  private isPresentAtLocation(item: ItemObject, locationId: string): boolean {
    // Square may mark an item globally present, or specify a location list.
    if (item.presentAtAllLocations) {
      return true;
    }
    return (item.presentAtLocationIds ?? []).includes(locationId);
  }

  /**
   * Extracts item variation display fields for API consumers.
   */
  private getVariations(item: ItemObject): CatalogItemVariationView[] {
    const variations = item.itemData?.variations ?? [];
    return variations.filter(isItemVariationObject).map(
      (variation): CatalogItemVariationView => ({
        name: variation.itemVariationData?.name ?? 'Default',
        price: variation.itemVariationData?.priceMoney?.amount
          ? Number(variation.itemVariationData.priceMoney.amount)
          : null,
        currency: variation.itemVariationData?.priceMoney?.currency ?? null,
      }),
    );
  }
}

function isItemCatalogObject(object: CatalogObject): object is ItemObject {
  return object.type === 'ITEM';
}

function isCategoryCatalogObject(
  object: CatalogObject,
): object is CategoryObject {
  return object.type === 'CATEGORY';
}

function isImageCatalogObject(object: CatalogObject): object is ImageObject {
  return object.type === 'IMAGE';
}

function isItemVariationObject(
  object: CatalogObject,
): object is ItemVariationObject {
  return object.type === 'ITEM_VARIATION';
}
