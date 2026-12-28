"use client";

import { useEffect, useState } from "react";
import type { MemberBadge } from "@/lib/gamification/types";

/**
 * 여러 곳에 흩어진 이름들이 각자 요청하지 않도록, 같은 순간에 필요한 회원을 모아 한 번에 조회한다.
 */
const CHANGED = "member-badges-changed";
const cache = new Map<string, Promise<MemberBadge | null>>();
let queue: { id: string; resolve: (b: MemberBadge | null) => void }[] = [];

function flush() {
  const batch = queue;
  queue = [];
  for (let i = 0; i < batch.length; i += 100) {
    const part = batch.slice(i, i + 100);
    fetch(`/api/member-badges?ids=${part.map((q) => q.id).join(",")}`)
      .then((res) => (res.ok ? res.json() : { badges: {} }))
      .catch(() => ({ badges: {} }))
      .then(({ badges }) => part.forEach((q) => q.resolve(badges?.[q.id] ?? null)));
  }
}

function load(id: string): Promise<MemberBadge | null> {
  let badge = cache.get(id);
  if (!badge) {
    badge = new Promise((resolve) => {
      if (queue.length === 0) setTimeout(flush, 0);
      queue.push({ id, resolve });
    });
    cache.set(id, badge);
  }
  return badge;
}

/** 캐릭터나 칭호를 바꾼 뒤 호출하면 화면의 이름들이 새로 조회한다. */
export function refreshMemberBadges() {
  cache.clear();
  window.dispatchEvent(new Event(CHANGED));
}

export function useMemberBadge(id: string | null | undefined): MemberBadge | null {
  const [state, setState] = useState<{ id: string; badge: MemberBadge | null } | null>(null);
  useEffect(() => {
    if (!id) return;
    let alive = true;
    const run = () => load(id).then((badge) => { if (alive) setState({ id, badge }); });
    run();
    window.addEventListener(CHANGED, run);
    return () => {
      alive = false;
      window.removeEventListener(CHANGED, run);
    };
  }, [id]);
  return state && state.id === id ? state.badge : null;
}
