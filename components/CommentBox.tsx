import { useRef, useState } from 'react';
import { API_ORIGIN } from '@/lib/config';
import type { Attachment } from '@/lib/schemas';

interface CommentBoxProps {
  initialNote?: string;
  uploadFile: (file: File) => Promise<Attachment>;
  onSave: (data: { note: string; attachments: Attachment[] }) => void;
  onCancel?: () => void;
}

export function CommentBox({ initialNote = '', uploadFile, onSave, onCancel }: CommentBoxProps) {
  const [note, setNote] = useState(initialNote);
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  function save() {
    onSave({ note, attachments });
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      save();
    }
  }

  async function onFilesSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (files.length === 0) return;
    setUploading(true);
    try {
      for (const file of files) {
        const attachment = await uploadFile(file);
        setAttachments((prev) => [...prev, attachment]);
      }
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="flex flex-col gap-2 rounded-md bg-white p-2 text-sm text-gray-800 shadow-lg dark:bg-gray-800 dark:text-gray-100">
      <textarea
        aria-label="Comment"
        value={note}
        onChange={(e) => setNote(e.target.value)}
        onKeyDown={onKeyDown}
        rows={3}
        className="w-full resize-y rounded border border-gray-300 bg-transparent p-2 outline-none focus:border-blue-500 dark:border-gray-600"
      />

      {attachments.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {attachments.map((attachment) => (
            <img
              key={attachment.id}
              src={API_ORIGIN + attachment.url}
              alt="attachment"
              className="h-16 w-16 rounded object-cover"
            />
          ))}
        </div>
      )}

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple
        data-testid="file-input"
        onChange={onFilesSelected}
        className="hidden"
      />

      <div className="flex items-center gap-2">
        <button
          type="button"
          aria-label="Attach image"
          onClick={() => fileInputRef.current?.click()}
          className="rounded px-2 py-1 text-base hover:bg-gray-100 dark:hover:bg-gray-700"
        >
          🖼️
        </button>
        {uploading && <span className="text-xs text-gray-400">uploading…</span>}
        <span className="flex-1" />
        {onCancel && (
          <button
            type="button"
            aria-label="Cancel"
            onClick={onCancel}
            className="rounded px-2 py-1 text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-700"
          >
            Cancel
          </button>
        )}
        <button
          type="button"
          aria-label="Save"
          onClick={save}
          className="rounded bg-blue-600 px-3 py-1 text-white hover:bg-blue-700"
        >
          Save
        </button>
      </div>
    </div>
  );
}
