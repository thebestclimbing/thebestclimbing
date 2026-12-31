import type { Key, Motion, MotionEffect, MotionProp } from "./data";
import css from "./motion.module.css";

/**
 * 완등 모션 재생기. 모든 화면을 시각 t(초)만으로 계산해서 draw(t)를 부르면 그 순간의 장면이 나온다.
 * React 상태를 거치지 않고 DOM을 직접 움직인다 (1초에 60번 바뀌기 때문).
 */
type Size = [number, number, number, number, number];
/** bg는 세로/가로 비율. 캐릭터는 [너비, 높이, 머리 너비, 발 위치, 손끝 위치], focus는 납작한 화면에서도 보여야 하는 세로 범위 */
export type SceneSizes = Record<string, number | number[]>;

const HEAD = 108;
const EASE: Record<string, (p: number) => number> = {
  l: (p) => p,
  i: (p) => p * p,
  o: (p) => 1 - (1 - p) ** 2,
  io: (p) => (p < 0.5 ? 2 * p * p : 1 - (2 - 2 * p) ** 2 / 2),
  h: (p) => (p < 1 ? 0 : 1),
  b: (p) => 1 + 2.7 * (p - 1) ** 3 + 1.7 * (p - 1) ** 2,
  e: (p) => (p <= 0 ? 0 : p >= 1 ? 1 : 2 ** (-9 * p) * Math.sin((p * 8 - 0.75) * 2.094) + 1),
  B: (p) => {
    const n = 7.56;
    const d = 2.75;
    if (p < 1 / d) return n * p * p;
    if (p < 2 / d) return n * (p -= 1.5 / d) * p + 0.75;
    if (p < 2.5 / d) return n * (p -= 2.25 / d) * p + 0.9375;
    return n * (p -= 2.625 / d) * p + 0.9844;
  },
};

/** 시각 t의 값. step이면 중간값 없이 마지막 값을 쓴다 */
function at(track: Key[] | undefined, t: number, fallback: number, step = false): number {
  if (!track?.length) return fallback;
  if (t <= track[0][0]) return track[0][1];
  for (let i = track.length - 1; i >= 0; i--) {
    const [start, value] = track[i];
    if (t < start) continue;
    const next = track[i + 1];
    if (!next || step) return value;
    const length = next[0] - start;
    return value + (next[1] - value) * EASE[next[2] ?? "l"](length > 0 ? (t - start) / length : 1);
  }
  return fallback;
}

