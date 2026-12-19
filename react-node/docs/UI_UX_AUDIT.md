# Content Club UI/UX audit

Date: 19 December 2026  
Baseline: `react-node-migration` at `6b886ce`  
Restore point: local tag `ui-redesign-checkpoint-6b886ce` and branch `ui-redesign-checkpoint`

## Scope

The React CRM was functionally complete after the Django migration, but the interface still followed a traditional administration template. This audit records the pre-redesign problems that the visual rebuild addressed.

## Current product surfaces

- Public storefront and subscription enquiry
- Authentication: password, OTP, forgot/reset password, activation
- Super Admin workspace
- Employee workspace shared by Studio Manager, Sales Executive, Account Manager, Producer and Quality Analyst
- Client portal

## UX problems found before the redesign

1. Cream page backgrounds, oversized rounded cards and navy headings made every screen look like the same admin template.
2. The public homepage used gradient placeholders instead of approved sample imagery.
3. Package enquiry opened as a plain overlay with placeholder-only fields and no guided summary.
4. Login and recovery screens were sparse single cards with no branded layout or password visibility control.
5. Internal navigation used a dark sidebar with weak grouping, no command search and a cramped account area.
6. Dashboards showed raw counts without hierarchy, currency formatting or empty-state handling.
7. Management forms asked staff to type database IDs, slugs and employee record IDs.
8. Tables lacked consistent search, status filters, pagination and empty states on every module.
9. Task and order progress used lifecycle labels inconsistently and did not present the eight-stage workflow clearly.
10. Client portal screens felt like internal CRM pages rather than a customer product.
11. Loading states were generic, and several list pages could appear blank while data loaded.
12. Mobile navigation existed, but client and admin shells were inconsistent.

## Inconsistent components

- Buttons mixed pill and default browser styles.
- Cards used `rounded-3xl` with no shared border or spacing tokens.
- Status values were sometimes plain text and sometimes badges.
- Forms used placeholders instead of labels.
- Currency appeared as unformatted numbers.

## Constraints retained

- Express APIs, Prisma schema, MySQL data, sessions and seven-role permissions were not redesigned.
- No payment gateway, mock records or Django/PostgreSQL changes were introduced.
- Existing Playwright names such as Sign in, Email, Password, Executive Dashboard, My Dashboard and Current package were preserved.
