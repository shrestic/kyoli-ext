import { useCallback, useEffect, useRef, useState } from 'react';
import { computePosition, flip, shift, offset, type VirtualElement } from '@floating-ui/dom';
import { Toolbar } from '@/components/Toolbar';
import { CommentBox } from '@/components/CommentBox';
import { Sidebar } from '@/components/Sidebar';
import { createApi, type Api } from '@/lib/api';
import { sessionStore } from '@/lib/session';
import type { Annotation, Selector, Attachment } from '@/lib/schemas';
import { describeRange, anchorWithRetry, anchorSelector } from '@/lib/anchor';
import { renderHighlight, clearAllHighlights, type HighlightKind } from '@/lib/highlight';
import { DEFAULT_COLOR, QUICK_TAGS, type QuickTag } from '@/lib/config';

function faviconUrl(): string | undefined {
  const link = document.querySelector<HTMLLinkElement>(
    "link[rel~='icon'], link[rel='shortcut icon']",
  );
  return link?.href || undefined;
}

function currentSelectionRange(): Range | null {
  const sel = window.getSelection();
  if (!sel || sel.isCollapsed || sel.rangeCount === 0) return null;
  const range = sel.getRangeAt(0);
  if (!range.toString().trim()) return null;
  return range;
}

interface CreateArgs {
  range: Range;
  kind: HighlightKind;
  color: string;
  sticker?: string;
  quick_tag?: string;
  note?: string;
}

