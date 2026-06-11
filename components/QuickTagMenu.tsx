import { useEffect } from 'react';
import { QUICK_TAGS, type QuickTag } from '@/lib/config';

interface QuickTagMenuProps {
  onPick: (tag: QuickTag) => void;
}

export function QuickTagMenu({ onPick }: QuickTagMenuProps) {
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const tag = QUICK_TAGS.find((t) => t.key === e.key);
      if (tag) {
        e.preventDefault();
        onPick(tag);
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onPick]);

  return (
    <ul className="flex flex-col gap-0.5 rounded-md bg-white p-1 text-sm text-gray-800 shadow-lg dark:bg-gray-800 dark:text-gray-100">
      {QUICK_TAGS.map((tag) => (
        <li key={tag.id}>
          <button
            type="button"
            onClick={() => onPick(tag)}
            className="flex w-full items-center gap-2 rounded px-2 py-1 text-left hover:bg-gray-100 dark:hover:bg-gray-700"
          >
            <kbd className="w-4 shrink-0 text-center font-mono text-xs text-gray-400">{tag.key}</kbd>
            <span aria-hidden className="text-base leading-none">{tag.emoji}</span>
            <span className="flex-1 truncate">{tag.label}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}
