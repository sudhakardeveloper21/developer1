# Client UAT guide

No online payment is required.

## Public request

1. Open `/` while logged out.
2. Click **Choose Spark**.
3. Complete the subscription request and tick consent.
4. Submit **Submit Subscription Request**.
5. The confirmation page shows the thank-you message. A client account is not created yet.

## Admin review

Sign in as the existing Super Admin, or as the demo studio manager listed in `DEMO_GUIDE.md`.

1. Open **Subscription Requests**.
2. Open a new application.
3. Save review notes if needed.
4. Click **Approve and activate onboarding**.
5. Payment may still be pending. Approval does not wait for payment.
6. For a `@demo.contentclub.example` address, the activation link is shown to the admin and no email is sent.
7. For a real address, the activation email uses `/activate/<token>/`.

## Client

1. Open the activation link.
2. Create and confirm a password.
3. Sign in.
4. Open **My Package**.
5. Open **My Orders** and submit an order request.
6. Open **My Tasks**, **Deliverables**, **Payments**, and **Contracts**.

## Manual payment

Admin records payment on the existing Payments page. Clients can download a receipt from Payments. Demo receipts are not tax invoices.
