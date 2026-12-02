import DOMPurify from 'dompurify';
import { marked, Renderer } from 'marked';

const escapeHtml = (html: string): string =>
  html
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');

const safeRenderer = new Renderer();
safeRenderer.html = ({ raw }) => escapeHtml(raw);

/** Render Markdown ke HTML dengan perlindungan anti-XSS (SSR & Browser). */
export function renderMarkdown(content: string | null | undefined): string {
  if (!content) return '';
  const rawHtml = marked.parse(content, { async: false, renderer: safeRenderer }) as string;

  if (typeof window !== 'undefined') {
    return DOMPurify.sanitize(rawHtml, {
      USE_PROFILES: { html: true },
      ALLOWED_ATTR: ['href', 'target', 'rel', 'class']
    });
  }

  return rawHtml;
}
