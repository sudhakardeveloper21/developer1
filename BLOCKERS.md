# Business & integration blockers

## Missing source documents
The `/docs` directory and PRD files were not present in the workspace at build time. Implementation follows the user specification in the development brief plus verified package prices listed there.

## Confirmed implementation decisions (pending business sign-off)
| Item | Resolution |
|------|------------|
| Lead Won → order | Creates/links **client** + **unpaid draft order**; only verified payment or authorized manual confirmation sets order to **Paid**. |
| GST rounding | 18% GST; line rounding uses **round half up to paise** — confirm with finance. |
| Paid revision add-on | UI shown only when `revision_addon_price_paise` is set on package/org settings. |

## Unverified / not configured in seed (do not sell until admin configures)
- Creative subscription plan prices, founding prices, monthly deliverable limits, credit budgets
- AI Agent Setup package prices and entitlements
- Launch Kit brief field definitions for subscriptions and agents (form engine ready; forms disabled until configured)
- Bundle internal SKU mappings beyond display names and prices from brief

## External credentials required for live testing
- Supabase project URL + keys
- Razorpay test/live keys + webhook secret
- Resend API key + verified sender domain
- Meta WhatsApp Cloud API token + phone number ID

## Post–v1.0 (explicitly out of scope)
- Claude creative generation automation
- Automated Higgsfield credit tracking