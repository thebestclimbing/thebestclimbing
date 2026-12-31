import type { ClimberType } from "@/types/database";
import type { Progress } from "./evaluate";
import type { ClimberLook } from "./look";

export type ChallengeView = {
  id: string;
  title: string;
  description: string;
  message: string;
  kind: "praise" | "tease";
  badgeKey: string | null;
};

export type ChallengeState = ChallengeView & { achieved: boolean; progress: Progress };

export type MemberBadge = { climberType: ClimberType | null; look: ClimberLook; title: string | null; badgeKey: string | null };

export type SaveLogInput = {
  /** 있으면 수정, 없으면 새 기록 */
  logId?: string;
  routeId: string;
  progress: number;
  attempts: number;
  loggedAt: string;
  /** 넘기지 않으면 기존 메모를 그대로 둔다 */
  memo?: string;
};

export type LogKind = "indoor" | "outdoor";

export type LogResult = {
  kind: LogKind;
  logId: string;
  completed: boolean;
  route: { id: string; name: string; grade: string; total: number; motionKey: string | null; stampKey: string | null };
  progress: number;
  /** 완등 인증: 회원이 요청해야 함 / 요청해서 기다리는 중 (점수가 쌓이는 시즌은 저장하면 바로) / 이번 시즌에 이미 인증받아 필요 없음 */
  request: "needed" | "pending" | "certified";
  /** 실내 완등일 때만. 인증을 요청하기 전이라도 이번 완등까지 넣은 수 */
  stamp: { count: number; collected: number; total: number } | null;
  /** 승인되면 받을 점수. 시즌에 없는 코스거나 더 받을 점수가 없으면 null */
  points: number | null;
  climberType: ClimberType | null;
  look: ClimberLook;
  achievements: ChallengeView[];
};

export type SaveLogResponse = { ok: true; result: LogResult } | { ok: false; error: string };

export type ReviewNotice = {
  id: string;
  kind: "approved" | "rejected";
  payload: {
    logKind: LogKind;
    logId: string;
    routeName: string;
    grade: string;
    stampKey?: string | null;
    /** 승인: 이번에 오른 점수 (재완등이면 0) */
    points?: number;
    rankBefore?: number | null;
    rankAfter?: number | null;
    stampCount?: number | null;
    /** 반려: 함께 빠진 칭호 */
    lostTitles?: string[];
  };
};

export type MeResponse =
  | { loggedIn: false }
  | { loggedIn: true; climberType: ClimberType | null; look: ClimberLook; notices: ReviewNotice[]; gained: ChallengeView[] };

export type HomeStamp = {
  routeId: string;
  name: string;
  grade: string;
  stampKey: string | null;
  /** 0이면 아직 못 깬 코스 */
  count: number;
  pending: boolean;
  /** 이번 시즌 점수. 시즌에 없는 코스는 null */
  point: number | null;
};

export type HomeRank = { rank: number; point: number; nextPoint: number | null; hint: string };

export type HomeSummary = {
  name: string;
  climberType: ClimberType | null;
  look: ClimberLook;
  title: string | null;
  titleBadgeKey: string | null;
  collected: number;
  total: number;
  /** 최근 완등한 코스 먼저, 남는 자리는 다음에 도전할 코스 (최대 6개) */
  stamps: HomeStamp[];
  challenges: ChallengeState[];
  suggestion: { id: string; name: string; grade: string; point: number | null } | null;
  /** 진행 중인 시즌이 없으면 null */
  rank: HomeRank | null;
  /** 아직 기록이 없는 회원에게 권할 쉬운 코스. 기록이 있으면 null */
  firstRoutes: { id: string; name: string; grade: string; stampKey: string | null; holds: number }[] | null;
};
