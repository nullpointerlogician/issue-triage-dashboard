import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { computeMergeProximity } from './mergeProximity';
import type { Issue, IssuePRLink } from '../types';

const baseIssue: Issue = {
  number: 1,
  title: 'Test issue',
  state: 'open',
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
  author: 'testuser',
  assignee: null,
  labels: [],
  url: 'https://github.com/test/repo/issues/1',
  html_url: 'https://github.com/test/repo/issues/1',
  body: '',
  body_fetched: 1,
  merge_proximity: { score: 0, factors: [] },
};

const baseLink: IssuePRLink = {
  issue_number: 1,
  pr_number: 1,
  pr_title: 'fix something',
  pr_html_url: 'https://github.com/test/repo/pull/1',
  pr_url: 'https://github.com/test/repo/pull/1',
  state: 'open',
  html_url: 'https://github.com/test/repo/pull/1',
  link_type: 'fixes',
  compliance: { score: 50, factors: [] },
  reviews_count: 0,
  comments: 0,
  additions: 0,
  deletions: 0,
  changed_files: 0,
  author: 'testuser',
};

const baseTriage = {
  verdict: 'available',
  estimated_hours: 2,
  confidence: '0.9',
};

describe('computeMergeProximity', () => {
  beforeEach(() => {
    // Set a fixed "now" so recent activity is deterministic
    vi.setSystemTime(new Date('2026-12-01T00:00:00Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('returns score clamped to 0-100', () => {
    const result = computeMergeProximity(baseIssue, null, []);
    expect(result.score).toBeGreaterThanOrEqual(0);
    expect(result.score).toBeLessThanOrEqual(100);
  });

  it('gives highest score for open fixing PR', () => {
    const fixing = computeMergeProximity(baseIssue, null, [{ ...baseLink, state: 'open', pr_title: 'fixes #1' }]);
    const open = computeMergeProximity(baseIssue, null, [{ ...baseLink, state: 'open', pr_title: 'update docs' }]);
    const closed = computeMergeProximity(baseIssue, null, [{ ...baseLink, state: 'closed' }]);
    expect(fixing.score).toBeGreaterThan(open.score);
    expect(open.score).toBeGreaterThan(closed.score);
    expect(fixing.factors).toContain('open fixing PR');
  });

  it('gives points for open PR(s) even without fix keyword', () => {
    const result = computeMergeProximity(baseIssue, null, [{ ...baseLink, state: 'open', pr_title: 'update docs' }]);
    expect(result.factors).toContain('open PR(s)');
  });

  it('gives points for linked PR(s) when no open PRs', () => {
    const result = computeMergeProximity(baseIssue, null, [{ ...baseLink, state: 'merged' }]);
    expect(result.factors).toContain('linked PR(s)');
  });

  it('gives points for available verdict', () => {
    const available = computeMergeProximity(baseIssue, { ...baseTriage, verdict: 'available' }, []);
    const blocked = computeMergeProximity(baseIssue, { ...baseTriage, verdict: 'blocked' }, []);
    expect(available.score).toBeGreaterThan(blocked.score);
    expect(available.factors).toContain('available');
  });

  it('adds no points for blocked verdict', () => {
    const result = computeMergeProximity(baseIssue, { ...baseTriage, verdict: 'blocked' }, []);
    expect(result.factors).toContain('blocked');
  });

  it('gives higher score for available verdict than filtered verdict', () => {
    const available = computeMergeProximity(baseIssue, { ...baseTriage, verdict: 'available' }, [
      { ...baseLink, state: 'open', pr_title: 'fixes #1' },
    ]);
    const filtered = computeMergeProximity(baseIssue, { ...baseTriage, verdict: 'filtered' }, [
      { ...baseLink, state: 'open', pr_title: 'fixes #1' },
    ]);
    expect(available.score).toBeGreaterThan(filtered.score);
    expect(filtered.factors).toContain('filtered');
  });

  it('subtracts points for not-available verdict', () => {
    const result = computeMergeProximity(baseIssue, { ...baseTriage, verdict: 'not-available' }, []);
    expect(result.factors).toContain('existing PR');
  });

  it('gives most points for estimated hours <= 4', () => {
    const four = computeMergeProximity(baseIssue, { ...baseTriage, estimated_hours: 4 }, []);
    const eight = computeMergeProximity(baseIssue, { ...baseTriage, estimated_hours: 8 }, []);
    const sixteen = computeMergeProximity(baseIssue, { ...baseTriage, estimated_hours: 16 }, []);
    const none = computeMergeProximity(baseIssue, { ...baseTriage, estimated_hours: null }, []);
    expect(four.score).toBeGreaterThan(eight.score);
    expect(eight.score).toBeGreaterThan(sixteen.score);
    expect(sixteen.score).toBeGreaterThanOrEqual(none.score);
    expect(four.factors).toContain('<=4h est');
  });

  it('gives points for high confidence (>=0.8)', () => {
    const high = computeMergeProximity(baseIssue, { ...baseTriage, confidence: '0.9' }, []);
    const medium = computeMergeProximity(baseIssue, { ...baseTriage, confidence: '0.7' }, []);
    const low = computeMergeProximity(baseIssue, { ...baseTriage, confidence: '0.5' }, []);
    expect(high.score).toBeGreaterThan(medium.score);
    expect(medium.score).toBeGreaterThanOrEqual(low.score);
  });

  it('gives points for bug label', () => {
    const withBug = computeMergeProximity({ ...baseIssue, labels: ['type/bug'] }, null, []);
    const without = computeMergeProximity(baseIssue, null, []);
    expect(withBug.score).toBeGreaterThan(without.score);
    expect(withBug.factors).toContain('bug');
  });

  it('gives points for P2 priority label', () => {
    const p2 = computeMergeProximity(
      { ...baseIssue, labels: ['P2'] },
      null,
      [{ ...baseLink, state: 'open', pr_title: 'fixes #1' }]
    );
    const p3 = computeMergeProximity(
      { ...baseIssue, labels: ['P3'] },
      null,
      [{ ...baseLink, state: 'open', pr_title: 'fixes #1' }]
    );
    expect(p2.score).toBeGreaterThan(p3.score);
    expect(p2.factors).toContain('P2');
  });

  it('gives points for recent activity (< 7 days)', () => {
    const recent = computeMergeProximity({ ...baseIssue, updated_at: '2026-11-28T00:00:00Z' }, null, []);
    const old = computeMergeProximity({ ...baseIssue, updated_at: '2026-10-01T00:00:00Z' }, null, []);
    expect(recent.score).toBeGreaterThan(old.score);
    expect(recent.factors).toContain('recent activity');
  });

  it('handles null triage decision gracefully', () => {
    const result = computeMergeProximity(baseIssue, null, []);
    expect(result.score).toBeGreaterThanOrEqual(0);
  });

  it('handles empty linked PRs gracefully', () => {
    const result = computeMergeProximity(baseIssue, null, []);
    expect(result.score).toBeGreaterThanOrEqual(0);
  });
});
