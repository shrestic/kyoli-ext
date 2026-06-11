import { useCallback, useEffect, useRef, useState } from 'react';
import { Toolbar } from '@/components/Toolbar';
import { CommentBox } from '@/components/CommentBox';
import { HoverCard } from '@/components/HoverCard';
import { Sidebar } from '@/components/Sidebar';
import { createApi, type Api } from '@/lib/api';
import { sessionStore } from '@/lib/session';
import type { Annotation, Selector, Attachment } from '@/lib/schemas';
import { describeRange, anchorWithRetry, anchorSelector } from '@/lib/anchor';
import { canonicalizeUrl } from '@/lib/url';
import { renderHighlight, removeHighlight, clearAllHighlights, type HighlightKind } from '@/lib/highlight';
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
  const [commentPos, setCommentPos] = useState<{ x: number; y: number } | null>(null);

  // Floating comment markers (overlay pins), in viewport coords.
  const [markers, setMarkers] = useState<{ id: number; x: number; y: number }[]>([]);
  const markerRafRef = useRef<number | null>(null);

  // Hover preview card state.
  const [hovered, setHovered] = useState<{ ann: Annotation; x: number; y: number } | null>(null);
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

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

  // ---- floating comment markers ----------------------------------------
  const annHasComment = useCallback(
    (a: Annotation) => !!a.note || a.attachments.length > 0,
    [],
  );

  // Recompute marker positions from the live highlight marks in the page DOM.
  // Markers render `position: fixed`, so we use viewport coords directly.
  const recomputeMarkers = useCallback(() => {
    const list: { id: number; x: number; y: number }[] = [];
    for (const a of mapRef.current.values()) {
      if (!annHasComment(a)) continue;
      const mark = document.querySelector(`[data-kyoli-id="${a.id}"]`) as HTMLElement | null;
      if (!mark) continue;
      const rect = mark.getBoundingClientRect();
      // Skip marks fully off-screen to avoid clutter.
      if (rect.bottom < 0 || rect.top > window.innerHeight) continue;
      const x = Math.min(rect.right + 2, window.innerWidth - 24);
      const y = Math.max(rect.top - 10, 4);
      list.push({ id: a.id, x, y });
    }
    setMarkers(list);
  }, [annHasComment]);

  // rAF-throttled recompute for scroll/resize (those fire a lot).
  const scheduleRecomputeMarkers = useCallback(() => {
    if (markerRafRef.current != null) return;
    markerRafRef.current = requestAnimationFrame(() => {
      markerRafRef.current = null;
      recomputeMarkers();
    });
  }, [recomputeMarkers]);

  // ---- load / re-anchor ------------------------------------------------
  const loadForUrl = useCallback(async () => {
    clearAllHighlights();
    setMarkers([]);
    mapRef.current.clear();
    syncMap();
    const api = apiRef.current;
    if (!api) return;
    let anns: Annotation[] = [];
    try {
      anns = await api.listAnnotations(location.href);
    } catch (e) {
      console.error('[kyoli] listAnnotations failed', e);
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
    recomputeMarkers();
    // Catch late reflow (ads, lazy content) settling after load.
    requestAnimationFrame(recomputeMarkers);
    setTimeout(recomputeMarkers, 300);
    setTimeout(recomputeMarkers, 1000);
  }, [syncMap, recomputeMarkers]);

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
              recomputeMarkers();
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
  }, [recomputeMarkers]);

  // ---- track markers across scroll + resize (rAF-throttled) ------------
  useEffect(() => {
    const onScrollOrResize = () => scheduleRecomputeMarkers();
    window.addEventListener('scroll', onScrollOrResize, { capture: true, passive: true });
    window.addEventListener('resize', onScrollOrResize);
    return () => {
      window.removeEventListener('scroll', onScrollOrResize, true);
      window.removeEventListener('resize', onScrollOrResize);
      if (markerRafRef.current != null) {
        cancelAnimationFrame(markerRafRef.current);
        markerRafRef.current = null;
      }
    };
  }, [scheduleRecomputeMarkers]);

  // ---- SPA route changes -----------------------------------------------
  useEffect(() => {
    // Compare CANONICAL urls: many pages (ads/analytics) call pushState with
    // query/hash noise that maps to the same canonical url — those must NOT
    // wipe and reload the highlights.
    let last = canonicalizeUrl(location.href);
    const onChange = () => {
      const next = canonicalizeUrl(location.href);
      if (next === last) return;
      last = next;
      setToolbarPos(null);
      setCommentFor(null);
      setCommentPos(null);
      setHovered(null);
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
  // Position the toolbar directly from the selection rect (viewport coords,
  // matching the toolbar's `position: fixed`). Placed above the selection,
  // clamped into the viewport, flipped below when there's no room above.
  const positionToolbar = useCallback((rect: DOMRect) => {
    const W = 280;
    const H = 44;
    let x = Math.min(Math.max(8, rect.left), Math.max(8, window.innerWidth - W - 8));
    let y = rect.top - H;
    if (y < 8) y = Math.min(rect.bottom + 8, window.innerHeight - H - 8);
    setToolbarPos({ x, y });
  }, []);

  useEffect(() => {
    const onMouseUp = () => {
      if (commentFor !== null) return;
      // Defer so the browser has finalized the selection after mouseup.
      setTimeout(() => {
        const range = currentSelectionRange();
        if (!range) {
          setToolbarPos(null);
          return;
        }
        savedRangeRef.current = range.cloneRange();
        positionToolbar(range.getBoundingClientRect());
      }, 0);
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
      } catch (e) {
        console.error('[kyoli] describeRange failed', e);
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
        recomputeMarkers();
        return ann;
      } catch (e) {
        console.error('[kyoli] createAnnotation failed', e);
        return null;
      }
    },
    [authed, syncMap, recomputeMarkers],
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
    // Capture the selection position BEFORE creating the annotation so the
    // CommentBox renders just below the selection rather than the corner.
    const rect = range.getBoundingClientRect();
    const W = 280;
    const x = Math.min(Math.max(8, rect.left), Math.max(8, window.innerWidth - W - 8));
    const y = Math.min(rect.bottom + 8, window.innerHeight - 8);
    setCommentPos({ x, y });
    // Create the annotation immediately (empty note) so the CommentBox can
    // upload attachments to its id; onSave then patches the note.
    void (async () => {
      const ann = await createAnnotation({ range, kind: 'highlight', color: DEFAULT_COLOR });
      if (ann) {
        setToolbarPos(null);
        setCommentFor(ann.id);
      } else {
        setCommentPos(null);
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
      setCommentPos(null);
      const api = apiRef.current;
      if (id == null || !api) return;
      api
        .updateAnnotation(id, { note: data.note })
        .then((ann) => {
          mapRef.current.set(id, ann);
          syncMap();
          recomputeMarkers();
        })
        .catch((e) => {
          console.error('[kyoli] updateAnnotation failed', e);
          // Stale id (e.g. annotation deleted server-side): drop it locally so
          // the page doesn't keep a dangling highlight/marker.
          if (e instanceof Error && e.message === 'ANNOTATION_NOT_FOUND') {
            removeHighlight(id);
            mapRef.current.delete(id);
            syncMap();
            recomputeMarkers();
          }
        });
    },
    [commentFor, syncMap, recomputeMarkers],
  );

  const closeComment = useCallback(() => {
    setCommentFor(null);
    setCommentPos(null);
  }, []);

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

  // ---- hover preview card ----------------------------------------------
  const cancelHide = useCallback(() => {
    if (hideTimerRef.current) {
      clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
  }, []);

  const scheduleHide = useCallback(() => {
    cancelHide();
    hideTimerRef.current = setTimeout(() => setHovered(null), 250);
  }, [cancelHide]);

  // Alias used by the floating markers (same hide-timer logic).
  const scheduleHideHover = scheduleHide;

  // Surface the hover card for a given annotation at viewport coords.
  const showHoverForAnnotation = useCallback(
    (ann: Annotation, x: number, y: number) => {
      cancelHide();
      const CARD_W = 288;
      const cx = Math.min(Math.max(8, x), Math.max(8, window.innerWidth - CARD_W - 8));
      const cy = Math.min(y, window.innerHeight - 8);
      setHovered({ ann, x: cx, y: cy });
    },
    [cancelHide],
  );

  useEffect(() => {
    const CARD_W = 288;
    const onMouseOver = (e: Event) => {
      const target = e.target as Element | null;
      const el = target?.closest?.('[data-kyoli-id]');
      if (!el) return;
      const id = Number(el.getAttribute('data-kyoli-id'));
      const ann = mapRef.current.get(id);
      if (!ann) return;
      const rect = el.getBoundingClientRect();
      const x = Math.min(Math.max(8, rect.left), Math.max(8, window.innerWidth - CARD_W - 8));
      const y = Math.min(rect.bottom + 8, window.innerHeight - 8);
      cancelHide();
      setHovered({ ann, x, y });
    };
    const onMouseOut = (e: Event) => {
      const target = e.target as Element | null;
      if (!target?.closest?.('[data-kyoli-id]')) return;
      scheduleHide();
    };
    document.addEventListener('mouseover', onMouseOver, true);
    document.addEventListener('mouseout', onMouseOut, true);
    return () => {
      document.removeEventListener('mouseover', onMouseOver, true);
      document.removeEventListener('mouseout', onMouseOut, true);
    };
  }, [cancelHide, scheduleHide]);

  const handleHoverEdit = useCallback(() => {
    if (!hovered) return;
    const ann = hovered.ann;
    setCommentFor(ann.id);
    setCommentPos({ x: hovered.x, y: hovered.y });
    setHovered(null);
  }, [hovered]);

  const handleHoverDelete = useCallback(async () => {
    if (!hovered) return;
    const id = hovered.ann.id;
    const api = apiRef.current;
    try {
      if (api) await api.deleteAnnotation(id);
    } catch (e) {
      console.error('[kyoli] deleteAnnotation failed', e);
    }
    removeHighlight(id);
    mapRef.current.delete(id);
    syncMap();
    recomputeMarkers();
    setHovered(null);
  }, [hovered, syncMap, recomputeMarkers]);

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
            left: commentPos?.x ?? 16,
            top: commentPos?.y ?? 24,
            zIndex: 2147483646,
            width: 280,
          }}
        >
          <CommentBox
            initialNote={mapRef.current.get(commentFor)?.note ?? ''}
            uploadFile={(file) => apiRef.current!.uploadAttachment(commentFor, file)}
            onSave={handleCommentSave}
            onCancel={closeComment}
          />
        </div>
      )}

      {markers.map((m) => {
        const ann = mapRef.current.get(m.id);
        if (!ann) return null;
        return (
          <button
            key={m.id}
            type="button"
            aria-label="Xem ghi chú"
            style={{ position: 'fixed', left: m.x, top: m.y, zIndex: 2147483644 }}
            className="flex h-5 items-center gap-0.5 rounded-full border border-black/10 bg-white px-1.5 text-xs shadow-md hover:bg-gray-50 dark:bg-gray-800 dark:hover:bg-gray-700"
            onMouseEnter={() => showHoverForAnnotation(ann, m.x, m.y + 18)}
            onMouseLeave={scheduleHideHover}
            onClick={() => showHoverForAnnotation(ann, m.x, m.y + 18)}
          >
            <span>{ann.sticker || '💬'}</span>
            {ann.attachments.length > 0 && <span>🖼️</span>}
          </button>
        );
      })}

      {hovered && (
        <div
          style={{ position: 'fixed', left: hovered.x, top: hovered.y, zIndex: 2147483646 }}
        >
          <HoverCard
            annotation={hovered.ann}
            onEdit={handleHoverEdit}
            onDelete={handleHoverDelete}
            onMouseEnter={cancelHide}
            onMouseLeave={scheduleHide}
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
