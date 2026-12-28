"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

/** 홀드 이벤트는 routeId 없이, 코스 완등 이벤트는 코스마다 참여한다. */
export function JoinButton({ eventId, userId, routeId = null, className, children }: {
  eventId: string;
  userId: string;
  routeId?: string | null;
  className: string;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  async function join() {
    setBusy(true);
    const { error } = await createClient().from("event_participants").insert({ event_id: eventId, user_id: userId, route_id: routeId });
    setBusy(false);
    if (error) window.alert("참여하지 못했어요. 잠시 후 다시 해주세요.");
    else router.refresh();
  }
  return <button type="button" onClick={join} disabled={busy} className={className}>{busy ? "참여 중..." : children}</button>;
}
