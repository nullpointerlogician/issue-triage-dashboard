import { Issue, IssuePRLink } from '../types';
import { fetchDashboardData } from './services/dataService';
import { createIssueCard } from './components/IssueCard';
import { createPRCard } from './components/PRCard';
import { escapeHtml } from './utils/escapeHtml';
import { renderMarkdown } from './utils/renderMarkdown';
import './styles.css';

let allIssues: Issue[] = [];
let linksByIssue: Map<number, IssuePRLink[]> = new Map();
let triageByIssue: Map<number, { verdict: string; estimated_hours: number | null; confidence: string | null }> = new Map();
let prDetailsCache: Map<number, any> = new Map();
let currentFilterVerdict = '';
let currentView = 'grid'; // 'grid' | 'list'
let currentPage = 1;
const PAGE_SIZE = 20;
let searchDebounceTimer: ReturnType<typeof setTimeout> | null = null;

async function loadData(): Promise<void> {
  try {
    const loadingEl = document.getElementById('loading');
    if (loadingEl) loadingEl.style.display = 'block';
    const grid = document.getElementById('grid');
    if (grid) grid.innerHTML = '';
    const data = await fetchDashboardData();
    allIssues = data.issues;
    triageByIssue = new Map(Object.entries(data.triage).map(([k, v]) => [parseInt(k), v]));

    linksByIssue = new Map();
    (data.links || []).forEach(l => {
      if (!linksByIssue.has(l.issue_number)) linksByIssue.set(l.issue_number, []);
      linksByIssue.get(l.issue_number)!.push(l);
    });

    currentPage = 1;
    render();
  } catch (err) {
    const grid = document.getElementById('grid');
    if (grid) grid.innerHTML = '<div class="no-results" role="alert" aria-label="Load error">Unable to load dashboard data. Please refresh the page.</div>';
    console.error(err);
  } finally {
    const loadingEl = document.getElementById('loading');
    if (loadingEl) loadingEl.style.display = 'none';
  }
}

async function fetchPrDetails(prNumber: number): Promise<any | null> {
  if (prDetailsCache.has(prNumber)) return prDetailsCache.get(prNumber)!;
  try {
    const res = await fetch(`pr_details/${prNumber}.json`);
    if (!res.ok) throw new Error(`Failed to load PR #${prNumber}`);
    const detail = await res.json();
    prDetailsCache.set(prNumber, detail);
    return detail;
  } catch (err) {
    console.error('Failed to fetch PR details:', err);
    return null;
  }
}

function verdictColor(v: string): string {
  const c: Record<string, string> = { available: '#1a7e35', blocked: '#8b1616', filtered: '#8a6d00', 'not-available': '#6e7781', 'already-fixed': '#6e7781' };
  return c[v] || '#6e7781';
}

function proximity(issue: Issue): { score: number; text: string; factors: string[] } {
  const mp = issue.merge_proximity || { score: 0, factors: [] };
  const t = triageByIssue.get(issue.number);
  if (t && t.verdict === 'not-available') return { level: 'none', text: 'Taken — existing PR', score: mp.score, factors: mp.factors || [] };
  if (mp.score >= 60) return { level: 'high', text: 'Close to merge', score: mp.score, factors: mp.factors };
  if (mp.score >= 30) return { level: 'medium', text: 'Some progress', score: mp.score, factors: mp.factors };
  if (mp.score > 0) return { level: 'low', text: 'Early stage', score: mp.score, factors: mp.factors };
  return { level: 'none', text: 'No path yet', score: mp.score, factors: mp.factors };
}

