import { useEffect, useState } from 'react';
import {
  THEMES,
  getTheme,
  setTheme,
  applyTheme,
  onThemeChange,
  type ThemeId,
} from '@/lib/theme';
import { QUICK_TAGS } from '@/lib/config';

const SHORTCUTS: { keys: string; label: string }[] = [
  { keys: 'Ctrl + Enter', label: 'Lưu ghi chú' },
  { keys: '1 – 9, 0', label: 'Quick-tag khi đang chọn văn bản' },
  { keys: 'Nút Kyoli', label: 'Mở / đóng sidebar' },
];

export default function App() {
  const [theme, setThemeState] = useState<ThemeId>('light');

  useEffect(() => {
    void getTheme().then((t) => {
      setThemeState(t);
      applyTheme(document.documentElement, t);
    });
    return onThemeChange((t) => {
      setThemeState(t);
      applyTheme(document.documentElement, t);
    });
  }, []);

  async function pick(t: ThemeId) {
    setThemeState(t);
    applyTheme(document.documentElement, t);
    await setTheme(t);
  }

  return (
    <div className="min-h-screen bg-white p-6 text-sm text-gray-800 dark:bg-gray-900 dark:text-gray-100">
      <div className="mx-auto max-w-lg">
        <h1 className="text-lg font-semibold">Kyoli — Cài đặt</h1>

        <section className="mt-6">
          <h2 className="mb-2 font-medium">Giao diện</h2>
          <div className="flex flex-wrap gap-2">
            {THEMES.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => void pick(t.id)}
                className={`rounded border px-3 py-1.5 ${
                  theme === t.id
                    ? 'border-blue-600 bg-blue-600 text-white'
                    : 'border-gray-300 hover:bg-gray-100 dark:border-gray-600 dark:hover:bg-gray-800'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </section>

        <section className="mt-6">
          <h2 className="mb-2 font-medium">Phím tắt</h2>
          <ul className="divide-y divide-gray-200 rounded border border-gray-200 dark:divide-gray-700 dark:border-gray-700">
            {SHORTCUTS.map((s) => (
              <li key={s.label} className="flex items-center justify-between px-3 py-2">
                <span>{s.label}</span>
                <kbd className="rounded bg-gray-100 px-2 py-0.5 font-mono text-xs dark:bg-gray-800">
                  {s.keys}
                </kbd>
              </li>
            ))}
          </ul>
        </section>

        <section className="mt-6">
          <h2 className="mb-2 font-medium">Quick-tag</h2>
          <ul className="grid grid-cols-2 gap-1">
            {QUICK_TAGS.map((tag) => (
              <li key={tag.id} className="flex items-center gap-2 px-1 py-0.5">
                <kbd className="w-5 text-center font-mono text-xs text-gray-400">{tag.key}</kbd>
                <span aria-hidden>{tag.emoji}</span>
                <span className="truncate">{tag.label}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
