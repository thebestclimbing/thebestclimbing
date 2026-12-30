import { after } from "next/server";
import { evaluateMember, type Admin } from "@/lib/gamification/server";
import { loadDevices, pushPublicKey, sendPush } from "./send";

/** 화면 밖에서(출석 태블릿 등) 받은 칭호를 알린다. */
export function notifyTitles(admin: Admin, profileId: string, titles: string[]) {
  if (titles.length === 0) return;
  after(() => sendPush(admin, [profileId], "title", { title: "새 칭호를 받았어요", body: titles.join(", "), url: "/exercise/challenges", tag: "title" }));
}

/** 새로 공개한 챌린지를 이미 달성한 회원에게 알린다. 칭호 저장과 축하 화면은 회원이 접속했을 때 한다. */
export function notifyPublished(admin: Admin, challenge: { id: string; title: string }) {
  if (!pushPublicKey()) return;
  after(async () => {
    try {
      const members = [...new Set((await loadDevices(admin, "all", "title")).map((d) => d.profile_id))];
      for (let i = 0; i < members.length; i += 5) {
        await Promise.all(members.slice(i, i + 5).map(async (id) => {
          const { states, ownedIds } = await evaluateMember(admin, id);
          if (ownedIds.has(challenge.id) || !states.some((s) => s.id === challenge.id && s.achieved)) return;
          await sendPush(admin, [id], "title", { title: "새 칭호를 받을 수 있어요", body: `${challenge.title} · 눌러서 확인해 보세요`, url: "/", tag: "title" });
        }));
      }
    } catch (e) {
      console.error("[notifyPublished]", e);
    }
  });
}