function slugify(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

function applyViewToggle(): void {
  const grid = document.getElementById('grid');
  if (!grid) return;
  grid.className = currentView === 'list' ? 'grid view-list' : 'grid view-grid';
  document.querySelectorAll('.view-btn').forEach(btn => {
    btn.classList.toggle('active', btn.getAttribute('data-view') === currentView);
  });
}

function setFilterVerdict(verdict: string): void {
  currentFilterVerdict = verdict;
  const sel = document.getElementById('filter-verdict') as HTMLSelectElement;
  if (sel) sel.value = verdict;
  applyViewToggle();
  render();
}

function exportCSV(): void {
  const searchInput = document.getElementById('search') as HTMLInputElement;
  const sortOrder = document.getElementById('sort-order') as HTMLSelectElement;
  const search = searchInput.value.toLowerCase();
  const sort = sortOrder.value;

  let sorted = [...allIssues];
  if (sort === 'proximity') {
    sorted.sort((a, b) => { const sa = (a.merge_proximity?.score || 0); const sb = (b.merge_proximity?.score || 0); return sb - sa || a.number - b.number; });
  } else if (sort === 'created') {
    sorted.sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
  } else if (sort === 'number') {
    sorted.sort((a, b) => a.number - b.number);
  }

  const filtered = sorted.filter(issue => {
    if (currentFilterVerdict) {
      const t = triageByIssue.get(issue.number);
      const v = t ? t.verdict : 'not-available';
      if (v !== currentFilterVerdict) return false;
    }
    const haystack = (issue.title + ' ' + issue.body + ' ' + issue.labels.join(' ')).toLowerCase();
    return haystack.includes(search);
  });

  const headers = ['#', 'Title', 'Verdict', 'Score', 'Proximity', 'Author', 'Labels', 'Updated', 'URL', 'Linked PRs'];
  const rows = filtered.map(issue => {
    const t = triageByIssue.get(issue.number);
    const verdict = t ? t.verdict : 'not-available';
    const prox = proximity(issue);
    const prs = linksByIssue.get(issue.number) || [];
    return [
      issue.number,
      `"${escapeHtml(issue.title)}"`,
      verdict,
      prox.score,
      prox.text,
      `"${escapeHtml(issue.author || '')}"`,
      `"${issue.labels.join('; ')}"`,
      issue.updated_at,
      issue.url,
      prs.map(p => `#${p.pr_number}`).join(', ')
    ];
  });

  const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `issue-triage-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function render(): void {
  const searchInput = document.getElementById('search') as HTMLInputElement;
  const sortOrder = document.getElementById('sort-order') as HTMLSelectElement;
  const filterVerdictEl = document.getElementById('filter-verdict') as HTMLSelectElement;
  const search = searchInput.value.toLowerCase();
  const sort = sortOrder.value;
  const filterVerdict = filterVerdictEl.value;

  let sorted = [...allIssues];
  if (sort === 'proximity') {
    sorted.sort((a, b) => { const sa = (a.merge_proximity?.score || 0); const sb = (b.merge_proximity?.score || 0); return sb - sa || a.number - b.number; });
  } else if (sort === 'created') {
    sorted.sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
  } else if (sort === 'number') {
    sorted.sort((a, b) => a.number - b.number);
  }

  const filtered = sorted.filter(issue => {
    if (filterVerdict) {
      const t = triageByIssue.get(issue.number);
      const v = t ? t.verdict : 'not-available';
      if (v !== filterVerdict) return false;
    }
    const haystack = (issue.title + ' ' + issue.body + ' ' + issue.labels.join(' ')).toLowerCase();
    return haystack.includes(search);
  });

  // Pagination
  currentPage = Math.max(1, Math.min(currentPage, Math.ceil(filtered.length / PAGE_SIZE) || 1));
  const pageStart = (currentPage - 1) * PAGE_SIZE;
  const pageItems = filtered.slice(pageStart, pageStart + PAGE_SIZE);

  const statTotal = document.getElementById('stat-total');
  if (statTotal) statTotal.textContent = String(allIssues.length);

  const statAvailable = document.getElementById('stat-available');
  const statBlocked = document.getElementById('stat-blocked');
  const statFilteredEl = document.getElementById('stat-filtered');
  const statNotAvailable = document.getElementById('stat-not-available');
  let availCount = 0, blockedCount = 0, filteredCount = 0, notAvailCount = 0;
  const useFilteredCounts = Boolean(search || filterVerdict);
  const source = useFilteredCounts ? filtered : allIssues;
  source.forEach(issue => {
    const t = triageByIssue.get(issue.number);
    const v = t ? t.verdict : 'not-available';
    if (v === 'available') availCount++;
    else if (v === 'blocked') blockedCount++;
    else if (v === 'filtered') filteredCount++;
    else notAvailCount++;
  });
  if (statAvailable) statAvailable.textContent = String(availCount);
  if (statBlocked) statBlocked.textContent = String(blockedCount);
  if (statFilteredEl) statFilteredEl.textContent = String(filteredCount);
  if (statNotAvailable) statNotAvailable.textContent = String(notAvailCount);

  const grid = document.getElementById('grid');
  const noResults = document.getElementById('no-results');
  grid!.innerHTML = '';

  if (filtered.length === 0) {
    noResults!.style.display = 'block';
    return;
  }
  noResults!.style.display = 'none';

  pageItems.forEach((issue, idx) => {
    const t = triageByIssue.get(issue.number);
    const verdict = t ? t.verdict : 'not-available';
    const prox = proximity(issue);
    const prs = (linksByIssue.get(issue.number) || []).slice().sort((a, b) => {
      const ca = (a.compliance?.score || 0);
      const cb = (b.compliance?.score || 0);
      return cb - ca || (a.pr_number || 0) - (b.pr_number || 0);
    });

    const card = document.createElement('article');
    card.className = `card ${verdict}`;
    card.setAttribute('role', 'article');
    card.setAttribute('aria-labelledby', `issue-title-${issue.number}`);
    card.tabIndex = 0;
    card.role = 'button';
    card.setAttribute(
      'aria-label',
      `Issue #${issue.number}: ${escapeHtml(issue.title)} — ${verdict} — score ${prox.score}. Press Enter to view details.`
    );

    card.innerHTML = `
      <div class="card-header">
        <div class="card-meta">
          <span class="rank-badge">${pageStart + idx + 1}</span>
          <a href="${escapeHtml(issue.url)}" target="_blank" class="card-number" id="issue-title-${issue.number}" rel="noopener noreferrer">#${issue.number}</a>
          <span class="verdict-badge ${verdict}" aria-label="Triage verdict: ${verdict}">${verdict}</span>
          <span class="merge-score" aria-label="Score ${prox.score}">${prox.score}</span>
        </div>
        <button class="chevron" aria-expanded="false" aria-controls="details-${issue.number}" style="background:none;border:none;font-size:var(--font-size-sm);color:var(--color-text-tertiary);cursor:pointer;padding:4px">▶</button>
      </div>
      <div class="issue-title" id="title-${issue.number}"><a href="${escapeHtml(issue.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(issue.title)}</a></div>
      <div class="labels">
        ${issue.labels.map(l => `<span class="label ${slugify(l)}" aria-label="Label: ${escapeHtml(l)}">${escapeHtml(l)}</span>`).join('')}
      </div>
      <div class="meta">
        <span><strong>Author:</strong> ${escapeHtml(issue.author || '—')}</span>
        <span><strong>Updated:</strong> ${new Date(issue.updated_at).toLocaleDateString()}</span>
        ${t ? `<span><strong>Est:</strong> ${t.estimated_hours}h</span>` : ''}
        ${prox.factors.length ? `<span><strong>Factors:</strong> ${prox.factors.slice(0,3).join(', ')}</span>` : ''}
      </div>
      <div class="proximity" aria-label="Resolution proximity: ${prox.text}">${prox.text}</div>

      <div class="issue-details" id="details-${issue.number}" style="display:none">
        <div class="issue-header" onclick="toggleIssueDetail(this)" role="button" tabindex="0" aria-expanded="false" aria-controls="details-body-${issue.number}" style="cursor:pointer; display:flex; justify-content:space-between; align-items:center;">
          <span>Issue #${issue.number} scoring breakdown</span>
          <span class="chevron" style="font-size:var(--font-size-sm);color:var(--color-text-tertiary)">▶</span>
        </div>
        <div class="issue-details-body" id="details-body-${issue.number}" style="display:none">
          <div class="score-section">
            <div class="score-title">Urgency</div>
            ${buildUrgencyHtml(issue, t)}
          </div>
          <div class="score-section">
            <div class="score-title">Feasibility</div>
            ${buildFeasibilityHtml(issue, prs)}
          </div>
          <div class="score-item">
            <span class="score-name">Total score</span>
            <span class="score-value">${prox.score}</span>
          </div>
        </div>
      </div>

      <div class="prs-section">
        <div class="prs-header">
          <span>Linked PRs (${prs.length})</span>
          <span style="font-weight:400;font-size:var(--font-size-sm)">Ranked by compliance score</span>
        </div>
        <div class="pr-list"></div>
      </div>
    `;

    card.onclick = (e) => { if (e.target.tagName === 'A' || e.target.tagName === 'BUTTON') return; openModal(issue, prs, t, prox); };
    card.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openModal(issue, prs, t, prox); } };
    grid.appendChild(card);

    const prList = card.querySelector('.pr-list');
    if (prList) {
      prs.forEach(p => {
        prList.appendChild(createPRCard(p, () => {}));
      });
    }
  });

  // Pagination controls
  const paginationEl = document.getElementById('pagination');
  const pageInfoEl = document.getElementById('page-info');
  const totalPages = Math.ceil(filtered.length / PAGE_SIZE) || 1;
  if (paginationEl) {
    paginationEl.style.display = filtered.length > PAGE_SIZE ? 'flex' : 'none';
    if (pageInfoEl) pageInfoEl.textContent = `Page ${currentPage} of ${totalPages}`;
  }
  const btnPrev = document.getElementById('btn-prev');
  const btnNext = document.getElementById('btn-next');
  if (btnPrev) (btnPrev as HTMLButtonElement).disabled = currentPage <= 1;
  if (btnNext) (btnNext as HTMLButtonElement).disabled = currentPage >= totalPages;
}

