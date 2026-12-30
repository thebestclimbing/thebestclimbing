"use client";

import { X } from "lucide-react";
import { useState } from "react";
import { MemberPicker } from "@/components/ui/MemberPicker";
import { area, button, card, ErrorText, field, fieldLabel, pill, Select } from "@/components/ui/kit";
import { sendMessage } from "./actions";
import { PUSH_LINKS } from "./links";

type Member = { id: string; name: string };

/** members: 센터 소식 알림을 받을 수 있는 회원 */
export function PushForm({ members }: { members: Member[] }) {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [url, setUrl] = useState(PUSH_LINKS[0].url);
  const [picking, setPicking] = useState(false);
  const [picked, setPicked] = useState<Member[]>([]);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");
  const count = picking ? picked.length : members.length;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!window.confirm(`${count}명에게 알림을 보낼까요? 보낸 알림은 취소할 수 없어요.`)) return;
    setSending(true);
    setError("");
    setDone("");
    const res = await sendMessage({ title, body, url, memberIds: picking ? picked.map((m) => m.id) : null })
      .catch(() => ({ ok: false as const, error: "연결이 끊겼어요. 다시 보내기 전에 보낸 기록을 확인해 주세요." }));
    setSending(false);
    if (!res.ok) return setError(res.error);
    setDone(`${res.sent}명에게 보냈어요`);
    setTitle("");
    setBody("");
    setPicked([]);
  }

  return (
    <form onSubmit={submit} className={`${card} flex flex-col gap-4 p-[18px] md:p-[22px]`}>
      <div role="group" aria-label="받는 사람">
        <span className={fieldLabel}>받는 사람</span>
        <div className="flex gap-2">
          <button type="button" aria-pressed={!picking} onClick={() => setPicking(false)} className={pill(!picking)}>전체 {members.length}명</button>
          <button type="button" aria-pressed={picking} onClick={() => setPicking(true)} className={pill(picking)}>회원 고르기</button>
        </div>
        {picking && (
          <div className="mt-3">
            {picked.length > 0 && (
              <ul className="mb-2.5 flex flex-wrap gap-2">
                {picked.map((m) => (
                  <li key={m.id} className="inline-flex h-9 items-center rounded-full bg-[var(--primary-muted)] pl-3.5 text-[13px] font-semibold text-[var(--primary)]">
                    {m.name}<button type="button" onClick={() => setPicked(picked.filter((p) => p.id !== m.id))} aria-label={`${m.name} 빼기`} className="flex h-9 w-9 items-center justify-center"><X className="h-3.5 w-3.5" aria-hidden /></button>
                  </li>
                ))}
              </ul>
            )}
            <MemberPicker members={members.filter((m) => !picked.some((p) => p.id === m.id))} onSelect={(m) => setPicked([...picked, m])} label="받을 회원" placeholder="+ 회원 이름 검색" />
          </div>
        )}
        <p className="mt-2 text-[13px] text-[var(--chalk-muted)]">알림을 켠 회원에게만 보낼 수 있어요.</p>
      </div>
      <label className="block"><span className={fieldLabel}>제목</span><input value={title} onChange={(e) => setTitle(e.target.value)} required maxLength={50} className={field} /></label>
      <label className="block"><span className={fieldLabel}>내용</span><textarea value={body} onChange={(e) => setBody(e.target.value)} rows={3} maxLength={200} className={area} /></label>
      <label className="block"><span className={fieldLabel}>누르면 열 화면</span>
        <Select value={url} onChange={(e) => setUrl(e.target.value)}>{PUSH_LINKS.map((l) => <option key={l.url} value={l.url}>{l.label}</option>)}</Select>
      </label>
      <ErrorText>{error}</ErrorText>
      {done && <p role="status" className="text-[14px] font-semibold text-[var(--primary)]">{done}</p>}
      <button type="submit" disabled={sending || count === 0} className={button.primary}>{sending ? "보내는 중..." : `${count}명에게 보내기`}</button>
    </form>
  );
}
