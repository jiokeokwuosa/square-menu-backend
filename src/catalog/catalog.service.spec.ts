import { Test, TestingModule } from '@nestjs/testing';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { CatalogService } from './catalog.service';
import { SquareService } from '../square/square.service';

describe('CatalogService', () => {
  let service: CatalogService;

  const searchMock = jest.fn();
  const squareServiceMock = {
    getClient: jest.fn(() => ({
      catalog: {
        search: searchMock,
      },
    })),
    mapSquareError: jest.fn((error: unknown) => {
      throw error;
    }),
  };
  const cacheManagerMock = {
    get: jest.fn(),
    set: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CatalogService,
        { provide: SquareService, useValue: squareServiceMock },
        { provide: CACHE_MANAGER, useValue: cacheManagerMock },
      ],
    }).compile();

    service = module.get<CatalogService>(CatalogService);
  });

  it('groups items by category for location', async () => {
    cacheManagerMock.get.mockResolvedValue(undefined);
    searchMock.mockResolvedValue({
      objects: [
        {
          id: 'item_1',
          type: 'ITEM',
          presentAtAllLocations: false,
          presentAtLocationIds: ['loc_1'],
          itemData: {
            name: 'Coffee',
            categoryId: 'cat_1',
            imageIds: ['img_1'],
            variations: [],
          },
        },
      ],
      relatedObjects: [
        { id: 'cat_1', type: 'CATEGORY', categoryData: { name: 'Drinks' } },
        {
          id: 'img_1',
          type: 'IMAGE',
          imageData: { url: 'https://example.com/img.png' },
        },
      ],
    });

    const result = await service.getCatalogByLocation('loc_1');
    expect(result.groups).toHaveLength(1);
    expect(result.groups[0]?.category_name).toBe('Drinks');
    expect(result.groups[0]?.items[0]?.name).toBe('Coffee');
  });

  it('uses pagination cursor until exhausted', async () => {
    cacheManagerMock.get.mockResolvedValue(undefined);
    searchMock
      .mockResolvedValueOnce({
        objects: [],
        relatedObjects: [],
        cursor: 'next-page',
      })
      .mockResolvedValueOnce({
        objects: [],
        relatedObjects: [],
        cursor: undefined,
      });

    await service.getCatalogByLocation('loc_1');

    expect(searchMock).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ cursor: undefined }),
    );
    expect(searchMock).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ cursor: 'next-page' }),
    );
  });
});
