import { card } from "@/components/ui/kit";

export type Dispatch = { vehicleModel: string; ownerName: string; passengerNames: string[] };

export function DispatchDisplay({ dispatches }: { dispatches: Dispatch[] }) {
  if (dispatches.length === 0) return null;
  return (
    <section className={`${card} p-[18px] md:p-[22px]`}>
      <h2 className="text-[18px] font-semibold text-[var(--chalk)]">배차 현황</h2>
      <ul className="mt-2 divide-y divide-[#e3e9e5]">
        {dispatches.map((d, i) => (
          <li key={i} className="py-3">
            <p className="text-[15px] font-semibold text-[var(--chalk)]">{d.ownerName} · {d.vehicleModel}</p>
            <p className="mt-1 text-[13px] text-[var(--chalk-muted)]">탑승자 {d.passengerNames.join(", ") || "없음"}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
