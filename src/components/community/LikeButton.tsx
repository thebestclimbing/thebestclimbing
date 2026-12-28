"use client";

import { useState } from "react";

export function LikeButton({ postId, count, liked }: { postId: string; count: number; liked: boolean }) {
  const [state, setState] = useState({ count, liked });
  const [busy, setBusy] = useState(false);

  async function toggle() {
    if (busy) return;
    setBusy(true);
    const before = state;
    setState({ liked: !before.liked, count: before.count + (before.liked ? -1 : 1) });
    const res = await fetch("/api/feed/likes", {
      method: before.liked ? "DELETE" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ postId }),
    }).catch(() => null);
    if (!res?.ok) setState(before);
    setBusy(false);
  }

  return (
    <button type="button" onClick={toggle} aria-pressed={state.liked} className={`-my-2 py-2 ${state.liked ? "font-semibold text-[var(--primary)]" : "hover:text-[var(--chalk)]"}`}>
      좋아요 {state.count}
    </button>
  );
}
