"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { pushNotice } from "../push/actions";
import { area, button, card, chip, ErrorText, field, fieldLabel, pill } from "@/components/ui/kit";
import {
  DispatchManager,
  type DispatchEntry,
  type DispatchVehicleOption,
  type DispatchMemberOption,
} from "./DispatchManager";

type NoticeInitial = {
  id: string;
  title: string;
  body: string;
  popup_yn?: "Y" | "N";
  notice_type?: "센터공지" | "등반공지";
};

export function NoticeWriteForm({
  authorId,
  notice,
  vehicles = [],
  members = [],
  initialDispatches = [],
}: {
  authorId: string;
  notice?: NoticeInitial;
  vehicles?: DispatchVehicleOption[];
  members?: DispatchMemberOption[];
  initialDispatches?: DispatchEntry[];
}) {
  const router = useRouter();
  const [title, setTitle] = useState(notice?.title ?? "");
  const [body, setBody] = useState(notice?.body ?? "");
  const [popupYn, setPopupYn] = useState<"Y" | "N">(notice?.popup_yn ?? "N");
  const [noticeType, setNoticeType] = useState<"센터공지" | "등반공지">(
    notice?.notice_type ?? "센터공지"
  );
  const [dispatches, setDispatches] = useState<DispatchEntry[]>(initialDispatches);
  const [push, setPush] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const isEdit = Boolean(notice?.id);

  async function saveDispatches(
    supabase: ReturnType<typeof createClient>,
    noticeId: string
  ): Promise<string | null> {
    const validVehicleIds = new Set(vehicles.map((v) => v.id));
    for (const d of dispatches) {
      if (!validVehicleIds.has(d.vehicleId)) continue;
      const { data: dispatchRow, error: dispatchErr } = await supabase
        .from("notice_dispatches")
        .insert({ notice_id: noticeId, vehicle_id: d.vehicleId })
        .select("id")
        .single();
      if (dispatchErr || !dispatchRow) return dispatchErr?.message ?? "배차 등록 실패";
      if (d.passengerIds.length > 0) {
        const { error: passErr } = await supabase.from("dispatch_passengers").insert(
          d.passengerIds.map((profileId) => ({
            dispatch_id: dispatchRow.id,
            notice_id: noticeId,
            profile_id: profileId,
          }))
        );
        if (passErr) return passErr.message;
      }
    }
    return null;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    const supabase = createClient();

    if (isEdit) {
      const { error: err } = await supabase
        .from("notices")
        .update({
          title: title.trim(),
          body: body.trim() || "",
          popup_yn: popupYn,
          notice_type: noticeType,
        })
        .eq("id", notice!.id);
      if (err) {
        setLoading(false);
        setError(err.message);
        return;
      }
      const { error: delErr } = await supabase
        .from("notice_dispatches")
        .delete()
        .eq("notice_id", notice!.id);
      if (delErr) {
        setLoading(false);
        setError(delErr.message);
        return;
      }
      if (noticeType === "등반공지") {
        const dispatchErrMsg = await saveDispatches(supabase, notice!.id);
        if (dispatchErrMsg) {
          setLoading(false);
          setError(dispatchErrMsg);
          return;
        }
      }
    } else {
      const { data: inserted, error: err } = await supabase
        .from("notices")
        .insert({
          author_id: authorId,
          title: title.trim(),
          body: body.trim() || "",
          popup_yn: popupYn,
          notice_type: noticeType,
        })
        .select("id")
        .single();
      if (err || !inserted) {
        setLoading(false);
        setError(err?.message ?? "등록 실패");
        return;
      }
      if (noticeType === "등반공지") {
        const dispatchErrMsg = await saveDispatches(supabase, inserted.id);
        if (dispatchErrMsg) {
          setLoading(false);
          alert(
            `공지는 저장되었으나 배차 등록 중 오류가 발생했습니다: ${dispatchErrMsg}\n수정 화면에서 다시 시도해주세요.${push ? "\n알림은 보내지 않았으니 배차를 고친 뒤 알림 관리에서 보내 주세요." : ""}`
          );
          router.push(`/admin/notices/${inserted.id}/edit`);
          router.refresh();
          return;
        }
      }
      if (push) {
        const res = await pushNotice(inserted.id).catch(() => ({ ok: false as const, error: "연결이 끊겼습니다." }));
        if (!res.ok) alert(`공지는 저장되었으나 알림을 보내지 못했습니다: ${res.error}`);
      }
    }
    setLoading(false);
    router.push("/admin/notices");
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <div role="group" aria-label="공지 종류">
        <span className={fieldLabel}>종류</span>
        <div className="flex gap-2">
          {(["센터공지", "등반공지"] as const).map((type) => <button key={type} type="button" aria-pressed={noticeType === type} onClick={() => setNoticeType(type)} className={noticeType === type ? pill(true) : chip(false) + " h-[42px]! text-[14px]!"}>{type}</button>)}
        </div>
      </div>
      <label className="block"><span className={fieldLabel}>제목</span><input value={title} onChange={(e) => setTitle(e.target.value)} required className={field} /></label>
      <label className="block"><span className={fieldLabel}>내용</span><textarea value={body} onChange={(e) => setBody(e.target.value)} rows={8} className={area} /></label>
      <label className={`${card} flex min-h-[56px] cursor-pointer items-center gap-3 px-[18px] py-3 text-[14px] text-[var(--chalk)]`}>
        <input type="checkbox" checked={popupYn === "Y"} onChange={(e) => setPopupYn(e.target.checked ? "Y" : "N")} className="h-5 w-5 shrink-0 accent-[var(--primary)]" />
        처음 접속할 때 팝업으로 보여주기
      </label>
      {!isEdit && (
        <label className={`${card} flex min-h-[56px] cursor-pointer items-center gap-3 px-[18px] py-3 text-[14px] text-[var(--chalk)]`}>
          <input type="checkbox" checked={push} onChange={(e) => setPush(e.target.checked)} className="h-5 w-5 shrink-0 accent-[var(--primary)]" />
          알림을 켠 회원에게 휴대폰 알림 보내기
        </label>
      )}
      {noticeType === "등반공지" && <DispatchManager availableVehicles={vehicles} availableMembers={members} dispatches={dispatches} onChange={setDispatches} />}
      <ErrorText>{error}</ErrorText>
      <button type="submit" disabled={loading} className={button.primary}>{loading ? "저장 중..." : "저장하기"}</button>
      <Link href="/admin/notices" className={button.ghost}>목록으로</Link>
    </form>
  );
}
