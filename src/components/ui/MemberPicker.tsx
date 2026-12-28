"use client";

import { X } from "lucide-react";
import { useState } from "react";
import { field } from "./kit";

type Member = { id: string; name: string };

/** 이름으로 찾아 고르는 입력칸. Enter를 누르면 맨 위 회원을 고른다. */
export function MemberPicker({ members, onSelect, onClear, label, placeholder }: {
  members: Member[];
  onSelect: (member: Member) => void;
  /** 있으면 고른 이름을 남기고 지우기 버튼을 보여준다. 없으면 고른 뒤 입력칸을 비운다. */
  onClear?: () => void;
  label: string;
  placeholder: string;
}) {
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const q = text.trim().toLowerCase();
  const found = q ? members.filter((m) => m.name.toLowerCase().includes(q)) : members;

  function pick(member: Member) {
    setText(onClear ? member.name : "");
    setOpen(false);
    onSelect(member);
  }

  return (
    <div className="relative">
      <input type="text" aria-label={label} value={text} placeholder={placeholder} autoComplete="off" className={`${field} pr-11`}
        onChange={(e) => { setText(e.target.value); setOpen(true); }}
        onFocus={() => setOpen(true)}
        onClick={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={(e) => {
          if (e.key === "Escape") setOpen(false);
          if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
          e.preventDefault();
          if (found[0]) pick(found[0]);
        }}
      />
      {onClear && text && (
        <button type="button" onClick={() => { setText(""); onClear(); }} aria-label="선택 해제" className="absolute right-1.5 top-1.5 flex h-10 w-10 items-center justify-center rounded-full text-[#4b5a52] hover:bg-[#eef1ef]"><X className="h-4 w-4" aria-hidden /></button>
      )}
      {open && (
        // 누르는 동안 입력칸이 초점을 잃어 목록이 먼저 닫히는 것을 막는다
        <ul onMouseDown={(e) => e.preventDefault()} className="absolute z-20 mt-1.5 max-h-60 w-full overflow-y-auto overscroll-contain rounded-2xl bg-white p-1.5 shadow-[0_8px_28px_rgba(23,60,38,.18)]">
          {found.map((m) => (
            <li key={m.id}><button type="button" tabIndex={-1} onClick={() => pick(m)} className="block w-full rounded-xl px-3 py-2.5 text-left text-[14px] text-[var(--chalk)] hover:bg-[var(--primary-muted)]">{m.name}</button></li>
          ))}
          {found.length === 0 && <li className="px-3 py-2.5 text-[14px] text-[var(--chalk-muted)]">일치하는 회원이 없어요</li>}
        </ul>
      )}
    </div>
  );
}
