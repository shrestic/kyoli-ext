import { browser } from 'wxt/browser';
import { STORAGE_KEYS } from './config';

export type ThemeId = 'light' | 'dark' | 'sepia' | 'midnight';

export const THEMES: { id: ThemeId; label: string }[] = [
  { id: 'light', label: 'Sáng' },
  { id: 'dark', label: 'Tối' },
  { id: 'sepia', label: 'Sepia' },
  { id: 'midnight', label: 'Midnight' },
];

const DARK_THEMES: ThemeId[] = ['dark', 'midnight'];
export const DEFAULT_THEME: ThemeId = 'light';

export async function getTheme(): Promise<ThemeId> {
  const r = await browser.storage.local.get(STORAGE_KEYS.theme);
  const t = r[STORAGE_KEYS.theme] as ThemeId | undefined;
  return t ?? DEFAULT_THEME;
}

export async function setTheme(theme: ThemeId): Promise<void> {
  await browser.storage.local.set({ [STORAGE_KEYS.theme]: theme });
}

/** Apply a theme to a host element: sets data-kyoli-theme and toggles the `dark` class. */
export function applyTheme(host: HTMLElement, theme: ThemeId): void {
  host.setAttribute('data-kyoli-theme', theme);
  host.classList.toggle('dark', DARK_THEMES.includes(theme));
}

/** Subscribe to live theme changes from storage. Returns an unsubscribe fn. */
export function onThemeChange(cb: (theme: ThemeId) => void): () => void {
  function handler(changes: Record<string, { newValue?: unknown }>, area: string) {
    if (area !== 'local') return;
    const c = changes[STORAGE_KEYS.theme];
    if (c) cb((c.newValue as ThemeId) ?? DEFAULT_THEME);
  }
  browser.storage.onChanged.addListener(handler);
  return () => browser.storage.onChanged.removeListener(handler);
}
