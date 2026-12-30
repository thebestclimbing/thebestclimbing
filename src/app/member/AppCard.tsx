"use client";

import { Share, SquarePlus } from "lucide-react";
import { useEffect, useState } from "react";
import { button, card, ErrorText } from "@/components/ui/kit";
import { Switch } from "@/components/ui/Switch";
import { showInstallPrompt, useInstallPrompt } from "@/lib/install-prompt";
import { currentSubscription, pushSupported, turnOffPush, turnOnPush } from "@/lib/push/device";
import { PUSH_KIND_LABELS, PUSH_KINDS, type PushKind } from "@/lib/push/kinds";
import { saveDevice, setPushOff } from "./push-actions";

type Device = {
  inApp: "kakao" | "other" | null;
  ios: boolean;
  phone: boolean;
  /** 홈 화면에 추가한 앱으로 열었는지 */
  installed: boolean;
  supported: boolean;
  blocked: boolean;
};

function readDevice(): Device {
  const ua = navigator.userAgent;
  const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  const supported = pushSupported();
  return {
    inApp: /KAKAOTALK/i.test(ua) ? "kakao" : /NAVER\(inapp|Instagram|FBAN|FBAV|Line\//.test(ua) ? "other" : null,
    ios,
    phone: ios || /Android/.test(ua),
    installed: window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true,
    supported,
    blocked: supported && Notification.permission === "denied",
  };
}

const DISCONNECTED = "연결이 불안정해요. 다시 해주세요.";
const note = "mt-1 text-[13px] leading-5 text-[var(--chalk-muted)]";
const title = "text-[15px] font-semibold text-[var(--chalk)]";

/** 앱으로 설치하는 방법과 알림 설정. publicKey가 없으면 알림 부분은 보이지 않는다. hiddenKinds: 센터에서 꺼 둔 알림 */
export function AppCard({ publicKey, offKinds, hiddenKinds, isAdmin }: { publicKey: string | null; offKinds: PushKind[]; hiddenKinds: PushKind[]; isAdmin: boolean }) {
  const [device, setDevice] = useState<Device | null>(null);
  const [on, setOn] = useState(false);
  const [off, setOff] = useState(offKinds);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const canPrompt = useInstallPrompt() !== null;

  useEffect(() => {
    let alive = true;
    (async () => {
      const subscription = publicKey ? await currentSubscription().catch(() => null) : null;
      // 브라우저가 등록 정보를 바꿨을 수 있어, 켜져 있으면 다시 저장해 둔다
      const saved = subscription ? await saveDevice(subscription.toJSON()).catch(() => null) : null;
      if (!alive) return;
      setOn(subscription !== null && saved?.ok !== false);
      setDevice(readDevice());
    })();
    return () => { alive = false; };
  }, [publicKey]);

  async function toggle() {
    if (!publicKey) return;
    setSaving(true);
    setError("");
    try {
      if (on) {
        await turnOffPush();
        setOn(false);
      } else {
        const res = await turnOnPush(publicKey);
        setOn(res.ok);
        if (!res.ok) setError(res.error);
      }
    } catch (e) {
      console.error("[push]", e);
      setError("알림을 켜지 못했어요. 잠시 후 다시 해주세요.");
    }
    setDevice(readDevice());
    setSaving(false);
  }

  async function toggleKind(kind: PushKind) {
    const before = off;
    const next = off.includes(kind) ? off.filter((k) => k !== kind) : [...off, kind];
    setOff(next);
    setSaving(true);
    setError("");
    const res = await setPushOff(next).catch(() => ({ ok: false as const, error: DISCONNECTED }));
    setSaving(false);
    if (res.ok) return;
    setOff(before);
    setError(res.error);
  }

  if (!device) return null;
  const install = device.phone && !device.installed;
  const push = publicKey !== null && !device.inApp && (device.supported || (device.ios && !device.installed));
  if (!install && !push) return null;

  return (
    <section className={`${card} divide-y divide-[#e3e9e5] px-[18px] md:px-[22px]`}>
      {install && (
        <div className="py-[18px]">
          <h2 className={title}>앱으로 설치하기</h2>
          {device.inApp ? (
            <>
              <p className={note}>{device.ios ? "사파리로" : "크롬으로"} 열면 홈 화면에 추가하고 알림도 받을 수 있어요.</p>
              {device.inApp === "kakao"
                ? <a href={`kakaotalk://web/openExternal?url=${encodeURIComponent(window.location.href)}`} className={`${button.soft} mt-3`}>다른 브라우저로 열기</a>
                : <p className={note}>오른쪽 위나 아래 메뉴에서 &ldquo;다른 브라우저로 열기&rdquo;를 눌러 주세요.</p>}
            </>
          ) : device.ios ? (
            <>
              <p className={note}>홈 화면에 추가하면 앱처럼 열리고 알림도 받을 수 있어요.</p>
              <ol className="mt-3 flex flex-col gap-2 text-[14px] text-[var(--chalk)]">
                <li className="flex items-center gap-2">1. 화면의 공유 버튼 <Share className="h-5 w-5 text-[var(--primary)]" aria-label="네모에서 위로 나가는 화살표 모양" />을 눌러요</li>
                <li className="flex items-center gap-2">2. 홈 화면에 추가 <SquarePlus className="h-5 w-5 text-[var(--primary)]" aria-hidden />를 골라요</li>
                <li>3. 홈 화면에 생긴 아이콘으로 열어요</li>
              </ol>
            </>
          ) : canPrompt ? (
            <>
              <p className={note}>홈 화면에서 앱처럼 바로 열 수 있어요.</p>
              <button type="button" onClick={() => showInstallPrompt().catch(() => {})} className={`${button.soft} mt-3`}>설치하기</button>
            </>
          ) : (
            <p className={note}>브라우저 메뉴에서 &ldquo;홈 화면에 추가&rdquo;를 누르면 앱처럼 바로 열 수 있어요.</p>
          )}
        </div>
      )}
      {push && (
        <div className="py-[18px]">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className={title}>알림 받기</h2>
              <p className={note}>
                {!device.supported ? "홈 화면에 추가한 앱에서 켤 수 있어요"
                  : device.blocked ? "알림이 차단되어 있어요. 휴대폰이나 브라우저 설정에서 이 사이트의 알림을 허용해 주세요."
                  : "이 기기로 완등 인증 결과와 센터 소식을 보내드려요"}
              </p>
            </div>
            {device.supported && !device.blocked && <Switch on={on} label="알림 받기" disabled={saving} onToggle={toggle} />}
          </div>
          {on && !device.blocked && (
            <ul className="mt-3 flex flex-col gap-3 rounded-2xl bg-[#f3f5f4] px-4 py-3.5">
              {PUSH_KINDS.filter((k) => !hiddenKinds.includes(k) && (k !== "request" || isAdmin)).map((k) => (
                <li key={k} className="flex items-center justify-between gap-4">
                  <div>
                    <p className="text-[14px] font-semibold text-[var(--chalk)]">{PUSH_KIND_LABELS[k].label}</p>
                    <p className="text-[12px] text-[var(--chalk-muted)]">{PUSH_KIND_LABELS[k].note}</p>
                  </div>
                  <Switch on={!off.includes(k)} label={PUSH_KIND_LABELS[k].label} disabled={saving} onToggle={() => toggleKind(k)} />
                </li>
              ))}
            </ul>
          )}
          <div className="mt-1"><ErrorText>{error}</ErrorText></div>
        </div>
      )}
    </section>
  );
}
