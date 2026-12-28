"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { button, field, fieldLabel } from "@/components/ui/kit";
import { isEmailOrEmpty } from "@/lib/member-auth";
import { phoneDigits } from "@/lib/reservation";
import { updateMyInfo } from "../actions";

type Info = { name: string; phone: string; email: string };

export function InfoForm({ initial }: { initial: Info }) {
  const router = useRouter();
  const [info, setInfo] = useState(initial);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const set = (key: keyof Info) => (e: React.ChangeEvent<HTMLInputElement>) => setInfo({ ...info, [key]: e.target.value });

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (pending) return;
    const problem = !info.name.trim() ? "이름을 입력해 주세요."
      : !phoneDigits(info.phone) ? "전화번호를 확인해 주세요."
      : !isEmailOrEmpty(info.email) ? "이메일을 확인해 주세요." : "";
    setError(problem);
    if (problem) return;
    start(async () => {
      const result = await updateMyInfo(info).catch(() => ({ ok: false as const, error: "연결이 불안정해요. 다시 해주세요." }));
      if (!result.ok) return setError(result.error);
      // 이어서 refresh()를 부르면 이동이 취소될 수 있다. 옮겨 간 화면은 새로 불러온다.
      router.replace("/member");
    });
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      <label className="block"><span className={fieldLabel}>이름</span><input value={info.name} onChange={set("name")} maxLength={30} autoComplete="name" className={field} /></label>
      <label className="block"><span className={fieldLabel}>전화번호</span><input type="tel" inputMode="tel" value={info.phone} onChange={set("phone")} maxLength={16} autoComplete="tel" placeholder="010-0000-0000" className={field} /></label>
      <label className="block"><span className={fieldLabel}>이메일</span><input type="email" value={info.email} onChange={set("email")} maxLength={100} autoComplete="email" placeholder="example@email.com" className={field} /></label>
      {error && <p role="alert" className="text-[13px] text-[#d63b40]">{error}</p>}
      <button type="submit" disabled={pending} className={button.primary}>{pending ? "저장 중..." : "저장하기"}</button>
    </form>
  );
}
