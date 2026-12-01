import { IssuePRLink } from '../types';
import { computeComplianceScore } from '../ranking/complianceScore';
import { escapeHtml } from '../utils/escapeHtml';
import { renderMarkdown } from '../utils/renderMarkdown';

export interface PRDetail {
  number: number;
  title: string;
  state: string;
  created_at: string;
  updated_at: string;
  merged_at: string | null;
  author: string | null;
  reviews: Array<{ author: { login: string } | null; state: string; body: string }>;
  comments: number;
  additions: number;
  deletions: number;
  changed_files: number;
  body: string;
  url: string;
  html_url: string;
}

export function createPRCard(pr: IssuePRLink): HTMLElement {
  const comp = pr.compliance || { score: 0, factors: [] };
  const additions = pr.additions || 0;
  const deletions = pr.deletions || 0;
  const changedFiles = pr.changed_files || 0;
  const reviewCount = pr.reviews_count || 0;
  const comments = pr.comments || 0;
  const state = pr.state || 'unknown';

  const card = document.createElement('div');
  card.className = 'pr-item';
  card.setAttribute('role', 'button');
  card.setAttribute('tabindex', '0');
  card.setAttribute(
    'aria-label',
    `PR #${pr.pr_number}: ${escapeHtml(pr.pr_title)} — ${state} — compliance score ${comp.score} — ${reviewCount} review(s), ${comments} comment(s). Press Enter to expand.`
  );
  card.setAttribute('data-pr-number', String(pr.pr_number));
  card.style.cursor = 'pointer';
  card.style.backgroundColor = `hsla(${progressHue(comp.score)}, 35%, 96%)`;

  card.innerHTML = `
    <button class="chevron" aria-expanded="false" style="background:none;border:none;font-size:var(--font-size-sm);color:var(--color-text-tertiary);cursor:pointer;padding:4px">▶</button>
    <a href="${escapeHtml(pr.pr_html_url)}" target="_blank" class="pr-number" rel="noopener noreferrer">#${pr.pr_number}</a>
    <span class="pr-title">${escapeHtml(pr.pr_title)}</span>
    <span class="pr-state ${state}" aria-label="PR state: ${state}">${state}</span>
    <span class="pr-compliance" style="background:${progressColor(comp.score)};color:white" aria-label="Compliance score ${comp.score}">${comp.score}</span>
    ${reviewCount > 0 ? `<span class="pr-meta-badge" aria-label="${reviewCount} reviews" title="${reviewCount} review(s)">R${reviewCount}</span>` : ''}
    ${comments > 0 ? `<span class="pr-meta-badge" aria-label="${comments} comments" title="${comments} comment(s)">C${comments}</span>` : ''}
  `;

  const details = document.createElement('div');
  details.className = 'pr-details';
  details.style.display = 'none';
  details.innerHTML = `
    <div class="pr-details-loading" style="padding:10px;color:var(--color-text-tertiary);font-size:var(--font-size-sm)">Loading PR details…</div>
    <div class="pr-details-content" style="display:none"></div>
  `;

  card.appendChild(details);

  card.addEventListener('click', (e) => {
    e.stopPropagation();
    if (e.target.tagName === 'A') return;
    togglePRDetail(card, details, pr.pr_number, comp, {
      reviewCount, comments, additions, deletions, changedFiles, state, pr_title: pr.pr_title, pr_html_url: pr.pr_html_url
    });
  });

  card.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      togglePRDetail(card, details, pr.pr_number, comp, {
        reviewCount, comments, additions, deletions, changedFiles, state, pr_title: pr.pr_title, pr_html_url: pr.pr_html_url
      });
    }
  });

  return card;
}

