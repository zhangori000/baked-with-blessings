# Production Deployment Setup

This guide records the production setup flow for the Baked with Blessings Vercel deployment.

It is intentionally specific to this app, not a generic Payload CMS guide.

## What Gets Deployed

Vercel production deploys come from the repository production branch, currently `main`.

The production custom domain is:

```txt
https://bakedwithblessings.com
```

If the domain says it is configured but has no deployment, the fix is not DNS. The fix is a successful Vercel Production deployment.

## Required Services

Production currently depends on:

- Vercel for hosting and environment variables
- Neon for Postgres
- Vercel Blob for Payload media uploads
- Resend for app email
- Twilio Verify for customer phone verification
- Stripe for checkout

Preview and Production should not share a database. Preview/Development can use the preview Neon integration. Production should use a separate production Neon integration scoped only to Production.

## Vercel Production Environment Variables

Set these in Vercel Project Settings -> Environment Variables with the `Production` environment selected.

Core app:

```txt
PAYLOAD_SECRET
PREVIEW_SECRET
PAYLOAD_PUBLIC_SERVER_URL=https://bakedwithblessings.com
NEXT_PUBLIC_SERVER_URL=https://bakedwithblessings.com
NEXT_PUBLIC_DEFAULT_PHONE_COUNTRY=US
```

Database:

```txt
DATABASE_URL
NEON_POSTGRES_URL
NEON_DATABASE_URL
```

The app normally reads the database in this order:

```txt
DATABASE_URL || NEON_POSTGRES_URL || NEON_DATABASE_URL
```

There is one safety exception for local one-off commands. `vercel env run -e production -- ...` injects Production env vars, but local `.env.local` can still be loaded by the child process. If that local file has `DATABASE_URL` pointing at `localhost`, `127.0.0.1`, or `::1`, the app ignores it when `VERCEL=1` and uses `NEON_POSTGRES_URL` / `NEON_DATABASE_URL` instead. This prevents Production migration and seed commands from accidentally targeting local Docker.

The Neon/Vercel integration creates many `NEON_*` variables on purpose. They are different connection-string formats and individual pieces for different tools:

- `NEON_POSTGRES_URL`: normal pooled Postgres URL
- `NEON_DATABASE_URL`: another supported connection URL
- `NEON_POSTGRES_URL_NON_POOLING`: direct/non-pooled connection
- `NEON_POSTGRES_PRISMA_URL`: Prisma-oriented connection URL
- `NEON_PGHOST`, `NEON_PGUSER`, `NEON_PGPASSWORD`, etc.: individual connection parts

This app only needs one usable connection URL, but keeping the generated values is fine.

Blob:

```txt
BLOB_READ_WRITE_TOKEN
```

Email:

```txt
RESEND_API_KEY
RESEND_FROM_EMAIL
RESEND_FROM_NAME=Baked with Blessings
CONTACT_NOTIFICATION_TO
ORDER_NOTIFICATION_TO
REVIEW_NOTIFICATION_TO
FEATURE_REQUEST_NOTIFICATION_TO
```

Every owner alert (new order, pickup order paid online, contact message,
review, feature request, flavor request) always includes
`bakedwithblessings@gmail.com`, `zhangorienspam@gmail.com`,
`adultkaylaluo@gmail.com`, and `luoangie338@gmail.com`. Those four are in the
code (`src/utilities/email/contactChannels.ts`), not in an env var, so a blank
or mistyped list cannot remove them. Use the env lists only for additional
recipients. Outside production, order alerts are skipped when
`ORDER_NOTIFICATION_TO` is unset, so test orders do not email the owners.

Each customer's order confirmation is also BCC'd to
`bakedwithblessings@gmail.com`, which makes it a second record of every order.

### Making sure the emails arrive

`RESEND_API_KEY` and `RESEND_FROM_EMAIL` are required: the production build
fails without them. Without both, Payload quietly writes emails to the log
instead of sending them.

Sends go through `sendBakeryEmail` (`src/utilities/email/sendBakeryEmail.ts`),
which tries once more when Resend was busy or unreachable and gives up on a
send that hangs for 8 seconds. Checkout stamps `ownerNotificationSentAt` and
`customerNotificationSentAt` on an order only when Resend accepted the email.
On the live site the admin dashboard shows a notice, and the order screen a
warning, for any open order missing a stamp.

Things outside the code that can still stop an email:

```txt
Resend quota. On the free plan it is 100 emails a day and 3,000 a month, and
  every To and BCC address counts as one. One order uses about 6 to 8 (the alert
  to each owner inbox, plus the customer and the BCC). Once the day's quota is
  used, Resend rejects every send until midnight UTC (6 or 7 PM in Minnesota),
  and a bakery update sent to the mailing list spends the same quota.
  Check Resend -> Settings -> Usage. A paid plan has no daily limit.
Resend suppression list. An address that hard-bounced once, or whose owner
  marked a bakery email as spam, is skipped from then on. The email shows as
  "suppressed" on Resend's Emails page and the site cannot see that. If one
  owner stops getting emails while the others get them, look there and remove
  the address from the suppression list.
Gmail filing them as spam. Each owner inbox should mark one as "Not spam", or
  add a filter for mail from the bakery's sending address.
```

The Resend dashboard's Emails page is the record of what was actually
delivered. Do not rely on Vercel's runtime logs for this: they are short-lived
(a query for the past week returned only the last few minutes), so they cannot
answer "did yesterday's order email go out?".

