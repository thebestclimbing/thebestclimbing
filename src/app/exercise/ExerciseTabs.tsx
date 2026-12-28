import { Segmented } from "@/components/ui/kit";

const TABS = [
  { key: "log", href: "/exercise", label: "일지" },
  { key: "stamps", href: "/exercise/stamps", label: "스탬프" },
  { key: "challenges", href: "/exercise/challenges", label: "챌린지" },
];

export default function ExerciseTabs({ current }: { current: "log" | "stamps" | "challenges" }) {
  return <Segmented label="내 등반" items={TABS} value={current} className="mb-4 md:mb-5" />;
}
