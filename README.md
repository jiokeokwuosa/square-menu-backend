# Square Proxy Backend

Lightweight, production-style NestJS backend that proxies Square Catalog and Locations APIs while keeping your Square access token server-side.

## Table of Contents

- Overview
- Architecture
- Tech Stack
- Environment Variables
- Local Development
- API Documentation
- Endpoints
- Caching
- Logging
- Error Handling
- Testing
- Docker
- CI
- Troubleshooting
- Security Notes

## Overview

This service provides:

- `GET /api/locations` for active Square locations
- `GET /api/catalog?location_id=<LOCATION_ID>` for location-filtered catalog items grouped by category
- `GET /api/catalog/categories?location_id=<LOCATION_ID>` for categories that actually have items at a location

It also includes:

- Strong TypeScript typing for request/query/response models
- Request validation
- Square error mapping to clean API errors
- Pagination handling for large catalogs
- In-memory cache by default, optional Redis cache
- Structured JSON logging with request correlation IDs
- Unit and e2e tests
- Swagger/OpenAPI docs

## Architecture

Project structure is modular:

- `src/square`  
  Square SDK client setup and upstream error mapping
- `src/locations`  
  Locations endpoint and data shaping
- `src/catalog`  
  Catalog endpoints, location filtering, grouping, pagination, category/image joins
- `src/common`  
  Global exception filter and shared API error model

Request lifecycle:

1. Incoming request is validated via global `ValidationPipe`
2. Controller delegates to service
3. Service reads cache first
4. On cache miss, Square API is called
5. Response is transformed and cached
6. Response is returned with typed shape
7. Request log emitted with method/path/status/duration

## Tech Stack

- NestJS 11
- TypeScript (strict mode)
- Square Node SDK
- `@nestjs/config` + Joi validation
- `@nestjs/cache-manager` (+ optional Redis store)
- `nestjs-pino` for structured logs
- Jest + Supertest
- Swagger (`@nestjs/swagger`)

## Environment Variables

Copy `.env.example` to `.env`:

```bash
cp .env.example .env
```

Variables:

- `SQUARE_ACCESS_TOKEN` (required): Square personal access token
- `SQUARE_ENVIRONMENT` (required): `sandbox` or `production`
- `PORT` (optional): defaults to `3000`
- `REDIS_URL` (optional): enables Redis-backed cache if set
- `CORS_ORIGIN` (optional): comma-separated allowed frontend origins (for example `http://localhost:3000,http://localhost:3002`)

## Local Development

Install dependencies:

```bash
npm install
```

Start in watch mode:

```bash
npm run dev
```

Other useful scripts:

- `npm run build`
- `npm run lint`
- `npm run test`
- `npm run test:e2e`
- `npm run test:cov`

Base URL:

- API: `http://localhost:3000/api`
- Swagger: `http://localhost:3000/docs`

## API Documentation

Swagger UI is available at:

- `GET /docs`

Global API prefix is:

- `/api`

## Endpoints

### 1) Get Active Locations

- **Method**: `GET`
- **Path**: `/api/locations`
- **Description**: Returns active Square locations only

Example response:

```json
{
  "data": [
    {
      "id": "LOCATION_ID",
      "name": "Main Store",
      "address": "123 Main St, City, ST, 10000, US",
      "timezone": "America/New_York",
      "status": "ACTIVE"
    }
  ]
}
```

### 2) Get Catalog Grouped by Category

- **Method**: `GET`
- **Path**: `/api/catalog`
- **Query**: `location_id` (required)
- **Description**:
  - Fetches Square catalog items (`ITEM`) with `includeRelatedObjects: true`
  - Handles pagination via Square cursor
  - Filters items by location presence
  - Joins categories/images from related objects
  - Groups items by category

Example request:

```http
GET /api/catalog?location_id=L8JDYQFM88X45
```

Example response:

```json
{
  "location_id": "L8JDYQFM88X45",
  "groups": [
    {
      "category_id": "cat_1",
      "category_name": "Drinks",
      "items": [
        {
          "id": "item_1",
          "name": "Latte",
          "description": "Hot coffee",
          "category": "Drinks",
          "image_url": "https://...",
          "variations": [
            {
              "name": "Regular",
              "price": 450,
              "currency": "USD"
            }
          ]
        }
      ]
    }
  ]
}
```

### 3) Get Categories with Item Counts by Location

- **Method**: `GET`
- **Path**: `/api/catalog/categories`
- **Query**: `location_id` (required)
- **Description**: Returns categories that have at least one item at the given location

Example response:

```json
{
  "location_id": "L8JDYQFM88X45",
  "categories": [
    {
      "id": "cat_1",
      "name": "Drinks",
      "item_count": 3
    }
  ]
}
```

## Caching

- Default: in-memory cache
- Optional: Redis cache when `REDIS_URL` is provided
- Current TTL: `60s` for locations and catalog responses

Cache keys:

- Locations: `locations:active`
- Catalog by location: `catalog:grouped:<location_id>`

## Logging

Structured request logs are emitted in JSON and restricted to:

- `method`
- `path`
- `statusCode`
- `duration`

`x-request-id` behavior:

- If incoming request has `x-request-id`, it is reused
- Otherwise, one is generated
- Response includes `x-request-id` header

## Error Handling

Errors are normalized into a clean shape:

```json
{
  "statusCode": 400,
  "message": "Human readable message",
  "code": "SQUARE_API_ERROR",
  "details": []
}
```

Notes:

- Square client errors are mapped to API-friendly responses
- Unknown/unhandled errors return `500 INTERNAL_SERVER_ERROR`
- Query validation errors return `400`

## Testing

### Unit tests

- `src/locations/locations.service.spec.ts`
- `src/catalog/catalog.service.spec.ts`

Run:

```bash
npm run test
```

### E2E tests

- `test/app.e2e-spec.ts`
- Covers:
  - `GET /api/locations`
  - `GET /api/catalog?location_id=...`
  - `GET /api/catalog/categories?location_id=...`
  - Validation failure when `location_id` is missing

Run:

```bash
npm run test:e2e
```

## Docker

Build and run:

```bash
docker compose up --build
```

Services:

- `api` (Nest app)
- `redis` (Redis 7)

If `REDIS_URL` is set (example `redis://redis:6379`), app uses Redis cache.

## CI

GitHub Actions workflow is defined at:

- `.github/workflows/ci.yml`

On push/PR, CI runs:

1. Install dependencies (`npm ci`)
2. Lint
3. Unit tests
4. Build
5. E2E tests

## Troubleshooting

- **Only “Uncategorized” appears**  
  Ensure items in Square have `category_id` set and are available at the target location.

- **Catalog empty for a location**  
  Check item presence flags in Square:
  - `present_at_all_locations`
  - `present_at_location_ids`

- **You updated Square but response is unchanged**  
  Wait for cache TTL (60s) or restart app.

- **Validation error for catalog endpoints**  
  Ensure `location_id` query param is provided.

- **Redis connection errors locally**  
  Remove `REDIS_URL` from `.env` or start Redis via Docker Compose.

## Security Notes

- Never expose `SQUARE_ACCESS_TOKEN` to frontend clients.
- Never commit real secrets to source control.
- Keep `.env` local and commit only `.env.example`.
