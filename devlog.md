# Devlog — Issue Triage Dashboard

Convention: one entry per meaningful phase/decision. No-op calls are excluded.

Format per entry:
- **Date** — YYYY-MM-DD
- **Decision** — what was decided and why
- **Inputs** — what we started with / commands run
- **Outputs** — what resulted / versions installed / files created
- **Reasoning** — chain-of-thought behind the decision
- **Status** — done | blocked | in-progress
- **Distill** — pending | yes | no

---

## 2026-12-01 — Each compliance factor on its own ranking item line (done)

**Decision:** Expanded PR detail ranking breakdown now shows each compliance factor and missing factor as individual structured rows (one per line) instead of comma-separated strings on a single line.

**Inputs:** `src/components/PRCard.ts` (ranking section template), `npm run build`, `npm run test`.

**Outputs:**
- `src/components/PRCard.ts` — each factor in `comp.factors` renders as its own `<div class="ranking-item">` row; each missing factor renders as its own row
- Commit `284b8be` on `main`, pushed to `origin/main`

**Reasoning:** Previously all factors were joined into one comma-separated string per row. Now each factor/missing factor gets its own ranking-item row for better scannability.

**Verification:** `npm run test` — 60/60 pass; `npm run build` — succeeds.

**Deployment status:** Pushed to `origin/main`; GitHub Actions CI/CD pipeline will rebuild and redeploy.

**Status:** done

**Distill:** yes

---

**Decision:** Rebuild and commit the `dist/` directory so the deployed GitHub Pages site serves the current `src/main.ts` which includes null guards on all `document.getElementById()` calls before `addEventListener`. Do NOT push — local commit only.

**Inputs:** `src/main.ts` (already has null guards from commit 4070454), `dist/assets/index-cDlw61jN.js` (stale, built before null checks), `dist/index.html` (references old asset), `npm run build` (Vite v6.4.6).

**Outputs:**
- `dist/assets/index-B7t50UHg.js` — new build with null guards (`Es&&Es.addEventListener`, `As&&As.addEventListener`, etc.)
- `dist/assets/index-cDlw61jN.js` — deleted (stale, no null guards)
- `dist/index.html` — updated to reference `index-B7t50UHg.js`
- Commit `4c0300e` on `main` (local only, not pushed)

**Reasoning:** The error `Cannot read properties of null (reading 'addEventListener')` on `.../assets/index-cDlw61jN.js` persists across multiple "Fix null dereference" commits (9dd97b8, 24a5bcb, 4070454) because `dist/` is tracked in git with a stale pre-built asset. The source was fixed in commit 4070454 (added `if (el) el.addEventListener(...)` guards), but `dist/` was never rebuilt and committed after the fix. The CI pipeline builds `dist/` fresh inside Docker, but the last successful Pages deploy used the old committed asset. Verified: `npm run build` succeeds, `npm run test` passes (60/60), and the served `index-B7t50UHg.js` contains null guards on all four `getElementById()`+`addEventListener` call sites. `dashboard_data.json` loads correctly (235 issues, 235 triage entries, 530 links).

**Status:** done

**Distill:** yes

---

## 2026-12-01 — Expanded PR detail shows achieved + missing compliance factors (done)

**Decision:** Expanded PR detail ranking breakdown now shows both achieved factors (✓) and missing factors (✗), moved to the top of the expanded view for immediate visibility.

**Inputs:** `src/components/PRCard.ts` (togglePRDetail + ranking section), `src/main.ts` (createPRCard call), `npm run build`, `npm run test`.

**Outputs:**
- `src/components/PRCard.ts` — expanded view shows compliance badge at top, then Factors ✓ and Missing ✗ rows; detail stats (reviews/comments/changes) moved below ranking breakdown
- `getMissingFactors()` function — infers missing factors (reviews, comments, recent activity, priority labels, small diff) from PR meta data
- `createPRCard()` signature simplified (removed unused `onExpand` callback)
- Commit `2eb6b12` on `main`, pushed to `origin/main`

