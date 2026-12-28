/** 기록하기 화면. 코스를 넘기면 고른 채로 연다. */
export function newLogHref(options: { route?: string; kind?: "outdoor" } = {}) {
  const q = new URLSearchParams();
  if (options.kind) q.set("kind", options.kind);
  if (options.route) q.set("route", options.route);
  const s = q.toString();
  return `/exercise/new${s ? `?${s}` : ""}`;
}
