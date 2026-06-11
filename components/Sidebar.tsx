import { QUICK_TAGS } from '@/lib/config';
import type { Annotation } from '@/lib/schemas';

interface SidebarProps {
  annotations: Annotation[];
  activeFilter: string | null;
  onFilter: (quickTagId: string | null) => void;
  onJump: (a: Annotation) => void;
  onClose: () => void;
  /** Optional page-comment controls (T12). */
  pageNote?: string;
  onPageNoteChange?: (text: string) => void;
  onSavePageNote?: () => void;
  pageNoteDisabled?: boolean;
}

export function Sidebar({
  annotations,
  activeFilter,
  onFilter,
  onJump,
  onClose,
  pageNote,
  onPageNoteChange,
  onSavePageNote,
  pageNoteDisabled,
}: SidebarProps) {
  const visible = activeFilter
    ? annotations.filter((a) => a.quick_tag === activeFilter)
    : annotations;

  return (
    <aside
      data-testid="kyoli-sidebar"
      className="fixed right-0 top-0 z-[2147483646] flex h-full w-80 flex-col border-l border-gray-200 bg-white text-sm text-gray-800 shadow-xl dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100"
    >
      <header className="flex items-center justify-between border-b border-gray-200 px-3 py-2 dark:border-gray-700">
        <h2 className="text-sm font-semibold">Kyoli</h2>
        <button
          type="button"
          aria-label="Close sidebar"
          onClick={onClose}
          className="rounded px-2 py-0.5 hover:bg-gray-100 dark:hover:bg-gray-800"
        >
          ✕
        </button>
      </header>

      {onPageNoteChange && (
        <div className="border-b border-gray-200 p-2 dark:border-gray-700">
          <label className="mb-1 block text-xs font-medium text-gray-500 dark:text-gray-400">
            Ghi chú trang
          </label>
          <textarea
            aria-label="Page note"
            value={pageNote ?? ''}
            disabled={pageNoteDisabled}
            onChange={(e) => onPageNoteChange(e.target.value)}
            rows={2}
            placeholder={pageNoteDisabled ? 'Hãy highlight để mở khoá' : 'Ghi chú cho cả trang…'}
            className="w-full resize-y rounded border border-gray-300 bg-transparent p-1.5 text-sm outline-none focus:border-blue-500 disabled:opacity-50 dark:border-gray-600"
          />
          <button
            type="button"
            onClick={onSavePageNote}
            disabled={pageNoteDisabled}
            className="mt-1 rounded bg-blue-600 px-2 py-0.5 text-xs text-white hover:bg-blue-700 disabled:opacity-50"
          >
            Lưu ghi chú trang
          </button>
        </div>
      )}

      <div className="flex flex-wrap gap-1 border-b border-gray-200 p-2 dark:border-gray-700">
        <button
          type="button"
          onClick={() => onFilter(null)}
          className={`rounded-full px-2 py-0.5 text-xs ${
            activeFilter === null
              ? 'bg-blue-600 text-white'
              : 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-200'
          }`}
        >
          Tất cả
        </button>
        {QUICK_TAGS.map((tag) => (
          <button
            key={tag.id}
            type="button"
            aria-label={tag.label}
            onClick={() => onFilter(tag.id)}
            className={`rounded-full px-2 py-0.5 text-xs ${
              activeFilter === tag.id
                ? 'bg-blue-600 text-white'
                : 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-200'
            }`}
          >
            <span aria-hidden>{tag.emoji}</span>
          </button>
        ))}
      </div>

      <ul className="flex-1 overflow-y-auto">
        {visible.length === 0 && (
          <li className="p-4 text-center text-xs text-gray-400">Chưa có ghi chú nào</li>
        )}
        {visible.map((a) => (
          <li key={a.id}>
            <button
              type="button"
              data-testid="sidebar-row"
              onClick={() => onJump(a)}
              className="flex w-full items-start gap-2 border-b border-gray-100 px-3 py-2 text-left hover:bg-gray-50 dark:border-gray-800 dark:hover:bg-gray-800"
            >
              <span aria-hidden className="text-base leading-none">
                {a.sticker ?? '🔖'}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">
                  {a.quote_text || '(không có trích dẫn)'}
                </span>
                {a.note && (
                  <span className="mt-0.5 block truncate text-xs text-gray-500 dark:text-gray-400">
                    {a.note}
                  </span>
                )}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </aside>
  );
}
