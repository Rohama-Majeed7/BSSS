# Data loading performance

The init route defaults to the dashboard. Pass `module=all` explicitly for the complete export. Init is read-only. The client checks for missing monthly fees through `POST /api/fees/generate` with `{"ensureCurrent":true}` when opening the dashboard or fees for a new month. Concurrent checks share a promise in each server process. Existing unique monthly fee constraints and duplicate skipping remain in use.

Fee lists use batched monthly records and grouped payment totals. Full allocations remain available in student fee history and explicit full exports. Attendance loads by date, and saves use transactional batches. The paginated `/api/fees?page=1&limit=50` response contains payments and the students represented on that page. Student payment arrays in this response contain page payments only. The unpaginated response remains available.

## Live read-only comparison

Measured against the configured PostgreSQL database, using baseline `ce21541c8179109d92cf2fb76a56f6c19cd4d08e`. Times are single handler runs in milliseconds. SQL counts are Prisma query events.

| Module | Before ms | After ms | Before SQL | After SQL |
| --- | ---: | ---: | ---: | ---: |
| Dashboard | 2934 | 1416 | 6 | 6 |
| Students | 526 | 525 | 3 | 3 |
| Fees | 1003 | 462 | 5 | 3 |
| Attendance | 461 | 449 | 2 | 2 |
| Results | 444 | 235 | 2 | 2 |
| ID cards | 431 | 433 | 2 | 2 |
| SLC | 239 | 240 | 1 | 1 |
| Staff | 232 | 224 | 1 | 1 |
| Excel hub | 1982 | 505 | 7 | 6 |
| All | 3289 | 1373 | 15 | 8 |

The benchmark invokes route handlers directly. It stubs authentication and photo URL resolution, uses a cold settings cache, and excludes HTTP transport and the separate generation endpoint. The baseline generation check is read-only and skips the case if generation would be required. Results vary with database latency and cache state. Fee summary digests matched for students, fees, Excel hub and all.

Run against the configured database with `node --env-file=.env scripts/benchmark-init-live.cjs ce21541c8179109d92cf2fb76a56f6c19cd4d08e`. This performs reads only. The synthetic benchmark is `node scripts/benchmark-init.cjs <baseline-ref>`.

TypeScript checks passed. PostgreSQL EXPLAIN validated the attendance upsert statement without executing it. Live mutation and browser workflows were not exercised.
