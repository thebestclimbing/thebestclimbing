"use client";

import { Plus, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ClimbCardView } from "@/components/community/ClimbCardView";
import { button, card, chip, field, fieldLabel, Tag } from "@/components/ui/kit";
import { createStory } from "@/lib/community/actions";
import { MAX_PHOTOS, type FeedMedia } from "@/lib/community/media";
import { uploadPhoto } from "@/lib/community/upload";

type Kind = "text" | "photo" | "climb";
type Climb = { id: string; name: string; stampKey: string | null; date: string };
/** uploaded: 이미 올린 사진은 다시 시도할 때 또 올리지 않는다 */
type Photo = { file: File; preview: string; uploaded?: FeedMedia };

const KINDS: { key: Kind; label: string }[] = [{ key: "text", label: "자유글" }, { key: "photo", label: "사진" }, { key: "climb", label: "완등 자랑" }];
const bragTitle = (c: Climb | undefined) => (c ? `${c.name} 완등했어요!` : "");

export default function StoryForm({ initialKind, climbs }: { initialKind: Kind; climbs: Climb[] }) {
  const router = useRouter();
  const [kind, setKind] = useState<Kind>(initialKind);
  /** null이면 아직 직접 고치지 않은 상태: 완등 자랑일 때 제목을 채워 준다 */
  const [typedTitle, setTitle] = useState<string | null>(null);
  const [body, setBody] = useState("");
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [climbId, setClimbId] = useState(climbs[0]?.id ?? "");
  const [attach, setAttach] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const busy = status !== "";

  const brag = kind === "climb";
  const climb = climbs.find((c) => c.id === climbId);
  const title = typedTitle ?? (brag ? bragTitle(climb) : "");

  const previews = useRef<string[]>([]);
  useEffect(() => () => previews.current.forEach((url) => URL.revokeObjectURL(url)), []);

  function addPhotos(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    setError(photos.length + files.length > MAX_PHOTOS ? `사진은 ${MAX_PHOTOS}장까지 올릴 수 있어요.` : "");
    const added = files.slice(0, MAX_PHOTOS - photos.length).map((file) => ({ file, preview: URL.createObjectURL(file) }));
    previews.current.push(...added.map((p) => p.preview));
    setPhotos([...photos, ...added]);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (kind === "photo" && photos.length === 0) return setError("사진을 추가해 주세요.");
    if (kind !== "photo" && !title.trim()) return setError("제목을 입력해 주세요.");
    if (brag && !climb) return setError("자랑할 완등 기록이 아직 없어요.");
    setError("");
    try {
      const done = [...photos];
      for (let i = 0; i < done.length; i++) {
        if (done[i].uploaded) continue;
        setStatus(`사진 올리는 중 ${i + 1}/${done.length}`);
        done[i] = { ...done[i], uploaded: await uploadPhoto(done[i].file) };
        setPhotos([...done]);
      }
      setStatus("올리는 중...");
      const result = await createStory({
        kind: kind === "photo" ? "photo" : "text",
        title,
        body,
        photos: done.map((p) => p.uploaded!),
        climbLogId: brag || (kind === "text" && attach) ? climb?.id ?? null : null,
      });
      if (!result.ok) throw new Error(result.error);
      // 이어서 refresh()를 부르면 이동이 취소될 수 있다. 옮겨 간 화면은 새로 불러온다.
      router.replace(result.href);
    } catch (err) {
      setError(err instanceof Error ? err.message : "글을 올리지 못했어요.");
      setStatus("");
    }
  }

  const cell = "relative h-[104px] overflow-hidden rounded-[20px]";
  return (
    <form onSubmit={submit} className="mx-auto max-w-[1080px] pb-6 md:py-9">
      <h1 className="hidden font-display text-[27px] text-[var(--chalk)] md:block">글쓰기</h1>
      <div role="group" aria-label="글 종류" className="flex gap-2 md:mt-5">
        {KINDS.map((k) => <button key={k.key} type="button" aria-pressed={kind === k.key} disabled={busy} onClick={() => { setKind(k.key); setError(""); }} className={chip(kind === k.key)}>{k.label}</button>)}
      </div>
      <div className="mt-4 flex flex-col gap-4 md:grid md:grid-cols-2 md:items-start md:gap-x-[30px]">
        <div className="flex flex-col gap-4">
          {kind !== "photo" && (
            <label><span className={fieldLabel}>제목</span>
              <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={100} placeholder="제목을 입력하세요" className={field} />
            </label>
          )}
          <label><span className={fieldLabel}>내용</span>
            <textarea value={body} onChange={(e) => setBody(e.target.value)} maxLength={5000} placeholder="클라이밍 이야기를 남겨보세요" className={`${field} h-[150px]! resize-none py-3.5 leading-[1.6] md:h-[260px]!`} />
          </label>
        </div>

        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-3 gap-2.5">
            <label className={`${cell} flex cursor-pointer flex-col items-center justify-center gap-1.5 border border-dashed border-[#a9d3b9] bg-[var(--primary-muted)] text-[13px] font-medium text-[var(--primary)] focus-within:ring-2 focus-within:ring-[var(--primary)] md:col-span-3 md:h-[160px]`}>
              <Plus className="h-5 w-5" aria-hidden />사진 추가
              <input type="file" accept="image/*" multiple disabled={busy} onChange={addPhotos} className="absolute inset-0 cursor-pointer opacity-0" />
            </label>
            {photos.map((p, i) => (
              <div key={p.preview} className={cell}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.preview} alt={`올릴 사진 ${i + 1}`} className="h-full w-full object-cover" />
                <button type="button" disabled={busy} onClick={() => setPhotos(photos.filter((x) => x !== p))} aria-label={`사진 ${i + 1} 빼기`} className="absolute right-1.5 top-1.5 rounded-full bg-black/60 p-1.5 text-white"><X className="h-3.5 w-3.5" aria-hidden /></button>
              </div>
            ))}
            {Array.from({ length: Math.max(0, 2 - photos.length) }, (_, i) => <span key={i} aria-hidden className={`${cell} border border-dashed border-[#d9e0dc] bg-white md:hidden`} />)}
          </div>

          {kind === "text" && climb && (
            <button type="button" aria-pressed={attach} disabled={busy} onClick={() => setAttach(!attach)} className={`${card} flex items-center justify-between gap-3 p-[18px] ${attach ? "ring-2 ring-[var(--primary)]" : ""}`}>
              <ClimbCardView {...climb} /><Tag muted={!attach}>{attach ? "붙였어요" : "붙이기"}</Tag>
            </button>
          )}
          {brag && (climbs.length === 0 ? (
            <p className={`${card} p-[18px] text-[14px] text-[var(--chalk-muted)]`}>아직 완등한 기록이 없어요. 완등을 기록하면 여기서 자랑할 수 있어요.</p>
          ) : (
            <fieldset className={`${card} max-h-[330px] overflow-y-auto px-[18px]`}>
              <legend className="sr-only">자랑할 완등</legend>
              {climbs.map((c) => (
                <label key={c.id} className="flex cursor-pointer items-center justify-between gap-3 border-[#e3e9e5] py-3.5 not-last:border-b">
                  <ClimbCardView {...c} />
                  <input type="radio" name="climb" checked={c.id === climbId} disabled={busy} onChange={() => setClimbId(c.id)} className="h-5 w-5 shrink-0 accent-[var(--primary)]" />
                </label>
              ))}
            </fieldset>
          ))}

          {error && <p role="alert" className="text-[13px] text-[#d63b40]">{error}</p>}
          <button type="submit" disabled={busy} className={button.primary}>{status || "올리기"}</button>
        </div>
      </div>
    </form>
  );
}