DNS for sending is in place on `bakedwithblessings.com`: the Resend DKIM key
(`resend._domainkey`), SPF and the bounce MX on `send.`, and a DMARC record.

Twilio:

```txt
TWILIO_ACCOUNT_SID
TWILIO_AUTH_TOKEN
TWILIO_VERIFY_SERVICE_SID
TWILIO_FROM_NUMBER
```

Admin bootstrap:

```txt
BOOTSTRAP_ADMIN_EMAIL
BOOTSTRAP_ADMIN_PASSWORD
BOOTSTRAP_ADMIN_NAME
```

`BOOTSTRAP_ADMIN_PASSWORD` is used by the one-time admin bootstrap script. It is a warning in the build guard if it is short, not a deployment blocker.

## Stripe During First Production Deploy

Stripe can require a working website before live keys are available. For the first production deploy, use Stripe test-mode values:

```txt
STRIPE_SECRET_KEY=sk_test_...
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_test_...
STRIPE_WEBHOOKS_SIGNING_SECRET=whsec_...
ALLOW_TEST_STRIPE_IN_PRODUCTION=true
```

This lets the site deploy so the working production URL can be submitted to Stripe.

Before accepting real payments, replace the Stripe values with live-mode values:

```txt
STRIPE_SECRET_KEY=sk_live_...
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_live_...
STRIPE_WEBHOOKS_SIGNING_SECRET=whsec_...
ALLOW_TEST_STRIPE_IN_PRODUCTION=false
```

Then redeploy Production.

## Search Engines

What the site tells search engines, and where each piece lives:

- **Titles and descriptions.** The home page's title is the bakery's name plus what it sells and where (`homeTitle` in `src/utilities/siteMetadata.ts`, built from `src/utilities/businessInfo.ts`). `siteDescription` is the description of any page that does not give its own.
- **Each page's own address.** A public page sets its metadata with `buildStaticMetadata({ description, path, title })`, which names the page's own address as its canonical link and as the link shown when it is shared. A page that leaves `path` out inherits the front page's and tells search engines it is a copy of the front page.
- **Private pages.** Account, orders, sign-in steps and the like set `robots: privatePageRobots` so they stay out of results.
- **The sitemap** (`src/app/(app)/sitemap.ts`, served at `/sitemap.xml`) lists a page that can be switched off in the admin's Site pages only while it is on. A new public page goes in its `publicRoutes` list.
- **The bakery's details** (`buildBakeryStructuredData`, printed on Home and About by `<BakeryStructuredData />`) say it is a bakery in Plymouth, MN and list the towns it serves. Town and state only, never a street address, and no star rating: Google ignores a business's ratings of itself.
- **Main headings.** Every page has one `<h1>`. Home and Specials are a scene with no title on screen, so theirs is the `heading` passed to `RotationsShowcase` and is not drawn.

Two things only the owner can do, and they matter most for a local bakery:

1. **Google Business Profile.** This is what puts the bakery on Google Maps and in "near me" results. Choose "service-area business" so the home address stays hidden.
2. **Google Search Console.** Add `bakedwithblessings.com`, choose the "HTML tag" way of proving ownership, and put the code it gives you (the value inside `content="..."`) in Vercel as `GOOGLE_SITE_VERIFICATION` for Production, then redeploy. The site prints the tag only when that setting has a value. Then submit `https://bakedwithblessings.com/sitemap.xml` there.

```txt
GOOGLE_SITE_VERIFICATION
```

## Build Guard

The production environment check is custom repo code:

```txt
scripts/check-env-security.ts
```

It is wired through `package.json`:

```json
"prebuild": "pnpm run check:no-shop-route && pnpm run check:env-security"
```

It is not a Payload CMS feature. It exists so Vercel fails fast when required production values are missing, local-only, or obvious placeholders.

Run it locally:

```bash
pnpm.cmd run check:env-security
```

Warnings should be reviewed, but only errors block the build.

## First Production Database Setup

After the code with `seed:prod` has been merged into `main` and Vercel Production has a successful deployment, initialize the production database from the project root:

```bash
pnpm.cmd exec vercel env run -e production -- pnpm.cmd payload migrate
pnpm.cmd exec vercel env run -e production -- pnpm.cmd bootstrap:admin
pnpm.cmd exec vercel env run -e production -- pnpm.cmd seed:prod
```

Use `seed:prod` for Production. Do not use the generic `seed` command against Production unless you intentionally want the broader demo/starter data.

The production seed:

- seeds products, product media, catering products, and flavor rotation data
- seeds the two blog posts
- seeds the Blessings Network starter data
- creates one example review with a business response
- creates two discussion topics:
  - `What is there to do in Minnesota?`
  - `What are your favorite dessert, bakery, or cafe places in the Twin Cities, and why?`

## Normal Deploy Flow

1. Make code changes on a branch.
1. Run focused checks locally.
1. Push the branch and merge to `main`.
1. Wait for the Vercel Production deployment to become `Ready`.
1. If migrations changed, run:

```bash
pnpm.cmd exec vercel env run -e production -- pnpm.cmd payload migrate
```

Payload schema push is disabled everywhere (`push: false`). Local, Preview, and Production schema changes all go through committed migration files.

1. Verify `https://bakedwithblessings.com`.

## Local Env Pulling

Pulling Production env vars writes secrets into a local ignored file. Do not commit it.

```bash
pnpm.cmd exec vercel env pull .env.production.local --environment=production --yes
```

`.env*` files are ignored except `.env.example`.
