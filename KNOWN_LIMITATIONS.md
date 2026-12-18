# Known limitations

- Online payment gateways are out of scope. Payments are recorded manually.
- Playwright browser tests could not launch because the Chromium executable is not installed in this environment.
- Lead statuses still use the existing five database values. Subscription request statuses are stored on the application record.
- Existing orders keep their original `workflow_stage`. The new lifecycle field is mapped alongside it and is not a rewrite of historical keys.
- Client order requests are created for admin review. They do not start production automatically.
- Reports currently show organization counts. They are not a full set of downloadable PDF statements.
- Service image upload and package duplication are only partly covered by the package edit form.
- Demo confirmation emails are skipped for fictional addresses.
- `seed_demo` does not create five subscriptions that are all commercially approved packages. Extra subscription prices remain marked as demo values where the original catalogue had no approved price.
