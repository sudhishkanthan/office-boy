# Phase 4 business calculations

This branch builds on phase-3-licensing. Run `node --test tests/*.test.mjs`, `npm run lint` and `npm run build` from the repository root.

## Behaviour and assumptions

- Office days use Asia/Kolkata. A recent overnight checkout is attributed to the original check-in date. The existing daily attendance record keeps individual ISO sessions. The automatic timesheet sums completed sessions and excludes breaks. Manual timesheets stay separate. Historical overwritten punches cannot be recovered from a single record.
- An explicit absence counts towards deductions. Missing days do not. The existing 30-day divisor and whole-rupee deduction rounding remain. A paid payroll record keeps its stored values. Draft adjustments are keyed by company, employee and pay period.
- New drafts enter client balances when issued. Legacy drafts are assumed already included, matching the previous creation logic. No historical balance rewrite runs. Linked salary and invoice entries survive manual ledger clearing. Both existing receipt descriptions are recognized.
- Invoice amounts use paise and the existing 18% toggle. GSTIN prefixes provide an estimate for state matching. This does not cover supplies where the actual place of supply differs or a state is unknown. Review those invoices before issue. Calendar and delay arithmetic were tested separately from the existing statutory templates, penalty rates and filing rules. Those rules were not audited.
- Workflow checks apply to task creation and changes from the task list, detail and floating desk. Recurring assignment generation remains on the Phase 9 backlog.

## Staging checks

Use a copy of company records. Check two punches separated by a break, overnight checkout, an absence and a half day. Pay a period, edit attendance, and compare the saved payslip with the linked salary debit. Create a draft, issue it, mark paid from each available action on separate test invoices, rename, reverse and clear. Verify manual receipts survive. Confirm custom deadlines stay scoped when switching companies.

Invoice number uniqueness is checked against loaded company records. There is no server-side reservation for concurrent offline issuers. Invoice, ledger and client updates still sync as separate documents. Test interrupted and simultaneous edits on two Windows devices before release.
