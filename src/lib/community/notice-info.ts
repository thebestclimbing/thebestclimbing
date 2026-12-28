const LABELS = ["일시", "장소", "숙소"];
const LINE = new RegExp(`^\\s*(${LABELS.join("|")})\\s*[:：;]\\s*(\\S.*?)\\s*$`);
/** 이보다 긴 내용은 표에 넣으면 읽기 어려워 본문에 둔다 */
const MAX = 40;

/** 등반공지 본문의 "일시 : …" 줄을 표로 꺼내고 나머지를 본문으로 돌려준다. */
export function parseNoticeInfo(body: string): { info: { label: string; value: string }[]; rest: string } {
  const found = new Map<string, string>();
  const rest = body.split(/\r?\n/).filter((line) => {
    const m = LINE.exec(line);
    if (!m || found.has(m[1]) || m[2].length > MAX) return true;
    found.set(m[1], m[2]);
    return false;
  });
  return {
    info: LABELS.flatMap((label) => (found.has(label) ? [{ label, value: found.get(label)! }] : [])),
    rest: rest.join("\n").replace(/\n{3,}/g, "\n\n").trim(),
  };
}

/** "참석할게요" 버튼이 남기는 댓글 */
export const ATTEND = "참석할게요!";