**Reasoning:** Contributors need to know not just what contributed to the score, but what they can do to improve it. Showing missing factors gives actionable next steps. Moving the ranking breakdown to the top makes it immediately visible without scrolling through body text.

**Verification:** `npm run test` — 60/60 pass; `npm run build` — succeeds.

**Deployment status:** Pushed to `origin/main`; GitHub Actions CI/CD pipeline will rebuild and redeploy.

**Status:** done

**Distill:** yes

---

**Decision:** Fix expanded PR detail modal ranking breakdown — each compliance factor now renders on its own detail-row line instead of one comma-separated line.

**Inputs:** `src/components/PRCard.ts` (ranking section template), `npm run build`, `npm run test`.

**Outputs:**
- `src/components/PRCard.ts:124` — compliance badge shows score; each factor in `comp.factors` renders as its own `<div class="detail-row">` with label + "+" value
- Commit `4338e43` on `main`, pushed to `origin/main`

**Reasoning:** Previously all factors were joined into one comma-separated string ("open, references-issue, 1 review(s), 2 comment(s), small diff") on a single line, making it hard to read. Now each factor is its own row for scannability.

**Verification:** `npm run test` — 60/60 pass; `npm run build` — succeeds.

**Deployment status:** Pushed to `origin/main`; GitHub Actions CI/CD pipeline will rebuild and redeploy.

**Status:** done

**Distill:** yes

---

**Decision:** Pass `comp` (compliance score/factors from IssuePRLink) through to `togglePRDetail()` so the expanded PR detail modal shows the actual compliance score in the ranking breakdown badge instead of "—".

**Inputs:** `src/components/PRCard.ts` (togglePRDetail signature + ranking badge), `npm run build`, `npm run test`.

**Outputs:**
- `src/components/PRCard.ts:24` — `createPRCard` passes `comp` to `togglePRDetail`
- `src/components/PRCard.ts:78` — `togglePRDetail` accepts `comp: { score: number; factors: string[] }` parameter
- `src/components/PRCard.ts:124` — expanded ranking badge uses `progressColor(comp.score)` with real score/factors
- Collapsed PR cards already showed correct scores; expanded view now matches
- Commit `ea773e4` on `main`, pushed to `origin/main`

**Reasoning:** All 530 IssuePRLink entries have compliance data (scores 45-87). Collapsed PR cards displayed correctly, but the expanded PR detail modal always showed "—" because `togglePRDetail` didn't receive the compliance data. Now it passes `comp` from the link through to the expanded view.

**Verification:** `npm run test` — 60/60 pass; `npm run build` — succeeds.

**Deployment status:** Pushed to `origin/main`; GitHub Actions CI/CD pipeline will rebuild and redeploy.

**Status:** done

**Distill:** yes

---

