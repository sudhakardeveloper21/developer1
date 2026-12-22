# Content Club design system

## Brand

- Primary navy: `#163C6D`
- Accent blue: `#6E95D1`
- Brand cream: `#F6EDED`
- CRM background: `#F3F4F8`
- Primary text: `#101D30`
- White: `#FFFFFF`
- Pale blue: `#DCE5F5`
- Border: `#E1DFE2`
- Success / warning / error / info: `#15803D` / `#B45309` / `#DC2626` / `#2563EB`

Brand navy is used for primary actions, the public header, authentication branding and workspace navigation. Client screens use the cream canvas. Admin and Team screens use the CRM canvas.

## Typography

- Family: Poppins, with system sans-serif fallback
- Marketing hero: 48–64px
- Application page heading: 28px
- Section heading: 18–22px
- Body: 14px
- Table content: 13px
- Metadata: 12px
- Financial values use tabular numerals and `en-IN` INR formatting

## Spacing and layout

4px and 8px spacing increments: 4, 8, 12, 16, 20, 24, 32, 40, 48, 64.

- Desktop sidebar: 232px
- Top bar: 64px
- Content padding: 16px mobile, 24px tablet, 32px desktop
- Card radius: 8–12px
- Control height: 40px
- Input radius: 8px

## Components

Shared primitives live in `client/src/components/ui.tsx`:

Button, Field, Input, PasswordInput, CurrencyInput, Textarea, Select, Card, PageHeader, MetricCard, StatusBadge, EmptyState, ErrorState, Skeleton, LoadingState, Avatar, Modal, SearchSelect, FileUploader, DataTable, Tabs, ProgressBar, ConfirmDialog.

Supporting pieces:

- `AppShell` for admin, Team and client workspaces
- `AuthLayout` for authentication
- `WorkflowTracker` for internal production stages and the five client-facing stages
- `PackageCard` and `OrderCard` for catalogue and order lists
- `EmployeeAvatar` and `ClientLogo` for identity
- `ToastProvider` for success and error feedback

## Interaction

- Hover and control transitions stay short
- `prefers-reduced-motion` disables non-essential animation
- Focus rings use the accent colour
- Status badges include text labels, not colour alone
- Modals close on Escape

## Forms

Visible labels, required markers, searchable record selectors, disabled submit buttons during requests, and inline error text. Record IDs remain internal values.
