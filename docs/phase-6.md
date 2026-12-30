# Phase 6 performance and service boundaries

The renderer uses dedicated services for D1 directory reads, shared desktop credentials, permissions, company scope, sync differences, attendance and billing. Existing business and company imports remain compatible. Authentication, licensing and backup continue through the existing modules. Electron update handlers live in updateService.cjs and retain the pre-install backup check.

Run `node --test tests/*.test.mjs`, `npm run lint` and `npm run build` on Node 24.

## Regression checks

- A 10,000-row change set should require fewer than 60,000 ID reads, with two writes and one deletion in the test fixture.
- Startup requests companies and staff in one query. A failed combined request falls back to separate collection reads. The later session check still reads fresh credentials.
- Each refresh shares one pending queue across 11 collections. Unchanged indexes skip storage writes. Equal records keep their state references so the workspace persistence effect can skip an idle refresh.
- The updater must block installation if the pre-update checkpoint fails.

These checks measure operation counts with fixtures. Before a release, verify the deployed worker returns both collections completely, time cold startup on Windows, and profile idle refreshes, switching companies and offline edits with a representative database. Test the packaged updater against a staging release.
