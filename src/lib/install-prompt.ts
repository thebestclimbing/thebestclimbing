"use client";

import { useSyncExternalStore } from "react";

/** 크롬이 "앱으로 설치"를 준비되면 한 번 알려준다. 어느 화면에서 와도 놓치지 않게 AppShell이 이 파일을 불러온다. */
type InstallPrompt = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

let saved: InstallPrompt | null = null;
const listeners = new Set<() => void>();
const set = (next: InstallPrompt | null) => {
  saved = next;
  listeners.forEach((l) => l());
};

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    set(e as InstallPrompt);
  });
  window.addEventListener("appinstalled", () => set(null));
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
};

export const useInstallPrompt = () => useSyncExternalStore(subscribe, () => saved, () => null);

/** 설치 창은 한 번만 띄울 수 있어서 쓰고 나면 비운다. */
export async function showInstallPrompt(): Promise<void> {
  const prompt = saved;
  if (!prompt) return;
  await prompt.prompt();
  await prompt.userChoice;
  set(null);
}
