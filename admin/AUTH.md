# Admin Google sign-in

The Google mode replaces the shared admin password with the existing Clerk Google connection. Only the verified primary email `kingowen2006fyi@gmail.com`, with its matching Google account linked, can receive an admin session. Other customer accounts are denied. Optionally pin `ADMIN_CLERK_USER_ID` to the owner's existing Clerk user ID as well.

## Local verification

Put the existing Clerk publishable and secret keys in the ignored `admin/.env.local`, with `ADMIN_AUTH_MODE=google` and `ADMIN_ORIGIN=http://127.0.0.1:3333`. Run `npm run dev` in `admin`. Use the Continue with Google button. The identity provider may need localhost added to its allowed redirect origins. Do not create a public sign-up path for admin.

Local attempts persist in `.private-orders/admin-security.sqlite`. If `LOCAL_ORDER_ADMIN=true`, security alerts reuse the encrypted Gmail connection in the local orders database. `ADMIN_GMAIL_STORE_PATH` can point to that existing database when testing from another checkout. Never commit this database or expose it through static hosting.

## Hosted switch

Keep the current hosted password mode until the local Google flow succeeds. Set these variables for the **admin branch only**: `ADMIN_AUTH_MODE=google`, `ADMIN_ORIGIN=https://admin.kingowen.fyi`, Clerk keys, `SESSION_SECRET`, a private `ADMIN_DATABASE_URL` (or existing `DATABASE_URL`), and `ADMIN_ALERT_GMAIL_APP_PASSWORD`. Use the connected free Neon database. The server creates a separate `admin_login_attempts` table; it does not put security records or customer data in public Sanity. Redeploy admin and verify sign-in before removing the old `ADMIN_PASSWORD` variable. Do not change main/beta authentication settings.

Google mode rejects previous password sessions and never falls back to the shared password. Admin cookies expire after one hour. Logout removes the admin cookie; the Google/Clerk account may remain signed in, so another admin sign-in still checks the account and owner restrictions.

## Cooldown and alerts

Three unsuccessful admin token exchanges in a 15-minute window block that client connection until the window ends. Attempts are atomic and persistent. Hosted storage failure denies sign-in rather than bypassing protection. Client addresses are HMAC hashed; the database contains no raw IPs, tokens, addresses or payment information. Expired records are pruned during subsequent sign-in attempts. Alerts are limited to one owner-wide notification per 15-minute window. Gmail failures retain the pending alert and retry on a subsequent blocked attempt, at most once per minute; this is not a background email queue. SMTP acceptance is not proof of inbox delivery.

Google handles its password retries, phone approval, passkeys and fingerprint/PIN choices. Google does not report incorrect Google passwords to this site. An email cannot approve access or require a fingerprint. Configure your Google account's own passkeys/2-Step Verification to control phone verification. The site does not claim to count Google password failures.
