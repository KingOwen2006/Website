# Admin Google sign-in

Admin uses Clerk Google sign-in as the primary path. Only the verified primary email `kingowen2006fyi@gmail.com` can receive an admin session. Other customer accounts are denied. Optionally pin `ADMIN_CLERK_USER_ID` to the owner's existing Clerk user ID as well.

A secret override password is available when Google/Clerk is unavailable. Set `ADMIN_OVERRIDE_PASSWORD` (or `ADMIN_PASSWORD`) in the ignored local env file. For local testing this can be a short password such as `123456`. Do not commit that value.

## Local verification

Put the existing Clerk publishable and secret keys in the ignored `admin/.env.local`, with `ADMIN_ORIGIN=http://127.0.0.1:3333`, `SESSION_SECRET`, and `ADMIN_OVERRIDE_PASSWORD`. Run `npm run dev` in `admin`. Use **Continue with Google**, or the manual override form. The identity provider may need localhost added to its allowed redirect origins. Do not create a public sign-up path for admin.

Local attempts persist in `.private-orders/admin-security.sqlite`. If `LOCAL_ORDER_ADMIN=true`, security alerts reuse the encrypted Gmail connection in the local orders database. `ADMIN_GMAIL_STORE_PATH` can point to that existing database when testing from another checkout. Never commit this database or expose it through static hosting.

## Hosted switch

Set these variables for the **admin branch only**: `ADMIN_ORIGIN=https://admin.kingowen.fyi`, Clerk keys, `SESSION_SECRET`, `ADMIN_OVERRIDE_PASSWORD` if you want the manual override, a private `ADMIN_DATABASE_URL` (or existing `DATABASE_URL`), and `ADMIN_ALERT_GMAIL_APP_PASSWORD`. Use the connected free Neon database. The server creates a separate `admin_login_attempts` table; it does not put security records or customer data in public Sanity. Redeploy admin and verify Google sign-in before changing production secrets.

Admin cookies expire after one hour. Logout removes the admin cookie; the Google/Clerk account may remain signed in, so another admin sign-in still checks the account and owner restrictions.

## Cooldown and alerts

Three unsuccessful admin token exchanges or override attempts in a 15-minute window block that client connection until the window ends. Attempts are atomic and persistent. Hosted storage failure denies sign-in rather than bypassing protection. Client addresses are HMAC hashed; the database contains no raw IPs, tokens, addresses or payment information. Expired records are pruned during subsequent sign-in attempts. Alerts are limited to one owner-wide notification per 15-minute window. Gmail failures retain the pending alert and retry on a subsequent blocked attempt, at most once per minute; this is not a background email queue. SMTP acceptance is not proof of inbox delivery.

Google handles its password retries, phone approval, passkeys and fingerprint/PIN choices. Google does not report incorrect Google passwords to this site. An email cannot approve access or require a fingerprint. Configure your Google account's own passkeys/2-Step Verification to control phone verification. The site does not claim to count Google password failures.
