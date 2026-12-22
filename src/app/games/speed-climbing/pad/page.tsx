import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import PadClient from "./PadClient";
import "../../../../../public/games/speed-climbing/pad.css";

export default async function SpeedClimbingPadPage({
  searchParams,
}: {
  searchParams: Promise<{ room?: string; p?: string }>;
}) {
  const { room, p } = await searchParams;
  const roomCode = room ?? "";
  const preferredSlot = p === "1" ? 1 : p === "2" ? 2 : null;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    const next = `/games/speed-climbing/pad?room=${encodeURIComponent(roomCode)}${p ? `&p=${p}` : ""}`;
    redirect(`/login?next=${encodeURIComponent(next)}`);
  }

  const { data: profile } = await supabase.from("profiles").select("name").eq("id", user.id).single();

  if (!roomCode) {
    return (
      <div style={{ padding: 40, color: "#fff", textAlign: "center" }}>
        잘못된 접속이에요. 큰 화면의 QR을 다시 찍어 주세요.
      </div>
    );
  }

  return (
    <PadClient profileId={user.id} name={profile?.name ?? "회원"} roomCode={roomCode} preferredSlot={preferredSlot} />
  );
}
