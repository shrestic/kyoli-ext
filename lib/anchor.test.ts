import { describe, it, expect, beforeEach } from 'vitest';
import { describeRange, anchorSelector, anchorWithRetry } from './anchor';

beforeEach(() => {
  document.body.innerHTML = '<article><p>The quick brown fox jumps over the lazy dog.</p></article>';
});

function selectText(text: string): Range {
  const node = document.querySelector('p')!.firstChild as Text;
  const start = node.data.indexOf(text);
  const range = document.createRange();
  range.setStart(node, start);
  range.setEnd(node, start + text.length);
  return range;
}

describe('anchor', () => {
  it('describe → selector with quote.exact and position', async () => {
    const scope = document.querySelector('article')!;
    const sel = await describeRange(selectText('brown fox'), scope);
    expect(sel.quote?.exact).toBe('brown fox');
    expect(sel.position).toBeDefined();
    expect(typeof sel.position!.start).toBe('number');
  });

  it('anchor(selector) re-finds the same text', async () => {
    const scope = document.querySelector('article')!;
    const sel = await describeRange(selectText('brown fox'), scope);
    const range = await anchorSelector(sel, scope);
    expect(range).not.toBeNull();
    expect(range!.toString()).toBe('brown fox');
  });

  it('anchor returns null when the quote is absent', async () => {
    const scope = document.querySelector('article')!;
    const range = await anchorSelector({ quote: { exact: 'nonexistent phrase' } }, scope);
    expect(range).toBeNull();
  });

  it('anchorWithRetry resolves once the text appears (lazy DOM)', async () => {
    const scope = document.body;
    const sel = { quote: { exact: 'late content here' } };
    setTimeout(() => {
      const p = document.createElement('p');
      p.textContent = 'some late content here indeed';
      document.body.appendChild(p);
    }, 50);
    const range = await anchorWithRetry(sel, scope, 5, 30);
    expect(range).not.toBeNull();
    expect(range!.toString()).toBe('late content here');
  });
});
