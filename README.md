# Burhaniya UK backend - Hostinger repository

This is the standalone Node/Express API for the Burhaniya UK website. Put the **contents of this folder** in a separate private GitHub repository named `burhaniya-uk-backend`. `package.json` must be at the repository root, not inside an extra server folder. The React frontend stays in its own repository on Vercel.

The backend includes secure admin sessions, content drafts/publishing, events, articles, gallery albums, image uploads, enquiries, newsletter consent, password resets and Stripe Checkout/webhooks. The admin screen itself is part of the React frontend: open `https://YOUR-FRONTEND/admin` after deployment.

## Push this repository

Create an empty private GitHub repository first, without adding a README or license. In Terminal inside this extracted folder:

```sh
git init -b main
git add .
git commit -m "Add Burhaniya UK Hostinger backend"
git remote add origin https://github.com/YOUR_USERNAME/burhaniya-uk-backend.git
git push -u origin main
```

Replace YOUR_USERNAME with your GitHub username. `.gitignore` excludes real `.env`, uploads, local databases and node_modules. The example files contain no credentials.

## Create the Hostinger app

Use Hostinger's **Node.js Web App** deployment flow, connect GitHub and choose this repository/branch. Use these application settings:

| Setting | Value |
| --- | --- |
| Framework | Express / Node.js |
| Node.js | 24.x |
| Root directory | Repository root (`.` or blank, depending on the screen) |
| Package manager | npm |
| Install command, if requested | npm ci |
| Build command | npm run build |
| Start command | npm start |
| Entry file, if requested | src/index.mjs |
| Static output directory | None: this is a Node API |

The application reads the port Hostinger supplies through PORT. Do not upload this as a static Vite site and do not use a Vercel `dist` output for this repository.

## Set the environment

`hostinger.env.example` lists the deployment variables. Enter actual values in Hostinger's environment-variable screen. Its domain names are **examples** and do not create DNS records.

At minimum set:

- NODE_ENV=production
- MONGODB_URI: your MongoDB connection string
- MONGODB_DB=burhaniya_uk
- FRONTEND_URL: your public React website origin
- PUBLIC_API_URL: your backend HTTPS origin plus `/api`
- ALLOWED_ORIGINS: exact frontend origins, comma-separated
- MEDIA_DIR: a persistent, writable absolute upload directory **outside the active deployment/release directory**
- TRUST_PROXY: the actual number of trusted proxy hops; the example uses 1 and must match your hosting path
- COOKIE_SAME_SITE=lax for same-site domains

For production this standalone version requires MongoDB, preventing accidental use of a disposable local database on redeploy. MongoDB is a separate service; your Hostinger Node instance connects to it. SQLite remains available when testing locally without NODE_ENV=production. Uploaded media still needs persistent filesystem storage and backups; MongoDB does not store the binary image files in this implementation. Confirm the stable MEDIA_DIR path with Hostinger/File Manager before accepting uploads.

Use frontend and API domains on the same registered domain, for example `www.burhaniya.org.uk` and `api.burhaniya.org.uk`. This allows the secure admin session cookie to work with SameSite=lax. A temporary vercel.app frontend with an unrelated Hostinger domain may need COOKIE_SAME_SITE=none and HTTPS, and browser third-party-cookie restrictions can still block it. The same-domain setup is the intended deployment.

## Link the frontend on Vercel

In the frontend Vercel project's environment variables, set:

```text
VITE_API_URL=https://YOUR-BACKEND-DOMAIN/api
```

Redeploy the frontend after changing this build-time setting. The value must match the backend PUBLIC_API_URL. Include the exact Vercel/custom frontend origin in ALLOWED_ORIGINS. Do not put Stripe secrets, MongoDB credentials or mail passwords in Vercel VITE_ variables.

For an independent frontend repository use the contents of `frontend/` from the fullstack ZIP, with package.json at its repository root. Choose Vite, build with npm run build and publish dist. No frontend source changes are required to use this standalone backend.

## Create the first admin

The admin creation command is intentionally separate from normal startup. From a trusted machine or Hostinger shell, with the same MongoDB variables and your permanent admin email/password available:

```sh
npm ci
npm run create-admin
```

For local execution, copy `.env.example` to `.env`, set MONGODB_URI/MONGODB_DB to the production database and ADMIN_EMAIL/ADMIN_PASSWORD to your chosen credentials, then run the command. The password must have at least 12 characters. Remove ADMIN_PASSWORD afterwards. This command refuses to overwrite an existing account. Do not put account creation in the build/start command; it must not rerun on every deploy. Changing ADMIN_EMAIL later does not rename an account.

## Stripe and email

Set STRIPE_SECRET_KEY and STRIPE_WEBHOOK_SECRET on Hostinger. Start with test credentials. The webhook URL is:

```text
https://YOUR-BACKEND-DOMAIN/api/stripe/webhook
```

Subscribe to checkout.session.completed, checkout.session.async_payment_succeeded, checkout.session.async_payment_failed, checkout.session.expired, invoice.paid, invoice.payment_failed and customer.subscription.deleted. One-off and monthly donations use Stripe-hosted Checkout. Test a real test-mode Checkout and signed webhook delivery before live payments.

For notifications/reset links, configure EMAIL_FROM and either RESEND_API_KEY or SMTP_HOST/SMTP_PORT/SMTP_USER/SMTP_PASS. NOTIFICATION_EMAIL is the organiser inbox. Password resets are sent to the account email stored in the database.

## Hostinger email cron job

Managed Hostinger does not support always-running background workers. This package therefore includes a finite outbox command. With QUEUE_EMAIL_ONLY=true and OUTBOX_INTERVAL_MS=0, requests store email jobs and the cron command delivers up to OUTBOX_BATCH_SIZE messages (default 5).

Configure Hostinger Cron Jobs to run `scripts/process-outbox.mjs` regularly using Node 24 and the **deployment environment file** Hostinger provides. Use the actual Node binary, script path and configuration .env path from your account. Use absolute paths. Hostinger allows one command of up to 255 characters; its Node 24 binary is /opt/alt/alt-nodejs24/root/bin/node. A command has this shape:

```sh
/opt/alt/alt-nodejs24/root/bin/node --env-file=/YOUR_HOSTINGER_CONFIG/.env /YOUR_APP_DIRECTORY/scripts/process-outbox.mjs
```

Replace every placeholder. Running `npm run outbox` manually works when the environment is already loaded or a local .env exists. Use one cron worker; avoid overlapping runs. Delivery failures remain in the authenticated outbox for retry. Stripe webhooks are received directly by the API and do not rely on this cron job.

## Verify deployment

Open `https://YOUR-BACKEND-DOMAIN/api/health`; it should return ok=true and database=mongodb. The root URL also returns a small API status object. Other non-API website paths are not served by this repository.

Then verify frontend login, draft/publish, gallery uploads after redeploy, contact/event records and email delivery, newsletter confirmation/unsubscribe, reset links and Stripe test payments. These remain deployment acceptance checks; the package has not been deployed to your Hostinger account.

## Tests and persistence

Run npm test and npm run build. Backend tests use SQLite and a fake Checkout client with real webhook-signature verification; no payments or external emails are sent. The MongoDB adapter has not been exercised against your live database. Content seeds only an empty database and does not overwrite published edits on restart. Back up MongoDB and the persistent upload directory together. Agree retention for inbox, sessions and email logs; the admin listing currently reads up to 5,000 records per collection.

Official setup references: https://www.hostinger.com/support/how-to-deploy-a-nodejs-website-in-hostinger/ and https://www.hostinger.com/support/how-to-run-cron-jobs-for-node-js-websites-at-hostinger/ .
