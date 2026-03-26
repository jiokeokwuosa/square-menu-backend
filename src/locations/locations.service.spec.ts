import { Test, TestingModule } from '@nestjs/testing';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { LocationsService } from './locations.service';
import { SquareService } from '../square/square.service';

describe('LocationsService', () => {
  let service: LocationsService;

  const squareClientMock = {
    locations: {
      list: jest.fn(),
    },
  };

  const squareServiceMock = {
    getClient: jest.fn(() => squareClientMock),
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
        LocationsService,
        { provide: SquareService, useValue: squareServiceMock },
        { provide: CACHE_MANAGER, useValue: cacheManagerMock },
      ],
    }).compile();

    service = module.get<LocationsService>(LocationsService);
  });

  it('returns only active locations', async () => {
    cacheManagerMock.get.mockResolvedValueOnce(undefined);
    squareClientMock.locations.list.mockResolvedValueOnce({
      locations: [
        {
          id: 'loc_1',
          name: 'Primary',
          status: 'ACTIVE',
          timezone: 'UTC',
          address: { locality: 'NYC' },
        },
        {
          id: 'loc_2',
          name: 'Old',
          status: 'INACTIVE',
          timezone: 'UTC',
        },
      ],
    });

    const result = await service.listActiveLocations();
    expect(result.data).toHaveLength(1);
    expect(result.data[0]?.id).toBe('loc_1');
  });
});
