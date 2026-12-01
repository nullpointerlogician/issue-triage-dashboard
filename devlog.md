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

## 2026-12-01 — Fix stale dist build causing addEventListener null error (done)

**Decision:** Rebuild and commit the `dist/` directory so the deployed GitHub Pages site serves the current `src/main.ts` which includes null guards on all `document.getElementById()` calls before `addEventListener`. Do NOT push — local commit only.

**Inputs:** `src/main.ts` (already has null guards from commit 4070454), `dist/assets/index-cDlw61jN.js` (stale, built before null checks), `dist/index.html` (references old asset), `npm run build` (Vite v6.4.6).

**Outputs:**
- `dist/assets/index-B7t50UHg.js` — new build with null guards (`Es&&Es.addEventListener`, `As&&As.addEventListener`, etc.)
- `dist/assets/index-cDlw61jN.js` — deleted (stale, no null guards)
- `dist/index.html` — updated to reference `index-B7t50UHg.js`
- Commit `4c0300e` on `main` (local only, not pushed)

**Reasoning:** The error `Cannot read properties of null (reading 'addEventListener')` on `.../assets/index-cDlw61jN.js` persists across multiple "Fix null dereference" commits (9dd97b8, 24a5bcb, 4070454) because `dist/` is tracked in git with a stale pre-built asset. The source was fixed in commit 4070454 (added `if (el) el.addEventListener(...)` guards), but `dist/` was never rebuilt and committed after the fix. The CI pipeline builds `dist/` fresh inside Docker, but the last successful Pages deploy used the old committed asset. Verified: `npm run build` succeeds, `npm run test` passes (60/60), and the served `index-B7t50UHg.js` contains null guards on all four `getElementById()`+`addEventListener` call sites. `dashboard_data.json` loads correctly (235 issues, 235 triage entries, 530 links).

**Status:** done

**Distill:** no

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

**Distill:** no
