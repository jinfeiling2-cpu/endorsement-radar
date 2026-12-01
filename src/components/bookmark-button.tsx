"use client";

import { useEffect, useState } from "react";
import { BOOKMARKS_KEY, toggleId } from "@/lib/storage";

function readIds() {
  try {
    const raw = localStorage.getItem(BOOKMARKS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((item) => typeof item === "string") : [];
  } catch {
    return [];
  }
}

export function BookmarkButton({ eventId }: { eventId: string }) {
  const [saved, setSaved] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setSaved(readIds().includes(eventId));
    setReady(true);
  }, [eventId]);

  return (
    <button
      className="primary"
      type="button"
      onClick={() => {
        const next = toggleId(readIds(), eventId);
        localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(next));
        setSaved(next.includes(eventId));
      }}
    >
      {ready && saved ? "已收藏" : "收藏活动"}
    </button>
  );
}
