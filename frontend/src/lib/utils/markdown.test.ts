import { describe, expect, it } from 'vitest';
import { renderMarkdown } from './markdown';

describe('renderMarkdown XSS safety', () => {
  it('merender markdown dasar dengan aman', () => {
    const html = renderMarkdown('**Penting**: cek [link](https://example.com)');
    expect(html).toContain('<strong>Penting</strong>');
    expect(html).toContain('href="https://example.com"');
  });

  it('meng-escape tag script mentah di sisi server/node tanpa eksekusi', () => {
    const html = renderMarkdown('<script>alert("xss")</script>Halo');
    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;');
  });
});
