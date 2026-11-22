# Platon redesign plan

## Architecture audit (2026-11-23)

- **Application entry and rendering:** `frontend_source/main.tsx` mounts `FreshApp`; the production Worker serves the Vite bundle through `cloudflare-pages-budget/src/tracker-app.mjs`.
- **Routing:** `frontend_source/tracker-route.ts` currently parses hash-based routes and settings overlays. `FreshApp.tsx` and `TrackerShell.tsx` own screen composition and navigation.
- **Budget data and calculations:** `frontend_source/domain.ts`, `finance.ts`, and `paycycle.ts` contain money, salary, balance, and pay-cycle calculations. These are out of scope for visual redesign except for a later audited call-site unification when the same metric is demonstrably calculated differently.
- **Hours:** `frontend_source/hour-records.ts`, `time.ts`, `Hours.tsx`, and `FreshHours.tsx` contain hour-record and timer workflows.
- **Theme:** `frontend_source/appearance.ts` reads and applies `platon.appearance.v1`; the settings UI is in `AppearanceSettings.tsx`.
- **Layout persistence:** `frontend_source/personalization.ts` reads `platon.interfaceLayout.v1` and legacy `platon.dashboardLayout`; `ui-settings-sync.ts` synchronizes appearance, layouts, stat cards, and preferences through `/api/ui-settings`. No budget data schema change is planned.
- **Server persistence:** budget data remains in D1 `app_state`; UI settings remain in D1 `ui_settings`. This redesign must not alter either schema or the Google Sheets hours integration.

## Non-negotiable invariants

1. Do not modify budget formulas, calculation functions, budget JSON shape, D1 schema, or synchronization protocols.
2. Preserve every existing feature; move secondary workflows behind relevant sections or disclosure panels, never delete them.
3. Preserve user category and task names exactly.
4. Keep saved data and legacy layout records readable. The later layout migration will normalize order and visibility, while ignoring obsolete card typography and sub-page controls.
5. Use Russian locale formatting and one visible currency per amount.
6. One phase per PR and one production deployment per merged phase. Do not merge or deploy the next phase before verifying the current one.

## Phases

### Phase 1 — Design system (this PR)
- Introduce six rem-based type tokens, local Inter Variable (Cyrillic), tabular numerals, light/dark semantic color tokens, accessible text contrast, and the 16/12/999 radius system.
- Normalize active stylesheet typography and font weights to the token scale; remove legacy per-card text-size overrides without deleting the stored layout records.
- Bundle font files into the Worker asset response so the font is served locally and does not depend on a third-party font host.
- Add static token/contrast checks and an opt-in browser audit using `getComputedStyle` (`?design-audit=1`).
- No calculations, budget data, hours data, or D1 schemas changed.

### Phase 2 — Navigation and information architecture
- Add canonical path routing, legacy-hash redirects, mobile bottom navigation, desktop sidebar, and global quick-add/timer affordances.
- Keep old routes working during transition.

### Phase 3 — Screen redesign
- Recompose Overview, Expenses, Hours, Analytics, Plan, and Shopping around the requested hierarchy and progressive disclosure.
- Preserve existing functions and calculation sources. Any metric unification must reuse one existing function and be documented with before/after semantics.

### Phase 4 — Settings redesign
- Split appearance, screen layout, budget, hours, data, and behavior settings into dedicated routes.
- Migrate saved layout order/visibility with a compatibility adapter; ignore obsolete card font-size and page-segment settings without destructive storage changes.

## Verification required per phase

- Build and repository tests pass.
- Budget and hours record counts and representative values remain unchanged.
- Browser audit reports no visible text below 12 CSS px; typography uses the six tokens (currency unit is the documented 60%/14px-min exception).
- Primary, secondary, and disabled text meet 12:1, 7:1, and 4.5:1 contrast respectively in both themes.
- No console errors or failed requests; old links route to the intended screens.
- Capture 390×844 and 1440×900 screenshots in light and dark themes and attach them to the phase PR after deployment.

## Phase 1 known verification limitation

This execution environment can edit GitHub and query Cloudflare, but cannot run the repository's npm build or an authenticated browser session. The PR includes build-time checks and a browser-side audit entry point; merge/deploy must wait for the CI build and browser screenshots to be reviewed. No production deployment is claimed by this PR.
