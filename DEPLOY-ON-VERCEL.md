# Burhaniya UK — deploy version 2.3.0

You can keep the existing frontend project and URL. Create a second Vercel project for the backend in the same account. MongoDB Atlas stores the content, uploaded images, admin accounts and enquiries. A Hostinger Node.js instance is not needed for this setup.

These are complete source projects, not just patches. They retain the existing design, individual slide image controls and donation page with on-page Stripe card fields. The website is not deployed by downloading these files; follow the steps below.

## 1. Update the local folders safely

1. Stop the local backend and frontend with Ctrl+C in their terminals. Use Node.js 24.
2. Make a private backup of both project folders, including the backend `data` directory and its `.env`. Keep it outside either Git repository.
3. Extract the two ZIPs. Copy each folder's contents into its matching existing project folder. In Finder, use Command+Shift+period to show files such as `.gitignore`. Include the supplied configuration files.
4. Keep your existing backend `.env`, backend `data` folder and frontend `.env.local`. Do not replace/delete them. The ZIPs deliberately contain no credentials, database, node_modules or .git folder.
5. Run `npm ci` inside each project folder. Run `node -p "require('./package.json').version"` in each; both should say `2.3.0`.

Local testing still works: backend `npm start`, frontend `npm run dev` in another terminal. Keep local `VITE_API_URL=/api`; Vite proxies it to port 4000. Local SQLite remains available when `MONGODB_URI` is blank. The live website will use MongoDB, not your Mac's SQLite file.

## 2. Create the online database

