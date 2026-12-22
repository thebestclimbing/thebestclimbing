"use client";

import { useEffect, useRef, useState } from "react";
import Script from "next/script";
import { createClient } from "@/lib/supabase/client";
import type { RealtimeChannel } from "@supabase/supabase-js";
import type { ScHostPadInfo } from "./bridge-types";

const SOLO_START_BTN_HEIGHT = 36;

function randomRoomCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "";
  for (let i = 0; i < 6; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}

export default function KioskClient({
  solo,
}: {
  /** 지정하면 QR/Realtime 없이, 이 디바이스 하나로 로컬 솔로 플레이를 한다 */
  solo?: { profileId: string; name: string };
} = {}) {
  const [bridgeReady, setBridgeReady] = useState(false);
  const [showGreeting, setShowGreeting] = useState(false);
  const [needsRotate, setNeedsRotate] = useState(false);
  const [soloMode, setSoloMode] = useState("lobby");
  const [startBtnTop, setStartBtnTop] = useState<number | null>(null);
  const channelRef = useRef<RealtimeChannel | null>(null);
  const soloInputCbRef = useRef<((slot: 1 | 2, down: boolean) => void) | null>(null);
  const soloStartCbRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    function checkOrientation() {
      setNeedsRotate(window.innerWidth < 900 && window.innerHeight > window.innerWidth);
    }
    // "시작" 버튼이 로고와 패널 사이 빈 공간에 오도록, 실제로 렌더링된(scale·중앙정렬이
    // 반영된) #stage의 화면 좌표를 직접 읽어 계산한다 — 고정 비율(%)로는 창 가로세로
    // 비율에 따라 패널과 겹칠 수 있다.
    function measureStartBtnTop() {
      const stage = document.getElementById("stage");
      if (!stage) return;
      const rect = stage.getBoundingClientRect();
      // 버튼의 "아래쪽 끝"이 패널 시작선(stage 좌표 y=250) 위 여백에 오도록, 버튼의
      // 고정 높이(SOLO_START_BTN_HEIGHT)만큼 위로 올려서 top을 계산한다.
      setStartBtnTop(rect.top + rect.height * (238 / 1080) - SOLO_START_BTN_HEIGHT);
    }
    function handleResize() {
      checkOrientation();
      measureStartBtnTop();
    }
    handleResize();
    setTimeout(measureStartBtnTop, 0);
    setTimeout(measureStartBtnTop, 300);
    window.addEventListener("resize", handleResize);
    window.addEventListener("orientationchange", handleResize);
    return () => {
      window.removeEventListener("resize", handleResize);
      window.removeEventListener("orientationchange", handleResize);
    };
  }, []);

  useEffect(() => {
    try {
      if (!localStorage.getItem("sc_greeting_shown")) setShowGreeting(true);
    } catch {}
  }, []);

  function dismissGreeting() {
    setShowGreeting(false);
    try {
      localStorage.setItem("sc_greeting_shown", "1");
    } catch {}
  }

  useEffect(() => {
    if (solo) {
      window.SC_HOST = {
        get roomCode() {
          return "SOLO";
        },
        get padUrl() {
          return "";
        },
        onPadChange(cb) {
          // 폰 없이 바로 1P 자리에 "입장"한 것으로 취급한다.
          // game.js 자체의 부팅 시퀀스(connect→updLobby→renderRank...)와 같은 콜스택에서
          // 동기적으로 실행되면 레이스가 생겨 로비 UI가 비어버릴 수 있어 다음 틱으로 미룬다.
          setTimeout(() => cb(1, { profileId: solo.profileId, name: solo.name }), 0);
        },
        onInput(cb) {
          soloInputCbRef.current = cb;
        },
        onStart(cb) {
          soloStartCbRef.current = cb;
        },
        sendMode(slot, mode) {
          if (slot !== 1) return;
          setSoloMode((mode as { mode?: string }).mode ?? "lobby");
        },
        sendFx() {},
        sendStat() {},
        async endRound() {},
        padProfile() {
          return solo.profileId;
        },
      };
      setBridgeReady(true);
      return;
    }

    const supabase = createClient();
    const seatOwner: Record<1 | 2, string | null> = { 1: null, 2: null };
    const seatInfo: Record<1 | 2, ScHostPadInfo | null> = { 1: null, 2: null };
    const padChangeCbs: ((slot: 1 | 2, info: ScHostPadInfo | null) => void)[] = [];
    const inputCbs: ((slot: 1 | 2, down: boolean) => void)[] = [];
    const startCbs: (() => void)[] = [];
    const roomCode = randomRoomCode();

    function slotOf(profileId: string): 1 | 2 | null {
      if (seatOwner[1] === profileId) return 1;
      if (seatOwner[2] === profileId) return 2;
      return null;
    }

    function sendTo(slot: 1 | 2, msg: Record<string, unknown>) {
      channelRef.current?.send({ type: "broadcast", event: "msg", payload: { ...msg, to: slot } });
    }

    function broadcastSeat(profileId: string, slot: 0 | 1 | 2) {
      channelRef.current?.send({
        type: "broadcast",
        event: "msg",
        payload: { t: "seat", profileId, slot },
      });
    }

    function assignSeat(profileId: string, info: ScHostPadInfo, preferredSlot?: number) {
      const existing = slotOf(profileId);
      if (existing) {
        broadcastSeat(profileId, existing);
        return;
      }
      const order: (1 | 2)[] = preferredSlot === 2 ? [2, 1] : [1, 2];
      for (const slot of order) {
        if (!seatOwner[slot]) {
          seatOwner[slot] = profileId;
          seatInfo[slot] = info;
          broadcastSeat(profileId, slot);
          for (const cb of padChangeCbs) cb(slot, info);
          return;
        }
      }
      broadcastSeat(profileId, 0);
    }

    function openChannel(code: string) {
      const channel = supabase.channel(`speed-climbing:${code}`);
      channel.on("broadcast", { event: "msg" }, ({ payload }: { payload: Record<string, unknown> }) => {
        if (payload.t === "input") {
          const slot = slotOf(payload.from as string);
          if (slot) for (const cb of inputCbs) cb(slot, payload.down as boolean);
        } else if (payload.t === "start") {
          for (const cb of startCbs) cb();
        }
      });
      channel.on(
        "presence",
        { event: "join" },
        ({ key, newPresences }: { key: string; newPresences: unknown[] }) => {
          const info = newPresences[newPresences.length - 1] as { name?: string; preferredSlot?: number };
          assignSeat(key, { profileId: key, name: info.name ?? "" }, info.preferredSlot);
        }
      );
      channel.on("presence", { event: "leave" }, ({ key }: { key: string }) => {
        const slot = slotOf(key);
        if (!slot) return;
        seatOwner[slot] = null;
        seatInfo[slot] = null;
        for (const cb of padChangeCbs) cb(slot, null);
      });
      channel.subscribe();
      channelRef.current = channel;
    }

    openChannel(roomCode);

    window.SC_HOST = {
      get roomCode() {
        return roomCode;
      },
      get padUrl() {
        return `${window.location.origin}/games/speed-climbing/pad?room=${roomCode}`;
      },
      onPadChange(cb) {
        padChangeCbs.push(cb);
      },
      onInput(cb) {
        inputCbs.push(cb);
      },
      onStart(cb) {
        startCbs.push(cb);
      },
      sendMode(slot, mode) {
        sendTo(slot, { t: "mode", ...mode });
      },
      sendFx(slot, k) {
        sendTo(slot, { t: "fx", k });
      },
      sendStat(slot, stat) {
        sendTo(slot, { t: "st", ...stat });
      },
      async endRound(resultsBySlot) {
        // 방 코드를 바꾸거나 폰 연결을 끊지 않는다 — 라운드가 끝나도 같은 폰이 QR을
        // 다시 찍을 필요 없이 이어서 플레이할 수 있어야 한다. game.js의 toLobby()가
        // 로비로 돌아가면서 pushModes()를 호출해 이 채널로 'lobby' 모드를 다시 보내므로
        // 폰은 자연스럽게 로비 화면(시작 버튼)으로 복귀한다.
        for (const slot of [1, 2] as const) {
          if (!seatOwner[slot]) continue;
          sendTo(slot, { t: "signed_out", result: (resultsBySlot as Record<string, unknown>)[slot] ?? null });
        }
      },
      padProfile(slot) {
        return seatInfo[slot]?.profileId ?? null;
      },
    };
    setBridgeReady(true);

    return () => {
      if (channelRef.current) supabase.removeChannel(channelRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function handleSoloPress() {
    soloInputCbRef.current?.(1, true);
  }
  function handleSoloRelease() {
    soloInputCbRef.current?.(1, false);
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          window.SC_toLobby?.();
          window.location.href = "/games/speed-climbing";
        }}
        style={{
          position: "fixed",
          top: "max(16px, env(safe-area-inset-top))",
          left: "max(16px, env(safe-area-inset-left))",
          zIndex: 50,
          display: "inline-flex",
          alignItems: "center",
          gap: 6,
          borderRadius: 999,
          border: "4px solid var(--ink)",
          background: "var(--cream)",
          color: "var(--ink)",
          fontFamily: "POP, Pretendard, 'Malgun Gothic', sans-serif",
          fontSize: 15,
          padding: "8px 16px",
          boxShadow: "0 5px 0 rgba(0,0,0,.35)",
          cursor: "pointer",
        }}
      >
        ✕ 나가기
      </button>
      {needsRotate && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 20000,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: 20,
            background: "#1a0f08",
            color: "#fff",
            fontFamily: "POP, Pretendard, 'Malgun Gothic', sans-serif",
            textAlign: "center",
            padding: 24,
          }}
        >
          <div style={{ fontSize: 64 }}>📱↻</div>
          <p style={{ fontSize: 24, lineHeight: 1.5 }}>
            화면을 가로로
            <br />
            돌려주세요
          </p>
        </div>
      )}
      {showGreeting && (
        <div
          onClick={() => dismissGreeting()}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 9999,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            background: "rgba(26,15,8,.72)",
            fontFamily: "POP, Pretendard, 'Malgun Gothic', sans-serif",
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              background: "var(--cream)",
              border: "6px solid var(--ink)",
              borderRadius: 28,
              boxShadow: "0 10px 0 rgba(74,42,20,.55), inset 0 -8px 0 #efdfc4",
              padding: "40px 56px",
              textAlign: "center",
              maxWidth: "80vw",
            }}
          >
            <p style={{ fontSize: 40, lineHeight: 1.4, color: "var(--ink)" }}>
              <span style={{ color: "var(--o)" }}>변혜빈</span> 등반이나 해라!!
            </p>
            <button
              type="button"
              onClick={() => dismissGreeting()}
              style={{
                marginTop: 24,
                border: "5px solid var(--ink)",
                borderRadius: 22,
                background: "var(--o)",
                color: "#fff",
                font: "inherit",
                fontSize: 26,
                padding: "10px 40px",
                boxShadow: "0 7px 0 rgba(0,0,0,.35)",
                cursor: "pointer",
              }}
            >
              확인
            </button>
          </div>
        </div>
      )}
      {!solo && (
        <a
          href="/games/speed-climbing/solo"
          style={{
            position: "fixed",
            top: "max(16px, env(safe-area-inset-top))",
            right: "max(16px, env(safe-area-inset-right))",
            zIndex: 50,
            display: "inline-flex",
            alignItems: "center",
            gap: 6,
            borderRadius: 999,
            border: "4px solid var(--ink)",
            background: "var(--cream)",
            color: "var(--ink)",
            fontFamily: "POP, Pretendard, 'Malgun Gothic', sans-serif",
            fontSize: 15,
            padding: "8px 16px",
            boxShadow: "0 5px 0 rgba(0,0,0,.35)",
            textDecoration: "none",
          }}
        >
          QR 없이 혼자 하기 →
        </a>
      )}
      <div id="stage" className="lobby">
        <canvas id="cv" width={1920} height={1080} />
        <div id="lobby">
          <div id="logo">
            <h1>
              스피드 <b>클라이밍</b>
            </h1>
            <br />
            <p id="logoSub">15m 벽, 누가 먼저 버저를 칠까?</p>
          </div>
          <div id="qrTicket" className="panel" style={solo ? { display: "none" } : undefined}>
            <small>참가 QR</small>
            <h3>폰으로 찍으세요!</h3>
            <div id="qr">QR 준비 중</div>
            <p id="padCount">먼저 찍은 사람이 1P</p>
            <p id="url" />
          </div>
          <div id="howto" className="panel">
            <h3>휴대폰 버튼 하나로 오르기</h3>
            <ol>
              <li>
                <i id="hw1" />
                <b>꾹 누르면</b>
                <br />몸이 빙글 돌아요
              </li>
              <li>
                <i id="hw2" />
                손이 홀드에 닿을 때
                <br />
                <b>손을 떼면 탁!</b>
              </li>
              <li>
                <i id="hw3" />
                <span id="hw3t">
                  반복해서 꼭대기
                  <br />
                  <b>버저</b>를 치면 완등!
                </span>
              </li>
            </ol>
          </div>
          <div id="seats">
            <div className="seat" id="seat1" />
            <div className="seat" id="seat2" />
          </div>
          <div id="startHint" />
          <div id="modeSel" />
          <div id="recBoard" className="panel" />
          <button id="setBtn">⚙ 세부 설정 (S)</button>
        </div>
        <div id="result" className="hide" />
        <div id="settings" className="hide" />
        <div id="sound" className="hide">
          화면을 한 번 누르면 소리가 켜져요
        </div>
      </div>
      {solo && soloMode === "lobby" && (
        <button
          type="button"
          onClick={() => soloStartCbRef.current?.()}
          style={{
            position: "fixed",
            top: startBtnTop == null ? "23%" : `${startBtnTop}px`,
            left: "50%",
            transform: "translateX(-50%)",
            zIndex: 50,
            minWidth: 120,
            height: SOLO_START_BTN_HEIGHT,
            borderRadius: 999,
            border: "3px solid var(--ink)",
            background: "var(--o)",
            color: "#fff",
            fontFamily: "POP, Pretendard, 'Malgun Gothic', sans-serif",
            fontSize: 15,
            padding: "0 20px",
            boxShadow: "0 5px 0 rgba(0,0,0,.35)",
          }}
        >
          시작
        </button>
      )}
      {solo && (soloMode === "ready" || soloMode === "climb") && (
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            handleSoloPress();
          }}
          onPointerUp={handleSoloRelease}
          onPointerCancel={handleSoloRelease}
          onPointerLeave={handleSoloRelease}
          style={{
            position: "fixed",
            left: "50%",
            bottom: "max(24px, calc(env(safe-area-inset-bottom) + 16px))",
            transform: "translateX(-50%)",
            zIndex: 50,
            width: 100,
            height: 100,
            borderRadius: "50%",
            border: "6px solid var(--ink)",
            background: "var(--o)",
            color: "#fff",
            fontFamily: "POP, Pretendard, 'Malgun Gothic', sans-serif",
            fontSize: 36,
            fontWeight: "bold",
            boxShadow: "0 8px 0 rgba(0,0,0,.35)",
            touchAction: "none",
          }}
        >
          G
        </button>
      )}
      {bridgeReady && (
        <>
          <Script src="/games/speed-climbing/vendor/qrcode.js" strategy="afterInteractive" />
          <Script src="/games/speed-climbing/bgm.js" strategy="afterInteractive" />
          <Script src="/games/speed-climbing/game.js" strategy="afterInteractive" />
        </>
      )}
    </>
  );
}
