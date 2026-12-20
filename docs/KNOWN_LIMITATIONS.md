# Known limitations

- Hostinger hPanel, persistent disk, SMTP egress and the production MySQL hostname are not verified from this machine.
- A separate automated test database could not be created with the current MySQL grants.
- Live email delivery was not retested in this phase. Demo addresses skip SMTP.
- Profile crop is a square centre crop with zoom, not free-drag cropping.
- Birthday emails are intentionally not sent.
- The main client JavaScript chunk is about 696 kB before gzip.
- Production acceptance tests must be run after Hostinger deployment. They are not marked passed here.
