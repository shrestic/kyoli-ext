import { highlightText } from '@apache-annotator/dom';

export type HighlightKind = 'highlight' | 'redline' | 'pinpoint';

export interface HighlightOptions {
  id: number;
  kind: HighlightKind;
  color: string;
}

// Module-level registry of cleanup functions, keyed by annotation id.
const cleanups = new Map<number, () => void>();

function markStyle(kind: HighlightKind, color: string): string {
  if (kind === 'redline') {
    return `text-decoration: line-through; text-decoration-color: ${color}; background: transparent`;
  }
  return `background-color: ${color}`;
}

export function renderHighlight(range: Range, opts: HighlightOptions): void {
  const { id, kind, color } = opts;

  // Replacing an existing highlight for this id: remove the old one first.
  if (cleanups.has(id)) {
    removeHighlight(id);
  }

  if (kind === 'pinpoint') {
    const doc = range.startContainer.ownerDocument ?? document;
    const pin = doc.createElement('span');
    pin.setAttribute('data-kyoli-id', String(id));
    pin.setAttribute('data-kyoli-kind', 'pinpoint');
    pin.setAttribute('class', 'kyoli-pin');
    pin.textContent = '📍';

    const start = range.cloneRange();
    start.collapse(true);
    start.insertNode(pin);

    cleanups.set(id, () => {
      pin.remove();
    });
    return;
  }

  // Capture an ancestor up front so cleanup can re-merge split text nodes;
  // highlightText splits start/end text nodes and does not rejoin them.
  const container =
    range.commonAncestorContainer.nodeType === Node.ELEMENT_NODE
      ? (range.commonAncestorContainer as Element)
      : range.commonAncestorContainer.parentElement;

  const cleanup = highlightText(range, 'mark', {
    'data-kyoli-id': String(id),
    'data-kyoli-kind': kind,
    style: markStyle(kind, color),
  });

  cleanups.set(id, () => {
    cleanup();
    container?.normalize();
  });
}

export function removeHighlight(id: number): void {
  const cleanup = cleanups.get(id);
  if (!cleanup) return;
  cleanup();
  cleanups.delete(id);
}

export function clearAllHighlights(): void {
  for (const id of [...cleanups.keys()]) {
    removeHighlight(id);
  }
}
