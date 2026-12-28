import { redirect } from "next/navigation";

/** 이벤트 목록은 커뮤니티 > 소식으로 합쳤다. */
export default function EventsPage() {
  redirect("/notice?type=event");
}
