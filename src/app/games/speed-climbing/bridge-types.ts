export interface ScHostPadInfo {
  profileId: string;
  name: string;
}

export interface ScHost {
  readonly roomCode: string;
  readonly padUrl: string;
  onPadChange(cb: (slot: 1 | 2, info: ScHostPadInfo | null) => void): void;
  onInput(cb: (slot: 1 | 2, down: boolean) => void): void;
  onStart(cb: () => void): void;
  sendMode(slot: 1 | 2, mode: Record<string, unknown>): void;
  sendFx(slot: 1 | 2, k: string): void;
  sendStat(slot: 1 | 2, stat: Record<string, unknown>): void;
  endRound(resultsBySlot: Record<string, unknown>): Promise<void>;
  padProfile(slot: 1 | 2): string | null;
}

export interface ScPad {
  readonly slot: 0 | 1 | 2 | null;
  sendDown(): void;
  sendUp(): void;
  sendStart(): void;
}

declare global {
  interface Window {
    SC_HOST: ScHost;
    SC_PAD: ScPad;
    /** game.js가 노출하는 "로비로 돌아가기" 함수 — 진행 중인 라운드를 quit 처리하고 로비로 복귀한다 */
    SC_toLobby?: () => void;
    qrcode: unknown;
  }
}
