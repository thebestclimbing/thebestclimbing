"use client";

import { useState } from "react";
import { button } from "@/components/ui/kit";
import { ACCOUNT } from "@/lib/reservation";

export function CopyAccountButton() {
  const [label, setLabel] = useState("계좌번호 복사");
  async function copy() {
    const ok = await navigator.clipboard.writeText(`${ACCOUNT.bank} ${ACCOUNT.number}`).then(() => true, () => false);
    setLabel(ok ? "복사했어요" : "복사하지 못했어요");
    setTimeout(() => setLabel("계좌번호 복사"), 2000);
  }
  return <button type="button" onClick={copy} aria-live="polite" className={button.soft}>{label}</button>;
}
