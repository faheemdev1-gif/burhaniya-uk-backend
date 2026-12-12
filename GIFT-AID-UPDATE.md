# Donate button, Gift Aid and charity name — 2.4.1

Website name: TARIQA BURHANIYA DISUQIYA SHADHULIYA
Prepared 12 December 2026 from the current GitHub frontend 1bdf516 and backend 85c638e.

## What changes

- A prominent green Donate button links directly to /donate. It remains visible beside the mobile menu, including when that menu is closed.
- Existing first-visit navigation remains available. The donation page stays a single form with the existing photographs, amount selection, email contact and on-page Stripe card fields. There is no step-by-step checkout.
- Gift Aid starts unchecked. Selecting it reveals the required name and home-address fields. Unticking it removes those inputs and excludes their values from the submitted and stored non-Gift-Aid donation.
- The Gift Aid explanation shows, for example, that a £10 gift could become £12.50 for the charity while the donor still pays £10. The extra is reclaimed from HMRC by the charity. The page does not promise a donor refund or submit HMRC claims.
- The declaration identifies the charity, states whether it covers this donation or this monthly instruction, confirms UK taxpayer status and explains the donor's responsibility for any qualifying-tax shortfall across their gifts.
- A full UK postcode is required and normalised on the server. Overseas qualifying UK taxpayers remain supported with their home-address details. Card billing information remains separate from the Gift Aid home address.
- The server retains the declaration text/version, acceptance timestamp, charity name/number and donor details on the existing donation record. Existing paid declaration records are not rewritten.
- All active public/admin branding and new email/payment descriptions use the requested charity name. London-based branding is removed. Existing postal addresses and real event locations remain as contact facts.

## Existing saved content and photos

The backend automatically corrects the named legacy branding in both published and draft content when it starts. It keeps each version separate, preserves custom text/photos/contact details, and saves the original content as revision snapshots before changing it. The update is atomic, retries a revision conflict and is idempotent. It does not reset users, passwords, images, donations or the database. Historical accepted Gift Aid declarations stay untouched.

## Install in the two existing projects

1. Keep a backup of your existing folders.
2. Copy the files inside burhaniya-uk-frontend into your existing frontend folder. Copy the files inside burhaniya-uk-backend into your existing backend folder (called burhaniya-uk-backend-publish on your Mac). Preserve .env, .env.local, .git and data; do not delete the whole existing folder.
3. Run these commands separately in EACH project:

```bash
npm ci
npm test
npm run build
git status --short
```

4. Review the changed code files in VS Code Source Control, stage them, commit and push to the matching existing GitHub repository. Do not stage private environment files or data. Deploy the backend first and then the frontend using the existing Vercel projects. There is no need to migrate SQLite again or create a new admin.
5. Keep the existing MongoDB and Stripe credentials, BACKEND_ORIGIN and VITE_API_URL settings.

## Gift Aid activation

The live API reported giftAid=false during this review. The requested charity name is confirmed, but HMRC recognition for tax purposes has not been confirmed in this conversation.

Only after the charity confirms that it is recognised by HMRC and eligible to claim Gift Aid, set this in the BACKEND Vercel project's Production variables and redeploy:

```text
ENABLE_GIFT_AID=true
```

Until that confirmation, keep it false. Ordinary donations remain available; the Gift Aid opt-in is hidden. Registration with the Charity Commission alone is not proof of HMRC tax recognition. Check the CMS Brand & contact name, organisation and charity number before enabling. The existing number 1041647 and contact details are preserved, not independently certified.

## Charity administration

The checkbox records consent; the charity must separately review eligibility and submit eligible claims to HMRC. Monitor donor requests to correct details or end future declarations, retain cancellation dates, and exclude refunded/ineligible gifts from claims. Maintain the required declaration/payment audit trail. HMRC's retention guidance distinguishes accounting periods and continuing declarations, so follow the linked guidance rather than deleting records automatically. Higher/additional rate personal relief is a separate donor claim.

## Verification

Frontend: 34 automated tests and TypeScript/Vite build. Backend: 36 tests and syntax build. Checks include preserved media/content, separate draft/public branding upgrades, repeat-safe updates, concurrent edits, paid declaration protection, postcode validation, optional Gift Aid data, header route and on-page payment adapter.

Browser checks used a temporary local Gift Aid-enabled capabilities fixture with payments disabled: visible Donate link at 320px, 390px and 1440px widths; no horizontal overflow inside those viewports; mobile menu access; route to /donate; one form; initially unchecked Gift Aid; conditional details; invalid/valid UK postcodes; removal on unticking; requested charity name in the declaration and footer. The fixture and responsive QA page are removed from the deliverables. No actual Stripe payment or HMRC claim was made. This package has not been deployed from this workspace because GitHub write authentication is unavailable.

## Official sources checked 12 December 2026

- https://www.gov.uk/claim-gift-aid
- https://www.gov.uk/claim-gift-aid/gift-aid-declarations
- https://www.gov.uk/guidance/gift-aid-declarations-claiming-tax-back-on-donations
- https://www.gov.uk/government/publications/charities-detailed-guidance-notes/chapter-3-gift-aid
- https://www.gov.uk/donating-to-charity/gift-aid
