"use client";

import { Check, ChevronDown } from "lucide-react";
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { field } from "./kit";

/** 펼친 목록까지 앱 디자인을 따르는 선택 상자. 항목이 적을 때 쓴다. */
export function Dropdown<K extends string>({ label, items, value, onChange, className = "" }: {
  label: string;
  items: readonly { key: K; label: string }[];
  value: K;
  onChange: (key: K) => void;
  className?: string;
}) {
  const id = useId();
  const box = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  /** 키보드나 마우스로 가리키는 항목 */
  const [active, setActive] = useState(0);
  const selected = items.findIndex((i) => i.key === value);

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("pointerdown", onPointer);
    return () => document.removeEventListener("pointerdown", onPointer);
  }, [open]);

  useEffect(() => {
    if (open) document.getElementById(`${id}-${active}`)?.scrollIntoView({ block: "nearest" });
  }, [open, active, id]);

  const show = () => { setActive(Math.max(0, selected)); setOpen(true); };
  const pick = (index: number) => {
    setOpen(false);
    const item = items[index];
    if (item && item.key !== value) onChange(item.key);
  };

  function onKeyDown(e: KeyboardEvent) {
    if (e.key === "Tab") return setOpen(false);
    if (!open) {
      if (["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) { e.preventDefault(); show(); }
      return;
    }
    const last = items.length - 1;
    const actions: Record<string, () => void> = {
      ArrowDown: () => setActive(Math.min(last, active + 1)),
      ArrowUp: () => setActive(Math.max(0, active - 1)),
      Home: () => setActive(0),
      End: () => setActive(last),
      Enter: () => pick(active),
      " ": () => pick(active),
      Escape: () => setOpen(false),
    };
    if (!actions[e.key]) return;
    e.preventDefault();
    e.stopPropagation();
    actions[e.key]();
  }

  return (
    <div ref={box} className={`relative ${className}`}>
      <button type="button" role="combobox" aria-label={label} aria-haspopup="listbox" aria-expanded={open} aria-controls={`${id}-list`}
        aria-activedescendant={open ? `${id}-${active}` : undefined}
        onClick={() => (open ? setOpen(false) : show())} onKeyDown={onKeyDown}
        className={`${field} flex cursor-pointer items-center justify-between gap-2 text-left ${open ? "border-[var(--primary)]!" : ""}`}>
        <span className="truncate">{items[selected]?.label}</span>
        <ChevronDown className={`h-[18px] w-[18px] shrink-0 text-[var(--chalk-muted)] transition ${open ? "rotate-180" : ""}`} aria-hidden />
      </button>
      {open && (
        <ul id={`${id}-list`} role="listbox" aria-label={label}
          className="absolute inset-x-0 top-full z-50 mt-2 max-h-[300px] overflow-y-auto overscroll-contain rounded-2xl bg-white p-2 shadow-[0_8px_28px_rgba(23,60,38,.18)]">
          {items.map((item, i) => (
            <li key={item.key} id={`${id}-${i}`} role="option" aria-selected={i === selected} onClick={() => pick(i)} onPointerMove={() => setActive(i)}
              className={`flex min-h-11 cursor-pointer items-center justify-between gap-2 rounded-xl px-3 text-[14px] ${i === active ? "bg-[var(--primary-muted)]" : ""} ${i === selected ? "font-semibold text-[var(--primary)]" : "text-[var(--chalk)]"}`}>
              <span className="truncate">{item.label}</span>
              {i === selected && <Check className="h-4 w-4 shrink-0" aria-hidden />}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