export function ContentApp() {
  const apiRef = useRef<Api | null>(null);
  const [authed, setAuthed] = useState(false);

  // Page annotations, keyed by id.
  const mapRef = useRef<Map<number, Annotation>>(new Map());
  const [annotations, setAnnotations] = useState<Annotation[]>([]);

  // Toolbar / selection state.
  const [toolbarPos, setToolbarPos] = useState<{ x: number; y: number } | null>(null);
  const savedRangeRef = useRef<Range | null>(null);

  // Comment box state: which annotation id it edits, plus position.
  const [commentFor, setCommentFor] = useState<number | null>(null);

  // Sidebar.
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [filter, setFilter] = useState<string | null>(null);

  // Pinpoint "arm next click" mode.
  const [pinpointArmed, setPinpointArmed] = useState(false);

  // Page note.
  const [pageNote, setPageNote] = useState('');

  const syncMap = useCallback(() => {
    setAnnotations([...mapRef.current.values()]);
  }, []);

  // ---- load / re-anchor ------------------------------------------------
  const loadForUrl = useCallback(async () => {
    clearAllHighlights();
    mapRef.current.clear();
    syncMap();
    const api = apiRef.current;
    if (!api) return;
    let anns: Annotation[] = [];
    try {
      anns = await api.listAnnotations(location.href);
    } catch {
      return;
    }
    for (const a of anns) {
      mapRef.current.set(a.id, a);
      try {
        const range = await anchorWithRetry(a.selector as Selector, document.body);
        if (range) {
          renderHighlight(range, { id: a.id, kind: a.kind, color: a.color });
        } else {
          // best-effort orphan marking
          api.updateAnnotation(a.id, { status: 'orphaned' }).catch(() => {});
        }
      } catch {
        /* ignore single-annotation failures */
      }
    }
    syncMap();
  }, [syncMap]);

  // ---- init session + api ----------------------------------------------
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        await sessionStore.getState().init();
      } catch {
        /* ignore */
      }
      const token = sessionStore.getState().token;
      apiRef.current = createApi({ token });
      if (cancelled) return;
      setAuthed(!!token);
      await loadForUrl();
    })();
    return () => {
      cancelled = true;
    };
  }, [loadForUrl]);

  // ---- bounded MutationObserver to retry un-rendered annotations --------
  useEffect(() => {
    const deadline = Date.now() + 10_000;
    let stopped = false;
    const observer = new MutationObserver(() => {
      if (Date.now() > deadline) {
        observer.disconnect();
        stopped = true;
        return;
      }
      for (const a of mapRef.current.values()) {
        if (a.status === 'orphaned') continue;
        if (document.querySelector(`[data-kyoli-id="${a.id}"]`)) continue;
        anchorSelector(a.selector as Selector, document.body)
          .then((range) => {
            if (range && !document.querySelector(`[data-kyoli-id="${a.id}"]`)) {
              renderHighlight(range, { id: a.id, kind: a.kind, color: a.color });
            }
          })
          .catch(() => {});
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });
    const timer = setTimeout(() => {
      if (!stopped) observer.disconnect();
    }, 10_000);
    return () => {
      observer.disconnect();
      clearTimeout(timer);
    };
  }, []);

  // ---- SPA route changes -----------------------------------------------
  useEffect(() => {
    let last = location.href;
    const onChange = () => {
      if (location.href === last) return;
      last = location.href;
      setToolbarPos(null);
      setCommentFor(null);
      void loadForUrl();
    };
    const origPush = history.pushState;
    const origReplace = history.replaceState;
    history.pushState = function (this: History, ...args: Parameters<History['pushState']>) {
      const r = origPush.apply(this, args);
      onChange();
      return r;
    };
    history.replaceState = function (this: History, ...args: Parameters<History['replaceState']>) {
      const r = origReplace.apply(this, args);
      onChange();
      return r;
    };
    window.addEventListener('popstate', onChange);
    return () => {
      history.pushState = origPush;
      history.replaceState = origReplace;
      window.removeEventListener('popstate', onChange);
    };
  }, [loadForUrl]);

  // ---- selection -> toolbar --------------------------------------------
  const positionToolbar = useCallback((rect: DOMRect) => {
    const virtual: VirtualElement = { getBoundingClientRect: () => rect };
    // a tiny 0x0 floating reference; we compute relative to viewport.
    const floating = document.createElement('div');
    floating.style.width = '220px';
    floating.style.height = '40px';
    computePosition(virtual, floating, {
      placement: 'top',
      middleware: [offset(8), flip(), shift({ padding: 8 })],
    })
      .then(({ x, y }) => setToolbarPos({ x, y }))
      .catch(() => setToolbarPos({ x: rect.left, y: Math.max(rect.top - 48, 8) }));
  }, []);

  useEffect(() => {
    const onMouseUp = () => {
      if (commentFor !== null) return;
      const range = currentSelectionRange();
      if (!range) {
        setToolbarPos(null);
        return;
      }
      savedRangeRef.current = range.cloneRange();
      positionToolbar(range.getBoundingClientRect());
    };
    document.addEventListener('mouseup', onMouseUp);
    return () => document.removeEventListener('mouseup', onMouseUp);
  }, [positionToolbar, commentFor]);

  // ---- shared create routine -------------------------------------------
  const createAnnotation = useCallback(
    async ({ range, kind, color, sticker, quick_tag, note }: CreateArgs): Promise<Annotation | null> => {
      const api = apiRef.current;
      if (!api || !authed) return null;
      let selector: Selector;
      try {
        selector = await describeRange(range, document.body);
      } catch {
        return null;
      }
      try {
        const ann = await api.createAnnotation({
          url: location.href,
          title: document.title,
          favicon_url: faviconUrl(),
          selector,
          kind,
          color,
          sticker,
          quick_tag,
          note,
        });
        mapRef.current.set(ann.id, ann);
        try {
          // Prefer re-anchoring from the stored selector for stable boundaries.
          const liveRange = (await anchorSelector(ann.selector as Selector, document.body)) ?? range;
          renderHighlight(liveRange, { id: ann.id, kind, color });
        } catch {
          renderHighlight(range, { id: ann.id, kind, color });
        }
        syncMap();
        return ann;
      } catch {
        return null;
      }
    },
    [authed, syncMap],
  );

  const dismissToolbar = useCallback(() => {
    setToolbarPos(null);
    window.getSelection()?.removeAllRanges();
  }, []);

  // ---- toolbar callbacks -----------------------------------------------
  const handleColor = useCallback(
    (color: string) => {
      const range = savedRangeRef.current;
      if (range) void createAnnotation({ range, kind: 'highlight', color });
      dismissToolbar();
    },
    [createAnnotation, dismissToolbar],
  );

  const handleQuickTag = useCallback(
    (tag: QuickTag) => {
      const range = savedRangeRef.current;
      if (range)
        void createAnnotation({
          range,
          kind: 'highlight',
          color: tag.color,
          sticker: tag.emoji,
          quick_tag: tag.id,
        });
      dismissToolbar();
    },
    [createAnnotation, dismissToolbar],
  );

  const handleRedline = useCallback(() => {
    const range = savedRangeRef.current;
    if (range) void createAnnotation({ range, kind: 'redline', color: DEFAULT_COLOR });
    dismissToolbar();
  }, [createAnnotation, dismissToolbar]);

  const handleComment = useCallback(() => {
    const range = savedRangeRef.current;
    if (!range) return;
    // Create the annotation immediately (empty note) so the CommentBox can
    // upload attachments to its id; onSave then patches the note.
    void (async () => {
      const ann = await createAnnotation({ range, kind: 'highlight', color: DEFAULT_COLOR });
      if (ann) {
        setToolbarPos(null);
        setCommentFor(ann.id);
      } else {
        dismissToolbar();
      }
    })();
  }, [createAnnotation, dismissToolbar]);

  const handleCopy = useCallback(() => {
    const text = savedRangeRef.current?.toString() ?? window.getSelection()?.toString() ?? '';
    if (text) navigator.clipboard?.writeText(text).catch(() => {});
    dismissToolbar();
  }, [dismissToolbar]);

  // ---- quick-tag number hotkeys while a selection is active ------------
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (toolbarPos === null || commentFor !== null) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const tag = QUICK_TAGS.find((t) => t.key === e.key);
      if (tag && savedRangeRef.current) {
        e.preventDefault();
        handleQuickTag(tag);
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [toolbarPos, commentFor, handleQuickTag]);

  // ---- comment save -----------------------------------------------------
  const handleCommentSave = useCallback(
    (data: { note: string; attachments: Attachment[] }) => {
      const id = commentFor;
      setCommentFor(null);
      const api = apiRef.current;
      if (id == null || !api) return;
      api
        .updateAnnotation(id, { note: data.note })
        .then((ann) => {
          mapRef.current.set(id, ann);
          syncMap();
        })
        .catch(() => {});
    },
    [commentFor, syncMap],
  );

  // ---- pinpoint: arm next click ----------------------------------------
  useEffect(() => {
    if (!pinpointArmed) return;
    const onClick = (e: MouseEvent) => {
      // ignore clicks inside our own shadow UI
      const range = document.caretRangeFromPoint?.(e.clientX, e.clientY);
      setPinpointArmed(false);
      if (!range) return;
      range.collapse(true);
      void createAnnotation({ range, kind: 'pinpoint', color: DEFAULT_COLOR });
    };
    document.addEventListener('click', onClick, { once: true, capture: true });
    return () => document.removeEventListener('click', onClick, true);
  }, [pinpointArmed, createAnnotation]);

  // ---- sidebar jump -----------------------------------------------------
  const handleJump = useCallback((a: Annotation) => {
    const el = document.querySelector(`[data-kyoli-id="${a.id}"]`);
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    const prev = (el as HTMLElement).style.outline;
    (el as HTMLElement).style.outline = '2px solid #2563eb';
    setTimeout(() => {
      (el as HTMLElement).style.outline = prev;
    }, 1200);
  }, []);

  // ---- page note --------------------------------------------------------
  const bookmarkId = annotations[0]?.bookmark_id;
  const pageNoteDisabled = bookmarkId == null;

  const savePageNote = useCallback(() => {
    const api = apiRef.current;
    if (!api || bookmarkId == null) return;
    api.updatePageNote(bookmarkId, pageNote).catch(() => {});
  }, [bookmarkId, pageNote]);

  // ---- render -----------------------------------------------------------
  return (
    <>
      {/* Floating toggle + pinpoint controls */}
      <div className="fixed bottom-4 right-4 z-[2147483645] flex flex-col gap-2">
        <button
          type="button"
          aria-label="Toggle Kyoli sidebar"
          onClick={() => setSidebarOpen((v) => !v)}
          className="rounded-full bg-blue-600 px-3 py-2 text-sm font-medium text-white shadow-lg hover:bg-blue-700"
        >
          Kyoli
        </button>
        <button
          type="button"
          aria-label="Pinpoint"
          onClick={() => setPinpointArmed((v) => !v)}
          className={`rounded-full px-3 py-2 text-sm shadow-lg ${
            pinpointArmed ? 'bg-amber-500 text-white' : 'bg-white text-gray-700 dark:bg-gray-800 dark:text-gray-100'
          }`}
        >
          📍
        </button>
      </div>

      {!authed && sidebarOpen && (
        <div className="fixed bottom-20 right-4 z-[2147483645] rounded bg-gray-900 px-3 py-2 text-xs text-white shadow">
          Đăng nhập qua popup Kyoli
        </div>
      )}

      {toolbarPos && authed && (
        <div
          style={{ position: 'fixed', left: toolbarPos.x, top: toolbarPos.y, zIndex: 2147483646 }}
        >
          <Toolbar
            onColor={handleColor}
            onComment={handleComment}
            onQuickTag={handleQuickTag}
            onCopy={handleCopy}
            onRedline={handleRedline}
            onClose={dismissToolbar}
          />
        </div>
      )}

      {toolbarPos && !authed && (
        <div
          style={{ position: 'fixed', left: toolbarPos.x, top: toolbarPos.y, zIndex: 2147483646 }}
          className="rounded bg-gray-900 px-3 py-2 text-xs text-white shadow"
        >
          Đăng nhập qua popup Kyoli
        </div>
      )}

      {commentFor !== null && apiRef.current && (
        <div
          style={{
            position: 'fixed',
            left: toolbarPos?.x ?? 16,
            top: (toolbarPos?.y ?? 16) + 8,
            zIndex: 2147483646,
            width: 280,
          }}
        >
          <CommentBox
            uploadFile={(file) => apiRef.current!.uploadAttachment(commentFor, file)}
            onSave={handleCommentSave}
            onCancel={() => setCommentFor(null)}
          />
        </div>
      )}

      {sidebarOpen && (
        <Sidebar
          annotations={annotations}
          activeFilter={filter}
          onFilter={setFilter}
          onJump={handleJump}
          onClose={() => setSidebarOpen(false)}
          pageNote={pageNote}
          onPageNoteChange={setPageNote}
          onSavePageNote={savePageNote}
          pageNoteDisabled={pageNoteDisabled}
        />
      )}
    </>
  );
}
