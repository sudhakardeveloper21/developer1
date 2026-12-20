# Password change security

Authenticated users cannot change a password through an inline settings form.

## Flow

1. The user opens Change Password.
2. The application shows the masked registered email.
3. A single-use token is created and only its SHA-256 hash is stored.
4. The link expires after 20 minutes.
5. The dedicated page accepts a new password and confirmation.
6. The password is hashed, the token is consumed, other outstanding reset grants are invalidated, sessions are revoked and a confirmation email is sent.

The request endpoint ignores any recipient address supplied by the client. Demo and fictional addresses skip SMTP delivery. The password itself is never emailed.
