# Local order management

Run `npm run admin` from this checkout and open http://127.0.0.1:3333/orders.
The Orders API is authenticated, loopback-only and disabled on Vercel. Nothing here deploys the shop or enables hosted live payments.

## Gmail

The sender and reply address are kingowen2006fyi@gmail.com. Enable Google 2-Step Verification, create a Google app password, then enter it in the local /orders/email-settings connection form. Do not enter your normal Google password. Connecting verifies SMTP access and enables order emails. Use **Send me a test email** to check your inbox.

The app password is encrypted using `SESSION_SECRET` and stored in the ignored `admin/.private-orders/orders.sqlite` database. Keep that directory and `.env.local` private. Back them up together: changing SESSION_SECRET requires reconnecting Gmail. Never commit or publish the database, including its WAL files.

## Delivery and feedback

- Paid KingOwen Checkout orders and shipping addresses are fetched directly from Stripe. Cards, payment methods and billing details are excluded from the admin response. Addresses and email addresses are not persisted to SQLite or Sanity.
- The first sync imports historical paid orders without sending historical confirmations. New paid orders detected after startup queue an order-placed email.
- Save a manual delivery status to queue its notification. An optional HTTPS tracking link appears in dispatch/delivery emails. Statuses move forwards; saving the same status does not resend it.
- Mark Delivered to schedule one feedback email for 48 hours later. Feedback is collected by replying to Gmail, so it works while the shop is local and requires no public feedback URL.
- The local worker checks Stripe and pending mail once a minute. The Node process must stay running. After downtime, overdue mail catches up; this is not an always-on hosted service.
- Mail remains queued while sending is paused or Gmail is not connected. Review queued messages before enabling sending.
- Interrupted or failed sends are marked **needs review** instead of automatically risking duplicates. Check Gmail Sent before using Retry email. SMTP acceptance is not proof of inbox delivery; Gmail may impose sending limits.
- The private database holds Stripe session IDs, fulfilment status, optional tracking URLs and email scheduling records. Do not put personal details into tracking URLs.

Test with `node_modules/.bin/tsx --test tests/orders.test.ts`. Tests use a temporary database and never send email or charge a card.
