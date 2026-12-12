# Verification — release 2.4.1

Frontend: 34 tests pass; TypeScript and Vite production build pass.
Backend: 36 tests pass; syntax build passes.
Frontend/backend Gift Aid declaration and branding contracts match.

Browser QA: actual CSS viewports inside same-origin frames at 320px, 390px and 1440px. Donate link stays visible, no horizontal overflow in those frames, mobile menu works, /donate keeps one form, Gift Aid begins unticked, extra fields appear/disappear with consent, postcode format validity is enforced, and the requested charity name appears in the declaration and donation footer.

The browser used a temporary local capabilities fixture enabling Gift Aid and disabling payments. That fixture and QA page have been removed. No real Stripe charge, refund or HMRC claim was made. HMRC recognition is not verified. Nothing has been pushed or deployed from this workspace; GitHub write authentication was unavailable.

Read DONATE-AND-GIFT-AID-UPDATE.md before deploying. Preserve existing .env and data. There is no manual database migration or admin reset. Branding revisions are backed up automatically when the updated backend starts.
