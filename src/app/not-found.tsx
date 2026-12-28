import Link from "next/link";
import { StatusScreen } from "@/components/StatusScreen";
import { button } from "@/components/ui/kit";

export default function NotFound() {
  return (
    <StatusScreen climber="female" pose="wave" title="길을 잘못 들었어요" text="주소가 바뀌었거나 없는 페이지입니다">
      <Link href="/" className={button.primary}>홈으로</Link>
    </StatusScreen>
  );
}
