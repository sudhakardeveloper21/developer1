# Database integrity report

Checked on 20 December 2026 against the local MySQL database.

- Users: 15
- Organizations: 2
- Tasks without an order: 0
- Tasks pointing at a missing order: 0
- Assignments pointing at a missing employee: 0
- `users.date_of_birth` is a nullable `DATE`
- Leftover `qa-*@example.com` users after cleanup: 0

No business records were deleted to repair historical data. Isolated QA records created during testing were removed.

A separate `content_club_test` database could not be created. The application MySQL user has privileges only on `content_club_db`. Mutating tests used isolated QA rows and cleaned them up.
