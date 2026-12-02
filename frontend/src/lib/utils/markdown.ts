import { marked } from 'marked';

/** Render Markdown ke HTML secara sinkron. */
export function renderMarkdown(content: string | null | undefined): string {
  if (!content) return '';
  return marked.parse(content, { async: false }) as string;
}
