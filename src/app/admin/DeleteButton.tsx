"use client";

import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { smallButton } from "@/components/ui/kit";
import { createClient } from "@/lib/supabase/client";

/** 관리자 목록의 삭제 버튼 */
export function DeleteButton({ table, id, confirmText, blockedText, label, className = smallButton.danger, children = "삭제" }: {
  table: "routes" | "outdoor_routes" | "notices" | "events" | "rank_seasons";
  id: string;
  confirmText: string;
  /** 연결된 기록이 있어 지울 수 없을 때(23503) 보여줄 문구 */
  blockedText?: string;
  /** 화면 읽기 프로그램용 이름 */
  label?: string;
  className?: string;
  children?: ReactNode;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function run() {
    if (!window.confirm(confirmText)) return;
    setBusy(true);
    const { error } = await createClient().from(table).delete().eq("id", id);
    setBusy(false);
    if (error) return window.alert(error.code === "23503" && blockedText ? blockedText : error.message);
    router.refresh();
  }

  return <button type="button" onClick={run} disabled={busy} aria-label={label} className={className}>{children}</button>;
}
