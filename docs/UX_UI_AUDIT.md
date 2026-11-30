# Platon Budget — UX/UI audit

**Date:** 2026-11-30  
**Scope:** Tracker shell, Work Time, Expenses, Shopping, Settings, appearance preferences, responsive navigation.  
**Change policy:** UI and presentation changes only. Existing Worker endpoints, D1 data, Sheets integration, transaction semantics and salary calculations are preserved.

## Findings before changes

| Priority | Finding | User impact |
|---|---|---|
| P1 | desk.css and glassy-theme.css both controlled global surfaces, navigation and theme values | Styles overrode one another; desktop/mobile behavior and saved themes were inconsistent |
| P1 | Default appearance used a violet accent and a separate legacy preference key | The old palette could return after changing the editor or opening Shopping directly |
| P1 | Settings rendered nothing when the budget snapshot was unavailable | A failed first load looked like a blank page |
| P1 | Mobile navigation had competing static/fixed rules and retained the wordmark | Crowded bottom navigation and avoidable horizontal pressure on narrow screens |
| P2 | Shopping maintained its own appearance reader and glass treatment | Shopping could look different from the tracker after a theme change |
| P2 | Several secondary controls and chart filters were below a comfortable touch target | Harder interaction on phones |
| P2 | Category and chart colors contained unrelated pink/purple values | Visual language was inconsistent and chart categories were harder to scan |
| P2 | First-run splash delayed interaction for one second | Unnecessary wait before reaching the tracker |
| P2 | Appearance preferences are persisted in localStorage only | Theme and layout preferences do not automatically follow the user between devices |

## Changes implemented

- Replaced the default palette with graphite surfaces and a muted warm accent; no violet/indigo theme presets or gradients remain in the active UI.
- Added five dark presets: Graphite, Forest, Slate, Warm and Olive.
- Moved appearance preferences to appearance.v2. Existing custom settings are migrated; the previous default violet palette is replaced while custom geometry and non-default backgrounds are retained.
- Updated Shopping to read the same appearance key and apply the same tokens.
- Reduced glassy-theme.css to appearance-editor component styling; removed its competing global surface, navigation and backdrop-blur rules.
- Unified core color, typography, spacing and semantic state tokens.
- Rebuilt the desktop rail and mobile bottom navigation. The mobile wordmark is hidden, the four destinations receive equal space, and the safe-area inset is respected.
- Raised key interactive targets to 44 px on mobile; added a visible keyboard focus treatment.
- Added a loading/error/retry state for Settings when no budget snapshot is available.
- Clarified why hour entry is unavailable when the Sheets connection is offline or not writable.
- Shortened the first-run splash to 460 ms and restored its explicit, reduced-motion-aware styling.
- Replaced the chart category palette with muted, non-pink category colors.
- Versioned the regenerated PWA icon as v4, corrected its PNG favicon MIME type and bumped the service-worker cache to v22-graphite.
- Added deterministic UX regression checks and a pull-request workflow that runs checks without deploying.

## Verification

- TypeScript check: passed.
- Frontend tests, including the new UX regression checks: passed.
- Worker bundle and integration tests: passed in GitHub Actions.
- CI run: https://github.com/corarget/platon-budget/actions/runs/46334574406
- Production Cloudflare Worker and production D1: unchanged.
- No deployment was performed.

## Limits of this audit

This pass includes source-level review of the desktop and mobile layouts and the main user flows. It is not a substitute for a final authenticated browser pass with real account data: the browser inspection service was unavailable during this run, and no local browser session was connected. Before merging, verify the four navigation destinations at 320 px, 390 px, tablet and desktop widths, plus first-load/offline/retry states with a real account.

Appearance preferences still use localStorage. Cross-device synchronization needs a new authenticated preferences API and persistent storage; it is intentionally not included in this UI-only change set so that no backend or D1 behavior is altered.
