"use client";

import { useState } from "react";
import { sized, type FeedMedia } from "@/lib/community/media";

/** 상세 화면의 사진. 여러 장이면 옆으로 넘긴다. */
export function PhotoSlider({ photos, alt }: { photos: FeedMedia[]; alt: string }) {
  const [index, setIndex] = useState(0);
  if (photos.length === 0) return null;
  return (
    <div className="relative overflow-hidden rounded-[24px] bg-[#e9efeb]">
      <div
        className="flex snap-x snap-mandatory items-center overflow-x-auto [scrollbar-width:none]"
        tabIndex={photos.length > 1 ? 0 : undefined}
        role="group"
        aria-label={`사진 ${photos.length}장`}
        onScroll={(e) => setIndex(Math.round(e.currentTarget.scrollLeft / e.currentTarget.offsetWidth))}
      >
        {photos.map((p, i) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={p.public_id || p.url} src={sized(p.type === "video" ? p.thumbnail_url : p.url, 1200)} alt={`${alt} ${i + 1}`} loading={i === 0 ? "eager" : "lazy"} className="max-h-[70vh] w-full flex-none snap-center object-contain" />
        ))}
      </div>
      {photos.length > 1 && (
        <span className="pointer-events-none absolute right-3 top-3 rounded-full bg-black/55 px-2.5 py-1 text-[12px] font-medium text-white">{index + 1}/{photos.length}</span>
      )}
    </div>
  );
}
