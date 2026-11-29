# Verification — Gift Aid 2.4.0

32 frontend and32 backend automated tests passed. Frontend TypeScript/Vite production build and backend syntax checks passed. Displayed/stored declaration text and version match for one-off/monthly donations.

A local browser check using synthetic capabilities confirmed the checkbox starts clear, UK name/address fields appear with conditional required attributes, and unticking removes the fields. The fixture is excluded from the deliverables.

No live Stripe payment, HMRC claim or deployment was performed. The client must confirm HMRC recognition and legal charity name before enabling Gift Aid. This is an implementation based on published HMRC guidance, not HMRC approval of a declaration.
