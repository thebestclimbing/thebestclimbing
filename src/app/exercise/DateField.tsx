"use client";

import { field, fieldLabel } from "@/components/ui/kit";

/** 운동일. 오늘이면 "오늘"로 보여준다. */
export function DateField({ value, onChange, today }: { value: string; onChange: (value: string) => void; today: string }) {
  const [, month, day] = value.split("-").map(Number);
  return (
    <label className="block">
      <span className={fieldLabel}>운동일</span>
      <span className={`${field} relative flex items-center focus-within:border-[var(--primary)]`}>
        {value === today ? "오늘" : `${month}월 ${day}일`}
        <input
          type="date"
          required
          max={today}
          value={value}
          onClick={(e) => e.currentTarget.showPicker?.()}
          onChange={(e) => { if (e.target.value) onChange(e.target.value); }}
          className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
        />
      </span>
    </label>
  );
}
