import { describe, it, expect } from 'vitest';
import { canonicalizeUrl } from './url';

describe('canonicalizeUrl', () => {
  it('drops the fragment', () => {
    expect(canonicalizeUrl('https://a.com/p?x=1#sec')).toBe('https://a.com/p?x=1');
  });
  it('lowercases scheme + host only, keeps path case', () => {
    expect(canonicalizeUrl('HTTPS://A.COM/Path#x')).toBe('https://a.com/Path');
  });
  it('keeps path + query', () => {
    expect(canonicalizeUrl('https://a.com/blog/post?id=2')).toBe('https://a.com/blog/post?id=2');
  });
  it('strips a lone trailing slash on bare host', () => {
    expect(canonicalizeUrl('https://a.com/')).toBe('https://a.com');
  });
});
