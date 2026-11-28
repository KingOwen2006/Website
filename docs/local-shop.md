# Local real-payment testing

The shop is served at http://127.0.0.1:5173/shop/. Real cards are charged only when you submit payment in Stripe Checkout. The local basket is separate from the hosted site's basket.

Credentials belong in the ignored root `.env.local`, never in source files or `VITE_` variables. Local live mode requires `SITE_URL=http://127.0.0.1:5173` and `ALLOW_LOCAL_LIVE_PAYMENTS=true`, alongside the Stripe, Clerk and Sanity credentials listed in `.env.example`.

Start these in separate terminals, from the project root:

1. `npm run stripe:local` — connects the official Stripe CLI to live events, forwards completed-checkout events to localhost and saves the local signing secret without printing it. Wait for Ready.
2. `npm run dev:local-shop` — serves the website on the loopback address. Restart this after restarting the listener if its signing secret changes.

Both processes must remain running while testing. Sign in through the local account page, return to Shop, and review checkout before paying. Delivery addresses are collected by Stripe and saved on the Stripe customer. Manage addresses in the Stripe Dashboard.

Live keys are rejected on Vercel, on non-loopback site URLs, without local opt-in, or from non-loopback checkout connections. The former hosted live deployment was removed, its hosted credential values disabled, and its live webhook destination disabled. These local-only changes have not been pushed.

`npm run test:local-payments` checks these live-payment restrictions without charging money.
