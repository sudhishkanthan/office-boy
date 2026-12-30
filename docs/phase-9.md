# Phase 9 — company preferences and work management

Release status remains on hold under the [Phase 8 checklist](phase-8.md). No production migration or release is part of this branch.

## Firm controls

An administrator can open **Settings → Firm Details → Company modules**, choose the modules for that firm and save. Existing firms default to all four on. Settings belong to the company record. Online foreground windows check for module changes each minute and on reconnect. Pending local company edits take priority. Offline windows use their last stored preferences.

- **Mayoori Chat** controls the chat widget. A configured key is still required.
- **Industry News** controls the feed, refresh and Daily Hub. Announcements remain available. Old device-wide announcements are retained in storage but are not displayed under an arbitrary firm.
- **Ledger** controls the general ledger view and cash balance card. Invoices and client statements remain available.
- **Payroll** controls the manager, staff payslips and payslip designer. Attendance stays available.

Switches control the interface. They do not delete records or replace server permissions. Payments still create accounting entries. Check configured payment details before using new invoice templates. Missing UPI details no longer generate a fallback payment link.

## Task operations

- In **Create New Task**, expand the checklist. Each non-empty line becomes a draft missing-document query. Nothing is sent to clients. Administrators can create up to 12 monthly assignments at once. A January 31 start produces the last day of February and then March 31. Additional tasks start pending.
- A named checker must be independent of the assignees. Only that checker may approve completed work. Reopening, reassignment and substantive edits reset completed verification. Tasks without a checker keep the existing automatic completion path. Task history records local changes and is not an immutable server audit log.
- **Settings → Backup & Database** contains an admin-only task Recycle Bin. It contains tasks removed locally on that device, grouped by company. A matching client must exist and an active task with the same ID blocks restore. Restore sends a normal sync update. External attachments, remote deletions, factory resets and non-task records are outside this bin. Use the [backup guide](phase-5.md) for full recovery.
- Select an April–March financial year to export pending assignments by due date and overdue unpaid invoices by invoice date. This report does not close a year or lock records.
- Client import accepts the existing Office Boy Excel XML 2003 export or a single XML worksheet with Name, Type, GST, PAN, Email, Phone and Address. Only Name is required. Use plain values and up to 5,000 rows under 8 MB. Modern XLSX, binary XLS and formulas are unsupported. The importer rejects duplicate names and duplicate nonempty GST numbers before adding rows. It does not create Drive folders in bulk. Back up first and verify sync afterwards.

## Deployment checks

Run `npm run validate:release` on Node 24. Use an isolated staging database before connecting real devices.

1. Test the switches on two firms and separate administrator and staff computers. Verify off, restart, offline edits, reconnect and on again with identical historical counts.
2. Use a disposable client export to test the spreadsheet parser in Electron. Verify the end-of-month series, independent approval, deletion, restore and report totals.
3. Update desktop and mobile together. Pairing requires online D1 support for SQLite JSON, UPSERT and UPDATE RETURNING. The code expires after 60 seconds, allows five unsuccessful attempts and is consumed once. The new flow ignores legacy codes. Verify backend authorization, rate limits and account ownership independently. The fixture does not test live infrastructure.
4. Confirm account switching uses sign-out and normal login. Test invitation matching and subscription renewal. Cloud administrator company deletion remains unavailable until a verified server-side deletion operation exists.
5. Check real sync conflicts in two windows. Review now loads a scoped record and checks again before resolution. Concurrent writes after the check still require backend conflict controls.

## Remaining recommendations

Keep full cross-module audit history, recovery for other record types, native XLSX, recurring rules beyond one year, document versioning, holidays, custom reporting and external integrations as separate work. No client portal, automated messaging or public submission links were enabled.
