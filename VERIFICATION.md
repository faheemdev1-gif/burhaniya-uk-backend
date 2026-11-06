# Standalone Hostinger backend verification

Syntax/build checks and all 12 HTTP/database integration tests pass. These cover authentication, CSRF, draft/publish revision checks, enquiries, event interest, Stripe exact amounts and signed webhooks, password reset/session revocation, image decoding and shared imports, newsletter consent, gallery/wording publication, persistence, standalone root routing and queue-only email processing. Tests use SQLite, a fake email sender and a fake Checkout API with real Stripe signature verification.

No Hostinger deployment, remote MongoDB connection, external email or real Stripe payment has been verified. Those need your account configuration and the acceptance checks in README.md. This package is API-only; the admin UI is on the React frontend.
