import { marked } from 'marked';
import DOMPurify from 'dompurify';

export function renderMarkdown(md: string): string {
  if (!md) return '';
  const html = marked.parse(String(md));
  return typeof DOMPurify !== 'undefined' ? DOMPurify.sanitize(html) : html;
}
