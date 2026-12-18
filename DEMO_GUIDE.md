# Content Club demo guide

Local database only:

```powershell
.\.venv\Scripts\python.exe manage.py seed_demo
```

The shared demo password is written to `demo_credentials.local`. That file is gitignored.

## Logins

All demo addresses end in `@demo.contentclub.example`.

| Role | Email |
|---|---|
| Coastal Bakes | coastal.bakes@demo.contentclub.example |
| Glow Naturals | glow@demo.contentclub.example |
| Apex Manufacturing | apex@demo.contentclub.example |
| Urban Threads | threads@demo.contentclub.example |
| GreenLeaf Organics | green@demo.contentclub.example |
| Studio Manager | studio@demo.contentclub.example |
| Sales Executive | sales@demo.contentclub.example |
| Account Manager | account@demo.contentclub.example |
| Producer | producer@demo.contentclub.example |
| Quality Analyst | qa@demo.contentclub.example |

The existing Super Admin is not changed.

## Walkthrough

1. Open `/` logged out. Click **Choose Spark** and submit a subscription request.
2. Sign in as Super Admin and open **Subscription Requests**.
3. Approve a request. Payment can remain pending.
4. Sign in as Coastal Bakes and open **My Package**, **My Orders**, **Payments**, and **Contracts**.

## Reset

```powershell
.\.venv\Scripts\python.exe manage.py reset_demo --dry-run
.\.venv\Scripts\python.exe manage.py reset_demo --confirm
```

Reset removes only demo-domain users and records with demo public ids. It does not flush the database.
