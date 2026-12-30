# Phase 7 interaction refinements

Both header search and Ctrl+K apply the current company and module permissions. Staff task results are limited to assignments, verification work and assigned tickets. Search is a presentation filter. Server-side authorization remains necessary.

Selecting a client opens its existing details view by ID. Selecting an invoice passes the invoice number to the existing Billing filter. Test two clients with the same name, repeat selection from the same tab, and switch companies. Confirm that no old search is carried over.

Run `node --test tests/*.test.mjs`, `npm run lint` and `npm run build`. Before release, check keyboard behavior on Windows with disposable records.

- Press Ctrl+K, search by GST number, move through long lists with arrow keys, clear the input and press Escape.
- Open a confirmation dialog. Cancel should receive focus first. Tab and Shift+Tab should cycle inside it. Escape should dismiss it without submitting the surrounding form.
- Compare visible results using an administrator and a staff account with billing and client permissions disabled.
