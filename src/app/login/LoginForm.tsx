"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { button, card, field, fieldLabel } from "@/components/ui/kit";
import { formatPhone } from "@/lib/format";
import { loginEmail, loginPassword } from "@/lib/member-auth";
import { createClient } from "@/lib/supabase/client";

type Found = { id: string; email: string | null; name: string; phone: string };

const MISMATCH = "이름이나 전화번호가 맞지 않아요. 다시 확인해주세요.";
const OFFLINE = "연결이 불안정해요. 다시 해주세요.";

export function LoginForm({ next }: { next: string }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [tail4, setTail4] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [found, setFound] = useState<Found[]>([]);
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => { if (found.length > 1) dialog.current?.showModal(); }, [found]);

  async function signIn(member: Found) {
    setBusy(true);
    const { error: failed } = await createClient().auth.signInWithPassword({
      email: loginEmail(member.email, (member.phone ?? "").replace(/\D/g, "")),
      password: loginPassword(tail4),
    });
    dialog.current?.close();
    if (failed) {
      setBusy(false);
      setError(failed.code === "invalid_credentials" ? MISMATCH : OFFLINE);
      return;
    }
    router.replace(next);
    router.refresh();
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (!name.trim() || tail4.length !== 4) return setError("이름과 전화번호 뒤 4자리를 입력해주세요.");
    setError("");
    setBusy(true);
    const { data, error: failed } = await createClient().rpc("get_profiles_for_login", { p_name: name.trim(), p_tail4: tail4 });
    const members = (data ?? []) as Found[];
    if (!failed && members.length === 1) return signIn(members[0]);
    setBusy(false);
    if (failed) setError(OFFLINE);
    else if (members.length === 0) setError(MISMATCH);
    else setFound(members);
  }

  return (
    <div>
      <h1 className="mb-4 hidden font-display text-[42px] leading-[42px] text-[var(--chalk)] md:block"><span className="sr-only">로그인, </span>BestClimb</h1>
      <form onSubmit={submit} noValidate className="flex flex-col gap-4 md:gap-3">
        <label className="block"><span className={fieldLabel}>이름</span><input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" placeholder="이름을 입력하세요" className={field} /></label>
        <div>
          <label className="block">
            <span className={fieldLabel}>전화번호 뒤 4자리</span>
            <input inputMode="numeric" value={tail4} onChange={(e) => setTail4(e.target.value.replace(/\D/g, "").slice(0, 4))} autoComplete="off" placeholder="0000"
              aria-invalid={error !== ""} aria-describedby={error ? "login-error" : undefined} className={`${field} ${error ? "border-2! border-[#d63b40]!" : ""}`} />
          </label>
          {error && <p id="login-error" role="alert" className="mt-2.5 text-[13px] text-[#d63b40]">{error}</p>}
        </div>
        <button type="submit" disabled={busy} className={button.primary}>{busy ? "로그인 중..." : "로그인"}</button>
      </form>
      <Link href="/member/register" className={`${button.ghost} mt-2 md:mt-0`}>회원가입</Link>
      <section className={`${card} mt-2 p-[18px] md:mt-0 md:rounded-none md:bg-transparent md:p-0 md:shadow-none`}>
        <h2 className="mb-3 text-[18px] font-semibold text-[var(--chalk)] md:hidden">회원이 아니신가요?</h2>
        <Link href="/reservation" className={button.soft}>일일체험 예약하기</Link>
      </section>

      <dialog ref={dialog} aria-label="회원 고르기" onClose={() => setFound([])} onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close(); }}
        className="m-auto w-[calc(100%-40px)] max-w-[420px] rounded-[24px] bg-white p-0 backdrop:bg-black/50">
        <div className="p-[22px]">
          <h2 className="text-[18px] font-semibold text-[var(--chalk)]">어느 분이세요?</h2>
          <p className="mt-2 text-[14px] text-[var(--chalk-muted)]">이름과 뒤 4자리가 같은 회원이 있어요.</p>
          <ul className="mt-4 flex flex-col gap-2">
            {found.map((m) => (
              <li key={m.id}><button type="button" disabled={busy} onClick={() => signIn(m)} className={button.soft}>{m.name} · {formatPhone(m.phone)}</button></li>
            ))}
          </ul>
          <button type="button" onClick={() => dialog.current?.close()} className={`${button.ghost} mt-1`}>취소</button>
        </div>
      </dialog>
    </div>
  );
}
