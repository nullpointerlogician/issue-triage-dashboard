import { Issue } from '../types';
import { computeMergeProximity } from '../ranking/mergeProximity';
import { escapeHtml } from '../utils/escapeHtml';

export interface IssueCardProps {
  issue: Issue;
  rank: number;
  onClick: (issue: Issue) => void;
}

export function createIssueCard(issue: Issue, rank: number, onClick: (issue: Issue) => void): HTMLElement {
  const card = document.createElement('article');
  card.className = `card ${issue.merge_proximity?.score ? 'available' : 'not-available'}`;
  card.setAttribute('role', 'article');
  card.setAttribute('aria-labelledby', `issue-title-${issue.number}`);
  card.tabIndex = 0;
  card.role = 'button';
  const prox = issue.merge_proximity || { score: 0, factors: [] };
  card.setAttribute(
    'aria-label',
    `Issue #${issue.number}: ${escapeHtml(issue.title)} — score ${prox.score}. Press Enter to view details.`
  );

  card.innerHTML = `
    <div class="card-header">
      <div class="card-meta">
        <span class="rank-badge">#${rank}</span>
        <a href="${escapeHtml(issue.html_url)}" target="_blank" class="card-number" id="issue-title-${issue.number}" rel="noopener noreferrer">#${issue.number}</a>
        <span class="verdict-badge">${issue.state}</span>
        <span class="merge-score" style="background:${progressColor(prox.score)};color:white" aria-label="Score ${prox.score}">${prox.score}</span>
      </div>
      <button class="chevron" aria-expanded="false" style="background:none;border:none;font-size:var(--font-size-sm);color:var(--color-text-tertiary);cursor:pointer;padding:4px">▶</button>
    </div>
    <div class="issue-title" id="title-${issue.number}"><a href="${escapeHtml(issue.html_url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(issue.title)}</a></div>
    <div class="labels">
      ${issue.labels.map(l => `<span class="label ${slugify(l)}" aria-label="Label: ${escapeHtml(l)}">${escapeHtml(l)}</span>`).join('')}
    </div>
    <div class="meta">
      <span><strong>Author:</strong> ${escapeHtml(issue.author || '—')}</span>
      <span><strong>Updated:</strong> ${new Date(issue.updated_at).toLocaleDateString()}</span>
      ${prox.factors.length ? `<span><strong>Factors:</strong> ${prox.factors.slice(0,3).join(', ')}</span>` : ''}
    </div>
    <div class="proximity ${prox.score >= 60 ? 'high' : prox.score >= 30 ? 'medium' : prox.score > 0 ? 'low' : 'none'}" aria-label="Score ${prox.score}">${prox.score}</div>
  `;

  card.onclick = (e) => {
    if (e.target.tagName === 'A' || e.target.tagName === 'BUTTON') return;
    onClick(issue);
  };
  card.onkeydown = (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onClick(issue);
    }
  };

  return card;
}

function mergeScoreClass(score: number): string {
  if (score >= 60) return 'high';
  if (score >= 30) return 'medium';
  if (score > 0) return 'low';
  return 'none';
}

function slugify(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

function progressColor(score: number): string {
  // Interpolate from red (score 0) through yellow (score 50) to green (score 100)
  const hue = Math.round(120 * (score / 100));
  return `hsl(${hue}, 70%, 45%)`;
}
