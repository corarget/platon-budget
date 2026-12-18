# Budget 2.0: secondary tools acceptance

## Scope
New tools → mobile index / desktop navigation-detail. No historical UI markup, styling, components, rendered screens, live personal records or production mutations used. Secondary work does not replace the focus on quick expense / hours. Only same-origin authenticated adapter and team-provided, presentation-independent domain contracts. No outbound analytics. No real Apple key, device pairing link, approval or payment was created.

## Features
- Month-specific categories and archive-without-deletion, salary plan/window, general and category limits, opening balance. Future-only EUR rates with cancellation and work types.
- Pay-cycle history and 5/10/15-day-of-month scenarios with reserve, upcoming payments and available balance (local estimates, not writes); previous seven days and monthly work forecast in the accessible details.
- Units-aware shopping input, manual price, opt-in quantity parser, choose catalog price with source/date/alternative qualification. Snapshot/stale distinguished; subtotal based on pending items, unsupported quantities explicitly missing. Checked items do not become financial transactions.
- Actual source states, local completion mark removal, unresolved writes and explicit reconcile/archive. Clearing a pending queue item does not claim to cancel the original operation. CSV download, spreadsheet formula prefix escaping. Remove a confirmed expense/income with two-step inline confirmation; no fake shift delete.
- Work reports: dated and latest links to authorized backend redirects. Life: annual direction, campaign, area score/notes, daily quests/check-ins, revision-controlled state.
- Apple Pay: optional key replace/revoke; pending receipts approve as confirmed BYN amount, or discard. Pairing: fragment-only endpoint and short-lived, user-initiated credential. Key and pairing link never persisted, logged, or auto-copied; deliberate select/copy. One-minute expiry on screen, hide on background, route change or Escape. Original receiving address of iOS shortcut stays unchanged. No purchases initiated.
- Presets and custom colors/geometry with source values preserved, a local WebP under 72 KB or clear. Intentionally does not auto-load external URL wallpaper. Core original connection/provider stays untouched.
- Demo settings, shopping, local palette, record removal and export use demo-only keys. Protected service-only functions explain they are disconnected in demo. No fake live reports/keys/products.

## Evidence
`extras-ui.cjs` invokes real Chromium/WebKit navigation, forms, clicks, selectors, module loading, focus and the actual private adapter on intercepted isolated localhost fixtures. At 320 (Chromium), 390 (WebKit), and 1440 (Chromium) the latest full matrix recorded 32 assertions/profile, 96/96. 54 POSTs total, exclusively isolated synthetic handlers. No external requests and no uncaught page errors. Each test uses an independent browser. See `extras-ui-results.json` and the three PNGs. The protected source backend itself and the owner's physical device were not exercised.

Negative cases include rejecting >2 decimal places, 409 with preserved input and no automatic resubmit, a lost-ACK reconciliation with no second budget POST, destructive action cancellation, selected template price and explicit local task undo. Additional pure arithmetic assertions covered unit conversion modes and incompatible-unit null; these are not added to the browser count. Not every endpoint branch was exercised: Apple import/approval on device, third-party price freshness, actual report redirects/auth and end-to-end live writes remain **untested live**. Proof is not blanket compatibility certification.

## Reference decisions (inferences, not visual imitation)
- [Actual Budget categories](https://actualbudget.org/docs/budgeting/categories/) — distinct hide/delete, preserve historical transactions.
- [Grocy](https://grocy.info/) — separate fast purchase/list from deeper inventory/options.
- [Clockify timer](https://clockify.me/features/timer) — active timer and retrospective manual entry are complementary.
- [Splitwise](https://www.splitwise.com/) — entry, balance and settled payments are distinct concepts.
