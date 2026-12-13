# Platon Budget

Trace the active view from `frontend_source/main.tsx`. Edit source components, not hashed bundles. Worker sources live in `cloudflare-pages-budget/src/`.

## Verification

Run `npm --prefix frontend_source run check`, `npm --prefix frontend_source test` and root `npm test` (includes a build) for affected code. For entry changes, use a local fixture on phone and desktop. Save and reopen a record, then retry sync. Check that 6 hours stays 6:00 or 13 BYN stays 13.00 and the total changes once. For reports, test a pay cycle crossing a calendar month.

If a check is blocked, finish independent checks and report what remains unverified and why.
