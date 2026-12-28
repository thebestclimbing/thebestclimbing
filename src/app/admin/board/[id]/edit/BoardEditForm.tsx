"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { area, button, ErrorText, field, fieldLabel } from "@/components/ui/kit";

const LIST = "/admin/board";

export default function BoardEditForm({ post }: { post: { id: string; title: string; body: string } }) {
  const router = useRouter();
  const [title, setTitle] = useState(post.title);
  const [body, setBody] = useState(post.body);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) {
      setError("제목을 입력해 주세요.");
      return;
    }
    setError("");
    setLoading(true);
    const { error: err } = await createClient()
      .from("free_board_posts")
      .update({ title: title.trim(), body: body.trim() })
      .eq("id", post.id);
    setLoading(false);
    if (err) {
      setError(err.message);
      return;
    }
    router.push(LIST);
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <label className="block"><span className={fieldLabel}>제목</span><input value={title} onChange={(e) => setTitle(e.target.value)} required className={field} /></label>
      <label className="block"><span className={fieldLabel}>본문</span><textarea value={body} onChange={(e) => setBody(e.target.value)} rows={8} className={area} /></label>
      <ErrorText>{error}</ErrorText>
      <button type="submit" disabled={loading} className={button.primary}>{loading ? "저장 중..." : "저장하기"}</button>
      <Link href={LIST} className={button.ghost}>목록으로</Link>
    </form>
  );
}