function buildUrgencyHtml(issue: Issue, t: any): string {
  const items: string[] = [];
  if (issue.state === 'open') items.push('<span class="score-item"><span class="score-name">Open issue</span><span class="score-value">+20</span></span>');
  if (!issue.assignee) items.push('<span class="score-item"><span class="score-name">Unassigned</span><span class="score-value">+10</span></span>');
  const updated_at = issue.updated_at;
  if (updated_at) {
    try {
      const days = (new Date().getTime() - new Date(updated_at).getTime()) / (1000 * 60 * 60 * 24);
      if (days < 7) items.push('<span class="score-item"><span class="score-name">Recent activity</span><span class="score-value">+5</span></span>');
      else if (days > 90) items.push('<span class="score-item"><span class="score-name">Stale (&gt;90d)</span><span class="score-value">-5</span></span>');
    } catch {}
  }
  const comments = issue.comments || 0;
  if (comments) items.push(`<span class="score-item"><span class="score-name">Comments</span><span class="score-value">+${Math.min(comments, 5)}</span></span>`);
  const labels = issue.labels || [];
  if (labels.some(l => /bug/i.test(l))) items.push('<span class="score-item"><span class="score-name">Bug</span><span class="score-value">+5</span></span>');
  return items.length ? items.join('') : '<span class="score-item"><span class="score-name">None</span><span class="score-value">+0</span></span>';
}

