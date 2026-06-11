import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createApi } from './api';

const ok = (data: unknown, status = 200) =>
  Promise.resolve(new Response(JSON.stringify({ success: true, data }), { status, headers: { 'content-type': 'application/json' } }));

describe('api client', () => {
  beforeEach(() => vi.restoreAllMocks());

  it('login posts credentials, returns token, sends client id but NOT bearer', async () => {
    const fetchMock = vi.fn().mockReturnValue(ok('jwt-123'));
    const api = createApi({ token: null, fetchImpl: fetchMock as unknown as typeof fetch });
    const token = await api.login('a@b.com', 'pw');
    expect(token).toBe('jwt-123');
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toContain('/auth/login');
    const h = init.headers as Record<string, string>;
    expect(h['X-Client-ID']).toBeTruthy();
    expect(h['Authorization']).toBeUndefined();
  });

  it('listAnnotations sends bearer + client id and canonicalizes the url (drops fragment)', async () => {
    const payload = [{ id: 1, bookmark_id: 1, selector: {}, quote_text: 'x', kind: 'highlight', color: '#FFF176', status: 'anchored', created_at: '2026-01-01T00:00:00', updated_at: '2026-01-01T00:00:00', attachments: [] }];
    const fetchMock = vi.fn().mockReturnValue(ok(payload));
    const api = createApi({ token: 'jwt-123', fetchImpl: fetchMock as unknown as typeof fetch });
    const res = await api.listAnnotations('https://a.com/p#frag');
    expect(res).toHaveLength(1);
    expect(res[0].kind).toBe('highlight');
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toContain('url=https%3A%2F%2Fa.com%2Fp');
    expect(String(url)).not.toContain('frag');
    expect((init.headers as Record<string, string>)['Authorization']).toBe('Bearer jwt-123');
  });

  it('createAnnotation posts the input and parses the response', async () => {
    const created = { id: 9, bookmark_id: 1, selector: { quote: { exact: 'hi' } }, quote_text: 'hi', kind: 'highlight', color: '#FFF176', status: 'anchored', created_at: '2026-01-01T00:00:00', updated_at: '2026-01-01T00:00:00', attachments: [] };
    const fetchMock = vi.fn().mockReturnValue(ok(created, 201));
    const api = createApi({ token: 'jwt', fetchImpl: fetchMock as unknown as typeof fetch });
    const res = await api.createAnnotation({ url: 'https://a.com/p', selector: { quote: { exact: 'hi' } } });
    expect(res.id).toBe(9);
    const [, init] = fetchMock.mock.calls[0];
    expect(init.method).toBe('POST');
    expect(JSON.parse(init.body as string).url).toBe('https://a.com/p');
  });

  it('throws on non-2xx / success:false', async () => {
    const fetchMock = vi.fn().mockReturnValue(Promise.resolve(new Response(JSON.stringify({ success: false, error_code: 'INVALID' }), { status: 401 })));
    const api = createApi({ token: 'jwt', fetchImpl: fetchMock as unknown as typeof fetch });
    await expect(api.listAnnotations('https://a.com')).rejects.toThrow();
  });

  it('uploadAttachment sends multipart FormData (no JSON content-type forced)', async () => {
    const att = { id: 3, url: '/uploads/1/a.png', content_type: 'image/png', created_at: '2026-01-01T00:00:00' };
    const fetchMock = vi.fn().mockReturnValue(ok(att, 201));
    const api = createApi({ token: 'jwt', fetchImpl: fetchMock as unknown as typeof fetch });
    const file = new File([new Uint8Array([1, 2, 3])], 'a.png', { type: 'image/png' });
    const res = await api.uploadAttachment(9, file);
    expect(res.url).toContain('/uploads/');
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toContain('/annotations/9/attachments');
    expect(init.body).toBeInstanceOf(FormData);
  });
});
