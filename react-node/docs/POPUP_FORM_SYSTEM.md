# Popup form system

Create and edit forms stay closed until the user chooses the matching action.

## Components

- `Modal` provides overlay, Escape, focus trap and size variants.
- `FormModal` adds validation errors, loading, duplicate-submit protection and unsaved-change confirmation.

## Behaviour

Successful submissions close the modal, refresh the current query and keep the user on the same page. Failed submissions keep the modal open and preserve entered values.

Searchable selectors are used for clients, packages, services, orders, tasks and payments. Database IDs stay internal.
