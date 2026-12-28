"use client";

import { useState } from "react";
import { smallButton } from "./kit";

const SIZE = 20;

/** 20개씩 나누어 보여준다. 검색어가 바뀌면 setPage(1)을 부른다. */
export function usePages<T>(items: T[]) {
  const [wanted, setPage] = useState(1);
  const pages = Math.max(1, Math.ceil(items.length / SIZE));
  const page = Math.min(wanted, pages);
  return { visible: items.slice((page - 1) * SIZE, page * SIZE), setPage, pager: { page, pages, total: items.length, setPage } };
}

export function Pager({ page, pages, total, setPage }: { page: number; pages: number; total: number; setPage: (page: number) => void }) {
  if (total === 0) return null;
  return (
    <nav aria-label="페이지" className="mt-4 flex items-center justify-between gap-2 text-[13px] text-[var(--chalk-muted)]">
      <p>{(page - 1) * SIZE + 1}–{Math.min(page * SIZE, total)} / 총 {total}건</p>
      {pages > 1 && (
        <div className="flex items-center gap-2.5">
          <button type="button" onClick={() => setPage(page - 1)} disabled={page <= 1} className={smallButton.soft}>이전</button>
          <span>{page} / {pages}</span>
          <button type="button" onClick={() => setPage(page + 1)} disabled={page >= pages} className={smallButton.soft}>다음</button>
        </div>
      )}
    </nav>
  );
}
