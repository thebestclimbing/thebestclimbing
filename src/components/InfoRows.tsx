/** 왼쪽 이름, 오른쪽 값이 있는 줄 목록 */
export function InfoRows({ rows }: { rows: readonly (readonly [string, string])[] }) {
  return (
    <dl className="divide-y divide-[#e3e9e5]">
      {rows.map(([label, value]) => (
        <div key={label} className="flex h-[47px] items-center justify-between gap-4 text-[15px] font-semibold text-[var(--chalk)]">
          <dt>{label}</dt><dd className="text-right text-[14px]">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
