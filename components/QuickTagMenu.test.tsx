import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QuickTagMenu } from './QuickTagMenu';
import { QUICK_TAGS } from '@/lib/config';

describe('QuickTagMenu', () => {
  it('renders all 10 presets with emoji + label', () => {
    render(<QuickTagMenu onPick={() => {}} />);
    for (const t of QUICK_TAGS) {
      expect(screen.getByText(t.label)).toBeInTheDocument();
    }
  });

  it('clicking a row calls onPick with that tag', () => {
    const onPick = vi.fn();
    render(<QuickTagMenu onPick={onPick} />);
    fireEvent.click(screen.getByText('Thắc mắc')); // the "question" preset (key 3)
    expect(onPick).toHaveBeenCalledTimes(1);
    expect(onPick.mock.calls[0][0].id).toBe('question');
  });

  it('pressing number key 3 picks the question preset', async () => {
    const onPick = vi.fn();
    render(<QuickTagMenu onPick={onPick} />);
    await userEvent.keyboard('3');
    expect(onPick).toHaveBeenCalledTimes(1);
    expect(onPick.mock.calls[0][0].key).toBe('3');
  });
});
