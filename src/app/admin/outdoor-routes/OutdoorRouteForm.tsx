"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { button, card, ErrorText, field, fieldLabel, Select } from "@/components/ui/kit";
import { createClient } from "@/lib/supabase/client";
import { GRADE_DETAILS, GRADE_VALUES, HOLD_COLOR_LABELS, HOLD_COLORS, OUTDOOR_LOCATION_LABELS, OUTDOOR_LOCATIONS, OUTDOOR_WALL_TYPE_LABELS, OUTDOOR_WALL_TYPES } from "@/types/database";

const LIST = "/admin/outdoor-routes";

type Initial = {
  id: string;
  outdoor_location: string;
  wall_type: string;
  grade_value: string;
  grade_detail: string;
  hold_color: string;
  rank_point: number | null;
  clip_count: number | null;
};

/** 외벽문제 추가와 수정. 추가할 때는 목록 위에 놓이고, 저장하면 숫자만 비운다. */
export default function OutdoorRouteForm({ route }: { route?: Initial }) {
  const router = useRouter();
  const [values, setValues] = useState({
    outdoor_location: route?.outdoor_location ?? "munhak",
    wall_type: route?.wall_type ?? "vertical",
    grade_value: route?.grade_value ?? "10",
    grade_detail: route?.grade_detail ?? "a",
    hold_color: route?.hold_color ?? "red",
  });
  const [point, setPoint] = useState(String(route?.rank_point ?? ""));
  const [clips, setClips] = useState(String(route?.clip_count ?? ""));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const select = (key: keyof typeof values, label: string, options: (readonly [string, string])[]) => (
    <label className="block min-w-0"><span className={fieldLabel}>{label}</span>
      <Select value={values[key]} onChange={(e) => setValues((v) => ({ ...v, [key]: e.target.value }))}>
        {options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
      </Select>
    </label>
  );

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy || point === "" || clips === "") return;
    setError("");
    setBusy(true);
    const row = { ...values, rank_point: Number(point), clip_count: Number(clips) };
    const table = createClient().from("outdoor_routes");
    const { error: err } = await (route ? table.update(row).eq("id", route.id) : table.insert(row));
    setBusy(false);
    if (err) return setError(err.message);
    if (route) router.push(LIST);
    else {
      setPoint("");
      setClips("");
    }
    router.refresh();
  }

  return (
    <form onSubmit={submit} className={`${card} p-[18px] md:p-[22px]`}>
      {!route && <h2 className="mb-3 text-[18px] font-semibold text-[var(--chalk)]">문제 추가</h2>}
      <div className="grid grid-cols-2 gap-x-2.5 gap-y-4 md:grid-cols-3">
        {select("outdoor_location", "외벽", OUTDOOR_LOCATIONS.map((l) => [l, OUTDOOR_LOCATION_LABELS[l]]))}
        {select("wall_type", "암벽 구분", OUTDOOR_WALL_TYPES.map((w) => [w, OUTDOOR_WALL_TYPE_LABELS[w]]))}
        {select("hold_color", "홀드 색상", HOLD_COLORS.map((c) => [c, HOLD_COLOR_LABELS[c]]))}
        {select("grade_value", "난이도 (숫자)", GRADE_VALUES.map((g) => [g, g]))}
        {select("grade_detail", "난이도 (상세)", GRADE_DETAILS.map((d) => [d, d]))}
        <label className="block min-w-0"><span className={fieldLabel}>클립 수</span><input type="number" required min={1} value={clips} onChange={(e) => setClips(e.target.value)} className={field} /></label>
        <label className="block min-w-0"><span className={fieldLabel}>점수</span><input type="number" required value={point} onChange={(e) => setPoint(e.target.value)} className={field} /></label>
      </div>
      <div className="mt-3"><ErrorText>{error}</ErrorText></div>
      <button type="submit" disabled={busy} className={`${button.primary} mt-3`}>{busy ? "저장 중..." : route ? "저장하기" : "추가하기"}</button>
      {route && <Link href={LIST} className={`${button.ghost} mt-1`}>목록으로</Link>}
    </form>
  );
}
