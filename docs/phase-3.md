# Phase 3 licensing rollout

The client uses the existing Office Boy account ID and email for compatibility. Firestore is the source for paid approvals. The free demo opens the sample workspace. The configured yearly and lifetime prices remain the existing ₹10 and ₹20 test amounts. Review pricing before accepting real payments.

## Behaviour

- A new submission records a normalized payment reference and a pending account marker together. The administrator must independently reconcile the amount and reference with the UPI statement. A receipt alone does not verify settlement.
- Reviews require a verified Firebase administrator from the configured list. One transaction updates the payment, profile, key, previous key where applicable, and a license_events record. A renewed yearly plan carries forward remaining days. Rejection preserves the currently active key.
- A verified profile and matching active licence grant access. Online checks run at login, reconnect, focus, activation and every five minutes. Cached access is limited to 24 hours after verification and cannot extend yearly expiry. Offline devices can retain previously granted access until that deadline. This cache uses the local device clock and is not tamper-resistant.
- The existing email service simulates messages. No mail is delivered. Approval is picked up at the next online check. Some existing screen text still refers to email and free lifetime testing. Coordinate copy changes separately.
- Existing local-only approvals and requests are not imported. Reconcile them against the payment statement and server records before rollout. Never ask customers to pay twice.

## Staging checklist

1. Run `node --test tests/*.test.mjs`, `npm run lint` and `npm run build`. The tests replace Firebase and mail with in-memory adapters.
2. Use a separate Firebase project for integration testing. Verify server rules for users, licenses, payment_requests and license_events. Map Firebase identities to Office Boy IDs explicitly. Verify ordinary accounts cannot grant access, edit approvals, read other receipts or write audit events. Client checks alone cannot enforce this. Configure receipt retention and restrict access to the relevant customer and authorized reviewers.
3. Check that the existing administrator login establishes a verified Firebase session. Test two reviewers processing the same request, offline and fresh installs, yearly renewal, lifetime upgrade, rejection, revocation and re-login. Confirm one audit record per successful review. Confirm the demo cannot open customer data.
4. Exercise receipt selection and preview on Windows and Android. The app bounds JPEG data to 700,000 characters in the payment document. Test an interrupted submission and retry using the same reference after checking the existing request.
5. Before public release, configure real delivery, validate the intended production pricing and test the desktop installer. No Firebase deployment or payment processing was performed in this phase.
