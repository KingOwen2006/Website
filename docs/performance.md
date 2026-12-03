# Performance improvements — 1 December 2026

Local changes; not deployed yet.

## Evidence

- Three project images previously transferred 7,840,627 bytes combined. Optimized WebP versions transfer 122,450 bytes: 98.4% less image data. Original PNGs remain available. Regenerate using `npm run images:optimize --prefix portfolio`.
- Before the change, opening the live beta shop loaded `js.stripe.com/endive/stripe.js` and a Stripe iframe without entering checkout. The local shop now loads neither until checkout calls Stripe's supported pure loader.
- A single live HTTP sample returned the homepage in 153 ms and the catalog in 1,348 ms. These are request timings, not browser Web Vitals or a before/after speed guarantee.
- Education and normal public catalog requests now use Sanity's CDN. Successful public responses have a 30-second edge cache and up to 60 seconds of stale revalidation. Basket-specific/unlisted catalog requests, account data, order data, checkout responses and errors remain uncached. Checkout still obtains current prices from Sanity's uncached API.
- Reopened Education posts reuse a bounded six-post session cache for two minutes. Cached homepage feed cards display immediately while expired data refreshes.

## Verification

- Production frontend build and backend TypeScript checks passed.
- `node_modules/.bin/tsx --test tests/performance.test.ts tests/localPayments.test.ts`: four checks passed (cache expiry/persistence/eviction, unavailable storage, public-only caching, local payment restrictions).
- Browser: local basket quantities and delivery text render; Education listing and post rendering work; reopening Unit 1 renders its 3,330-word section list from cache; optimized car and Twidget images load. Stripe script and iframe counts are zero before checkout.

Full checkout payment was not submitted. External services such as FxTwitter and Clerk can still introduce delays; these changes do not claim measured improvements in whole-page Web Vitals.
