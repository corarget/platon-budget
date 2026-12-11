# День / за днём — Часы и деньги

Status: implementation in PR #44; deployment requires successful checks.

## Source
Figma ufUEn2GInqHko9LxcGXxYm, page 3:2 «02 · Часы и деньги». Page 01 is rejected.
Desktop/mobile: hours 3:16 / 3:74; money 3:132 / 3:189; settings 3:246 / 3:285.
Input: 3:433, 3:506, 3:579, 3:656; desktop 3:724, 3:796, 3:872. Saved states 3:324, 3:379.
Reference code retrieved for the six main frames and seven input/session frames. Example figures in Figma are not production data.

## Visual system
Inter with Cyrillic. Light background #f3f4ec, ink #152620, muted #50665a, accent #dbf675, fog #dae9d1, line #ced9ca, soft #bbd1b6, hero text #f8fcef, deep #244e3f, chart #719681. Hero gradient #244e3f to #152c25. Desktop reference 1240px, mobile 390px. Desktop heading 66px, mobile 42px; hero number 76px / 44px. Desktop nav top right; mobile bottom navigation. Three tabs only. Hero and chart together, history below, calendar/reports and categories alongside on desktop. Glass on nav and drawers only. Use responsive flow rather than absolute coordinates. Minimum 44px interactive targets. Reduced motion respected.

## Hours
Weekly hero, today and month totals, seven-day chart, recent records, calendar and compact report links. + Часы opens duration-first drawer, bottom on mobile and right on desktop. Today, yesterday, arbitrary date. 6 = 6 hours; 6:30 = 390 minutes. Edit existing record. Session survives reload and can be finished. Preserve existing Sheets records and report archive.

## Money
Salary-period spend, optional overall limit, remaining or explicit overspend, seven-day guidance prorated to remaining days. No limit means no invented remainder. Calendar week/month statistics independent of salary period. Expense amount in BYN first, category, date, edit/delete. Category breakdown, not category limits.

## Settings
System/light/dark, accent, glass intensity, preview, salary dates and overall limit, categories, actual devices/sync status. Preserve existing authentication and sharing. No fictitious connected status.

## Release gate
Use existing D1/Sheets contracts and outbox IDs; no production test writes, no destructive migrations. Verify historical counts and sums, duplicate prevention, retry with retained input, edit, reload, active session, mobile and desktop layout, reduced motion. Remove Apple Pay from active UI/API and shopping from navigation; retain historical tables. Audit legacy sources and generated assets before removal. Build and test in CI or an execution environment before merging. Deploy only the verified build to platon-budget-live with existing bindings, secrets and URL; retain rollback version.

## Compatibility decisions
The deployed Sheets contract represents work as an interval. Duration entry calculates the end from the chosen start (00:00 is explicitly labelled as a technical default, not a claim about actual working time). Sessions of 24 hours or more cannot fit that contract and must be split. Existing custom palettes are retained; selecting a new theme applies the new palette.
