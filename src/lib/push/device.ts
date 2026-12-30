"use client";

import { removeDevice, saveDevice } from "@/app/member/push-actions";

/** 이 브라우저의 알림 등록. 서비스 워커는 알림을 켤 때만 설치한다. */

export const pushSupported = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

export async function currentSubscription(): Promise<PushSubscription | null> {
  if (!pushSupported()) return null;
  const registration = await navigator.serviceWorker.getRegistration("/");
  return (await registration?.pushManager.getSubscription()) ?? null;
}

function keyBytes(key: string): Uint8Array<ArrayBuffer> {
  const text = atob(key.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(text, (c) => c.charCodeAt(0));
}

/** 버튼을 누른 직후에 불러야 한다. 아이폰은 그때만 권한을 물을 수 있다. */
export async function turnOnPush(publicKey: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const permission = await Notification.requestPermission();
  if (permission !== "granted") return { ok: false, error: permission === "denied" ? "" : "알림을 허용해야 받을 수 있어요." };
  await navigator.serviceWorker.register("/sw.js");
  const registration = await navigator.serviceWorker.ready;
  const options = { userVisibleOnly: true, applicationServerKey: keyBytes(publicKey) };
  const subscription = await registration.pushManager.subscribe(options).catch(async (e) => {
    // 서버 키가 바뀌었으면 예전 등록을 지우고 다시 등록한다
    const old = await registration.pushManager.getSubscription();
    if (!old) throw e;
    await old.unsubscribe();
    return registration.pushManager.subscribe(options);
  });
  const res = await saveDevice(subscription.toJSON());
  if (!res.ok) await subscription.unsubscribe();
  return res;
}

/** 로그아웃하면 이 기기에 이전 회원의 알림이 오지 않게 이것도 부른다. */
export async function turnOffPush(): Promise<void> {
  const subscription = await currentSubscription();
  if (!subscription) return;
  await Promise.allSettled([removeDevice(subscription.endpoint), subscription.unsubscribe()]);
}
