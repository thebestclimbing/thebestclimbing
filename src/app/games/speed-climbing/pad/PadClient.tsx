"use client";

import { useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";

type ModeMsg = { mode: string; [key: string]: unknown };

function buildResultHtml(m: {
  solo?: boolean;
  gm?: string;
  fin: boolean;
  rank: number;
  time: number;
  height: number;
  score: number;
  split5: number | null;
  split10: number | null;
  perfect: number;
  good: number;
  falls: number;
  grabs: number;
  best: number | null;
  combo: number;
  todayRank?: number;
  todayOf?: number;
  allRank?: number;
  isNew?: boolean;
}): string {
  const mara = m.gm === "marathon";
  const rf = m.gm === "route";
  const rib = m.solo
    ? mara
      ? "마라톤 기록"
      : m.fin
        ? "완등 성공!"
        : "도전 기록"
    : m.rank === 1
      ? "승리!"
      : m.rank === 0
        ? "무승부!"
        : "아깝다!";
  const rec = mara
    ? `${Number(m.height).toFixed(1)}<small>m</small>`
    : m.fin
      ? `${Number(m.time).toFixed(2)}<small>초</small>`
      : `${Number(m.height).toFixed(1)}<small>m</small>`;
  const row1 = mara
    ? `<div class="row">버틴 시간 · 점수<b>${Number(m.time).toFixed(1)}초 · ${Number(m.score).toLocaleString()}점</b></div>`
    : rf
      ? `<div class="row">잡은 홀드 · 가장 빠른 길<b>${m.grabs}개 · ${m.best ?? "-"}개</b></div>`
      : `<div class="row">5m · 10m 구간<b>${m.split5 != null ? m.split5.toFixed(2) : "-"} · ${m.split10 != null ? m.split10.toFixed(2) : "-"}</b></div>`;
  const rankBlock = m.todayRank
    ? m.isNew
      ? `<div class="rkp">🏆 역대 1등 새 기록!</div>`
      : `<div class="rkp">오늘 <b>${m.todayRank}위</b> / ${m.todayOf}명 · 역대 <b>${m.allRank}위</b></div>`
    : "";
  return `<div class="rib">${rib}</div><div class="rec">${rec}</div>
   ${row1}
   <div class="row">퍼펙트 · 굿<b>${m.perfect} · ${m.good}</b></div><div class="row">${mara ? "잡은 홀드" : "추락"} · 최고 콤보<b>${mara ? m.grabs : m.falls} · ${m.combo}</b></div>
   ${rankBlock}`;
}

export default function PadClient({
  profileId,
  name,
  roomCode,
  preferredSlot,
}: {
  profileId: string;
  name: string;
  roomCode: string;
  preferredSlot: 1 | 2 | null;
}) {
  const [slot, setSlot] = useState<0 | 1 | 2 | null>(null);
  const [connected, setConnected] = useState(false);
  const [enabled, setEnabled] = useState(false);
  const [screen, setScreen] = useState<
    "intro" | "lobby" | "ready" | "climb" | "done" | "spec" | "wait" | "result" | "out"
  >("intro");
  const [pending, setPending] = useState<ModeMsg | null>(null);
  const [gmName, setGmName] = useState("");
  const [countdown, setCountdown] = useState("준비");
  const [stats, setStats] = useState({ m: "0.0m", tm: "0.0", c: 0, flow: false });
  const [judge, setJudge] = useState<{ text: string; color: string } | null>(null);
  const [doneInfo, setDoneInfo] = useState<{ title: string; text: string } | null>(null);
  const [resultHtml, setResultHtml] = useState("");
  const slotRef = useRef<0 | 1 | 2 | null>(null);
  const gripDownRef = useRef(false);
  const enabledRef = useRef(false);

  useEffect(() => {
    const supabase = createClient();
    const channel = supabase.channel(`speed-climbing:${roomCode}`, {
      config: { presence: { key: profileId } },
    });

    function applyMode(m: ModeMsg) {
      setScreen(m.mode as typeof screen);
      if (m.mode === "lobby") {
        setGmName((m.gmName as string) ?? "");
      } else if (m.mode === "ready") {
        const go = (m.go as number) ?? 4;
        const end = performance.now() + go * 1000;
        const tick = () => {
          const r = (end - performance.now()) / 1000;
          setCountdown(r > 3 ? "준비" : r > 0 ? String(Math.ceil(r)) : "GO!");
          if (r > 0) requestAnimationFrame(tick);
        };
        tick();
      } else if (m.mode === "done") {
        if (m.mara) {
          setDoneInfo({
            title: "탈락!",
            text: `${Number(m.height).toFixed(1)}m · ${Number(m.time).toFixed(1)}초 버텼어요\n큰 화면에서 결과를 기다려요`,
          });
        } else {
          setDoneInfo({
            title: m.place === 1 ? "1등 완등!" : "완등!",
            text: `기록 ${Number(m.time).toFixed(2)}초\n큰 화면에서 결과를 기다려요`,
          });
        }
      }
    }

    channel.on("broadcast", { event: "msg" }, ({ payload }: { payload: Record<string, unknown> }) => {
      if (payload.t === "seat" && payload.profileId === profileId) {
        slotRef.current = payload.slot as 0 | 1 | 2;
        setSlot(payload.slot as 0 | 1 | 2);
        return;
      }
      if (payload.to !== slotRef.current) return;
      if (payload.t === "mode") {
        setPending(payload as ModeMsg);
        if (enabledRef.current) applyMode(payload as ModeMsg);
      } else if (payload.t === "fx") {
        const k = payload.k as string;
        if (k === "perfect") setJudge({ text: "PERFECT!", color: "#ffd23f" });
        else if (k === "good") setJudge({ text: "GOOD", color: "#9be36b" });
        else if (k === "miss") setJudge({ text: "MISS!", color: "#ff5a5a" });
        else if (k === "flow") setJudge({ text: "FLOW!", color: "#7ff0ff" });
        setTimeout(() => setJudge(null), 700);
      } else if (payload.t === "st") {
        setStats({
          m: `${(payload.m as number).toFixed(1)}m`,
          tm: (payload.tm as number).toFixed(1),
          c: payload.c as number,
          flow: !!payload.f,
        });
      } else if (payload.t === "signed_out") {
        const result = payload.result as Parameters<typeof buildResultHtml>[0] | null;
        setScreen(result ? "result" : "out");
        if (result) setResultHtml(buildResultHtml(result));
      }
    });
    channel.subscribe(async (status: string) => {
      setConnected(status === "SUBSCRIBED");
      if (status === "SUBSCRIBED") {
        await channel.track({ name, preferredSlot: preferredSlot ?? undefined });
      }
    });

    window.SC_PAD = {
      get slot() {
        return slotRef.current;
      },
      sendDown() {
        channel.send({ type: "broadcast", event: "msg", payload: { t: "input", from: profileId, down: true } });
      },
      sendUp() {
        channel.send({ type: "broadcast", event: "msg", payload: { t: "input", from: profileId, down: false } });
      },
      sendStart() {
        channel.send({ type: "broadcast", event: "msg", payload: { t: "start", from: profileId } });
      },
    };

    return () => {
      supabase.removeChannel(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function enable() {
    enabledRef.current = true;
    setEnabled(true);
    if (pending) {
      setScreen(pending.mode as typeof screen);
    } else {
      setScreen("lobby");
    }
  }

  function gripDown() {
    if (screen !== "climb" && screen !== "ready") return;
    if (gripDownRef.current) return;
    gripDownRef.current = true;
    window.SC_PAD.sendDown();
    try {
      navigator.vibrate?.(12);
    } catch {}
  }
  function gripUp() {
    if (!gripDownRef.current) return;
    gripDownRef.current = false;
    window.SC_PAD.sendUp();
  }

  if (slot === 0) {
    return (
      <div className="scr on">
        <h2>자리가 다 찼어요</h2>
        <p style={{ color: "#fff" }}>1P, 2P 모두 입장했어요. 다음 판을 기다려 주세요.</p>
      </div>
    );
  }

  return (
    <>
      <div id="bar" className={connected ? "" : "off"}>
        <span id="badge">{slot === 2 ? "2P" : "1P"}</span>
        <span id="conn">{connected ? "큰 화면과 연결됨" : "연결하는 중…"}</span>
        <i id="lamp" />
      </div>
      <main>
        {screen === "intro" && (
          <section className="scr on" id="s-intro">
            <h2>스피드 클라이밍</h2>
            <div className="card">
              <p>
                버튼을 <b>꾹 누르면</b> 몸이 빙글 돌고,
                <br />
                손이 다음 홀드에 닿을 때 <b>손을 떼면</b> 잡아요.
                <br />
                반복해서 꼭대기 버저까지!
              </p>
            </div>
            <button className="btn" id="enable" onClick={enable}>
              참가하기
            </button>
            <p className="hint">진동이 켜져 있으면 잡을 때 손맛이 느껴져요</p>
          </section>
        )}
        {screen === "lobby" && (
          <section className="scr on" id="s-lobby">
            <h2>참가 완료!</h2>
            <p id="lobbyTxt" style={{ color: "#fff", whiteSpace: "pre-line" }}>
              {gmName && (
                <>
                  <b style={{ color: "#ffd23f" }}>{gmName} 모드</b>
                  <br />
                </>
              )}
              {slot === 1 ? "준비되면 시작!\n2P를 기다려도 돼요" : "둘 중 누구든\n시작을 누르면 대결!"}
            </p>
            <button className="btn" id="startG" onClick={() => window.SC_PAD.sendStart()}>
              시작!
            </button>
          </section>
        )}
        {screen === "ready" && (
          <section className="scr on" id="s-ready">
            <h2>준비!</h2>
            <div id="cnt">{countdown}</div>
            <div className="card">
              <p>
                <b>손을 떼고</b> 기다려요
                <br />
                &quot;GO!&quot; 전에 누르면 부정 출발 +0.5초
              </p>
            </div>
          </section>
        )}
        {screen === "climb" && (
          <section className="scr on" id="s-climb">
            <div id="stats">
              <div>
                높이
                <b id="stM">{stats.m}</b>
              </div>
              <div>
                시간
                <b id="stT">{stats.tm}</b>
              </div>
              <div>
                콤보
                <b id="stC">{stats.c}</b>
              </div>
            </div>
            <div id="judge" style={{ color: judge?.color }}>
              {judge?.text ?? ""}
            </div>
            <button
              className={`grip${stats.flow ? " flow" : ""}`}
              id="grip"
              onPointerDown={(e) => {
                e.preventDefault();
                gripDown();
              }}
              onPointerUp={gripUp}
              onPointerCancel={gripUp}
            >
              꾹 누르기
              <small>손이 홀드에 닿으면 떼요!</small>
            </button>
          </section>
        )}
        {screen === "done" && doneInfo && (
          <section className="scr on" id="s-done">
            <h2 id="doneH">{doneInfo.title}</h2>
            <div className="card">
              <p id="doneTxt" style={{ whiteSpace: "pre-line" }}>
                {doneInfo.text}
              </p>
            </div>
          </section>
        )}
        {screen === "spec" && (
          <section className="scr on" id="s-spec">
            <h2>이번 판은 구경!</h2>
            <p style={{ color: "#fff" }}>다음 판에 같이 해요</p>
          </section>
        )}
        {screen === "wait" && (
          <section className="scr on" id="s-wait">
            <h2>잠깐만요</h2>
            <p style={{ color: "#fff" }}>큰 화면을 봐 주세요</p>
          </section>
        )}
        {screen === "result" && (
          <section className="scr on" id="s-result">
            <div className="card res" id="resCard" dangerouslySetInnerHTML={{ __html: resultHtml }} />
            <p style={{ color: "#fff" }}>큰 화면이 로비로 돌아가면 이 화면도 자동으로 바뀌어요</p>
          </section>
        )}
        {screen === "out" && (
          <section className="scr on" id="s-out">
            <h2>참가 종료</h2>
            <p style={{ color: "#fff" }}>큰 화면이 로비로 돌아가면 이 화면도 자동으로 바뀌어요</p>
          </section>
        )}
      </main>
    </>
  );
}
