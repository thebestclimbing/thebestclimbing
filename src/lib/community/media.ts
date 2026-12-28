import type { FeedMedia } from "@/app/feed/types";

export type { FeedMedia };
/** 자유글에 붙인 완등 카드. 사진과 같은 media 배열에 넣는다. */
export type ClimbCard = { type: "climb"; log_id: string; name: string; stamp_key: string | null; date: string };

export const MAX_PHOTOS = 10;

export function splitMedia(media: unknown): { photos: FeedMedia[]; climb: ClimbCard | null } {
  const items = (Array.isArray(media) ? media : []) as (FeedMedia | ClimbCard)[];
  return {
    photos: items.filter((m): m is FeedMedia => m.type !== "climb"),
    climb: items.find((m): m is ClimbCard => m.type === "climb") ?? null,
  };
}

/** Cloudinary 주소에 크기 변환을 붙인다. ratio(가로/세로)를 주면 그 비율로 자른다. */
export function sized(url: string, width: number, ratio?: number): string {
  const crop = ratio ? `,h_${Math.round(width / ratio)},c_fill,g_auto` : ",c_limit";
  return url.replace("/upload/", `/upload/w_${width}${crop},q_auto,f_auto/`);
}
