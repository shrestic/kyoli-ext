import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { Toolbar } from './Toolbar';

const noop = () => {};

describe('Toolbar', () => {
  it('clicking a color swatch calls onColor with a hex color', () => {
    const onColor = vi.fn();
    render(<Toolbar onColor={onColor} onComment={noop} onQuickTag={noop} onCopy={noop} onClose={noop} />);
    const swatches = screen.getAllByTestId('color-swatch');
    expect(swatches.length).toBeGreaterThanOrEqual(3);
    fireEvent.click(swatches[0]);
    expect(onColor).toHaveBeenCalledTimes(1);
    expect(onColor.mock.calls[0][0]).toMatch(/^#/);
  });

  it('comment / copy / close buttons fire their callbacks', () => {
    const onComment = vi.fn(), onCopy = vi.fn(), onClose = vi.fn();
    render(<Toolbar onColor={noop} onComment={onComment} onQuickTag={noop} onCopy={onCopy} onClose={onClose} />);
    fireEvent.click(screen.getByLabelText('Comment'));
    fireEvent.click(screen.getByLabelText('Copy'));
    fireEvent.click(screen.getByLabelText('Close'));
    expect(onComment).toHaveBeenCalled();
    expect(onCopy).toHaveBeenCalled();
    expect(onClose).toHaveBeenCalled();
  });

  it('quick-tag button toggles the menu; picking a tag calls onQuickTag', () => {
    const onQuickTag = vi.fn();
    render(<Toolbar onColor={noop} onComment={noop} onQuickTag={onQuickTag} onCopy={noop} onClose={noop} />);
    fireEvent.click(screen.getByLabelText('Quick tag'));     // open menu
    fireEvent.click(screen.getByText('Insight / Aha'));      // pick preset 1
    expect(onQuickTag).toHaveBeenCalledTimes(1);
    expect(onQuickTag.mock.calls[0][0].id).toBe('insight');
  });

  it('delete button only renders when onDelete is provided', () => {
    const { rerender } = render(<Toolbar onColor={noop} onComment={noop} onQuickTag={noop} onCopy={noop} onClose={noop} />);
    expect(screen.queryByLabelText('Delete')).toBeNull();
    rerender(<Toolbar onColor={noop} onComment={noop} onQuickTag={noop} onCopy={noop} onClose={noop} onDelete={() => {}} />);
    expect(screen.getByLabelText('Delete')).toBeInTheDocument();
  });
});
