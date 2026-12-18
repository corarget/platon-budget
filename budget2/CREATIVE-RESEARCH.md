# Platon Budget 2.0 — motion research and design decisions

Scope: expense entry, active work, exact totals and intervals first; tasks secondary. The app is an operating surface, not a marketing site. Nothing from the references is copied into product code or shipped as imagery. Individual notes refer to publicly shown mechanisms, not private production UI.

## Reference notes

| # | Reference | What to take or deliberately leave |
|---:|---|---|
| 1 | [Codrops Creative Hub](https://tympanus.net/codrops/hub/) | Look at interaction specimens as small units, not full-site composition. Keep a single repeated visual instrument. |
| 2 | [Atelier UI: WebGL + DOM](https://tympanus.net/codrops/2026/10/21/atelier-ui-webgl-dom/) | Keep semantics, focus and numbers in DOM even when the visual metaphor is instrument-like. Canvas not necessary here. |
| 3 | [Au-rel.io](https://tympanus.net/codrops/2026/11/09/au-rel-io/) | Use a durable spatial grid as the scaffold for motion; don't animate all text and rows. |
| 4 | [Kinetic type page transition](https://tympanus.net/codrops/2021/09/29/kinetic-typography-page-transition/) | A brief split/settle gesture can sign the brand; the 100% legible interface must exist without it. |
| 5 | [Infinite gallery and FLIP](https://tympanus.net/codrops/2026/07/30/building-an-infinite-gsap-scroll-gallery-with-parallax-and-flip-transitions/) | Locate the same shared item across views. No invented infinite scroll, parallax or scroll hijacking. |
| 6 | [Crossroads Slideshow](https://tympanus.net/codrops/2019/04/03/crossroads-slideshow/) | Distinct foreground and backdrop layers make direction legible; use this on tab transitions only, avoid slideshow choreography for daily capture. |
| 7 | [Recent Design](https://recent.design/) | Seek one editorial character per object; reject a uniform bento grid with each metric in identical boxes. |
| 8 | [Mobbin](https://mobbin.com/) | Reference route and component states, not only attractive homescreens. Public screenshot flows are not direct app usability tests. |
| 9 | [Monzo history on Mobbin](https://mobbin.com/explore/screens/f7b48dd5-04f7-4ee7-b6d4-e5c7abad3e87) | Archive hierarchy by date and transaction, legible amounts; retain filters and position returning from details. |
| 10 | [Origin spending on Mobbin](https://mobbin.com/explore/screens/d9ac8ded-f15f-474d-ac19-62f1b603a66f) | Exact amount still takes precedence over a chart. Distinguish period and currency in the label itself. |
| 11 | [Revolut transaction picker on Mobbin](https://mobbin.com/explore/screens/fbb5957f-cbbd-480c-b00d-0145273bc188) | Steal no layouts; use the mental model of selection preserving the current record, keyboard and back navigation. |
| 12 | [bunq account home on Mobbin](https://mobbin.com/explore/screens/cf391971-ac28-4f27-943c-24ba55a4c63d) | Make money clearly distinct from action and history even at dense widths. Don't copy card grids. |
| 13 | [Awwwards mobile excellence](https://www.awwwards.com/mobile-excellence-guidelines.pdf#page=1) | Assess touch reach, responsive behavior and load as part of craft, not secondary polish. |
| 14 | [Awwwards PWA](https://pwa-book.awwwards.com/chapter-5) | App entry and installability are platform behavior, not a promise to cache sensitive responses. |
| 15 | [Awwwards The Need for Speed](https://www.awwwards.com/brainfood-mobile-performance-vol3.pdf#page=34) | Separate visual interest from bytes and wait; prefer CSS/SVG and no image transport for the first working screen. |
| 16 | [React Bits Count Up](https://reactbits.dev/text-animations/count-up) | Animate a change only between authoritative totals. Screen reader receives one final value, not dozens of frames. |
| 17 | [React Bits Animated Content](https://reactbits.dev/animations/animated-content) | Short entrances for content groups, not stacked delays per ledger row; no blockage of focus or input. |
| 18 | [React Bits Dock](https://reactbits.dev/components/dock) | Rescale contained icon or mark, never change hitboxes or reflow touch navigation. |
| 19 | [React Bits Circular Gallery](https://reactbits.dev/components/circular-gallery) | Curvature communicates continuity but must not hide the axis or become the only way to select a week day. |
| 20 | [Magic UI Number Ticker](https://magicui.design/docs/components/number-ticker) | Compare cadence for numeric changes; avoid counting from zero on every route and prevent number-width jitter. |
| 21 | [Magic UI Animated List](https://magicui.design/docs/components/animated-list) | A new confirmed ledger entry can settle in place; do not flow fixtures as if transaction events were real. |
| 22 | [Magic UI Animated Beam](https://magicui.design/docs/components/animated-beam) | Motion along a trajectory can explain connection/direction. Reject continuous glow in non-interactive settings. |
| 23 | [Magic UI Safari](https://magicui.design/docs/components/safari) | Chrome framing belongs in the report video, not inside an installed app. |
| 24 | [Aceternity Layout Grid](https://ui.aceternity.com/components/layout-grid) | Shared context and close target when a detail expands; app should not use a full-screen transition for an ordinary inline amount form. |
| 25 | [Aceternity Floating Dock](https://ui.aceternity.com/components/floating-dock) | Small selected indicator can travel along bottom navigation; retain labels and touch minimums, no pointer dependence. |
| 26 | [Aceternity Animated Tooltip](https://ui.aceternity.com/components/animated-tooltip) | Tooltips have different touch and pointer triggers. An inline readout prevents the old mobile overlap. |
| 27 | [Aceternity Meteors](https://ui.aceternity.com/components/meteors) | Negative example for product: continuous decorative overlay competes with money and field input; do not ship. |
| 28 | [Motion shared layout](https://motion.dev/docs/react-layout-animations) | Give the measured visual a stable shared identity; native View Transition when supported, direct update otherwise. |
| 29 | [Motion accessibility](https://motion.dev/docs/react-accessibility) | Reduced motion should avoid transform travel; same click path, same endpoint state, zero waiting. |
| 30 | [Motion drag](https://motion.dev/docs/react-drag) | Optional predictable motion with constraints; never require a gesture or break native vertical scroll. |
| 31 | [Motion keyframes](https://motion.dev/docs/react-animation) | Define few consistent durations, entering/exiting semantics and one spring-like feedback curve. |
| 32 | [Linear](https://linear.app/) | Working context keeps primary actions in reach. Borrow scanability, not markings/logo or dark template. |
| 33 | [Copilot Money](https://copilot.money/) | Pair financial charts with explicit totals and categories. Keep posted vs inferred/open states separate. |
| 34 | [Things](https://culturedcode.com/things/) | Layer bulk and rare actions below quick capture; stable undo instead of confirmation for a reversible mark. |
| 35 | [Apple Wallet](https://www.apple.com/wallet/) | Tightly scoped sheets with a clear title, one target, immediate feedback and a reverse path. |
| 36 | [Revolut](https://www.revolut.com/) | Preserve product state across money ledger, details and overview; avoid promo footage inside application. |
| 37 | [Toggl Track](https://toggl.com/track/) | Running time is its own truthful state distinct from completed logs; user can close and reconcile what was logged. |
| 38 | [GSAP Flip](https://gsap.com/docs/v3/Plugins/Flip/) | State-diff motion useful as a model; add no animation runtime when native and CSS/WAAPI cover the transitions. |
| 39 | [View Transition API](https://developer.mozilla.org/en-US/docs/Web/API/View_Transition_API) | Capability-detect, no blocking app behavior, never persist snapshots or include private information in report screenshots. |

| 40 | [Actual Budget categories](https://actualbudget.org/docs/budgeting/categories/) | Keep archive and irreversible delete separate; past labels remain intelligible. |
| 41 | [Grocy](https://grocy.info/) | Separate fast buying from deeper list maintenance and price investigations. |
| 42 | [Clockify Timer](https://clockify.me/features/timer) | Timer and retroactive correction are complementary, keep both usable. |
| 43 | [Splitwise](https://www.splitwise.com/) | Keep one expense entry action distinct from balance history; accrual never masquerades as a payment. |

## Three worlds, not palette swaps

1. **Double Exposure (selected):** two instruments around exact money and time values, amber and cool opposing sweeps, high-contrast matte strata. Changing focus moves the active sweep, not the rest of the workspace. Both primary actions available immediately; task count without hero. Most direct mapping between an action and its evidence.
2. **Receipt Spool:** one kinetic chronological band with money as flowing receipts and hours as stitched intervals; quick actions dock into tape slots. Powerful archive metaphor, but makes comparing the month and the week slower. Keep chronology in Archive only.
3. **Линия дня (experimental):** blue optical frequency contours connect large spending and time readouts; day is split into bands of varying visual pressure. Bolder, but motion and exact comparison fight on a narrow screen. Retain a finite optical sweep, reject spatial/3D navigation as a requirement.

Reference mechanics, not dependencies: Motion and GSAP have strong transition primitives; native Web Animations/CSS and View Transition meet current scope. Rive/Lottie recognized for standalone vector splash but not justified by a compact original mark; React Three Fiber only if a unique 3D interaction proves necessary; Vaul not required for native dialog that supports keyboard and tap. Component sites are studies, not a kit to copy. Production code must provide measured fallback behavior for whichever techniques are actually present.

### Direct browser inspection and limits

In the cloud browser, opened React Bits Count Up, selected the actual 375 px preview mode, replayed the component and verified its stable result and separate timing/easing modes. On Aceternity clicked a Layout Grid thumbnail in the actual rendered preview and inspected the component contextual model; it informed keeping quick entry inline instead of borrowing a dramatic grid expansion. Opened Motion drag and inspected the actual linked related interactions/rules. Documentation and public product previews above inform other entries; they are not represented as physical-device interaction tests. A separate batch attempt through the locally launched cloud Chromium returned an egress/empty-response error for those external domains, so it did not add evidence. The app's own local browser interaction and recordings are tracked separately.