const random = (i: number) => {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

/** 입자 하나의 [x, y, 크기, 투명도, 기울기] */
type Particle = [number, number, number, number, number?];
interface Effect {
  /** p- 로 시작하면 소품 그림, 아니면 SVG */
  art: string;
  width: number;
  /** 보이는 시간(초) */
  life: number;
  /** 화면 전체에 뿌린다 */
  abs?: boolean;
  /** 입자 사이의 시간 차 */
  gap?: number;
  at: (j: number, p: number, q: MotionEffect) => Particle;
}

const FX: Record<string, Effect> = {
  dust: { art: "p-dust", width: 30, life: 0.7, at: (j, p) => [(random(j) - 0.5) * 130 * p, -(20 + random(j + 9) * 30) * p, 0.5 + p, 1 - p] },
  cloud: { art: "puff", width: 44, life: 1, at: (j, p) => [(random(j) - 0.5) * 150 * p, -20 * p, 0.6 + p, (1 - p) * 0.9] },
  sweat: { art: "drop", width: 12, life: 0.75, at: (j, p) => [(j % 2 ? 1 : -1) * (46 + (40 + random(j) * 50) * p), -(50 + random(j + 3) * 60) * p + 150 * p * p, 1, 1 - p ** 3, (j % 2 ? 1 : -1) * 40] },
  drop: { art: "drop", width: 13, life: 0.6, at: (j, p) => [(random(j) - 0.5) * 190 * p, -(70 + random(j + 3) * 70) * p + 170 * p * p, 1, 1 - p ** 3] },
  oil: { art: "oil", width: 12, life: 0.7, at: (j, p) => [(random(j) - 0.5) * 230 * p, -(90 + random(j + 3) * 110) * p + 210 * p * p, 0.6 + random(j + 5) * 0.7, 1 - p ** 3] },
  paint: { art: "paint", width: 17, life: 0.85, at: (j, p) => { const a = j * 2.4; const d = (70 + random(j) * 110) * EASE.o(p); return [Math.cos(a) * d, Math.sin(a) * d + 90 * p * p, (1 - p * 0.5) * (0.5 + random(j + 5)), 1 - p ** 4]; } },
  charge: { art: "charge", width: 13, life: 0.8, gap: 0.04, at: (j, p) => { const a = j * 2.4; const d = (150 + random(j) * 70) * (1 - p * p); return [Math.cos(a) * d, Math.sin(a) * d, 0.4 + p * 0.8, Math.min(1, p * 4)]; } },
  wisp: { art: "wisp", width: 44, life: 1.9, gap: 0.13, at: (j, p) => [(random(j) - 0.5) * 360 + 14 * Math.sin(p * 7 + j), -(130 + random(j + 2) * 190) * p, 0.6 + random(j + 5) * 0.7, Math.sin(p * 3.14) * 0.95] },
  smoke: { art: "smoke", width: 150, life: 0.95, gap: 0.012, at: (j, p) => { const a = j * 2.4; const d = 48 + 62 * EASE.o(p); return [Math.cos(a) * d, Math.sin(a) * d * 0.6 - 24 * p, (0.5 + random(j + 5) * 0.5) * (1 - p * 0.75), p < 0.7 ? 1 : (1 - p) / 0.3]; } },
  rain: { art: "drop", width: 15, life: 0.75, gap: 0.13, at: (j, p) => [(random(j) - 0.5) * 110, (random(j + 3) - 0.5) * 60 + 230 * p * p, 1, p < 0.95 ? 1 : 0] },
  spark: { art: "spark", width: 26, life: 0.95, at: (j, p, q) => { const a = j * 2.4; const e = 1 - (1 - p) ** 2; const d = q.R ? (50 + random(j) * 75) * q.R * e : (92 + random(j) * 42) * (0.75 + 0.3 * e); return [Math.cos(a) * d, Math.sin(a) * d, Math.sin(p * 3.14) * (0.6 + random(j + 5)), 1]; } },
  ember: { art: "ember", width: 9, life: 1.3, gap: 0.13, at: (j, p) => [(random(j) - 0.5) * 300, -(180 + random(j + 2) * 200) * p, 1, 1 - p] },
  feather: { art: "p-feather", width: 24, life: 1.5, at: (j, p) => [(random(j) - 0.5) * 250 * EASE.o(p), -90 * EASE.o(p) + 150 * p * p, 1, 1 - p ** 3, 360 * (random(j + 4) - 0.5) * p] },
  leaf: { art: "p-leaf", width: 26, life: 2.8, abs: true, at: (j, p) => [random(j) * 390 + 36 * Math.sin(p * 7 + j), -30 + (570 + random(j + 1) * 90) * p, 0.55 + random(j + 5) * 0.6, p < 0.9 ? 1 : 10 * (1 - p), 420 * p * (random(j + 4) - 0.5)] },
  petal: { art: "petal", width: 15, life: 2.4, abs: true, at: (j, p) => [random(j) * 390 + 30 * Math.sin(p * 7 + j), -30 + (560 + random(j + 1) * 90) * p, 1, p < 0.9 ? 1 : 10 * (1 - p), 500 * p * (random(j + 4) - 0.5)] },
  confetti: { art: "conf", width: 9, life: 2.6, abs: true, at: (j, p) => [random(j) * 390 + 22 * Math.sin(p * 9 + j), -20 - random(j + 7) * 120 + 780 * p * (0.7 + random(j + 1) * 0.5), 1, p < 0.85 ? 1 : 0, 900 * p * (random(j + 4) - 0.5)] },
  pink: { art: "pink", width: 16, life: 0.7, at: (j, p) => { const a = j * 2.4; const d = (60 + random(j) * 70) * EASE.o(p); return [Math.cos(a) * d, Math.sin(a) * d + 60 * p * p, 1 - p * 0.6, 1]; } },
  steam: { art: "puff", width: 54, life: 1.7, gap: 0.13, at: (j, p) => [(random(j) - 0.5) * 190 + 14 * Math.sin(p * 5 + j), -190 * p * (0.6 + random(j + 2) * 0.6), 0.5 + p, Math.sin(p * 3.14) * 0.85] },
  note: { art: "note", width: 26, life: 1.6, gap: 0.13, at: (j, p) => [(random(j) - 0.5) * 70 + 16 * Math.sin(p * 6 + j), -190 * p * (0.7 + random(j + 2) * 0.4), 0.4 + Math.min(1, p * 4) * 0.6, p < 0.7 ? 1 : (1 - p) / 0.3, 14 * Math.sin(p * 8 + j)] },
  wave: { art: "wave", width: 46, life: 1.05, gap: 0.16, at: (_, p, q) => [(q.dir || 1) * (20 + 150 * p), -6 * p, 0.5 + p * 1.1, 1 - p] },
};

const SVG: Record<string, string> = {
 puff:'<svg viewBox="0 0 48 34"><path d="M10 31A9 9 0 0 1 9 14A11 11 0 0 1 28 8A9 9 0 0 1 40 15A8 8 0 0 1 39 31Z" fill="#fff" stroke="#a9bccb" stroke-width="1.6"/></svg>',
 wave:'<svg viewBox="0 0 30 60"><path d="M8 6Q24 30 8 54" fill="none" stroke="#3a241a" stroke-width="11" stroke-linecap="round"/><path d="M8 6Q24 30 8 54" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round"/></svg>',
 drop:'<svg viewBox="0 0 12 16"><path d="M6 1C8 5 11 8 11 11A5 5 0 0 1 1 11C1 8 4 5 6 1Z" fill="#39a9f5" stroke="#12507f" stroke-width="1.3"/></svg>',
 spark:'<svg viewBox="0 0 24 24"><path d="M12 0C13 8 16 11 24 12C16 13 13 16 12 24C11 16 8 13 0 12C8 11 11 8 12 0Z" fill="#ffe14d" stroke="#e39a00" stroke-width="1"/></svg>',
 ember:'<svg viewBox="0 0 10 10"><circle cx="5" cy="5" r="4.5" fill="#ffb52e"/></svg>',
 petal:'<svg viewBox="0 0 16 12"><path d="M1 6C4 0 12 0 15 4L13 6L15 8C12 12 4 12 1 6Z" fill="#ff9cc0" stroke="#d3547f"/></svg>',
 oil:'<svg viewBox="0 0 12 12"><circle cx="6" cy="6" r="5" fill="#ffc935" stroke="#a85f00" stroke-width="1.2"/><circle cx="4.3" cy="4" r="1.4" fill="#fff"/></svg>',
 charge:'<svg viewBox="0 0 12 12"><circle cx="6" cy="6" r="5" fill="#c77dff" stroke="#fff" stroke-width="1.4"/></svg>',
 wisp:'<svg viewBox="0 0 40 48"><defs><radialGradient id="wg"><stop offset=".25" stop-color="#6fe0ff" stop-opacity=".75"/><stop offset="1" stop-color="#3b8cff" stop-opacity="0"/></radialGradient></defs><circle cx="20" cy="28" r="20" fill="url(#wg)"/><path d="M24 3C17 9 23 14 26 19C28 17 28 15 28 13C33 19 34 25 32 31A12.500 12.500 0 0 1 8 30C7 23 11 20 12 15C14 17 15 18 15 20C17 14 16 8 24 3Z" fill="#3fb4ff"/><path d="M21 17C20 22 27 25 26 32A6.500 6.500 0 0 1 13 32C13 28 15 27 16 24C17 25 18 26 18 27C20 24 19 20 21 17Z" fill="#f2fdff"/></svg>',
 smoke:'<svg viewBox="0 0 48 48"><defs><radialGradient id="sg"><stop offset=".2" stop-color="#8f86b5"/><stop offset=".62" stop-color="#6a6190" stop-opacity=".85"/><stop offset="1" stop-color="#4b4470" stop-opacity="0"/></radialGradient></defs><circle cx="24" cy="24" r="24" fill="url(#sg)"/></svg>',
 pink:'<svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="7" fill="#ff8cc2" stroke="#b83b78"/><circle cx="5.5" cy="5" r="1.8" fill="#fff"/></svg>'};
const CONFETTI = ['#e5383b','#ffd23f','#2f8dff','#23b26d','#ff8cc2'];
const NOTE = ['#e83e8c','#2f8dff','#23b26d','#ff9a1f'];
/** 입자 그림. 색종이, 물감, 음표는 순서에 따라 색이 다르다 */
function svg(k: string, j: number): string {
  return k ==='paint'?`<svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="7" fill="${CONFETTI[j%5]}" stroke="#3a241a"/><circle cx="5.6" cy="5" r="1.8" fill="#fff"/></svg>`:k==='conf'?`<svg viewBox="0 0 9 12"><rect width="9" height="12" rx="1.5" fill="${CONFETTI[j%5]}"/></svg>`:k==='note'?`<svg viewBox="0 0 24 26"><path d="M9 4L21 1V17" fill="none" stroke="#3a241a" stroke-width="5.4"/><path d="M9 4L21 1V17M9 4V21" fill="none" stroke="${NOTE[j%4]}" stroke-width="3"/><ellipse cx="6" cy="21.5" rx="4.8" ry="3.7" fill="${NOTE[j%4]}" stroke="#3a241a"/><ellipse cx="18" cy="18" rx="4.8" ry="3.7" fill="${NOTE[j%4]}" stroke="#3a241a"/></svg>`:SVG[k];
}

function element(className: string, parent?: HTMLElement, html?: string) {
  const e = document.createElement("div");
  e.className = className;
  if (html) e.innerHTML = html;
  parent?.append(e);
  return e;
}

function picture(src: string, width: number, parent: HTMLElement) {
  const i = new Image();
  i.alt = "";
  i.draggable = false;
  i.src = src;
  i.style.width = `${width}px`;
  parent.append(i);
  return i;
}

const polygon = (s: string) =>
  `path('${s.split("|").map((q) => `M${q.trim().split(" ").map((a) => a.replace(",", " ")).join("L")}Z`).join("")}')`;

/**
 * root 안에 장면을 만들고 draw(t)를 돌려준다.
 * urls: bg, bg2, 캐릭터 그림(1..n), 소품 주소
 */
export function createScene(root: HTMLElement, m: Motion, urls: { bg: string; bg2: string; frames: string[]; prop: (name: string) => string }, sizes: SceneSizes, propSizes: Record<string, number>, gender: "f" | "m") {
  root.replaceChildren();
  const bw = m.bw || 390;
  const world = element(css.world, root);
  const bh = bw * (sizes.bg as number);
  const background = (src: string) => {
    const e = element(css.bg, world);
    e.style.cssText = `width:${bw}px;height:${bh}px;left:${m.bx || 0}px;top:${m.off}px;background-image:url(${src})`;
    return e;
  };
  background(urls.bg);
  const bg2 = m.bg2 && background(urls.bg2);
  const beam2 = m.beam2 && element(css.beam2, world);
  const beam = m.beam && element(css.beam, world);
  const lights = m.lights && element(css.lights, world, "<i></i><i></i>");
  const effectsBack = element(css.layer, world);
  const shadow = m.sh && element(css.shadow, world);
  const back = element(css.layer, world);
  const climber = element(css.climber, world);
  const front = element(css.layer, world);

  const headWidth = HEAD * m.c;
  const frames = urls.frames.map((src, i) => {
    const [w, h, head, foot, hand] = sizes[`${i + 1}-${gender}`] as Size;
    const k = headWidth / head;
    const e = element(css.frame, climber);
    picture(src, w * k, e);
    const ax = m.a === "c" || m.ctr ? 0.5 : m.a === "t" ? hand : foot;
    const ay = m.a === "c" ? 0.5 : m.a === "t" ? 0 : 1;
    e.style.transform = `translate(${-ax * w * k}px,${-ay * h * k}px)`;
    return e;
  });

  const props = (m.pr ?? []).map((p): [HTMLElement, MotionProp] => {
    const e = element(css.prop, p.att ? climber : p.back || (m.fg && !m.propsInFront) ? back : front);
    if (p.txt) element(css.count, e).textContent = p.txt;
    if (!p.i || !p.w) return [e, p];
    const h = p.w * propSizes[p.i];
    const i = picture(urls.prop(p.i), p.w, e);
    i.style.transform = `translate(${-p.w * (p.ax ?? 0.5)}px,${p.i === "receipt" ? 0 : -h * (p.ay ?? 0.5)}px)`;
    if (p.t10) element(css.ten, e, "10").style.cssText = `left:${-p.w / 2}px;width:${p.w}px;top:${-h / 2 + h * 0.29}px`;
    return [e, p];
  });
  if (m.backOnTop) front.append(back);
  if (m.fg) {
    background(urls.bg).style.clipPath = polygon(m.fg);
    if (m.frontOnTop) world.append(front);
  }

  const effectsFront = element(css.layer, world);
  const particles = (m.fx ?? []).flatMap((q, qi) => {
    const effect = FX[q.k];
    return Array.from({ length: q.n }, (_, j) => {
      const width = effect.width * (q.sm ? 0.6 : 1);
      const isProp = effect.art.startsWith("p-");
      const e = element(css.particle, q.back ? effectsBack : effectsFront, isProp ? "" : svg(effect.art, j));
      if (isProp) picture(urls.prop(effect.art.slice(2)), width, e);
      else (e.firstChild as SVGElement).style.width = `${width}px`;
      return { e, q, effect, j, id: qi * 50 + j, width };
    });
  });
  const dark = m.dark && element(css.dark, world);

  let shown = -1;
  return (t: number) => {
    const c = m.ch;
    let f = at(c.f, t, 1, true) - 1;
    if (m.lf && t > m.T) {
      const [a, b, every] = m.lf;
      f = (Math.floor(t / every) % 2 ? a : b) - 1;
    }
    if (f !== shown) {
      frames.forEach((e, i) => { e.style.visibility = i === f ? "visible" : "hidden"; });
      shown = f;
    }

    // 결과가 나온 뒤에는 숨 쉬듯 조금씩 움직인다
    const idle = Math.max(0, t - m.T - 0.6);
    const x = at(c.x, t, 195);
    const y = at(c.y, t, 500);
    const s = at(c.s, t, 1);
    const sway = m.loop === "sway" ? 2.2 * Math.sin(idle * 1.6) : m.a === "t" ? 3 * Math.sin(idle * 1.8) : 0;
    const breath = m.a === "t" ? 1 : 1 + 0.012 * Math.sin(idle * 3.2);
    const drift = m.float || (m.a === "c" && !m.sh) ? 5 * Math.sin(idle * 1.7) : 0;
    climber.style.transform = `translate(${x}px,${y + drift}px) rotate(${at(c.r, t, 0) + sway}deg) scale(${s * at(c.sx, t, 1) * (at(c.fl, t, 0, true) ? -1 : 1)},${s * at(c.sy, t, 1) * breath})`;
    if (shadow) {
      const ground = at(c.g, t, m.sh!);
      const up = Math.max(0, ground - (m.a === "c" ? y + 110 : y));
      const size = Math.max(0.35, 1 - up / 260) * s;
      shadow.style.transform = `translate(${x}px,${ground}px) scale(${size},${size})`;
      shadow.style.opacity = `${Math.max(0.12, 0.34 - up / 900)}`;
    }
    for (const [e, p] of props) {
      const size = at(p.s, t, 1);
      e.style.transform = `translate(${at(p.x, t, 0)}px,${at(p.y, t, 0)}px) rotate(${at(p.r, t, 0)}deg) scale(${size * at(p.sx, t, 1) * (at(p.fl, t, 0) ? -1 : 1)},${size * at(p.sy, t, 1)})`;
      e.style.opacity = `${at(p.o, t, 1)}`;
      if (p.wipe) (e.firstChild as HTMLElement).style.clipPath = `inset(0 ${100 - at(p.wipe, t, 100)}% 0 0)`;
    }
    for (const { e, q, effect, j, id, width } of particles) {
      const start = q.t + (effect.abs ? random(id + 2) * 0.5 : j * (effect.gap ?? 0));
      const p = (t - start) / effect.life;
      if (p <= 0 || p >= 1) { e.style.opacity = "0"; continue; }
      const [dx, dy, size, opacity, turn = 0] = effect.at(id, p, q);
      e.style.opacity = `${opacity}`;
      e.style.transform = `translate(${(effect.abs ? 0 : q.x ?? 0) + dx - width / 2}px,${(effect.abs ? 0 : q.y ?? 0) + dy - width / 2}px) rotate(${turn}deg) scale(${size * (q.dir === -1 ? -1 : 1)},${size})`;
    }
    if (bg2) bg2.style.opacity = `${at(m.bg2, t, 0)}`;
    if (dark) dark.style.opacity = `${at(m.dark, t, 0)}`;
    if (beam) beam.style.opacity = `${at(m.beam, t, 0)}`;
    if (beam2) beam2.style.opacity = `${at(m.beam2, t, 0)}`;
    if (lights) [...lights.children].forEach((e, k) => { (e as HTMLElement).style.transform = `rotate(${(k ? 1 : -1) * (14 + 12 * Math.sin(t * 4.2 + k))}deg)`; });
    const shake = m.shake;
    world.style.transform = shake && t > shake[0] && t < shake[1]
      ? `translate(${shake[2] * Math.sin(t * 95) * (shake[1] - t)}px,${shake[2] * Math.cos(t * 81) * (shake[1] - t)}px) scale(1.05)`
      : "";
  };
}
