"use client";

import { X } from "lucide-react";
import { card, Select, smallButton } from "@/components/ui/kit";
import { MemberPicker } from "@/components/ui/MemberPicker";

export interface DispatchVehicleOption {
  id: string;
  model: string;
  seatCount: number;
  ownerName: string;
}

export interface DispatchMemberOption {
  id: string;
  name: string;
}

export interface DispatchEntry {
  vehicleId: string;
  passengerIds: string[];
}

export function DispatchManager({
  availableVehicles,
  availableMembers,
  dispatches,
  onChange,
}: {
  availableVehicles: DispatchVehicleOption[];
  availableMembers: DispatchMemberOption[];
  dispatches: DispatchEntry[];
  onChange: (next: DispatchEntry[]) => void;
}) {
  const usedVehicleIds = new Set(dispatches.map((d) => d.vehicleId));
  const selectableVehicles = availableVehicles.filter((v) => !usedVehicleIds.has(v.id));
  const assignedMemberIds = new Set(dispatches.flatMap((d) => d.passengerIds));

  function addVehicle(vehicleId: string) {
    if (!vehicleId) return;
    onChange([...dispatches, { vehicleId, passengerIds: [] }]);
  }

  function removeVehicle(vehicleId: string) {
    onChange(dispatches.filter((d) => d.vehicleId !== vehicleId));
  }

  function addPassenger(vehicleId: string, profileId: string) {
    if (!profileId) return;
    onChange(
      dispatches.map((d) =>
        d.vehicleId === vehicleId ? { ...d, passengerIds: [...d.passengerIds, profileId] } : d
      )
    );
  }

  function removePassenger(vehicleId: string, profileId: string) {
    onChange(
      dispatches.map((d) =>
        d.vehicleId === vehicleId
          ? { ...d, passengerIds: d.passengerIds.filter((id) => id !== profileId) }
          : d
      )
    );
  }

  return (
    <section className={`${card} p-[18px] md:p-[22px]`}>
      <h2 className="mb-3 text-[18px] font-semibold text-[var(--chalk)]">배차 관리</h2>
      <Select aria-label="차량 추가" value="" onChange={(e) => addVehicle(e.target.value)}>
        <option value="">+ 차량 추가</option>
        {selectableVehicles.map((v) => <option key={v.id} value={v.id}>{v.ownerName} · {v.model} ({v.seatCount}인승)</option>)}
      </Select>
      {dispatches.length === 0 && <p className="mt-3 text-[14px] text-[var(--chalk-muted)]">추가한 차량이 없어요</p>}
      <ul className="divide-y divide-[#e3e9e5]">
        {dispatches.map((entry) => {
          const vehicle = availableVehicles.find((v) => v.id === entry.vehicleId);
          if (!vehicle) return null;
          return (
            <li key={entry.vehicleId} className="py-4 last:pb-0">
              <div className="flex items-center justify-between gap-3">
                <p className="min-w-0 text-[15px] font-semibold text-[var(--chalk)]">{vehicle.ownerName} · {vehicle.model} <span className="whitespace-nowrap text-[13px] font-normal text-[var(--chalk-muted)]">{entry.passengerIds.length}/{vehicle.seatCount}명</span></p>
                <button type="button" onClick={() => removeVehicle(entry.vehicleId)} className={smallButton.danger}>차량 제거</button>
              </div>
              {entry.passengerIds.length > vehicle.seatCount && <p role="alert" className="mt-1 text-[13px] text-[#d63b40]">탑승 인원이 좌석 수({vehicle.seatCount}석)를 넘었어요</p>}
              {entry.passengerIds.length > 0 && (
                <ul className="mt-2.5 flex flex-wrap gap-2">
                  {entry.passengerIds.map((pid) => {
                    const name = availableMembers.find((m) => m.id === pid)?.name ?? "알수없음";
                    return (
                      <li key={pid} className="inline-flex h-9 items-center rounded-full bg-[var(--primary-muted)] pl-3.5 text-[13px] font-semibold text-[var(--primary)]">
                        {name}<button type="button" onClick={() => removePassenger(entry.vehicleId, pid)} aria-label={`${name} 빼기`} className="flex h-9 w-9 items-center justify-center"><X className="h-3.5 w-3.5" aria-hidden /></button>
                      </li>
                    );
                  })}
                </ul>
              )}
              <div className="mt-2.5"><MemberPicker members={availableMembers.filter((m) => !assignedMemberIds.has(m.id))} onSelect={(m) => addPassenger(entry.vehicleId, m.id)} label={`${vehicle.model} 탑승자`} placeholder="+ 탑승자 검색" /></div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