function buildFeasibilityHtml(issue: Issue, prs: IssuePRLink[]): string {
  const merged_prs = prs.filter(p => p.state === 'merged');
  const open_prs = prs.filter(p => p.state === 'open');
  const closed_prs = prs.filter(p => p.state === 'closed');
  const items: string[] = [];

  if (merged_prs.length > 0) {
    const best = merged_prs[0];
    items.push('<span class="score-item"><span class="score-name">Merged PR</span><span class="score-value">+50</span></span>');
  } else if (open_prs.length > 0) {
    const best = open_prs.reduce((best, p) => (p.compliance?.score || 0) > (best.compliance?.score || 0) ? p : best, open_prs[0]);
    const prScore = best.compliance?.score || 0;
    const reviewCount = best.reviews_count || 0;
    if (reviewCount > 0) {
      items.push(`<span class="score-item"><span class="score-name">Open PR w/ reviews</span><span class="score-value">+${40 + Math.min(Math.floor(prScore / 7), 10)}</span></span>`);
    } else {
      items.push(`<span class="score-item"><span class="score-name">Open PR</span><span class="score-value">+${25 + Math.min(Math.floor(prScore / 8), 8)}</span></span>`);
    }
  } else if (closed_prs.length > 0) {
    items.push('<span class="score-item"><span class="score-name">Closed PR</span><span class="score-value">+5</span></span>');
  } else if (prs.length > 0) {
    items.push('<span class="score-item"><span class="score-name">Linked PR</span><span class="score-value">+5</span></span>');
  }
  return items.length ? items.join('') : '<span class="score-item"><span class="score-name">None</span><span class="score-value">+0</span></span>';
}

