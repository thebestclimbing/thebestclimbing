import { redirect } from "next/navigation";

export default function FeedNewPage() {
  redirect("/board/new?type=photo");
}
