import { Issue, IssuePRLink } from '../types';
import { RANKING_CONFIG } from '../config/rankingConfig';
import { FIX_RE } from './fixRegex';

const cfg = RANKING_CONFIG.issue;

export function computeMergeProximity(
  issue: Issue,
  triageDecision: { verdict: string; estimated_hours: number | null; confidence: string | null } | null,
  linkedPRs: IssuePRLink[],
): { score: number; factors: string[] } {
  let score = 0;
  const factors: string[] = [];

  const openPRs = linkedPRs.filter(p => p.state === 'open');
  const fixingOpenPRs = openPRs.filter(p => FIX_RE.test(p.pr_title || ''));

  if (fixingOpenPRs.length > 0) {
    score += cfg.openFixingPR;
    factors.push('open fixing PR');
  } else if (openPRs.length > 0) {
    score += cfg.openPR;
    factors.push('open PR(s)');
  } else if (linkedPRs.length > 0) {
    score += cfg.linkedPR;
    factors.push('linked PR(s)');
  }

  if (triageDecision) {
    const verdict = triageDecision.verdict;
    if (verdict === 'available') {
      score += cfg.availableVerdict;
      factors.push('available');
    } else if (verdict === 'blocked') {
      factors.push('blocked');
    } else if (verdict === 'filtered') {
      score += cfg.filteredVerdict;
      factors.push('filtered');
    } else if (verdict === 'not-available') {
      score += cfg.notAvailableVerdict;
      factors.push('existing PR');
    }

    const estHours = triageDecision.estimated_hours;
    if (estHours !== null) {
      if (estHours <= 4) {
        score += cfg.estHours4;
        factors.push('<=4h est');
      } else if (estHours <= 8) {
        score += cfg.estHours8;
        factors.push('<=8h est');
      } else if (estHours <= 16) {
        score += cfg.estHours16;
        factors.push('<=16h est');
      }
    }

    const confidence = triageDecision.confidence;
    if (confidence !== null) {
      const c = parseFloat(confidence);
      if (!isNaN(c)) {
        if (c >= 0.8) score += cfg.confidenceHigh;
        else if (c >= 0.6) score += cfg.confidenceMedium;
      }
    }
  }

  // Labels
  const labels = issue.labels || [];
  if (labels.some(l => /bug/i.test(l))) {
    score += cfg.bugLabel;
    factors.push('bug');
  }
  if (labels.some(l => /priority-p2/i.test(l))) {
    score += cfg.priorityP2;
    factors.push('P2');
  } else if (labels.some(l => /priority-p3/i.test(l))) {
    score += cfg.priorityP3;
    factors.push('P3');
  }

  // Updated at - recent activity
  const updatedAt = issue.updated_at;
  if (updatedAt) {
    try {
      const dt = new Date(updatedAt);
      const daysAgo = (new Date().getTime() - dt.getTime()) / (1000 * 60 * 60 * 24);
      if (daysAgo < 7) {
        score += cfg.recentActivity;
        factors.push('recent activity');
      }
    } catch {}
  }

  return { score: Math.max(0, Math.min(score, 100)), factors };
}
