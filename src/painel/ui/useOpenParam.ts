"use client";

import { useSearchParams } from "next/navigation";
import { useCallback, useState } from "react";

/**
 * A record opened over a screen lives in the address (?tarefa=12), so the back button closes it and it
 * can be linked to. Native history calls: Next keeps useSearchParams in step without reloading the page.
 */
export function useOpenParam(param: string) {
  const params = useSearchParams();
  const openId = Number(params.get(param)) || null;
  const open = useCallback(
    (id: number) => {
      const url = new URL(window.location.href);
      url.searchParams.set(param, String(id));
      window.history.pushState(null, "", url);
    },
    [param],
  );
  const close = useCallback(() => {
    const url = new URL(window.location.href);
    url.searchParams.delete(param);
    window.history.pushState(null, "", url);
  }, [param]);
  return { openId, open, close };
}

/** Changes the address's query in place (filters), without a new history entry. */
export function replaceParams(changes: Record<string, string | null>) {
  const url = new URL(window.location.href);
  for (const [key, value] of Object.entries(changes)) {
    if (value === null) url.searchParams.delete(key);
    else url.searchParams.set(key, value);
  }
  window.history.replaceState(window.history.state, "", url);
}

type Draft<P> = { key: number; patch: P; id: number | null };

/**
 * A record opened over a screen, existing or new. A new one is only a draft until something is typed or
 * picked: it's created then (so closing an untouched one leaves nothing behind), and from that moment it
 * lives in the address like any other.
 */
export function usePeek<P>(param: string, initialDraft: P | null = null) {
  const { openId, open, close } = useOpenParam(param);
  const [draft, setDraft] = useState<Draft<P> | null>(() => (initialDraft ? { key: 0, patch: initialDraft, id: null } : null));
  // The back button took the address away from a draft that was already created: it closes.
  const [lastOpen, setLastOpen] = useState(openId);
  if (openId !== lastOpen) {
    setLastOpen(openId);
    if (draft && draft.id !== null && openId !== draft.id) setDraft(null);
  }

  return {
    openId: draft ? null : openId,
    draft,
    open: useCallback(
      (id: number) => {
        setDraft(null);
        open(id);
      },
      [open],
    ),
    startDraft: useCallback((patch: P) => setDraft({ key: Date.now(), patch, id: null }), []),
    // The draft became a record: it goes into the address, the peek stays as it is.
    created: useCallback(
      (id: number) => {
        setDraft((current) => (current ? { ...current, id } : current));
        open(id);
      },
      [open],
    ),
    close: useCallback(() => {
      setDraft(null);
      if (new URL(window.location.href).searchParams.has(param)) close();
    }, [close, param]),
  };
}
