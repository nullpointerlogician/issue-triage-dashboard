import { describe, it, expect } from 'vitest';
import { FIX_RE } from './fixRegex';

describe('FIX_RE', () => {
  it('matches close variants', () => {
    expect(FIX_RE.test('close #123')).toBe(true);
    expect(FIX_RE.test('closes #123')).toBe(true);
    expect(FIX_RE.test('closed #123')).toBe(true);
  });

  it('matches fix variants', () => {
    expect(FIX_RE.test('fix #123')).toBe(true);
    expect(FIX_RE.test('fixes #123')).toBe(true);
    expect(FIX_RE.test('fixed #123')).toBe(true);
  });

  it('matches resolve variants', () => {
    expect(FIX_RE.test('resolve #123')).toBe(true);
    expect(FIX_RE.test('resolves #123')).toBe(true);
    expect(FIX_RE.test('resolved #123')).toBe(true);
  });

  it('is case insensitive', () => {
    expect(FIX_RE.test('Close #123')).toBe(true);
    expect(FIX_RE.test('FIX #123')).toBe(true);
    expect(FIX_RE.test('Resolve #123')).toBe(true);
  });

  it('does not match non-fix words', () => {
    expect(FIX_RE.test('update docs')).toBe(false);
    expect(FIX_RE.test('refactor code')).toBe(false);
    expect(FIX_RE.test('chore: deps')).toBe(false);
    expect(FIX_RE.test('')).toBe(false);
  });

  it('respects word boundaries', () => {
    expect(FIX_RE.test('enclosed #123')).toBe(false);
    expect(FIX_RE.test('refixer #123')).toBe(false);
    expect(FIX_RE.test('unfixable #123')).toBe(false);
  });

  it('matches fix keyword anywhere in text', () => {
    expect(FIX_RE.test('this fixes #123 and that')).toBe(true);
    expect(FIX_RE.test('PR to close #123')).toBe(true);
  });
});
