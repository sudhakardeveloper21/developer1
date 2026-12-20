# Performance report

Production build on Node.js 24, 20 December 2026:

- CSS: 28.44 kB (gzip 6.63 kB)
- Main JS: 695.62 kB (gzip 207.31 kB)
- Admin dashboard chunk: 5.57 kB (gzip 1.76 kB)

Vite warned that the main client chunk is larger than 500 kB. Route-level dashboard chunks already exist. No architecture change was made solely for bundle size.

No before-and-after production timing study was run beyond the successful production build and local smoke checks.
