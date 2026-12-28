import { redirect } from "next/navigation";

/** 피드는 커뮤니티 > 이야기로 합쳤다. */
export default function FeedPage() {
  redirect("/board?type=photo");
}
