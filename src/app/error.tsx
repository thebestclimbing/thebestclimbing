"use client";

import Link from "next/link";
import { useEffect } from "react";
import { StatusScreen } from "@/components/StatusScreen";
import { button } from "@/components/ui/kit";

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { console.error("App error:", error); }, [error]);
  return (
    <StatusScreen tone="gray" climber="male" pose="oops" title="잠시 연결이 끊겼어요" text="잠시 후 다시 시도해 주세요">
      <button type="button" onClick={reset} className={button.primary}>다시 시도</button>
      <Link href="/" className={`${button.ghost} mt-1 h-11!`}>홈으로</Link>
    </StatusScreen>
  );
}
