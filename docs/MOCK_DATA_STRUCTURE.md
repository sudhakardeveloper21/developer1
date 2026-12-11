# Mock data structure

JSON files live in `mock_data/`:

- `clients.json`, `employees.json`, `users.json` (administrators)
- `services.json`, `packages.json`
- `orders.json`, `tasks.json`
- `payments.json`, `contracts.json`, `leads.json`
- `notifications.json`, `activity_logs.json`

Regenerate with `python scripts/generate_mock_data.py`. IDs are cross-linked for list/detail/chart consistency.