import { useCallback, useEffect, useState } from "react";
import { CONTENT_BASE, fetchJSON } from "../config/api";

const STORAGE_KEY = "myb_whats_new_last_seen";

/**
 * "Unread" is purely a timestamp comparison, not per-item tracking: it's true
 * if the newest `published_at` from the backend is newer than the timestamp
 * stored locally the last time this person saw the modal. Good enough for
 * "there's something new", not meant to track per-item read state.
 */
function latestPublishedAt(items) {
  if (!items || items.length === 0) return null;
  return items.reduce(
    (max, item) => (new Date(item.published_at) > new Date(max) ? item.published_at : max),
    items[0].published_at
  );
}

export function useWhatsNewUnread() {
  const [latest, setLatest] = useState(null);
  const [hasUnread, setHasUnread] = useState(false);

  useEffect(() => {
    let cancelled = false;

    function applyItems(items) {
      if (cancelled) return;
      const newest = latestPublishedAt(items);
      setLatest(newest);
      if (!newest) {
        setHasUnread(false);
        return;
      }
      let lastSeen = null;
      try {
        lastSeen = localStorage.getItem(STORAGE_KEY);
      } catch {
        /* storage blocked: treat as never seen */
      }
      setHasUnread(!lastSeen || new Date(newest) > new Date(lastSeen));
    }

    fetchJSON(`${CONTENT_BASE}/whats-new`)
      .then(applyItems)
      .catch(() => applyItems([]));

    return () => {
      cancelled = true;
    };
  }, []);

  // Marks the newest known item as seen so the pop-up doesn't repeat on reload.
  const markSeen = useCallback(() => {
    try {
      if (latest) localStorage.setItem(STORAGE_KEY, latest);
    } catch {
      /* ignore */
    }
    setHasUnread(false);
  }, [latest]);

  return { hasUnread, markSeen };
}