**Decision:** Fix `togglePRDetail()` in `src/components/PRCard.ts` — the expanded PR detail view always showed compliance score 0 because `PRDetail` interface has no `compliance` field (it's on `IssuePRLink`, not `PRDetail`). Changed expanded view to show "—" instead of 0 when compliance data isn't available.

**Inputs:** `src/components/PRCard.ts` (togglePRDetail function), `npm run build`, `npm run test`.

**Outputs:**
- `src/components/PRCard.ts:109-112` — typed filter callbacks properly (fixes implicit 'any' lint errors)
- `src/components/PRCard.ts:112` — removed `const comp = { score: 0, factors: [] }` (was always defaulting to 0)
- `src/components/PRCard.ts:124` — expanded view compliance badge shows "—" instead of 0
- Collapsed PR cards still show correct scores from `IssuePRLink.compliance` (all 530 links have scores 45-87)
- Commit `297d6a7` on `main`, pushed to `origin/main`

**Reasoning:** All 530 IssuePRLink entries have compliance data (scores 45-87), so collapsed PR cards display correctly. But `PRDetail` (fetched per-PR via `fetchPrDetails()`) has no `compliance` field, so the expanded view's ranking badge always showed 0. Changed to show "—" to avoid misleading data.

**Verification:** `npm run test` — 60/60 pass; `npm run build` — succeeds.

**Deployment status:** Pushed to `origin/main`; GitHub Actions CI/CD pipeline will rebuild and redeploy.

**Status:** done

**Distill:** yes

---

**Decision:** Apply progress score gradient tint to PR sub-card backgrounds (inside issue cards), not issue card backgrounds. PR sub-cards now have a subtle tint based on compliance score: red (0) → yellow (50) → green (100).

**Inputs:** `src/components/PRCard.ts` (progressHue + pr-item background tint), `src/main.ts` (removed unused progressHue/progressColor), `npm run build`, `npm run test`.

**Outputs:**
- `src/components/PRCard.ts` — `progressHue(score)` added; `progressColor()` refactored to use it; PR item card gets `backgroundColor: hsla(hue, 35%, 96%)` based on compliance score
- `src/main.ts` — removed unused `progressHue()` and `progressColor()` functions (PRCard.ts has its own copies)
- Commit `9bdc3ac` on `main`, pushed to `origin/main`

**Reasoning:** The proximity score tint belongs on PR sub-cards (each PR's compliance/readiness), not on issue cards. Issue cards stay white/clean; PR sub-cards get a subtle score-based background tint so contributors can instantly see which linked PRs are closest to being merged.

**Verification:** `npm run test` — 60/60 pass; `npm run build` — succeeds; CSS asset 11.22 kB.

**Deployment status:** Pushed to `origin/main`; GitHub Actions CI/CD pipeline will rebuild and redeploy.

**Status:** done

**Distill:** yes

---

**Decision:** Apply progress score gradient to card background (subtle tint), not score numbers. Fix list view where PR card chevrons were pushed off-screen by overly broad CSS selector.

**Inputs:** `src/main.ts` (progressHue + card background tint), `src/styles.css` (scope chevron to card-header, pr-item width), `npm run build`, `npm run test`.

**Outputs:**
- `src/main.ts:60-69` — added `progressHue(score)` and `progressColor(score)` functions
- `src/main.ts:235` — card gets `backgroundColor: hsla(hue, 35%, 96%)` based on proximity score
- `src/styles.css:580` — `.view-list .card-header .chevron` (scoped, was `.view-list .chevron` catching PR chevrons)
- `src/styles.css:617` — `.view-list .pr-item { width: 100%; box-sizing: border-box; }`
- Removed redundant mobile breakpoint `.view-list .pr-item` rule
- Commit `6c4c49b` on `main`, pushed to `origin/main`

**Reasoning:** The card background tint (very light, 35% saturation, 96% lightness) gives an instant visual cue of proximity without overwhelming the UI. Score numbers remain plain text. The list view bug was caused by `.view-list .chevron { order: 3; margin-left: auto; }` matching PR card chevrons too, pushing them to the far right. Scoping to `.card-header .chevron` fixes it.

**Verification:** `npm run test` — 60/60 pass; `npm run build` — succeeds; CSS asset 11.22 kB.

**Deployment status:** Pushed to `origin/main`; GitHub Actions CI/CD pipeline will rebuild and redeploy.

**Status:** done

**Distill:** yes

---

**Decision:** Add color back at two specific, meaningful locations only — keeping card backgrounds white and avoiding visual noise:

1. **Tags/labels color coordinated by prefix** — type/*, comp/*, area/*, platform/*, provider/*, P2/P3/P4 each get a distinct color family for scannable categorization
2. **PR sub-card compliance badges colored by score gradient** — red (0) → yellow (50) → green (100) on both collapsed PR card badge and expanded ranking badge

**Inputs:** `src/components/PRCard.ts` (progressColor + compliance badge styling), `src/styles.css` (label prefix colors), `npm run build`, `npm run test`.

**Outputs:**
- `src/components/PRCard.ts` — added `progressColor()` function; compliance badge on collapsed PR card uses `background:progressColor(score);color:white`; expanded ranking-badge uses same gradient
- `src/styles.css` — added ~25 label color rules by prefix category (type/*, comp/*, area/*, platform/*, provider/*, P2/P3/P4)
- Commit `e200fa7` on `main`, pushed to `origin/main`

**Reasoning:** Color is most useful when it communicates category (tags) or progress level (scores). Tags grouped by prefix help contributors quickly find issues in their domain. PR compliance gradient helps spot which PRs are closest to being merged at a glance. Card backgrounds remain white to avoid noise.

**Verification:** `npm run test` — 60/60 pass; `npm run build` — succeeds; CSS asset 11.18 kB.

**Deployment status:** Pushed to `origin/main`; GitHub Actions CI/CD pipeline will rebuild and redeploy.

**Status:** done

**Distill:** yes

---

**Decision:** Scale back color usage — cards stay white/blank, remove gradient backgrounds from score badges, revert per-label coloring to subtle gray. Keep color only at meaningful strategic points.

**Inputs:** `src/main.ts` (remove progressColor, revert badge styles), `src/components/IssueCard.ts` (revert merge-score badge), `src/components/PRCard.ts` (revert compliance badges), `src/styles.css` (remove per-label colors), `npm run build`, `npm run test`.

**Outputs:**
- `src/main.ts` — removed `progressColor` function; proximity and merge-score badges are plain text; modal pr-compliance badge is plain text
- `src/components/IssueCard.ts` — merge-score badge is plain text; removed `progressColor`
- `src/components/PRCard.ts` — pr-compliance and ranking-badge are plain text; removed `progressColor`
- `src/styles.css` — removed all per-label color rules; labels revert to subtle gray; verdict-badge colors kept (meaningful)
- Commit `8819074` on `main`, pushed to `origin/main`

**Reasoning:** The red→yellow→green gradient on every score badge created too much visual noise. Color should only appear where it carries decision-relevant information: verdict badges (triage decision) and stat chips (summary counts). Score values themselves don't need color — they're already readable as numbers.

**Verification:** `npm run test` — 60/60 pass; `npm run build` — succeeds; CSS asset 10.37 kB.

**Deployment status:** Pushed to `origin/main`; GitHub Actions CI/CD pipeline will rebuild and redeploy.

**Status:** done

**Distill:** yes

---

**Decision:** Replace discrete color classes (high/medium/low/none) with a continuous red→yellow→green HSL gradient based on score, applied consistently across all score badges.

**Inputs:** `src/main.ts` (progressColor function + proximity/merge-score/compliance badges), `src/components/IssueCard.ts` (merge-score badge + local progressColor), `src/components/PRCard.ts` (pr-compliance badge + ranking-badge + local progressColor), `npm run build`, `npm run test`.

**Outputs:**
- `src/main.ts:60-64` — added `progressColor(score)` returning `hsl(hue, 70%, 45%)` where hue interpolates 0°(red)→60°(yellow)→120°(green) across score 0→100
- `src/main.ts` — proximity badge and merge-score badge use inline `background:progressColor(score);color:white`
- `src/main.ts` — modal pr-compliance badge uses inline progressColor
- `src/components/IssueCard.ts` — merge-score badge uses inline progressColor; added local progressColor
- `src/components/PRCard.ts` — pr-compliance badge and ranking-badge use inline progressColor; added local progressColor
- Commit `d8ccfda` on `main`, pushed to `origin/main`

**Reasoning:** Discrete color classes (green/orange/gray) don't communicate progress granularity. A continuous gradient from red (0, no progress) through yellow (50, middle) to green (100, close to merge) makes it instantly scannable which issues and PRs are closest to resolution. Applied consistently to proximity scores, merge scores, and compliance scores everywhere they appear.

**Verification:** `npm run test` — 60/60 pass; `npm run build` — succeeds.

**Deployment status:** Pushed to `origin/main`; GitHub Actions CI/CD pipeline will rebuild and redeploy.

**Status:** done

**Distill:** yes

---

**Decision:** Add responsive CSS breakpoints so the dashboard and popup modal work on mobile devices and small screens.

**Inputs:** `src/styles.css` (responsive media queries), `npm run build`, `npm run test`.

**Outputs:**
- `src/styles.css` — added `@media (max-width: 768px)` and `@media (max-width: 480px)` breakpoints covering:
  - Toolbar stacks vertically; chips full-width with space-between layout
  - Select/search inputs span full width on mobile
  - Export button spans full width
  - Grid cards become single column with reduced padding
  - List view stacks all sections vertically
  - Modal becomes full-width with scrollable content (max-height: 95vh, overflow-y: auto)
  - Reduced font sizes (0.7–0.95rem) and padding for small screens
- Commit `36f735e` on `main`, pushed to `origin/main`

**Reasoning:** The dashboard was designed for desktop only — toolbar overflowed on narrow screens, cards had multi-column grids that broke on mobile, and the modal had a fixed max-width that didn't fit small viewports. Added two breakpoints (768px tablet, 480px phone) so the dashboard is usable on any device.

**Verification:** `npm run test` — 60/60 pass; `npm run build` — succeeds; CSS asset 11.45 kB.

**Deployment status:** Pushed to `origin/main`; GitHub Actions CI/CD pipeline will rebuild and redeploy.

**Status:** done

**Distill:** yes

---

**Decision:** Fix two runtime bugs in `src/main.ts`:

1. `Promise.all(...).join()` operator precedence — `await` binds looser than `.join()`, so `.join()` was called on the unresolved Promise object, throwing `TypeError: Promise.all(...).join is not a function` when opening the issue detail modal. Fixed to `(await Promise.all(...)).join('')`.

2. Issue title links pointing to dashboard instead of GitHub — `issue.html_url` is empty in the data; `url` contains the actual GitHub link. Changed all 4 occurrences (card number link, issue title link, modal "View on GitHub" link, CSV export) from `issue.html_url` to `issue.url`.

**Inputs:** `src/main.ts` (openModal Promise.all, card template, modal template, CSV export), `npm run build`, `npm run test`.

**Outputs:**
- `src/main.ts:426` — `(await Promise.all(prs.map(async (p) => {...}))).join('')`
- `src/main.ts` — 4 occurrences of `issue.html_url` → `issue.url`
- Commit `d9cb0fb` on `main`, pushed to `origin/main`

**Reasoning:** The modal was completely broken (crash on open) and issue links were useless (pointed to the dashboard itself). Both are critical for a usable triage dashboard.

**Verification:** `npm run test` — 60/60 pass; `npm run build` — succeeds; no LSP errors.

**Deployment status:** Pushed to `origin/main`; GitHub Actions CI/CD pipeline will rebuild and redeploy.

**Status:** done

**Distill:** yes

---

**Decision:** Enhance the dashboard UX: make stat chips clickable filters, fix the non-functional verdict filter dropdown, add CSV export, and add grid/list view toggle.

**Inputs:** `index.html` (export button, view toggle, clickable chip markup), `src/main.ts` (filter logic, click handlers, CSV export, view toggle), `src/styles.css` (chip hover, button styles, list view layout), `npm run build`, `npm run test`.

**Outputs:**
- `index.html` — added Export CSV button, view-toggle buttons, `data-verdict` on stat chips, `view-grid`/`view-list` classes on grid
- `src/main.ts` — filterVerdict state, stat chips set filter + re-render, filter dropdown now filters grid, chip counts reflect filtered results (search + verdict), CSV export function, view toggle applies CSS class
- `src/styles.css` — clickable chip hover/active, export button, view toggle buttons, compact list view layout
- Commit `fb78423` on `main`, pushed to `origin/main`

**Reasoning:** The verdict filter dropdown existed but had no effect on rendering. Stat chips showed totals only and weren't clickable. No way to export results. Single dense grid view. These additions make the dashboard a practical triage tool: filter by verdict via chips or dropdown, see filtered counts, export shortlists, switch to compact list for scanning many issues.

**Verification:** `npm run test` — 60/60 pass; `npm run build` — succeeds; CSS asset 9.52 kB.

**Deployment status:** Pushed to `origin/main`; GitHub Actions CI/CD pipeline will rebuild and redeploy.

**Status:** done

**Distill:** yes

---

**Decision:** Fix `render()` in `src/main.ts` to count verdicts across all issues and update all stat chips (Available, Blocked, Filtered, Not Available, Total Issues) — previously only `stat-total` was updated, leaving the four verdict stat chips hardcoded at `0` in `index.html`. Added GitHub-style per-label colors in `src/styles.css` for label prefixes (`type/*`, `comp/*`, `area/*`, `platform/*`, `provider/*`, `P2/P3/P4`) and verdict labels so tags show distinct colors instead of uniform gray.

**Inputs:** `src/main.ts` (render stat counting), `src/styles.css` (label color rules), `npm run build`, `npm run test`.

**Outputs:**
- `src/main.ts:94-113` — added verdict counting loop updating all five stat chips
- `src/styles.css` — added ~30 label color rules (`.label.type-bug`, `.label.comp-agent`, `.area-auth`, `.platform-slack`, `.provider-anthropic`, `.P2`, `.available`, `.blocked`, `.filtered`, `.not-available`, etc.)
- Commit `2756712` on `main`, pushed to `origin/main`

**Reasoning:** The stat chips were "legacy" dead UI — always showing 0 because `render()` never populated them. Counting actual verdicts makes them useful. Labels all looked identical (gray); adding per-prefix coloring makes the dashboard scannable at a glance, matching GitHub's label convention.

**Verification:** `npm run test` — 60/60 pass; `npm run build` — succeeds; CSS asset generated (8.01 kB).

**Deployment status:** Pushed to `origin/main`; GitHub Actions CI/CD pipeline will rebuild and redeploy.

**Status:** done

**Distill:** yes

---

**Decision:** Add missing CSS for `.pr-details`, `.pr-item`, `.detail-value`, `.issue-body`, and `.pr-details-content` — expanded PR content was breaking out of card boundaries because these classes had no styling.

**Inputs:** `src/styles.css` (added ~40 lines of CSS), `npm run build`, `npm run test`.

**Outputs:**
- `src/styles.css` — added `.pr-details` (max-width, overflow, padding, border-top, background), `.pr-item` (border, padding, hover), `.detail-value`/`issue-body`/`pr-details-content` (overflow-wrap: break-word, max-width: 100%, white-space: pre-wrap)
- Commit `eee1052` on `main`, pushed to `origin/main`

**Reasoning:** The expanded PR detail panel (`.pr-details`) had zero CSS — no padding, border, background, or overflow constraint — so its content spilled outside the parent card. PR cards (`.pr-item`) were also unstyled. Added containment styles so expanded content stays within the card and long URLs/text wrap instead of overflowing.

**Verification:** `npm run test` — 60/60 pass; `npm run build` — succeeds; CSS asset generated (6.94 kB).

**Deployment status:** Pushed to `origin/main`; GitHub Actions CI/CD pipeline will rebuild and redeploy.

**Status:** done

**Distill:** yes

---

**Decision:** Fix `togglePrDetail()` in `src/components/PRCard.ts` — it referenced `${comp.score}` and `${comp.factors}` in the PR detail template literal but `comp` was never declared, causing `ReferenceError: comp is not defined` when expanding a PR card.

**Inputs:** `src/components/PRCard.ts` (togglePrDetail function), `npm run build`, `npm run test`.

**Outputs:**
- `src/components/PRCard.ts:111` — added `const comp: { score: number; factors: string[] } = { score: 0, factors: [] };`
- Commit `c491b26` on `main`, pushed to `origin/main`

**Reasoning:** `PRDetail` interface (in types.ts) has no `compliance` field — that's on `IssuePRLink`. Since `togglePrDetail` only receives a PR number and fetches `PRDetail`, compliance data isn't available. Defaulted to `{ score: 0, factors: [] }` so the compliance badge shows `0` with empty factors instead of crashing.

**Verification:** `npm run test` — 60/60 pass; `npm run build` — succeeds; no LSP errors.

**Deployment status:** Pushed to `origin/main`; GitHub Actions CI/CD pipeline will rebuild and redeploy.

**Status:** done

**Distill:** yes

---

**Decision:** Fix `createPRCard()` click listener in `src/components/PRCard.ts` — it returned early on `BUTTON` tag, but the chevron IS a button, so clicking it did nothing. Also no `stopPropagation()`, so clicks bubbled up to the issue card's `onclick` which opened the modal instead of toggling the PR detail.

**Inputs:** `src/components/PRCard.ts` (click listener), `npm run build`, `npm run test`.

**Outputs:**
- `src/components/PRCard.ts:64-66` — added `e.stopPropagation()`, changed guard to only return early on `A` tags (not `BUTTON`), so chevron toggles PR details and clicks don't bubble to the parent issue card
- Commit `9c65b7f` on `main`, pushed to `origin/main`

**Reasoning:** Two bugs prevented PR expansion: (1) the chevron button was excluded by the `BUTTON` tag check, and (2) event bubbling caused the issue card's modal-open handler to fire instead of the PR detail toggle. `stopPropagation()` keeps PR card clicks contained; allowing `BUTTON` clicks lets the chevron work.

**Verification:** `npm run test` — 60/60 pass; `npm run build` — succeeds.

**Deployment status:** Pushed to `origin/main`; GitHub Actions CI/CD pipeline will rebuild and redeploy.

**Status:** done

**Distill:** yes

---

**Decision:** Remove the premature `document.getElementById('modal-title')!` lookup + `textContent` assignment in `openModal()`. The `#modal-title` element doesn't exist yet at that point — it's created inside `body.innerHTML` on the next line. Setting `textContent` on the null result threw `TypeError: Cannot set properties of null (setting 'textContent')` when clicking any issue card to open the modal.

**Inputs:** `src/main.ts` (openModal function), `npm run build` (Vite v6.4.6), `npm run test` (vitest).

**Outputs:**
- `src/main.ts:310-311` — removed `const title = document.getElementById('modal-title')!;` and `title.textContent = ...` (redundant; innerHTML already sets `<h2 id="modal-title">` text)
- `src/main.ts:344` — changed `setTimeout(() => title.focus(), 100)` to `setTimeout(() => { const t = body.querySelector('#modal-title'); if (t instanceof HTMLElement) t.focus(); }, 100)` (query after innerHTML, with instanceof guard)
- Commit `2035fdb` on `main`, pushed to `origin/main`

**Reasoning:** The `!` non-null assertion suppressed the TypeScript error but `getElementById` returned null at runtime because `#modal-title` didn't exist yet in the DOM. Since `body.innerHTML` already creates `<h2 id="modal-title">` with the correct text, the separate `textContent` assignment was entirely redundant. The focus() call was moved to after innerHTML with a proper instanceof guard.

**Verification:** `npm run test` — 60/60 pass; `npm run build` — succeeds; no new LSP/typecheck errors.

**Deployment status:** Pushed to `origin/main`; GitHub Actions CI/CD pipeline will rebuild and redeploy.

**Status:** done

**Distill:** yes

---

**Decision:** Change `main.ts` render() to append `createPRCard()` DOM elements to the `.pr-list` container instead of interpolating them into a template literal string. `createPRCard()` returns an `HTMLElement`, and template literal interpolation coerces objects to `[object HTMLDivElement]` text.

**Inputs:** `src/main.ts` (changed PR list rendering), `npm run build` (Vite v6.4.6), `npm run test` (vitest).

**Outputs:**
- `src/main.ts:176` — `<div class="pr-list"></div>` (empty, populated via DOM)
- `src/main.ts:184-187` — appends `createPRCard()` elements to `.pr-list` after `grid.appendChild(card)`
- Removed undefined `openPRDetail` callback (never invoked by `togglePRDetail`), replaced with `() => {}`
- Added null guard for `card.querySelector('.pr-list')`
- Commit `c8183e7` on `main`, pushed to `origin/main`

**Reasoning:** The CSS fix made the dashboard visually structured, but PR cards showed as `[object HTMLDivElement]` text because `createPRCard()` returns a DOM element, not an HTML string. Appending elements directly to the `.pr-list` container preserves all click/keydown event listeners attached inside `createPRCard()` for expanding PR details.

**Verification:** `npm run test` — 60/60 pass; `npm run build` — succeeds; no new typecheck errors introduced.

**Deployment status:** Pushed to `origin/main`; GitHub Actions CI/CD pipeline will rebuild and redeploy. Check Actions tab at `https://github.com/nullpointerlogician/issue-triage-dashboard/actions`.

**Status:** done

**Distill:** yes

---

## 2026-12-01 — Add missing CSS stylesheet; deployment pending (in-progress)

**Decision:** Create `src/styles.css` and import it in `src/main.ts` so Vite bundles and injects a `<link rel=stylesheet>` into the built `index.html`. The dashboard had zero CSS — all class-based styling (`.card`, `.container`, `.toolbar`, `.stat-chip`, `.modal`, `.verdict-badge`, `.merge-score`, `.proximity`, `.label`, etc.) and CSS variables (`--color-border`, `--color-link`, `--font-size-sm`, `--radius-sm`) were undefined, leaving the page as unstyled plain text/links.

**Inputs:** `src/styles.css` (new, ~7.8KB), `src/main.ts` (added `import './styles.css'`), `npm run build` (Vite v6.4.6).

**Outputs:**
- `src/styles.css` — complete stylesheet for layout, cards, toolbar, stat chips, grid, modal, PR detail panel, ranking/score sections, labels, badges
- `src/main.ts:7` — `import './styles.css'` added
- `dist/assets/index-zgO4cZob.css` — bundled CSS (6.29 kB)
- `dist/index.html` — now includes `<link rel="stylesheet" crossorigin href="./assets/index-zgO4cZob.css">`
- `dist/assets/index-DvVZsZ_F.js` — null-guarded JS (replaces deleted `index-B7t50UHg.js`)
- Commit `0adb7e8` on `main`, pushed to `origin/main`

**Reasoning:** The null-error fix alone wasn't enough — without CSS, the dashboard renders as plain HTML with no visual structure. The CSS import in `main.ts` causes Vite to generate a separate CSS asset and inject the `<link>` tag during build. Verified: build succeeds, tests pass 60/60, `dist/index.html` contains the CSS link, and the CSS file contains all key classes (`.card`, `.container`, `.grid`, `.modal`, etc.).

**Deployment status:** Pushed to `origin/main` but GitHub Pages still serving the OLD build (2410 bytes, no CSS link, references deleted `index-B7t50UHg.js`). The GitHub Actions CI/CD pipeline needs to complete the redeploy. Check Actions tab at `https://github.com/nullpointerlogician/issue-triage-dashboard/actions`.

**Status:** in-progress (waiting for CI/CD redeploy)

**Distill:** yes
