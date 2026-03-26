import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';
import { LocationsService } from '../src/locations/locations.service';
import { CatalogService } from '../src/catalog/catalog.service';
import { CatalogResponse } from '../src/catalog/types/catalog-response.type';

describe('API Endpoints (e2e)', () => {
  let app: INestApplication<App>;

  const locationsServiceMock: jest.Mocked<
    Pick<LocationsService, 'listActiveLocations'>
  > = {
    listActiveLocations: jest.fn(),
  };

  const catalogServiceMock: jest.Mocked<
    Pick<CatalogService, 'getCatalogByLocation' | 'getCategoriesByLocation'>
  > = {
    getCatalogByLocation: jest.fn(),
    getCategoriesByLocation: jest.fn(),
  };

  beforeAll(async () => {
    process.env.SQUARE_ACCESS_TOKEN = 'test_token';
    process.env.SQUARE_ENVIRONMENT = 'sandbox';
    process.env.PORT = '3000';

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(LocationsService)
      .useValue(locationsServiceMock)
      .overrideProvider(CatalogService)
      .useValue(catalogServiceMock)
      .compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api');
    app.useGlobalPipes(
      new ValidationPipe({
        transform: true,
        whitelist: true,
        forbidNonWhitelisted: true,
      }),
    );
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('GET /api/locations returns active locations response', async () => {
    locationsServiceMock.listActiveLocations.mockResolvedValueOnce({
      data: [
        {
          id: 'loc_1',
          name: 'Main',
          address: '123 Main St',
          timezone: 'America/New_York',
          status: 'ACTIVE',
        },
      ],
    });

    await request(app.getHttpServer())
      .get('/api/locations')
      .expect(200)
      .expect({
        data: [
          {
            id: 'loc_1',
            name: 'Main',
            address: '123 Main St',
            timezone: 'America/New_York',
            status: 'ACTIVE',
          },
        ],
      });
  });

  it('GET /api/catalog returns grouped catalog items', async () => {
    catalogServiceMock.getCatalogByLocation.mockResolvedValueOnce({
      location_id: 'loc_1',
      groups: [
        {
          category_id: 'cat_1',
          category_name: 'Drinks',
          items: [
            {
              id: 'item_1',
              name: 'Coffee',
              description: 'Hot coffee',
              category: 'Drinks',
              image_url: null,
              variations: [{ name: 'Regular', price: 300, currency: 'USD' }],
            },
          ],
        },
      ],
    });

    await request(app.getHttpServer())
      .get('/api/catalog')
      .query({ location_id: 'loc_1' })
      .expect(200)
      .expect((res) => {
        const responseBody = res.body as CatalogResponse;
        expect(responseBody.location_id).toBe('loc_1');
        expect(responseBody.groups).toHaveLength(1);
        expect(catalogServiceMock.getCatalogByLocation).toHaveBeenCalledWith(
          'loc_1',
        );
      });
  });

  it('GET /api/catalog/categories returns categories with counts', async () => {
    catalogServiceMock.getCategoriesByLocation.mockResolvedValueOnce({
      location_id: 'loc_1',
      categories: [{ id: 'cat_1', name: 'Drinks', item_count: 2 }],
    });

    await request(app.getHttpServer())
      .get('/api/catalog/categories')
      .query({ location_id: 'loc_1' })
      .expect(200)
      .expect({
        location_id: 'loc_1',
        categories: [{ id: 'cat_1', name: 'Drinks', item_count: 2 }],
      });
  });

  it('GET /api/catalog without location_id fails validation', async () => {
    await request(app.getHttpServer()).get('/api/catalog').expect(400);
  });
});
