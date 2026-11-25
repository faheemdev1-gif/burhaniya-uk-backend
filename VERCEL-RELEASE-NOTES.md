# Vercel release 2.3.0

- Root Express entry point for Vercel with reusable MongoDB connections; no filesystem persistence or listener required in the deployed function.
- Frontend API proxy keeps admin authentication on the website origin and excludes API requests from SPA fallback.
- Read-only SQLite migration planning, atomic MongoDB import, preserved administrator hashes, legacy upload import, session exclusion and held historical email jobs.
- Email lifecycle support, optimistic claims across workers, Resend idempotency keys and authenticated daily retry cron.
- Node.js24, separate environment checklists and complete deployment instructions.
- Existing design, individual slide photographs, CMS and on-page Stripe payment form retained.

Automated checks cover these behaviours. No client credentials are bundled. Your real Atlas network access, Vercel routing, email provider and Stripe test/live transactions must be checked after deployment.
