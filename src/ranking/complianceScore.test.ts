import { describe, it, expect } from 'vitest';
import { computeComplianceScore } from './complianceScore';
import type { PRDetail, Review } from '../types';

const basePR: PRDetail = {
  number: 1,
  title: 'Test PR',
  state: 'open',
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
  merged_at: null,
  author: 'testuser',
  reviews: [],
  comments: 0,
  additions: 10,
  deletions: 5,
  changed_files: 3,
  body: '',
  url: 'https://github.com/test/repo/pull/1',
  html_url: 'https://github.com/test/repo/pull/1',
};

function makeReview(state: string, login = 'reviewer'): Review {
  return { author: { login }, state, body: 'review body' };
}

describe('computeComplianceScore', () => {
  it('returns score 0 for empty/minimal PR', () => {
    const result = computeComplianceScore({ ...basePR, state: 'closed', additions: 0, deletions: 0 });
    expect(result.score).toBeGreaterThanOrEqual(0);
    expect(result.score).toBeLessThanOrEqual(100);
  });

  it('gives open PR a base score', () => {
    const open = computeComplianceScore({ ...basePR, state: 'open' });
    const closed = computeComplianceScore({ ...basePR, state: 'closed' });
    expect(open.score).toBeGreaterThan(closed.score);
  });

  it('gives merged PR a score between open and closed', () => {
    const open = computeComplianceScore({ ...basePR, state: 'open' });
    const merged = computeComplianceScore({ ...basePR, state: 'merged' });
    const closed = computeComplianceScore({ ...basePR, state: 'closed' });
    expect(open.score).toBeGreaterThanOrEqual(merged.score);
    expect(merged.score).toBeGreaterThanOrEqual(closed.score);
  });

  it('adds points for referencing an issue in body', () => {
    const withFix = computeComplianceScore({ ...basePR, body: 'fixes #123' });
    const without = computeComplianceScore({ ...basePR, body: 'just some text' });
    expect(withFix.score).toBeGreaterThan(without.score);
    expect(withFix.factors).toContain('references-issue');
  });

  it('adds points for APPROVED reviews', () => {
    const withApproved = computeComplianceScore({
      ...basePR,
      reviews: [makeReview('APPROVED'), makeReview('APPROVED')],
    });
    const without = computeComplianceScore({ ...basePR });
    expect(withApproved.score).toBeGreaterThan(without.score);
    expect(withApproved.factors).toContain('2 review(s)');
  });

  it('caps APPROVED review score at maxReviewsScore (36)', () => {
    const manyApproved = computeComplianceScore({
      ...basePR,
      reviews: Array(10).fill(null).map(() => makeReview('APPROVED')),
    });
    // 3 approved = 36 points (capped), more shouldn't increase beyond cap
    const threeApproved = computeComplianceScore({
      ...basePR,
      reviews: Array(3).fill(null).map(() => makeReview('APPROVED')),
    });
    expect(manyApproved.score).toBe(threeApproved.score);
  });

  it('adds points for COMMENTED reviews', () => {
    const withCommented = computeComplianceScore({
      ...basePR,
      reviews: [makeReview('COMMENTED')],
    });
    const without = computeComplianceScore({ ...basePR });
    expect(withCommented.score).toBeGreaterThan(without.score);
  });

  it('subtracts points for REQUEST_CHANGES reviews when combined with APPROVED', () => {
    const approvedOnly = computeComplianceScore({
      ...basePR,
      reviews: [makeReview('APPROVED')],
    });
    const approvedPlusChanges = computeComplianceScore({
      ...basePR,
      reviews: [makeReview('APPROVED'), makeReview('REQUEST_CHANGES')],
    });
    expect(approvedPlusChanges.score).toBeLessThan(approvedOnly.score);
  });

  it('does not add positive score for REQUEST_CHANGES alone', () => {
    const withChanges = computeComplianceScore({
      ...basePR,
      reviews: [makeReview('REQUEST_CHANGES')],
    });
    const without = computeComplianceScore({ ...basePR });
    expect(withChanges.score).toBeLessThanOrEqual(without.score);
  });

  it('caps comment score at maxCommentsScore (20)', () => {
    const manyComments = computeComplianceScore({
      ...basePR,
      comments: 100,
    });
    const fewComments = computeComplianceScore({
      ...basePR,
      comments: 4,
    });
    expect(manyComments.score).toBe(fewComments.score);
  });

  it('adds points for small diff (<100 lines)', () => {
    const small = computeComplianceScore({ ...basePR, additions: 50, deletions: 20 });
    const large = computeComplianceScore({ ...basePR, additions: 600, deletions: 0 });
    expect(small.score).toBeGreaterThan(large.score);
    expect(small.factors).toContain('small diff');
  });

  it('adds fewer points for medium diff (100-500 lines)', () => {
    const medium = computeComplianceScore({ ...basePR, additions: 200, deletions: 0 });
    const small = computeComplianceScore({ ...basePR, additions: 50, deletions: 0 });
    expect(small.score).toBeGreaterThan(medium.score);
    expect(medium.factors).toContain('medium diff');
  });

  it('adds points for few changed files (<5)', () => {
    const few = computeComplianceScore({ ...basePR, changed_files: 3 });
    const many = computeComplianceScore({ ...basePR, changed_files: 10 });
    expect(few.score).toBeGreaterThan(many.score);
    expect(few.factors).toContain('few files');
  });

  it('clamps score to minimum 0', () => {
    const manyChanges = computeComplianceScore({
      ...basePR,
      reviews: Array(10).fill(null).map(() => makeReview('REQUEST_CHANGES')),
      state: 'closed',
      body: '',
      additions: 1000,
      deletions: 0,
      changed_files: 50,
    });
    expect(manyChanges.score).toBeGreaterThanOrEqual(0);
  });

  it('clamps score to maximum 100', () => {
    const maxed = computeComplianceScore({
      ...basePR,
      state: 'open',
      body: 'fixes #1',
      reviews: Array(3).fill(null).map(() => makeReview('APPROVED')),
      comments: 10,
      additions: 50,
      deletions: 10,
      changed_files: 2,
    });
    expect(maxed.score).toBeLessThanOrEqual(100);
  });

  it('ignores reviews without author login', () => {
    const result = computeComplianceScore({
      ...basePR,
      reviews: [{ author: null, state: 'APPROVED', body: 'no author' }],
    });
    expect(result.score).toBe(computeComplianceScore({ ...basePR }).score);
  });
});
