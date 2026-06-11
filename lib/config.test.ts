import { describe, it, expect } from 'vitest';
import { QUICK_TAGS, API_BASE, CLIENT_ID } from './config';

describe('config', () => {
  it('exposes API base + client id', () => {
    expect(API_BASE).toContain('/api/v1');
    expect(CLIENT_ID).toBeTruthy();
  });
  it('has 10 quick-tag presets keyed 1-9,0 with emoji/label/color/id', () => {
    expect(QUICK_TAGS).toHaveLength(10);
    expect(QUICK_TAGS.map((t) => t.key)).toEqual(['1','2','3','4','5','6','7','8','9','0']);
    for (const t of QUICK_TAGS) {
      expect(t.emoji).toBeTruthy();
      expect(t.label).toBeTruthy();
      expect(t.color).toMatch(/^#/);
      expect(t.id).toBeTruthy();
    }
  });
});
