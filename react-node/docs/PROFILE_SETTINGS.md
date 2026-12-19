# Profile Settings, Profile Picture and Birthday Greetings

## Changes

- Profile settings now show profile picture, personal information, account information and security in one page.
- Selecting a photo shows an immediate preview. The stored picture changes only after **Save Changes**.
- **Cancel** restores the previous picture and unsaved personal details.
- Optional square crop zoom is available before save.
- Profile pictures accept JPG, JPEG, PNG and WEBP only. GIF and other types are rejected on the backend. The backend also checks image magic bytes.
- Optional date of birth is stored as a MySQL `DATE` in `users.date_of_birth`.
- Dashboard greetings use Asia/Kolkata and the saved first name.
- Birthday wishes appear only on the signed-in user's dashboard when the local day and month match. 29 February birthdays use 28 February in non-leap years.
- Header and sidebar avatars refresh from the session after save.

## Privacy

- Users can edit only their own profile and picture.
- Date of birth is returned only by `/api/auth/me` for the signed-in account.
- No birthday emails or notifications are sent to other users.

## Migration

`prisma/migrations/20261219233000_user_date_of_birth` adds a nullable `DATE` column. Existing users keep an empty date of birth.
