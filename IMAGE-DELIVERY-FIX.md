# Uploaded image delivery fix — 2.0.4

The frontend replacement was being recorded, but uploaded images could still appear broken. The backend globally uses Helmet, which sets Cross-Origin-Resource-Policy: same-origin. Uploaded images are public resources delivered by the backend; a frontend on a different port or domain needs permission to embed them.

Only the /media route now sends Cross-Origin-Resource-Policy: cross-origin. API responses retain same-origin, authentication and CSRF checks are unchanged, uploaded formats remain decoded to WebP, and dotfiles stay denied. No credentials or private records are exposed by this change. This is an adjustment to the delivery of files already intended for public display.

## Install

1. Stop the backend (Control+C if local).
2. Replace the backend source/package files with this package. Keep the existing .env, data directory (SQLite database and uploads), custom MEDIA_DIR contents and Git metadata. Do not reset the database or delete the upload directory.
3. Run npm start locally, or redeploy/restart the Hostinger Node application.
4. Hard-refresh the frontend with Command+Shift+R on Mac to avoid cached image headers. The previous media route used long-lived immutable caching.
5. Check the replaced image. If the file exists at the configured image URL, this change allows it to be embedded without another upload.

Use with the frontend 2.0.4 image-replacement update. Existing missing files, incorrect PUBLIC_API_URL, HTTP image URLs on an HTTPS website, or an unreachable backend require separate diagnosis; copy the broken image address to identify those cases. Local PUBLIC_API_URL is normally http://localhost:4000/api; production needs the actual public HTTPS API origin ending /api. Never guess a production domain.

## Verification

A new regression test failed before the fix: the uploaded image response carried same-origin instead of cross-origin. It now passes. All 13 backend checks pass, including real upload/decoded WebP delivery, scoped response headers, unchanged API resource policy, required authentication, CSRF, publishing and Stripe signature verification. These are server/API checks; the user's live Hostinger/Vercel deployment and browser network request were not inspected.

Technical references:
- https://helmet.js.org/
- https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Cross-Origin-Resource-Policy
