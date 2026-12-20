# End-to-end test report

Date: 20 December 2026  
Target: `http://127.0.0.1:3000`

## Automated results

- Prisma validate: PASSED
- Server and client TypeScript: PASSED
- Vitest: 43 passed
- Playwright: 26 passed
- Production build on Node.js 24: PASSED
- `npm audit --omit=dev`: 0 vulnerabilities

## Browser workflow

`tests/e2e/confirmed-workflow.spec.ts` created an isolated QA client and producer, then used the browser to:

- create an order and task
- assign the producer
- start work and submit for quality check
- reject with correction notes
- resubmit, approve and send to the client
- complete the task after client approval
- confirm the client sees only the original requirement file and the approved deliverable version

The QA records were deleted afterwards.

## Not fully executed as a 65-step public signup

Public enquiry, live activation email and owner-approved SMTP delivery were not re-run as one live mailbox sequence in this phase. Those remain production-acceptance items.