async function toggleIssueDetail(el: HTMLElement): Promise<void> {
  const details = el.nextElementSibling;
  if (!details || !details.classList.contains('issue-details-body')) return;
  const isExpanded = details.style.display === 'block';
  details.style.display = isExpanded ? 'none' : 'block';
  const chevron = el.querySelector('.chevron');
  if (chevron) chevron.textContent = isExpanded ? '▶' : '▼';
  el.setAttribute('aria-expanded', !isExpanded);
}

async function togglePrDetail(el: HTMLElement, prNumber: number): Promise<void> {
  const details = el.nextElementSibling;
  if (!details || !details.classList.contains('pr-details')) return;
  const isExpanded = details.style.display === 'block';
  if (isExpanded) {
    details.style.display = 'none';
    const chevron = el.querySelector('.chevron');
    if (chevron) chevron.textContent = '▶';
    el.setAttribute('aria-expanded', 'false');
    return;
  }

  const loadingEl = details.querySelector('.pr-details-loading');
  const contentEl = details.querySelector('.pr-details-content');
  if (loadingEl) loadingEl.style.display = 'block';
  if (contentEl) contentEl.style.display = 'none';

  const prDetail = await fetchPrDetails(prNumber);
  if (loadingEl) loadingEl.style.display = 'none';

  if (prDetail) {
    const reviews = prDetail.reviews || [];
    const reviewCount = reviews.length;
    const comments = prDetail.comments || 0;
    const additions = prDetail.additions || 0;
    const deletions = prDetail.deletions || 0;
    const changedFiles = prDetail.changed_files || 0;

    const reviewsList = reviews || [];
    const approvedCount = reviewsList.filter(r => r.author && r.author.login && String(r.state || '').toUpperCase() === 'APPROVED').length;
    const commentedCount = reviewsList.filter(r => r.author && r.author.login && String(r.state || '').toUpperCase() === 'COMMENTED').length;
    const changesReqCount = reviewsList.filter(r => r.author && r.author.login && String(r.state || '').toUpperCase() === 'REQUEST_CHANGES').length;
    const comp = prDetail.compliance || { score: 0, factors: [] };

    contentEl.innerHTML = `
      <h3>PR #${prDetail.number} details</h3>
      <div class="detail-row"><span class="detail-label">Author</span><span class="detail-value">${escapeHtml(prDetail.author || '—')}</span></div>
      ${reviewCount > 0 ? `<div class="detail-row"><span class="detail-label">Reviews</span><span class="detail-value">${reviewCount} (${approvedCount}✓ approved, ${commentedCount}● commented, ${changesReqCount}✗ changes requested)</span></div>` : ''}
      ${comments > 0 ? `<div class="detail-row"><span class="detail-label">Comments</span><span class="detail-value">${comments}</span></div>` : ''}
      ${(additions > 0 || deletions > 0) ? `<div class="detail-row"><span class="detail-label">Additions / Deletions</span><span class="detail-value">${additions}+/${deletions}-</span></div>` : ''}
      ${changedFiles > 0 ? `<div class="detail-row"><span class="detail-label">Changed files</span><span class="detail-value">${changedFiles}</span></div>` : ''}
      <div class="detail-row"><span class="detail-label">Link to GitHub</span><span class="detail-value"><a href="${escapeHtml(prDetail.html_url)}" target="_blank" rel="noopener noreferrer" style="color:var(--color-link)">View PR &rarr;</a></span></div>
      ${prDetail.body ? `<div class="body-section"><div class="body-title">Description</div><div class="issue-body">${renderMarkdown(prDetail.body)}</div></div>` : ''}
      <div class="ranking-section">
        <div class="ranking-title">Ranking breakdown</div>
        <div class="ranking-item"><span class="ranking-name">Compliance score</span><span class="ranking-badge" style="background:#eaecef;color:#24292e">${comp.score}</span><span class="ranking-value">${comp.factors.join(', ') || '—'}</span></div>
      </div>
    `;
    contentEl.style.display = 'block';
  } else {
    contentEl.innerHTML = '<div style="color:var(--color-text-tertiary);font-size:var(--font-size-sm)">Unable to load PR details.</div>';
    contentEl.style.display = 'block';
  }

  details.style.display = 'block';
  const chevron = el.querySelector('.chevron');
  if (chevron) chevron.textContent = '▼';
  el.setAttribute('aria-expanded', 'true');
}

