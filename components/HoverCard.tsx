import { API_ORIGIN, QUICK_TAGS } from '@/lib/config';
import type { Annotation } from '@/lib/schemas';

interface Props {
  annotation: Annotation;
  onEdit: () => void;
  onDelete: () => void;
  onMouseEnter: () => void;
  onMouseLeave: () => void;
}

export function HoverCard({ annotation, onEdit, onDelete, onMouseEnter, onMouseLeave }: Props) {
  const tag = QUICK_TAGS.find((t) => t.id === annotation.quick_tag);
  const hasContent = !!annotation.note || annotation.attachments.length > 0;
  return (
    <div
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      className="w-72 rounded-lg bg-white p-3 text-sm text-gray-800 shadow-xl ring-1 ring-black/10 dark:bg-gray-800 dark:text-gray-100"
    >
      <div className="flex items-center gap-2">
        {annotation.sticker && <span className="text-base">{annotation.sticker}</span>}
        {tag && <span className="text-xs text-gray-500 dark:text-gray-400">{tag.label}</span>}
      </div>
      {annotation.note ? (
        <p className="mt-1 whitespace-pre-wrap">{annotation.note}</p>
      ) : (
        <p className="mt-1 italic text-gray-400">Chưa có ghi chú</p>
      )}
      {annotation.attachments.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1">
          {annotation.attachments.map((a) => (
            <img
              key={a.id}
              src={`${API_ORIGIN}${a.url}`}
              alt="attachment"
              className="h-16 w-16 rounded object-cover ring-1 ring-black/10"
            />
          ))}
        </div>
      )}
      <div className="mt-2 flex justify-end gap-2">
        <button type="button" onClick={onEdit} className="rounded px-2 py-0.5 text-xs text-blue-600 hover:bg-blue-50 dark:hover:bg-gray-700">
          Sửa
        </button>
        <button type="button" onClick={onDelete} className="rounded px-2 py-0.5 text-xs text-red-600 hover:bg-red-50 dark:hover:bg-gray-700">
          Xoá
        </button>
      </div>
      {!hasContent && <span className="hidden" />}
    </div>
  );
}