Open [MongoDB Atlas](https://www.mongodb.com/cloud/atlas/register), create a project and an Atlas cluster with transaction support. Choose a UK/nearby region if suitable for your organisation's data requirements. Check the chosen plan's storage, backup and usage limits; uploaded photographs use database space.

Create a **database user** with a strong generated password and read/write access to the database you will use (`burhaniya_uk` below). This is separate from your Atlas website login and website admin login. Copy the application's `mongodb+srv://...` driver connection string from Connect → Drivers. Replace the password placeholder with the URL-encoded database-user password. Keep this string private.

In Atlas Network Access, allow your current Mac's IP for migration. The deployed Vercel backend must also be allowed. Prefer Vercel static egress/Secure Compute with an explicit Atlas IP allow-list if your plan supports it. Standard Vercel egress addresses can change; Atlas's `0.0.0.0/0` option allows connections from any IP and is a broader-access alternative requiring strong database credentials and TLS. Choose the access policy intentionally; allowing only your Mac's IP will make the deployed backend fail.

## 3. Move existing data BEFORE deploying the backend

Use the original backend folder containing your existing `data/site.sqlite` and `data/uploads`. Keep the local server stopped during the check and migration so the source cannot change.

Add these to your private local backend `.env`:

```dotenv
MIGRATION_MONGODB_URI="paste-your-private-Atlas-connection-string-here"
MONGODB_DB=burhaniya_uk
MIGRATION_SQLITE_PATH=./data/site.sqlite
MEDIA_DIR=./data/uploads
```

Leave local `MONGODB_URI` blank at this stage: the separate `MIGRATION_MONGODB_URI` is the explicit import destination. If your existing SQLITE_PATH is different, use that actual file in MIGRATION_SQLITE_PATH.

In the backend terminal:

```bash
npm run migrate:check
```

This opens SQLite **read-only** and reports counts. It includes saved content, database-backed images, referenced legacy uploads, admin password hashes, enquiries and donation history. It excludes login sessions and password-reset tokens, so you will sign in again. Old unsent emails are preserved as `migration_hold` to avoid sending historical messages again. No passwords, connection strings or email bodies are printed.

If the report looks right and no current image files are missing:

```bash
npm run migrate
```

The import uses one MongoDB transaction and verifies record counts. It refuses a nonempty target: it never replaces existing online content. Run this **before the backend's first deployment** because starting an empty backend automatically installs starter content. If you accidentally deployed first, choose a fresh database name (for example `burhaniya_uk_live`) for BOTH migration and the deployed backend instead of deleting data. After a successful import, remove MIGRATION_MONGODB_URI from the local .env; keep the private SQLite backup.

If you intentionally want a fresh site, skip migration. In a separate private local environment, set MONGODB_URI and MONGODB_DB for the new Atlas database plus your chosen ADMIN_EMAIL and ADMIN_PASSWORD, then run `npm run create-admin` once. Remove ADMIN_PASSWORD afterwards. Do not do this over a migrated account: migration already preserves its login. Merely editing ADMIN_EMAIL/ADMIN_PASSWORD in Vercel does not reset an existing admin account.

## 4. Create the backend Vercel project

You have two deployment options. Use either GitHub or the CLI; you do not need both.

**GitHub:** update the files in your `burhaniya-uk-backend` repository, commit and push. In Vercel choose Add New → Project → import that repository. Check that the selected folder contains `package.json`, `server.mjs`, `seed.json` and `vercel.json`. Use the **Express** framework and Node.js **24.x**. Leave Output Directory unset; this is a server application, not a `dist` website. Do not set a long-running `npm start` command as a deployment step.

**Without GitHub:** inside the backend folder run:

```bash
npx vercel@latest login
npx vercel@latest link
```

Choose your account/team, then **create a new backend project**, for example `burhaniya-uk-backend`. Do not link this backend folder to your existing frontend project. In its Vercel dashboard add the environment variables below before deploying. Then run:

```bash
npx vercel@latest --prod
```

Git is useful for change history and automatic deployment; it is not required for the CLI route.

### Backend environment variables

Set these in the **backend** project's Settings → Environment Variables for **Production**. `vercel.env.example` is a copyable checklist, not a file containing real credentials. Redeploy after changing variables.

| Variable | Value / purpose |
| --- | --- |
| NODE_ENV | `production` |
| MONGODB_URI | Your private Atlas driver connection string |
| MONGODB_DB | The exact database name you migrated into, normally `burhaniya_uk` |
| FRONTEND_URL | `https://burhaniya-uk-frontend.vercel.app` initially; no trailing slash |
| ALLOWED_ORIGINS | Same frontend origin; add other actual frontend domains separated by commas, without paths or trailing slashes |
| TRUST_PROXY | `1` |
| COOKIE_SAME_SITE | `lax` (the supplied frontend proxy keeps sign-in on one origin) |
| NOTIFICATION_EMAIL | `admin@burhaniya.org.uk`, or the real inbox your team wants |
| EMAIL_FROM | `Burhaniya UK <admin@burhaniya.org.uk>` once its sending domain is verified |
| RESEND_API_KEY | Your Resend API key for the verified sending domain |
| QUEUE_EMAIL_ONLY | `false` |
| OUTBOX_BATCH_SIZE | `5` |
| CRON_SECRET | A new random secret; generate locally with `openssl rand -hex 32` |
| STRIPE_SECRET_KEY | Start with your Stripe `sk_test_...` key |
| STRIPE_PUBLISHABLE_KEY | Matching `pk_test_...` key from the same Stripe account |
| STRIPE_WEBHOOK_SECRET | The new `whsec_...` secret for the deployed webhook; see step 6 |
| ENABLE_MONTHLY | `true`, or `false` if recurring donations should be disabled |
| ENABLE_GIFT_AID | `false` unless the charity has confirmed eligibility and the declaration wording |

For SMTP instead of Resend, leave RESEND_API_KEY blank and set SMTP_HOST, SMTP_PORT (`587` or `465`), SMTP_USER and SMTP_PASS from your email provider. EMAIL_FROM remains required. Do not set SQLITE_PATH, MEDIA_DIR or OUTBOX_INTERVAL_MS on Vercel. Do not put migration credentials or an admin password in Vercel.

Normal email sending is kept alive with Vercel `waitUntil`; records are queued in MongoDB before sending. A protected daily cron job at 05:00 UTC retries pending/failed jobs, and the admin email retry action is also available. This is a small-site queue, not a bulk mailing service. With the default batch, a large failed-email backlog needs additional retries; use a more frequent supported schedule/worker if volume grows. SMTP delivery is at-least-once; Resend requests also use idempotency keys.

After deploying, copy the backend's **stable production URL** shown in its project Domains, not a one-off preview URL. Open `https://YOUR-BACKEND.vercel.app/api/health`. Expect version `2.3.0`, database `mongodb`, mediaStorage `database` and mediaVersion `2`.

The production backend must be reachable by the frontend proxy and Stripe webhooks. If Vercel Deployment Protection presents a Vercel login screen on this production API, adjust its production protection settings. Your application still protects admin endpoints with its own login and CSRF checks. Use a separate database/keys for Preview if you enable preview deployments; do not casually share production data with previews.

## 5. Update your existing frontend Vercel project

Keep the existing `burhaniya-uk-frontend` Vercel project so your current URL remains available. Update its GitHub repository, or use the CLI from the **frontend folder**:

```bash
npx vercel@latest link
```

Choose **link to an existing project** and select `burhaniya-uk-frontend` in your account. Set Vite as framework, Node.js24.x, Build Command `npm run build`, Output Directory `dist`, Install Command `npm ci`.

Add these **frontend** Production environment variables, then deploy/redeploy:

| Variable | Value |
| --- | --- |
| BACKEND_ORIGIN | Your actual backend production origin, e.g. `https://your-backend-project.vercel.app`; **no `/api` path** |
| VITE_API_URL | `/api` |

If using the CLI, deploy with:

```bash
npx vercel@latest --prod
```

The root middleware forwards `/api/*` and legacy `/media/*` to your backend while visitors stay on the frontend domain. Keep that middleware file and the new vercel.json. Do not replace `/api` with a remote VITE_API_URL for this setup. Do not set STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET, RESEND_API_KEY or MONGODB_URI in the frontend project.

Open `https://burhaniya-uk-frontend.vercel.app/api/health`: it must return the same JSON as the direct backend health URL. If it returns the website's HTML, old frontend routing is still deployed. If it says API not configured, check BACKEND_ORIGIN and redeploy. Sign in at `/admin` with the same email/password stored in your original database. No new default password is created.

## 6. Configure and test Stripe on the deployed site

In your client's Stripe account, use its test/sandbox environment first. In Workbench/Webhooks add an endpoint using the **direct backend URL**:

```text
https://YOUR-BACKEND.vercel.app/api/stripe/webhook
```

Select `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `checkout.session.expired`, `invoice.paid`, `invoice.payment_failed` and `customer.subscription.deleted`. Put that endpoint's signing secret in the backend STRIPE_WEBHOOK_SECRET and redeploy. A local Stripe CLI signing secret belongs to the local CLI listener; it is not the deployed endpoint's secret.

Use matching Stripe test secret/publishable keys. Open `/donate` on the frontend, enter donor details and check card fields appear **on the page**. Use Stripe test card `4242 4242 4242 4242`, a future expiry and any valid CVC, only in test mode. Check the amount/currency, a successful payment, a decline, the return page and the paid record in the admin panel. Test monthly as well if enabled. Wallet availability varies by device/account/domain and is controlled by Stripe; card entry is the baseline.

When the client is ready to collect real money, replace both keys with the matching `sk_live_...` and `pk_live_...`, create the corresponding **live-mode** webhook and replace its signing secret, then redeploy. Confirm the client account is activated. Do not put card numbers in your own database. This release uses Stripe's payment fields and verifies successful payments through Stripe.

## 7. Email, content and image acceptance checks

Verify the sending domain in Resend using its requested DNS records. Submit a contact enquiry on the live site: it must appear in Inbox & donations and send to NOTIFICATION_EMAIL; check the sender's provider logs as well as the inbox/spam folder. Test password recovery and newsletter confirmation. Event interest is saved in the admin registrations inbox and sends the team a notification; it does not promise a confirmed place.

In admin → Homepage, change only slide 2's photograph. Confirm slide 1, slide 3 and the welcome photo stay unchanged. Open the public site in another tab and check it updates without redeploying. The Images library's **Replace everywhere** is deliberately global; use each section/slide's own image picker for individual placement changes. Test a small JPG, then reload and redeploy to confirm the photo persists in MongoDB. Admin images use immediate publication; ordinary copy uses Save draft then Publish website.

New uploads are optimised in the browser before upload and stored as WebP bytes in MongoDB. Originals up to15MB are prepared locally; Vercel receives the smaller file. Do not import huge JSON files with embedded base64 images through Vercel: normal image uploads and URL-based content are the supported path. Both database capacity and Vercel request/response limits still apply. Existing unusually large legacy image records may need replacing with smaller uploads.

Finally connect `burhaniya.org.uk`/`www.burhaniya.org.uk` in the frontend project's Domains and apply the DNS records Vercel supplies. Keep existing email/MX records. Update backend FRONTEND_URL and ALLOWED_ORIGINS for the exact chosen HTTPS frontend domains, redeploy and repeat sign-in/email/payment tests. Stripe return and password reset links use FRONTEND_URL.

## If something fails

- **Backend health unavailable/503:** check backend Vercel runtime logs, MongoDB URI, Atlas access list and database name. Frontend changes cannot fix a missing database connection.
- **Login says incorrect email/password:** migrated accounts use the original stored password, not a newly edited ADMIN_PASSWORD. Use password recovery once email works. Do not delete the database.
- **Login returns HTML / invalid response:** confirm frontend `/api/health` is JSON and BACKEND_ORIGIN points at the backend, not the frontend itself.
- **403 on save/login:** add the exact frontend HTTPS origin to backend ALLOWED_ORIGINS and redeploy. Refresh/sign in again for a fresh CSRF session.
- **Image route not found / version2.0.1:** a stale backend deployment is still selected. Both projects must report2.3.0; check the frontend proxy's destination.
- **Payment fields unavailable:** `/api/capabilities` must report payments=true; check all three matching Stripe settings and redeploy.
- **Email saved but not received:** check Resend domain/key/EMAIL_FROM, provider logs and the admin outbox. Click retry after correcting configuration. Historical migration_hold messages are not retried automatically.

## What has and has not been verified

The supplied source has automated frontend/backend checks for publishing, image replacement, individual slide images, authentication, on-page donation behaviour, migration and the API proxy. Real Vercel deployment, your Atlas connection, email delivery and actual Stripe payments still need the account-specific acceptance checks above. No live credentials or copied production data are included.

Official references: [Express on Vercel](https://vercel.com/docs/frameworks/backend/express), [routing middleware](https://vercel.com/docs/routing-middleware/js-reference), [waitUntil](https://vercel.com/docs/functions/functions-api-reference/vercel-functions-package), [cron security](https://vercel.com/docs/schedules/cron-jobs/manage-cron-jobs), [MongoDB Atlas access](https://www.mongodb.com/docs/atlas/security/add-ip-address-to-list/), [Stripe testing](https://docs.stripe.com/testing).