async function openModal(issue: Issue, prs: IssuePRLink[], t: { verdict: string; estimated_hours: number | null; confidence: string | null } | null, prox: { score: number; text: string; factors: string[] }): Promise<void> {
  const body = document.getElementById('modal-body')!;
  const modal = document.getElementById('modal')!;
  body.innerHTML = `
    <h2 id="modal-title">Issue #${issue.number}: ${escapeHtml(issue.title)}</h2>
    <div style="font-size:var(--font-size-sm);color:var(--color-text-secondary);margin-bottom:16px;display:flex;flex-wrap:wrap;gap:12px">
      <a href="${escapeHtml(issue.url)}" target="_blank" rel="noopener noreferrer" style="color:var(--color-link)">View on GitHub</a>
      <span>by ${escapeHtml(issue.author || '—')}</span>
      <span>${new Date(issue.updated_at).toLocaleDateString()}</span>
      <span>Labels: ${issue.labels.join(', ') || 'none'}</span>
    </div>
    ${t ? `<div style="margin-bottom:16px"><strong>Verdict:</strong> <span style="color:${verdictColor(t.verdict)};font-weight:600">${t.verdict}</span> &bull; <strong>Confidence:</strong> ${t.confidence} &bull; <strong>Est:</strong> ${t.estimated_hours}h &bull; <strong>Complexity:</strong> ${t.complexity}<br><strong>Reason:</strong> ${escapeHtml(t.reason)}</div>` : ''}
    <div style="margin-bottom:16px"><strong>Resolution proximity:</strong> <span class="proximity ${prox.level}">${prox.text}</span></div>
    <div style="margin-bottom:16px"><strong>Body:</strong></div>
    <div class="issue-body">${renderMarkdown(issue.body) || '_No body_'}</div>
    <div style="margin-top:20px"><strong>Linked PRs (${prs.length}):</strong></div>
    <div style="margin-bottom:16px">
      ${(await Promise.all(prs.map(async (p) => {
        const comp = p.compliance || { score: 0, factors: [] };
        const prDetail = await fetchPrDetails(p.pr_number);
        return `
        <div style="padding:12px;border:1px solid var(--color-border);border-radius:var(--radius-sm);margin-bottom:12px;background:var(--color-neutral-bg)">
          <div style="font-weight:600;display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
            <a href="${escapeHtml(p.pr_html_url)}" target="_blank" rel="noopener noreferrer" style="color:var(--color-link)">#${p.pr_number}</a>: ${escapeHtml(p.pr_title)}
            <span class="pr-compliance" aria-label="Compliance score ${comp.score}">${comp.score}</span>
          </div>
          <div style="font-size:var(--font-size-sm);color:var(--color-text-secondary)">State: ${p.state} &bull; ${p.additions || 0}+/${p.deletions || 0}- &bull; ${p.changed_files || 0} files &bull; ${p.comments || 0} comments</div>
          ${comp.factors.length ? `<div style="font-size:0.7rem;color:var(--color-text-tertiary);margin-top:6px">${comp.factors.join(', ')}</div>` : ''}
          ${prDetail && prDetail.body ? `<div style="font-size:var(--font-size-sm);color:var(--color-text-primary);margin-top:8px">${renderMarkdown(prDetail.body).slice(0, 500)}${renderMarkdown(prDetail.body).length > 500 ? '…' : ''}</div>` : ''}
        </div>
        `;
      }))).join('') || '<em>None</em>'}
    </div>
    ${t && t.prerequisites.length ? `<div><strong>Prerequisites:</strong> <ul>${t.prerequisites.map(p => `<li>${escapeHtml(p)}</li>`).join('')}</ul></div>` : ''}
  `;
  modal.classList.add('open');
  setTimeout(() => { const t = body.querySelector('#modal-title'); if (t instanceof HTMLElement) t.focus(); }, 100);
}