async function togglePRDetail(card: HTMLElement, details: HTMLElement, prNumber: number, comp: { score: number; factors: string[] }, prMeta: { reviewCount: number; comments: number; additions: number; deletions: number; changedFiles: number; state: string; pr_title: string; pr_html_url: string }): Promise<void> {
  const isExpanded = details.style.display === 'block';
  if (isExpanded) {
    details.style.display = 'none';
    const chevron = card.querySelector('.chevron');
    if (chevron) chevron.textContent = '▶';
    card.setAttribute('aria-expanded', 'false');
    return;
  }

  const loadingEl = details.querySelector('.pr-details-loading');
  const contentEl = details.querySelector('.pr-details-content');
  if (loadingEl) loadingEl.style.display = 'block';
  if (contentEl) contentEl.style.display = 'none';

  const { fetchPrDetails } = await import('../services/prService');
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
    const approvedCount = reviewsList.filter((r: { author: { login: string } | null; state: string }) => r.author && r.author.login && String(r.state || '').toUpperCase() === 'APPROVED').length;
    const commentedCount = reviewsList.filter((r: { author: { login: string } | null; state: string }) => r.author && r.author.login && String(r.state || '').toUpperCase() === 'COMMENTED').length;
    const changesReqCount = reviewsList.filter((r: { author: { login: string } | null; state: string }) => r.author && r.author.login && String(r.state || '').toUpperCase() === 'REQUEST_CHANGES').length;

    const missingFactors = getMissingFactors(comp, prMeta);

    contentEl.innerHTML = `
      <h3>PR #${prDetail.number} details</h3>
      <div class="detail-row"><span class="detail-label">Author</span><span class="detail-value">${escapeHtml(prDetail.author || '—')}</span></div>
      <div class="detail-row"><span class="detail-label">State</span><span class="detail-value">${escapeHtml(prDetail.state)}</span></div>
      <div class="detail-row"><span class="detail-label">Link to GitHub</span><span class="detail-value"><a href="${escapeHtml(prDetail.html_url)}" target="_blank" rel="noopener noreferrer" style="color:var(--color-link)">View PR &rarr;</a></span></div>
      ${prDetail.body ? `<div class="body-section"><div class="body-title">Description</div><div class="issue-body">${renderMarkdown(prDetail.body)}</div></div>` : ''}
      <div class="ranking-section">
        <div class="ranking-title">Ranking breakdown</div>
        <div class="ranking-item"><span class="ranking-name">Compliance score</span><span class="ranking-badge" style="background:${progressColor(comp.score)};color:white">${comp.score}</span></div>
        ${comp.factors.length ? `<div class="ranking-item"><span class="ranking-name">Factors ✓</span><span class="ranking-value">${comp.factors.map(f => escapeHtml(f)).join(', ')}</span></div>` : ''}
        ${missingFactors.length ? `<div class="ranking-item"><span class="ranking-name">Missing ✗</span><span class="ranking-value">${missingFactors.map(f => escapeHtml(f)).join(', ')}</span></div>` : ''}
      </div>
      ${reviewCount > 0 ? `<div class="detail-row"><span class="detail-label">Reviews</span><span class="detail-value">${reviewCount} (${approvedCount}✓ approved, ${commentedCount}● commented, ${changesReqCount}✗ changes requested)</span></div>` : ''}
      ${comments > 0 ? `<div class="detail-row"><span class="detail-label">Comments</span><span class="detail-value">${comments}</span></div>` : ''}
      ${(additions > 0 || deletions > 0) ? `<div class="detail-row"><span class="detail-label">Additions / Deletions</span><span class="detail-value">${additions}+/${deletions}-</span></div>` : ''}
      ${changedFiles > 0 ? `<div class="detail-row"><span class="detail-label">Changed files</span><span class="detail-value">${changedFiles}</span></div>` : ''}
    `;
    contentEl.style.display = 'block';
  } else {
    contentEl.innerHTML = '<div style="color:var(--color-text-tertiary);font-size:var(--font-size-sm)">Unable to load PR details.</div>';
    contentEl.style.display = 'block';
  }

  details.style.display = 'block';
  const chevron = card.querySelector('.chevron');
  if (chevron) chevron.textContent = '▼';
  card.setAttribute('aria-expanded', 'true');
}

function mergeScoreClass(score: number): string {
  if (score >= 60) return 'high';
  if (score >= 30) return 'medium';
  if (score > 0) return 'low';
  return 'none';
}

function progressHue(score: number): number {
  // Interpolate from red (hue 0) through yellow (hue 60) to green (hue 120)
  return Math.round(120 * (score / 100));
}

function progressColor(score: number): string {
  return `hsl(${progressHue(score)}, 70%, 45%)`;
}

function getMissingFactors(comp: { score: number; factors: string[] }, prMeta: { reviewCount: number; comments: number; additions: number; deletions: number; changedFiles: number; state: string; pr_title: string }): string[] {
  const factors = new Set(comp.factors);
  const missing: string[] = [];

  // Check for open fixing PR
  const fixingKeywords = ['fix', 'close', 'resolve', 'resolves', 'fixes', 'address'];
  const hasFixingPR = fixingKeywords.some(k => prMeta.pr_title.toLowerCase().includes(k));
  if (!factors.has('open fixing PR') && hasFixingPR) missing.push('open fixing PR');

  // Check for reviews
  if (!factors.has('review(s)') && prMeta.reviewCount === 0) missing.push('reviews');

  // Check for comments
  if (!factors.has('comment(s)') && prMeta.comments === 0) missing.push('comments');

  // Check for recent activity
  if (!factors.has('recent activity')) missing.push('recent activity');

  // Check for priority labels
  if (!factors.has('P2') && !factors.has('P3')) missing.push('P2/P3 priority');

  // Check for small diff
  if (!factors.has('small diff') && (prMeta.additions + prMeta.deletions) > 100) missing.push('small diff');

  return missing;
}

function escapeHtml(s: string): string {
  if (!s) return '';
  return String(s).replace(/[&<>"']/g, c => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[c] || c);
}

import { renderMarkdown } from '../utils/renderMarkdown';
