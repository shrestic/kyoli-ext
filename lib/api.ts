import { z } from 'zod';
import { API_BASE, CLIENT_ID } from './config';
import { canonicalizeUrl } from './url';
import { AnnotationSchema, AttachmentSchema, type Annotation, type Attachment, type CreateAnnotationInput } from './schemas';

interface ApiOpts { token: string | null; fetchImpl?: typeof fetch; base?: string }

export function createApi({ token, fetchImpl = fetch, base = API_BASE }: ApiOpts) {
  async function request<T>(path: string, init: RequestInit, schema?: z.ZodType<T, z.ZodTypeDef, unknown>): Promise<T> {
    const headers: Record<string, string> = { 'X-Client-ID': CLIENT_ID, ...((init.headers as Record<string, string>) ?? {}) };
    if (token) headers['Authorization'] = `Bearer ${token}`;
    const res = await fetchImpl(`${base}${path}`, { ...init, headers });
    const body = await res.json().catch(() => ({}));
    if (!res.ok || body?.success === false) throw new Error(body?.error_code ?? `HTTP ${res.status}`);
    return schema ? schema.parse(body.data) : (body.data as T);
  }

  return {
    async login(email: string, password: string): Promise<string> {
      const res = await fetchImpl(`${base}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Client-ID': CLIENT_ID },
        body: JSON.stringify({ email, password }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok || body?.success === false) throw new Error(body?.error_code ?? `HTTP ${res.status}`);
      return body.data as string;
    },
    listAnnotations(url: string): Promise<Annotation[]> {
      const q = encodeURIComponent(canonicalizeUrl(url));
      return request(`/annotations/?url=${q}`, { method: 'GET' }, z.array(AnnotationSchema));
    },
    createAnnotation(input: CreateAnnotationInput): Promise<Annotation> {
      return request('/annotations/', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input) }, AnnotationSchema);
    },
    updateAnnotation(id: number, patch: Partial<Pick<Annotation, 'color' | 'note' | 'sticker' | 'quick_tag' | 'status'>>): Promise<Annotation> {
      return request(`/annotations/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(patch) }, AnnotationSchema);
    },
    deleteAnnotation(id: number): Promise<void> {
      return request(`/annotations/${id}`, { method: 'DELETE' });
    },
    uploadAttachment(annotationId: number, file: File): Promise<Attachment> {
      const fd = new FormData();
      fd.append('file', file);
      return request(`/annotations/${annotationId}/attachments`, { method: 'POST', body: fd }, AttachmentSchema);
    },
    deleteAttachment(id: number): Promise<void> {
      return request(`/attachments/${id}`, { method: 'DELETE' });
    },
    updatePageNote(bookmarkId: number, pageNote: string): Promise<unknown> {
      return request(`/bookmarks/${bookmarkId}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ page_note: pageNote }) });
    },
  };
}
export type Api = ReturnType<typeof createApi>;
