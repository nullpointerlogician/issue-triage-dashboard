import { describe, it, expect } from 'vitest';
import { renderMarkdown } from './renderMarkdown';

describe('renderMarkdown', () => {
  it('returns empty string for empty input', () => {
    expect(renderMarkdown('')).toBe('');
  });

  it('returns empty string for null-like input', () => {
    expect(renderMarkdown(null as unknown as string)).toBe('');
    expect(renderMarkdown(undefined as unknown as string)).toBe('');
  });

  it('converts markdown to HTML', () => {
    const result = renderMarkdown('# Hello');
    expect(result).toContain('Hello');
  });

  it('converts bold markdown', () => {
    const result = renderMarkdown('**bold**');
    expect(result).toContain('bold');
  });

  it('converts inline code', () => {
    const result = renderMarkdown('`code`');
    expect(result).toContain('code');
  });

  it('removes script tags (XSS prevention)', () => {
    const result = renderMarkdown('<script>alert("xss")</script>');
    expect(result).not.toContain('<script>');
    expect(result).not.toContain('</script>');
  });

  it('sanitizes javascript: URLs (XSS prevention)', () => {
    const result = renderMarkdown('[link](javascript:alert("xss"))');
    // The javascript: protocol should be neutralized/encoded, not left as raw executable
    expect(result).not.toContain('javascript:alert("xss")');
  });

  it('sanitizes inline event handlers (XSS prevention)', () => {
    const result = renderMarkdown('<img onerror="alert(1)" src="x">');
    expect(result).not.toContain('onerror');
  });

  it('sanitizes iframe tags', () => {
    const result = renderMarkdown('<iframe src="https://evil.com"></iframe>');
    expect(result).not.toContain('<iframe>');
  });

  it('preserves safe markdown content', () => {
    const result = renderMarkdown('This is **bold** and `code`.');
    expect(result).toContain('bold');
    expect(result).toContain('code');
  });

  it('handles markdown with links safely', () => {
    const result = renderMarkdown('[GitHub](https://github.com)');
    expect(result).toContain('github.com');
    expect(result).toContain('GitHub');
  });
});
