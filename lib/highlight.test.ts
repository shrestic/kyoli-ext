import { describe, it, expect, beforeEach } from 'vitest';
import { renderHighlight, removeHighlight, clearAllHighlights } from './highlight';

beforeEach(() => {
  clearAllHighlights();
  document.body.innerHTML = '<article><p>The quick brown fox jumps.</p></article>';
});

function rangeOver(text: string): Range {
  const node = document.querySelector('p')!.firstChild as Text;
  const i = node.data.indexOf(text);
  const r = document.createRange();
  r.setStart(node, i);
  r.setEnd(node, i + text.length);
  return r;
}

describe('highlight rendering', () => {
  it('highlight wraps the text in a mark with the color + data attrs', () => {
    renderHighlight(rangeOver('brown fox'), { id: 1, kind: 'highlight', color: '#FFF176' });
    const mark = document.querySelector('mark[data-kyoli-id="1"]') as HTMLElement;
    expect(mark).not.toBeNull();
    expect(mark.getAttribute('data-kyoli-kind')).toBe('highlight');
    expect(mark.textContent).toContain('brown fox');
    expect(mark.style.backgroundColor).not.toBe('');
  });

  it('redline renders strikethrough', () => {
    renderHighlight(rangeOver('brown fox'), { id: 2, kind: 'redline', color: '#EF9A9A' });
    const mark = document.querySelector('mark[data-kyoli-id="2"]') as HTMLElement;
    expect(mark.style.textDecorationLine || mark.style.textDecoration).toContain('line-through');
  });

  it('pinpoint inserts a 📍 marker without wrapping a range', () => {
    renderHighlight(rangeOver('quick'), { id: 3, kind: 'pinpoint', color: '#000' });
    const pin = document.querySelector('[data-kyoli-id="3"][data-kyoli-kind="pinpoint"]') as HTMLElement;
    expect(pin).not.toBeNull();
    expect(pin.textContent).toContain('📍');
  });

  it('removeHighlight restores the original text', () => {
    renderHighlight(rangeOver('brown fox'), { id: 4, kind: 'highlight', color: '#FFF176' });
    expect(document.querySelector('mark[data-kyoli-id="4"]')).not.toBeNull();
    removeHighlight(4);
    expect(document.querySelector('mark[data-kyoli-id="4"]')).toBeNull();
    expect(document.querySelector('p')!.textContent).toBe('The quick brown fox jumps.');
  });

  it('re-rendering the same id removes the old highlight and renders the new one', () => {
    // Two independent paragraphs so wrapping one does not shift the other's text node.
    document.body.innerHTML = '<p id="a">alpha</p><p id="b">beta</p>';
    const rangeIn = (sel: string): Range => {
      const t = document.querySelector(sel)!.firstChild as Text;
      const r = document.createRange();
      r.selectNodeContents(t);
      return r;
    };
    renderHighlight(rangeIn('#a'), { id: 5, kind: 'highlight', color: '#FFF176' });
    renderHighlight(rangeIn('#b'), { id: 5, kind: 'highlight', color: '#80CBC4' });
    // old mark in #a unwrapped, exactly one element for id 5, now inside #b
    expect(document.querySelectorAll('[data-kyoli-id="5"]')).toHaveLength(1);
    expect(document.querySelector('#a mark')).toBeNull();
    expect(document.querySelector('#b mark[data-kyoli-id="5"]')).not.toBeNull();
  });
});
