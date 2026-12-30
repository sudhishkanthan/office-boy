# Phase 8 release validation

**Hold for Windows and staging validation.** The branch still declares version 1.0.9. Assign a higher candidate version in both package files before installer testing. Do not publish this validation branch.

## Repeatable local checks

Use Node 24 with project dependencies installed. Run `npm run validate:release` at the repository root. This checks the Electron entry points, runs the tests and TypeScript, builds the renderer and checks local asset paths and the desktop file list. It does not build or publish an installer. A successful command means only the automated checks passed.

- Ten simulated devices use independent local stores, queues and lock namespaces against an in-memory SQLite database. Each saves ten distinct tasks offline, reloads its sync module, reconnects concurrently and checks all 100 records.
- The large fixture reads 5,000 clients and 10,000 tasks across multiple pages, switches companies and back, upgrades a synthetic legacy database and compares the restored workspace with the original.
- A child process exits immediately before replacing the primary file. Reopening must recover the prior committed state.
- Twelve accelerated hourly saves cross midnight and a weekly boundary in India. This checks scheduling, not sustained resource use.
- Existing tests cover subscription expiry, revocation, offline grace, stale edits, deletes, recovery and business calculations.

## Required before sign-off

Use a staging backend, test accounts and disposable copies. Record build and OS versions, device count, start and end times, expected and actual totals, and any failed step. Keep customer records and payment credentials out of reports.

1. Build an unpublished Windows installer with `npm run build` then `npx electron-builder --win nsis --publish never` on a prepared Windows host. Inspect the packaged files and test fresh install, launch, tray and restart.
2. Upgrade a populated 1.0.9 installation. Compare per-company counts and financial totals, confirm login and PIN behavior, then restore the safety copy offline into an isolated profile.
3. Run 5–10 physical computers for 8–12 continuous hours. Include 5,000 clients and 10,000 tasks, concurrent edits to the same and different records, network loss, restart while offline, and reconnection. Verify queues drain or surface conflicts, company isolation holds, and no records silently disappear. Track memory, CPU, disk space and response times hourly.
4. Force-close during a save and verify recovery. Test expiry and renewal online and offline with staging licences. Check Phase 7 keyboard focus and search with admin and restricted staff.
5. Verify the staging updater and failed-backup protection. Require zero unresolved critical issues before release. Log the large renderer bundle warning and measure startup on representative Windows hardware.
