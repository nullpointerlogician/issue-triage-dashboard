import { describe, it, expect } from 'vitest';
import { escapeHtml } from './escapeHtml';

describe('escapeHtml', () => {
  it('escapes ampersand', () => {
    expect(escapeHtml('a & b')).toBe('a &amp; b');
  });

  it('escapes less-than', () => {
    expect(escapeHtml('a < b')).toBe('a &lt; b');
  });

  it('escapes greater-than', () => {
    expect(escapeHtml('a > b')).toBe('a &gt; b');
  });

  it('escapes double-quote', () => {
    expect(escapeHtml('a " b')).toBe('a &quot; b');
  });

  it('escapes single-quote', () => {
    expect(escapeHtml("a ' b")).toBe('a &#39; b');
  });

  it('escapes all special characters in one string', () => {
    expect(escapeHtml('<script>&"\'</script>')).toBe(
      '&lt;script&gt;&amp;&quot;&#39;&lt;/script&gt;'
    );
  });

  it('returns empty string for empty input', () => {
    expect(escapeHtml('')).toBe('');
  });

  it('returns empty string for null-like input', () => {
    expect(escapeHtml(null as unknown as string)).toBe('');
    expect(escapeHtml(undefined as unknown as string)).toBe('');
  });

  it('leaves strings without special characters unchanged', () => {
    expect(escapeHtml('hello world')).toBe('hello world');
    expect(escapeHtml('issue #123')).toBe('issue #123');
  });

  it('handles already-escaped strings by escaping the ampersands', () => {
    expect(escapeHtml('&amp;')).toBe('&amp;amp;');
  });

  it('handles numbers passed as strings', () => {
    expect(escapeHtml('42')).toBe('42');
  });
});
