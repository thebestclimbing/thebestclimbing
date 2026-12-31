import { LOOK_PARTS, lookKey, type ClimberLook } from "./look";

type Rgb = [number, number, number];
/** 그림에서 부위별 원래 색. 열쇠는 LOOK_PARTS의 mark */
export type BaseColors = Partial<Record<"H" | "T" | "N" | "S" | "B", number[]>>;

const WHITE = 255;
const cache = new Map<string, Promise<string>>();
const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as Rgb;

async function pixels(src: string, maxHeight: number, smooth: boolean) {
  const img = new Image();
  img.src = src;
  await img.decode();
  const scale = Math.min(1, maxHeight / img.naturalHeight);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(img.naturalWidth * scale);
  canvas.height = Math.round(img.naturalHeight * scale);
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.imageSmoothingEnabled = smooth;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return { canvas, ctx, data: ctx.getImageData(0, 0, canvas.width, canvas.height) };
}

/**
 * 고른 색으로 다시 칠한 그림의 주소. 바꿀 부위가 없으면 원래 주소를 그대로 돌려준다.
 * mask는 부위마다 밝기가 다른 그림이다 (모자 50, 옷 100, 하네스 150, 신발 200, 초크백 250).
 * 원래 색의 음영과 흰 하이라이트는 남기고 바탕색만 바꾼다.
 */
export function tint(src: string, mask: string, base: BaseColors, look: ClimberLook, options: { whiteTop: boolean; maxHeight?: number }): Promise<string> {
  const parts = LOOK_PARTS.map(({ key, mark }) => {
    const color = look[key];
    const from = base[mark];
    if (!color || !from) return null;
    const bb = from[0] ** 2 + from[1] ** 2 + from[2] ** 2;
    const bw = WHITE * (from[0] + from[1] + from[2]);
    const ww = 3 * WHITE * WHITE;
    return { to: rgb(color), from, white: mark === "T" && options.whiteTop, bb, bw, ww, det: bb * ww - bw * bw || 1 };
  });
  if (!parts.some(Boolean)) return Promise.resolve(src);
  const { maxHeight = 2000 } = options;
  const id = `${src}|${maxHeight}|${lookKey(look)}`;
  const known = cache.get(id);
  if (known) return known;

  const job = (async () => {
    // 부위 그림은 색이 섞이면 다른 부위가 되므로 부드럽게 줄이지 않는다
    const [{ canvas, ctx, data }, marks] = await Promise.all([pixels(src, maxHeight, true), pixels(mask, maxHeight, false)]);
    const d = data.data;
    const m = marks.data.data;
    for (let i = 0; i < d.length; i += 4) {
      const part = parts[Math.round(m[i] / 50) - 1];
      if (!part) continue;
      const [r, g, b] = [d[i], d[i + 1], d[i + 2]];
      let shade: number;
      let shine = 0;
      if (part.white) {
        // 흰색과 민트가 섞인 여자 옷은 밝기만 남긴다
        shade = (r + g + b) / 750;
      } else {
        const pb = r * part.from[0] + g * part.from[1] + b * part.from[2];
        const pw = WHITE * (r + g + b);
        shade = (pb * part.ww - pw * part.bw) / part.det;
        shine = (pw * part.bb - pb * part.bw) / part.det;
        if (shine < 0) { shade = pb / part.bb; shine = 0; }
        if (shade < 0) { shade = 0; shine = pw / part.ww; }
      }
      for (let c = 0; c < 3; c++) d[i + c] = shade * part.to[c] + shine * WHITE;
    }
    ctx.putImageData(data, 0, 0);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve));
    if (!blob) throw new Error("그림을 칠하지 못했습니다.");
    return URL.createObjectURL(blob);
  })();
  cache.set(id, job);
  job.catch(() => cache.delete(id));
  return job;
}
