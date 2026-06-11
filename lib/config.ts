export const API_BASE = import.meta.env.WXT_API_BASE ?? 'http://localhost:8000/api/v1';
export const CLIENT_ID = import.meta.env.WXT_CLIENT_ID ?? 'kyoli-extension';
export const API_ORIGIN = new URL(API_BASE).origin;

export interface QuickTag {
  id: string;
  key: string;
  emoji: string;
  label: string;
  color: string;
}

export const QUICK_TAGS: QuickTag[] = [
  { id: 'insight',   key: '1', emoji: '💡', label: 'Insight / Aha',  color: '#FFF176' },
  { id: 'important', key: '2', emoji: '⭐', label: 'Quan trọng',     color: '#FFB74D' },
  { id: 'question',  key: '3', emoji: '❓', label: 'Thắc mắc',       color: '#80CBC4' },
  { id: 'love',      key: '4', emoji: '🔥', label: 'Tâm đắc',        color: '#F48FB1' },
  { id: 'revisit',   key: '5', emoji: '📌', label: 'Xem lại sau',    color: '#CE93D8' },
  { id: 'connect',   key: '6', emoji: '🔗', label: 'Cần kết nối',    color: '#90CAF9' },
  { id: 'agree',     key: '7', emoji: '✅', label: 'Đồng ý',         color: '#A5D6A7' },
  { id: 'disagree',  key: '8', emoji: '❌', label: 'Phản đối',       color: '#EF9A9A' },
  { id: 'verify',    key: '9', emoji: '🧪', label: 'Cần kiểm chứng', color: '#B0BEC5' },
  { id: 'note',      key: '0', emoji: '📝', label: 'Ghi chú',        color: '#E0E0E0' },
];

export const DEFAULT_COLOR = '#FFF176';

/** Highlight color swatches shown in the floating toolbar. */
export const PALETTE: string[] = ['#FFF176', '#FFB74D', '#80CBC4', '#F48FB1', '#CE93D8', '#90CAF9'];

export const STORAGE_KEYS = { token: 'kyoli:token', theme: 'kyoli:theme', shortcuts: 'kyoli:shortcuts' } as const;