function closeModal(): void {
  const modal = document.getElementById('modal');
  if (modal) modal.classList.remove('open');
}

const searchEl = document.getElementById('search');
if (searchEl) searchEl.addEventListener('input', () => {
  if (searchDebounceTimer) clearTimeout(searchDebounceTimer);
  searchDebounceTimer = setTimeout(() => {
    currentPage = 1;
    render();
  }, 300);
});

const sortEl = document.getElementById('sort-order');
if (sortEl) sortEl.addEventListener('change', render);

const filterEl = document.getElementById('filter-verdict');
if (filterEl) filterEl.addEventListener('change', (e) => {
  currentFilterVerdict = (e.target as HTMLSelectElement).value;
  render();
});

// Stat chips — clickable filters
document.querySelectorAll('.stat-chip.clickable').forEach(chip => {
  chip.addEventListener('click', () => {
    const verdict = chip.getAttribute('data-verdict');
    if (verdict) setFilterVerdict(verdict);
  });
});

// View toggle
document.querySelectorAll('.view-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    currentView = btn.getAttribute('data-view') || 'grid';
    applyViewToggle();
    render();
  });
});

// Export CSV
const exportBtn = document.getElementById('btn-export');
if (exportBtn) exportBtn.addEventListener('click', exportCSV);

window.addEventListener('click', (e) => {
  const modal = document.getElementById('modal');
  if (modal && e.target === modal) closeModal();
});
window.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeModal(); });

const closeBtn = document.getElementById('modal-close');
if (closeBtn) closeBtn.addEventListener('click', closeModal);
const modalBtnClose = document.getElementById('modal-btn-close');
if (modalBtnClose) modalBtnClose.addEventListener('click', closeModal);

// Pagination button listeners
const btnPrev = document.getElementById('btn-prev');
const btnNext = document.getElementById('btn-next');
if (btnPrev) btnPrev.addEventListener('click', () => {
  currentPage = Math.max(1, currentPage - 1);
  render();
});
if (btnNext) btnNext.addEventListener('click', () => {
  currentPage = currentPage + 1;
  render();
});

applyViewToggle();
loadData();
