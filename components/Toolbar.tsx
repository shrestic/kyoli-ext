import { useState } from 'react';
import { PALETTE, type QuickTag } from '@/lib/config';
import { QuickTagMenu } from './QuickTagMenu';

interface ToolbarProps {
  onColor: (color: string) => void;
  onComment: () => void;
  onQuickTag: (tag: QuickTag) => void;
  onCopy: () => void;
  onRedline?: () => void; // optional: strike-through annotation
  onDelete?: () => void; // optional (only for existing highlights)
  onClose: () => void;
}

const iconBtn =
  'flex h-7 w-7 items-center justify-center rounded text-base leading-none hover:bg-gray-100 dark:hover:bg-gray-700';

export function Toolbar({ onColor, onComment, onQuickTag, onCopy, onRedline, onDelete, onClose }: ToolbarProps) {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div className="relative inline-flex items-center gap-1 rounded-lg bg-white p-1 text-gray-800 shadow-lg ring-1 ring-black/10 dark:bg-gray-800 dark:text-gray-100 dark:ring-white/10">
      <div className="flex items-center gap-1">
        {PALETTE.map((color) => (
          <button
            key={color}
            type="button"
            data-testid="color-swatch"
            aria-label={`Highlight ${color}`}
            onClick={() => onColor(color)}
            style={{ backgroundColor: color }}
            className="h-5 w-5 rounded-full ring-1 ring-black/10 transition-transform hover:scale-110 dark:ring-white/20"
          />
        ))}
      </div>

      <span className="mx-0.5 h-5 w-px bg-gray-200 dark:bg-gray-600" />

      <button type="button" aria-label="Comment" onClick={onComment} className={iconBtn}>
        💬
      </button>

      <button
        type="button"
        aria-label="Quick tag"
        aria-expanded={menuOpen}
        onClick={() => setMenuOpen((v) => !v)}
        className={iconBtn}
      >
        ⚡
      </button>

      <button type="button" aria-label="Copy" onClick={onCopy} className={iconBtn}>
        📋
      </button>

      {onRedline && (
        <button type="button" aria-label="Redline" onClick={onRedline} className={iconBtn}>
          ✏️
        </button>
      )}

      {onDelete && (
        <button type="button" aria-label="Delete" onClick={onDelete} className={iconBtn}>
          🗑
        </button>
      )}

      <button type="button" aria-label="Close" onClick={onClose} className={iconBtn}>
        ✕
      </button>

      {menuOpen && (
        <div className="absolute left-0 top-full z-10 mt-1">
          <QuickTagMenu
            onPick={(tag) => {
              setMenuOpen(false);
              onQuickTag(tag);
            }}
          />
        </div>
      )}
    </div>
  );
}
