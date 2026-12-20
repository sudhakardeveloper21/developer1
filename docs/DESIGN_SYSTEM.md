# Content Club design system

## Brand

- Primary: `#163C6D`
- Accent: `#6E95D1`
- Soft tint: `#F6EDED`
- Canvas: `#F8FAFC`
- Surface: `#FFFFFF`
- Primary text: `#0F172A`
- Secondary text: `#475569`
- Muted text: `#64748B`
- Border: `#E2E8F0`
- Success / warning / error / info: `#15803D` / `#B45309` / `#DC2626` / `#2563EB`

Brand navy is used for primary actions, active navigation and authentication branding. Most application surfaces stay neutral.

## Typography

- Family: Inter, with system sans-serif fallback
- Marketing hero: 48–64px
- Application page heading: 28px
- Section heading: 18–22px
- Body: 14px
- Table content: 13px
- Metadata: 12px
- Financial values use tabular numerals and `en-IN` INR formatting

## Spacing and layout

4px spacing scale: 4, 8, 12, 16, 20, 24, 32, 40, 48, 64.

- Desktop sidebar: 248px, collapsible to 72px
- Top bar: 64px
- Content padding: 16px mobile, 24px tablet, 32px desktop
- Card radius: 12px
- Control height: 40px
- Input radius: 8px

## Components

Shared primitives live in `client/src/components/ui.tsx`:

Button, Field, Input, PasswordInput, CurrencyInput, Textarea, Select, Card, PageHeader, MetricCard, StatusBadge, EmptyState, ErrorState, Skeleton, LoadingState, Avatar, Modal, SearchSelect, FileUploader, DataTable, Tabs, ProgressBar, ConfirmDialog.

Supporting pieces:

- `AppShell` for admin, employee and client workspaces
- `AuthLayout` for authentication
- `WorkflowTracker` for the eight production stages
- `ChartPanel` for operational charts
- `ToastProvider` for success and error feedback

## Interaction

- Hover and control transitions stay short
- `prefers-reduced-motion` disables non-essential animation
- Focus rings use the accent colour
- Status badges include text labels, not colour alone
- Modals close on Escape

## Forms

Visible labels, required markers, searchable record selectors, disabled submit buttons during requests, and inline error text. Record IDs remain internal values.
