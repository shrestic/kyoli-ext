import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CommentBox } from './CommentBox';

const fakeAttachment = (id: number) => ({ id, url: `/uploads/1/img${id}.png`, content_type: 'image/png', created_at: '2026-01-01T00:00:00' });

describe('CommentBox', () => {
  it('typing + clicking Save calls onSave with the note', async () => {
    const onSave = vi.fn();
    render(<CommentBox uploadFile={vi.fn()} onSave={onSave} />);
    await userEvent.type(screen.getByLabelText('Comment'), 'a useful note');
    fireEvent.click(screen.getByLabelText('Save'));
    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSave.mock.calls[0][0].note).toBe('a useful note');
    expect(onSave.mock.calls[0][0].attachments).toEqual([]);
  });

  it('Ctrl+Enter in the textarea saves', async () => {
    const onSave = vi.fn();
    render(<CommentBox uploadFile={vi.fn()} onSave={onSave} />);
    const ta = screen.getByLabelText('Comment');
    await userEvent.type(ta, 'hi');
    fireEvent.keyDown(ta, { key: 'Enter', ctrlKey: true });
    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSave.mock.calls[0][0].note).toBe('hi');
  });

  it('selecting an image uploads it and shows a thumbnail; the attachment is included on save', async () => {
    const uploadFile = vi.fn().mockResolvedValue(fakeAttachment(7));
    const onSave = vi.fn();
    render(<CommentBox uploadFile={uploadFile} onSave={onSave} />);
    const file = new File([new Uint8Array([1, 2, 3])], 'shot.png', { type: 'image/png' });
    fireEvent.change(screen.getByTestId('file-input'), { target: { files: [file] } });
    await waitFor(() => expect(uploadFile).toHaveBeenCalledTimes(1));
    const img = await screen.findByAltText('attachment');
    expect(img.getAttribute('src')).toContain('/uploads/1/img7.png');
    fireEvent.click(screen.getByLabelText('Save'));
    expect(onSave.mock.calls[0][0].attachments).toHaveLength(1);
    expect(onSave.mock.calls[0][0].attachments[0].id).toBe(7);
  });

  it('the file input only accepts images', () => {
    render(<CommentBox uploadFile={vi.fn()} onSave={vi.fn()} />);
    expect(screen.getByTestId('file-input').getAttribute('accept')).toBe('image/*');
  });
});
