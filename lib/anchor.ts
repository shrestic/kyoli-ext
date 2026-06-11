import {
  describeTextQuote,
  describeTextPosition,
  createTextQuoteSelectorMatcher,
} from '@apache-annotator/dom';
import type { Selector } from './schemas';

function scopeRange(node: Node): Range {
  const r = (node.ownerDocument ?? document).createRange();
  r.selectNodeContents(node);
  return r;
}

export async function describeRange(range: Range, scopeNode: Node = document.body): Promise<Selector> {
  const scope = scopeRange(scopeNode);
  const quote = await describeTextQuote(range, scope);
  const sel: Selector = { quote: { exact: quote.exact, prefix: quote.prefix, suffix: quote.suffix } };
  try {
    const pos = await describeTextPosition(range, scope);
    sel.position = { start: pos.start, end: pos.end };
  } catch {
    /* position is best-effort */
  }
  return sel;
}

export async function anchorSelector(sel: Selector, scopeNode: Node = document.body): Promise<Range | null> {
  if (!sel.quote?.exact) return null;
  const matcher = createTextQuoteSelectorMatcher({ type: 'TextQuoteSelector', ...sel.quote });
  for await (const range of matcher(scopeRange(scopeNode))) {
    return range;
  }
  return null;
}

export async function anchorWithRetry(
  sel: Selector,
  scopeNode: Node = document.body,
  attempts = 5,
  delayMs = 400,
): Promise<Range | null> {
  for (let i = 0; i < attempts; i++) {
    const r = await anchorSelector(sel, scopeNode);
    if (r) return r;
    await new Promise((res) => setTimeout(res, delayMs));
  }
  return null;
}
