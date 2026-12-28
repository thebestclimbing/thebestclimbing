import { StampIcon } from "@/components/gamification/StampBadge";
import type { ClimbCard } from "@/lib/community/media";
import { formatMonthDay } from "@/lib/date";

/** "껌 완등 카드 / 12월 23일" */
export function ClimbCardView({ name, stampKey, date }: { name: string; stampKey: string | null; date: string }) {
  return (
    <span className="flex min-w-0 items-center gap-3 text-left">
      <StampIcon name={name} stampKey={stampKey} />
      <span className="min-w-0">
        <span className="block truncate text-[15px] font-semibold text-[var(--chalk)]">{name} 완등 카드</span>
        <span className="mt-0.5 block text-[13px] text-[var(--chalk-muted)]">{formatMonthDay(date)}</span>
      </span>
    </span>
  );
}

export const AttachedClimb = ({ climb }: { climb: ClimbCard }) => <ClimbCardView name={climb.name} stampKey={climb.stamp_key} date={climb.date} />;
