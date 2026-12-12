# TARIQA BURHANIYA DISUQIYA SHADHULIYA — release 2.4.1

See [DONATE-AND-GIFT-AID-UPDATE.md](DONATE-AND-GIFT-AID-UPDATE.md) for the header Donate button, single-page Gift Aid form, corrected branding and deployment instructions.

# Gift Aid update — version 2.4.0

Read **GIFT-AID-UPDATE.md** for the conditional donor form and deployment instructions. Both frontend and backend must be updated together. No database migration or administrator reset is required.

# TARIQA BURHANIYA DISUQIYA SHADHULIYA backend 2.3.0

Start with **[DEPLOY-ON-VERCEL.md](DEPLOY-ON-VERCEL.md)**. It includes the exact Vercel project settings, environment variables, local data migration and launch tests. Use the matched frontend and backend 2.3.0 packages.

The frontend stays in your existing Vercel project. The backend runs as a second Express project in the same Vercel account; MongoDB Atlas stores the live data and images. Local testing continues to use SQLite when MONGODB_URI is blank.

Run `npm ci` first. For local development run `npm start` with your existing private .env and data folder. Vercel uses the root server.mjs entry point. Check existing local data with `npm run migrate:check` before migration.

Run `npm test` for automated checks. Read VERCEL-RELEASE-NOTES.md for changes and test limits. Other version-specific update documents are historical feature notes; use DEPLOY-ON-VERCEL.md for the current deployment instructions.
