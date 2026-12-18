# Implementation summary

## Implemented and tested

- Public package buttons open a subscription request modal. The form is hidden until a button is clicked.
- Submission stores a lead and a subscription application, snapshots the database price and GST, and does not create a client or take payment.
- Duplicate open requests for the same email and package are rejected.
- Confirmation email is sent for real addresses. Fictional addresses are skipped.
- Admin Subscription Requests list and detail support review, approval, activation resend, and confirmation retry.
- Approval creates or reuses a client, creates a subscription and a pending manual payment, and does not require payment before activation.
- Employee and administrator emails cannot be converted into client accounts.
- Activation still uses `/activate/<token>/`.
- Homepage shoot and bundle cards read published database packages when those rows exist.
- Package price edits do not change order snapshots.
- Client package, payment, contract, and deliverable pages read the signed-in client's records.
- Client order requests are stored for admin review without online payment.

## Implemented but not fully tested

- Manual payment statuses beyond the existing recorded/pending flow
- Auto-approval command `run_demo_jobs`
- Gross-margin dashboard card
- Demo PDF receipts and contracts

## Partially implemented

- Order lifecycle: new keys exist beside the historical workflow field. Not every employee screen uses the new keys.
- Reports: organization counts only
- Service management: new visibility fields exist; the service edit form is still the earlier short form
- Package duplication and archive actions are not separate buttons
- Client dashboard still leads with orders rather than the full subscription summary

## Not implemented

- Full client report downloads
- WhatsApp
- Automatic recurring billing
- Production deployment
