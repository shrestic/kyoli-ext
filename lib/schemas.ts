import { z } from 'zod';

export const AttachmentSchema = z.object({ id: z.number(), url: z.string(), content_type: z.string(), created_at: z.string() });
export const AnnotationSchema = z.object({
  id: z.number(), bookmark_id: z.number(), selector: z.record(z.any()), quote_text: z.string(),
  kind: z.enum(['highlight', 'redline', 'pinpoint']), color: z.string(),
  note: z.string().nullish(), sticker: z.string().nullish(), quick_tag: z.string().nullish(),
  status: z.enum(['anchored', 'orphaned']), created_at: z.string(), updated_at: z.string(),
  attachments: z.array(AttachmentSchema).default([]),
});
export type Annotation = z.infer<typeof AnnotationSchema>;
export type Attachment = z.infer<typeof AttachmentSchema>;

export interface Selector { quote?: { exact: string; prefix?: string; suffix?: string }; position?: { start: number; end: number } }
export interface CreateAnnotationInput {
  url: string; title?: string; favicon_url?: string; selector: Selector;
  kind?: 'highlight' | 'redline' | 'pinpoint'; color?: string; note?: string; sticker?: string; quick_tag?: string;
}
