/** 이름 + 전화번호 뒤 4자리 로그인 규칙. 가입, 로그인, 내 정보 수정이 함께 쓴다. */
const GUEST_DOMAIN = "@guest.local";

/** Supabase 비밀번호는 6자 이상이라 앞에 00을 붙인다 */
export const loginPassword = (tail4: string) => `00${tail4}`;

/** 이메일을 적지 않은 회원의 로그인용 주소 */
export const loginEmail = (email: string | null | undefined, digits: string) => email?.trim().toLowerCase() || `${digits}${GUEST_DOMAIN}`;

/** 화면에 보여줄 이메일. 로그인용으로 만든 주소는 숨긴다 */
export const visibleEmail = (email: string | null | undefined) => (!email || email.toLowerCase().endsWith(GUEST_DOMAIN) ? "" : email);

/** 비어 있거나 실제 이메일 모양이면 true */
export const isEmailOrEmpty = (input: string) => {
  const email = input.trim();
  return email === "" || (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && visibleEmail(email) !== "");
};

/** 로그인 뒤 갈 주소. 다른 사이트로 보내는 주소는 무시한다 */
export function safeNext(next: string | null | undefined): string {
  if (!next || !next.startsWith("/")) return "/";
  try {
    const url = new URL(next, "http://local.invalid");
    return url.origin === "http://local.invalid" ? `${url.pathname}${url.search}${url.hash}` : "/";
  } catch {
    return "/";
  }
}
