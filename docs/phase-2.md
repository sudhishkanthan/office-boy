# Phase 2 verification

Run `node --test tests/*.test.mjs` on Node 24, followed by `npm run lint` and `npm run build`.

The active workspace reads a paged ID and timestamp index across eleven collections. It fetches changed records in batches of 80, retains up to three company snapshots in memory and checks for missing IDs on every poll. Manual refresh bypasses the cache when starting a fresh read. The version index still scales with company size. Writers must update updated_at when changing data. No schema change is required.

Before rollout, use a staging D1 database to check JSON queries, permissions and two Windows clients switching between firms. Test staff, admin, offline sign-in, invite acceptance, backup, edits and deletion while the other client is offline. The existing primary key requires globally unique IDs within each collection. Cross-company collisions stay pending. Older untagged records in multi-company files need attribution before migration. Retain a copy of the original file.

The client scopes workspace data. Initial account discovery still reads shared company and staff directories. Client filters cannot enforce database authorization. Verify server-side company permissions separately before using unrelated firms in one database.

## Phase 9 backlog

Review additions and reductions after stability testing. No feature removals or visual changes are scheduled for Phase 2.

- Prioritize audit history, recovery, financial years, document checklists, recurring assignments, maker-checker review and spreadsheet imports.
- Evaluate reminders, workload and turnaround reports, templates, holiday calendars, document versions, client access, acknowledgements, languages and accounting integrations.
- Review developer controls, evaluation shortcuts, sample data, legacy terminology, duplicate backups, production logs and unused dependencies. Evaluate optional chat, news and payroll. Retain core practice workflows.
