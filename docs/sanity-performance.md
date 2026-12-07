# Sanity loading improvements — 7 December 2026

Local changes, not deployed.

- Education deep links start the post request and the small course listing request together. Previously the post request waited for the listing to finish.
- Hovering, focusing or pressing Education warms the listing. Hovering/focusing a post warms that post only. No bulk article prefetch; speculative requests are skipped when the browser reports Save-Data.
- All consumers share pending requests. Successful results reuse the existing bounded six-post/two-minute session cache. Failed requests are removed so opening a post can retry. Listing caching also works in memory when session storage is blocked.
- Post queries match the chapter reference instead of dereferencing every matching unit in the filter. Visibility, publication and trash checks are unchanged.
- Article images now offer 320/640/960px candidates alongside the full size, with native lazy loading and asynchronous decoding.
- Checkout, accounts, orders and admin reads retain their existing freshness/privacy behaviour. No changes to CMS content or payment configuration.

## Evidence

Public Sanity CDN measurements from this machine (three requests each):

| Unit 9 | First HTTP request | Subsequent HTTP requests | Reported query time | Response bytes |
| --- | --- | --- | --- | --- |
| Previous query | 211 ms | 18 / 15 ms | 38 ms | 125,576 |
| Reference-based query | 107 ms | 17 / 15 ms | 32 ms | 125,576 |

Both queries returned identical bodies (253 blocks). These small samples include connection/cache variability and are not a whole-page performance guarantee. The dependable loading improvement is removing the sequential listing/post request dependency and reusing pending/cached requests.

A sampled Unit 9 article image transferred 21,827 bytes at 1200px versus 11,082 bytes at 640px (49.2% smaller), both using Sanity automatic image format negotiation. Actual browser choice depends on viewport and pixel density.

## Verification

- Production TypeScript/Vite build passed.
- Twelve checks passed: parallel requests, pending-request reuse, fresh-cache reuse without storage, failed-preload retry, invalid routes, public query filters, responsive image URLs, legacy Sketchfab rendering, cache expiry/storage failures, public-only CDN caching, local payment guard and delivery validation/origin protection.
- Browser verification was attempted but the browser tool failed with an expired continuation before returning a page. No browser paint/Web Vitals results are claimed.
