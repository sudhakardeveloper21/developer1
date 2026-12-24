# Content Club security notes

## Protected administrator

The account reference `180030633` is not the database primary key. The matching local Super Admin is the existing account whose email contains that reference. That account is marked `protectedAccount`. It stays an Admin. It is not a fourth access role.

Ordinary administrator lists, activity feeds, and profile-image lookups hide the protected account on the server. The protected owner can review the account and the security audit at `/admin/security`.

## Authentication

Password and email-code login both remain available. Administrator and team accounts can enable or disable authenticator authentication from Profile and from Admin Settings. Recovery codes are stored hashed and work once.

## Hosting and edge protection

Cloudflare DNS, WAF, and origin lockdown are not configured by this change. Do not treat them as active until the domain and Cloudflare settings are verified. Production DNS was not changed.

Hostinger managed hosting does not provide UFW, iptables, or Fail2ban. Application rate limits, Helmet headers, CSRF checks, and origin checks are the controls in this repository.

GitHub MFA, branch protection, and secret scanning depend on the repository settings and were not changed here.
