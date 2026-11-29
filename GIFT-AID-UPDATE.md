# Conditional Gift Aid donor details — 2.4.0

The donation form keeps its existing layout and on-page Stripe payment fields. The separate name and home-address fields now appear only when Gift Aid is selected. The checkbox starts unchecked. Unticking it hides those fields and removes them from the submitted and stored donation details. Phone number is no longer requested.

Email remains required as payment contact because the current Stripe Checkout integration requires a customer email. It is not described as a Gift Aid requirement. Stripe's own secure payment fields may still request billing information for the chosen payment method. The Gift Aid home address is kept separate from card billing details.

## HMRC requirements checked on 29 November 2026

An online tick box can give Gift Aid consent. The declaration must identify the charity, donor, covered donation(s) and home address, and explain the responsibility to pay any shortfall where qualifying UK Income Tax/Capital Gains Tax does not cover Gift Aid claimed across the donor's gifts. Merely confirming UK-taxpayer status is insufficient.

For UK addresses HMRC accepts a house number/name and full postcode; the form also allows optional town and address lines. For non-UK donors it requests the full overseas address. Non-UK residence does not itself prevent a qualifying UK taxpayer from giving Gift Aid. Channel Islands/Isle of Man declarations are marked non-UK and their postcodes are not stored.

The server records a versioned copy of the declaration, charity name, donor name/home address, scope and acceptance timestamp on the donation record. This does not itself submit a claim to HMRC. Keep records for the HMRC-required period and handle declaration changes/cancellations through the charity. See HMRC's retention guidance for one-off and enduring declarations.

## Update the two existing repositories

1. Back up your local folders. Copy the frontend package into burhaniya-uk-frontend and the backend package into burhaniya-uk-backend-publish. Preserve your .env files, .env.local, Git folders and private data directory. Do not rerun the SQLite migration or create-admin command.
2. In each folder run npm ci, npm test and npm run build. Review git status, commit the code changes and push to the matching existing GitHub repository.
3. Deploy the backend first, then deploy the frontend promptly. This release uses donation capability version3 so the new minimal form will not use a backend that still requires the old full donor profile. Existing frontend2.3 also needs this matched update before payments are available against capability3.
4. Keep MONGODB_URI, MONGODB_DB, Stripe settings and frontend API proxy variables as they are. There is no new database.
5. Only after the client confirms that the charity is recognised by HMRC for tax purposes and that the CMS organisation name identifies the correct charity, set ENABLE_GIFT_AID=true in the BACKEND Vercel project's Production environment and redeploy that backend. Charity Commission registration alone is not confirmation of HMRC recognition. This update leaves that switch under your control.
6. If that confirmation has not been obtained, keep ENABLE_GIFT_AID=false. Donations then use email/payment contact only and no Gift Aid opt-in appears.

## Acceptance checks

- Unchecked: no separate name, phone or home-address inputs; email remains required.
- Checked: name and home address appear; missing required fields block submission.
- Unticked again: old hidden values are not transmitted or saved; no Gift Aid declaration is retained on a subsequently submitted non-Gift-Aid donation.
- The declaration names the current charity and covers only this gift, or this monthly instruction if monthly giving is selected.
- Gift Aid does not change the amount charged to the donor.
- Test one-off and monthly payments using matching Stripe test keys; verify paid status through the existing signed webhook flow. Actual Stripe payments have not been performed as part of this update.
- Confirm the stored admin donation record includes the declaration text/version and timestamp when opted in, and payment contact alone when not opted in.

Automated backend checks and frontend rendering/payment-adapter checks cover these cases. A browser check with a local capabilities fixture verified expansion, required UK fields and removal of the details section on unticking. That fixture is not part of the deliverable. Current deployment, HMRC recognition and real provider delivery/payment checks remain in your account.

Official sources:
- https://www.gov.uk/guidance/gift-aid-declarations-claiming-tax-back-on-donations
- https://www.gov.uk/claim-gift-aid/gift-aid-declarations
- https://www.gov.uk/government/publications/charities-detailed-guidance-notes/chapter-3-gift-aid
- https://www.gov.uk/claim-gift-aid
- https://docs.stripe.com/payments/accept-a-payment?payment-ui=elements&api-integration=checkout
