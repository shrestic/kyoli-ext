import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { Sidebar } from './Sidebar';
import type { Annotation } from '@/lib/schemas';

const noop = () => {};

function makeAnn(over: Partial<Annotation>): Annotation {
  return {
    id: 1,
    bookmark_id: 10,
    selector: {},
    quote_text: 'quote',
    kind: 'highlight',
    color: '#FFF176',
    note: null,
    sticker: null,
    quick_tag: null,
    status: 'anchored',
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
    attachments: [],
    ...over,
  };
}

describe('Sidebar', () => {
  it('renders the given annotations', () => {
    const anns = [
      makeAnn({ id: 1, quote_text: 'first quote' }),
      makeAnn({ id: 2, quote_text: 'second quote' }),
    ];
    render(
      <Sidebar annotations={anns} activeFilter={null} onFilter={noop} onJump={noop} onClose={noop} />,
    );
    expect(screen.getByText('first quote')).toBeInTheDocument();
    expect(screen.getByText('second quote')).toBeInTheDocument();
    expect(screen.getAllByTestId('sidebar-row')).toHaveLength(2);
  });

  it('filtering by a quick_tag shows only matching annotations', () => {
    const anns = [
      makeAnn({ id: 1, quote_text: 'insight one', quick_tag: 'insight' }),
      makeAnn({ id: 2, quote_text: 'question one', quick_tag: 'question' }),
    ];
    render(
      <Sidebar
        annotations={anns}
        activeFilter="insight"
        onFilter={noop}
        onJump={noop}
        onClose={noop}
      />,
    );
    expect(screen.getByText('insight one')).toBeInTheDocument();
    expect(screen.queryByText('question one')).toBeNull();
    expect(screen.getAllByTestId('sidebar-row')).toHaveLength(1);
  });

  it('clicking a filter chip calls onFilter with the quick-tag id', () => {
    const onFilter = vi.fn();
    render(
      <Sidebar
        annotations={[makeAnn({})]}
        activeFilter={null}
        onFilter={onFilter}
        onJump={noop}
        onClose={noop}
      />,
    );
    fireEvent.click(screen.getByLabelText('Insight / Aha'));
    expect(onFilter).toHaveBeenCalledWith('insight');
  });

  it('row click calls onJump with the annotation', () => {
    const onJump = vi.fn();
    const ann = makeAnn({ id: 7, quote_text: 'jump me' });
    render(
      <Sidebar annotations={[ann]} activeFilter={null} onFilter={noop} onJump={onJump} onClose={noop} />,
    );
    fireEvent.click(screen.getByTestId('sidebar-row'));
    expect(onJump).toHaveBeenCalledTimes(1);
    expect(onJump.mock.calls[0][0].id).toBe(7);
  });
});
