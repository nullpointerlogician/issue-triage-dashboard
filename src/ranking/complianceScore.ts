import { PRDetail } from '../types';
import { RANKING_CONFIG } from '../config/rankingConfig';

const cfg = RANKING_CONFIG.pr;

export function computeComplianceScore(pr: PRDetail): { score: number; factors: string[] } {
  let score = 0;
  const factors: string[] = [];

  // State scoring
  if (pr.state === 'open') {
    score += cfg.openState;
    factors.push('open');
  } else if (pr.state === 'merged') {
    score += cfg.mergedState;
    factors.push('merged');
  } else if (pr.state === 'closed') {
    score += cfg.closedState;
    factors.push('closed');
  }

  // References issue
  if (pr.body && /close|fix|resolve/i.test(pr.body)) {
    score += cfg.referencesIssue;
    factors.push('references-issue');
  }

  // Reviews - weight by state
  const reviews = pr.reviews || [];
  const reviewCount = reviews.length;
  const approved = reviews.filter(r => r.author && r.author.login && String(r.state || '').toUpperCase() === 'APPROVED').length;
  const commentOnly = reviews.filter(r => r.author && r.author.login && String(r.state || '').toUpperCase() === 'COMMENTED').length;
  const changesRequested = reviews.filter(r => r.author && r.author.login && String(r.state || '').toUpperCase() === 'REQUEST_CHANGES').length;

  let reviewScore = 0;
  reviewScore += Math.min(approved * 12, cfg.maxReviewsScore);
  reviewScore += Math.min(commentOnly * 6, 12);
  reviewScore -= Math.min(changesRequested * 6, 12);
  score += Math.max(0, reviewScore);

  if (reviewCount > 0) {
    factors.push(`${reviewCount} review(s)`);
  }

  // Comments
  const comments = pr.comments || 0;
  score += Math.min(comments * 5, cfg.maxCommentsScore);
  if (comments > 0) {
    factors.push(`${comments} comment(s)`);
  }

  // Diff size
  const additions = pr.additions || 0;
  const deletions = pr.deletions || 0;
  const totalLines = additions + deletions;
  if (totalLines < 100) {
    score += cfg.smallDiff;
    factors.push('small diff');
  } else if (totalLines < 500) {
    score += cfg.mediumDiff;
    factors.push('medium diff');
  }

  // Changed files count
  const changedFiles = pr.changed_files || 0;
  if (changedFiles && changedFiles < 5) {
    score += cfg.fewFiles;
    factors.push('few files');
  }

  return { score: Math.max(0, Math.min(score, 100)), factors };
}
