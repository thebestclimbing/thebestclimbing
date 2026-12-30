"use client";

import { useRouter } from "next/navigation";
import { turnOffPush } from "@/lib/push/device";
import { createClient } from "@/lib/supabase/client";

type LogoutButtonProps = {
  className?: string;
  children?: React.ReactNode;
  variant?: "link" | "button";
};

export function LogoutButton({ className, children, variant = "link" }: LogoutButtonProps) {
  const router = useRouter();

  async function handleLogout() {
    // 이 기기로 이전 회원의 알림이 가지 않게 끈다. 오래 걸려도 로그아웃은 막지 않는다
    await Promise.race([turnOffPush().catch(() => {}), new Promise((done) => setTimeout(done, 3000))]);
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/");
    router.refresh();
  }

  const text = children ?? "로그아웃";

  if (variant === "button") {
    return (
      <button
        type="button"
        onClick={handleLogout}
        className={className ?? "rounded-xl px-4 py-3 text-[var(--chalk)] hover:bg-[var(--surface-muted)]"}
      >
        {text}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handleLogout}
      className={className ?? "text-sm text-[var(--chalk-muted)] underline hover:text-[var(--chalk)]"}
    >
      {text}
    </button>
  );
}
