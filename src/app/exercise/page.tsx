import { redirect } from "next/navigation";
import { newLogHref } from "@/lib/new-log-href";
import Diary from "./Diary";

export default async function ExercisePage({ searchParams }: { searchParams: Promise<{ route?: string; new?: string }> }) {
  const { route, new: newLog } = await searchParams;
  // 예전 주소(/exercise?new=1&route=...)로 들어온 경우
  if (newLog || route) redirect(newLogHref({ route }));
  return <Diary kind="indoor" />;
}
