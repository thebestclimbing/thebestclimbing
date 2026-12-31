import type { PointFormula } from "@/lib/season-score";

/**
 * 베스트클라이밍 Supabase DB 타입 정의
 * 기획안 docs/기획안.md 기준
 */

import type { ChallengeCondition } from "@/lib/gamification/evaluate";

export type WallType =
  | "vertical"           // 직벽
  | "slight_overhang"    // 약오버벽
  | "overhang"           // 오버벽
  | "extreme_overhang";  // 극오버

export type OutdoorWallType =
  | "vertical"          // 직벽
  | "left_overhang"     // 좌측오버행
  | "right_overhang"    // 우측오버행
  | "center_overhang";  // 중앙오버행

export type OutdoorLocation = "ilsan" | "munhak";

export type HoldColor =
  | "red" | "orange" | "yellow" | "green" | "blue"
  | "indigo" | "violet" | "white" | "black" | "pink"
  | "gray" | "mint";

export type GradeValue = "5.9" | "10" | "11" | "12" | "13";
export type GradeDetail = "a" | "b" | "c" | "d";

export type RankType = "indoor" | "outdoor";
export type SeasonHalf = "spring" | "winter";

export type ClimberType = "female" | "male";

export type UserRole = "member" | "admin";

export type ReservationStatus = "pending" | "confirmed";

export interface Profile {
  id: string;
  name: string;
  email: string | null;
  phone: string;
  phone_tail4: string; // 출석체크용 뒷 4자리
  membership_start: string | null; // ISO date
  membership_end: string | null;
  membership_paused?: boolean; // 회원권 정지 여부
  role: UserRole;
  climber_type: ClimberType | null;
  climber_look: Record<string, string>; // 부위별 색 (lib/gamification/look.ts)
  title_challenge_id: string | null; // 대표 칭호 (챌린지)
  title_score_tier: number | null; // 대표 칭호 (점수 칭호). 둘 중 하나만 값이 있다
  allow_tease: boolean; // 놀림 칭호 받기
  challenges_synced_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface OutdoorRoute {
  id: string;
  outdoor_location: OutdoorLocation;
  wall_type: OutdoorWallType;
  grade_value: GradeValue;
  grade_detail: GradeDetail;
  hold_color: HoldColor;
  rank_point: number;
  clip_count: number;
  created_at: string;
  updated_at: string;
}

export interface OutdoorExerciseLog {
  id: string;
  profile_id: string;
  outdoor_route_id: string;
  season_id: string;
  progress_clip_count: number;
  attempt_count: number;
  is_completed: boolean;
  completion_requested: boolean;
  is_round_trip: boolean;
  round_trip_count: number;
  logged_at: string;
  rejected_at: string | null; // 인증이 안 된 완등
  reviewed_at: string | null;
  reviewed_by: string | null;
  memo: string | null;
  created_at: string;
  updated_at: string;
}

export interface Route {
  id: string;
  wall_type: WallType;
  grade_value: GradeValue;
  grade_detail: GradeDetail;
  name: string;
  hold_count: number;
  rank_point: number | null;
  motion_key: string | null; // 완등 모션 (없으면 코스 이름으로 찾고, 그래도 없으면 기본 모션)
  stamp_key: string | null; // 스탬프 그림
  archived_at: string | null; // 보관된 코스: 새 기록은 못 남기지만 스탬프는 유지
  created_at: string;
  updated_at: string;
}

export interface ExerciseLog {
  id: string;
  profile_id: string;
  route_id: string;
  season_id: string;
  progress_hold_count: number;
  attempt_count: number;
  is_completed: boolean;
  is_round_trip: boolean;
  round_trip_count: number;
  logged_at: string;
  completion_requested: boolean;
  rejected_at: string | null; // 인증이 안 된 완등
  reviewed_at: string | null;
  reviewed_by: string | null;
  memo: string | null;
  created_at: string;
  updated_at: string;
}

export interface Attendance {
  id: string;
  profile_id: string;
  attended_at: string; // 출석일자
  checked_at: string;  // 체크한 시각
  created_at: string;
}

export interface DailyReservation {
  id: string;
  guest_name: string;
  depositor_name: string;
  reserved_at: string;
  guest_phone: string | null;
  guest_count: number;
  status: ReservationStatus;
  created_at: string;
  updated_at: string;
}

export interface FreeBoardPost {
  id: string;
  author_id: string;
  title: string;
  body: string;
  /** 사진과 완등 카드. 모양은 src/lib/community/media.ts */
  media: unknown[];
  created_at: string;
  updated_at: string;
}

export interface FreeBoardComment {
  id: string;
  post_id: string;
  author_id: string;
  body: string;
  created_at: string;
}

export interface Notice {
  id: string;
  author_id: string;
  title: string;
  body: string;
  popup_yn?: "Y" | "N";
  notice_type: "센터공지" | "등반공지";
  created_at: string;
  updated_at: string;
}

export interface NoticeComment {
  id: string;
  notice_id: string;
  author_id: string;
  body: string;
  created_at: string;
}

export interface MemberVehicle {
  id: string;
  profile_id: string;
  model: string;
  seat_count: number;
  memo: string | null;
  created_at: string;
  updated_at: string;
}

export interface NoticeDispatch {
  id: string;
  notice_id: string;
  vehicle_id: string;
  created_at: string;
}

export interface DispatchPassenger {
  id: string;
  dispatch_id: string;
  notice_id: string;
  profile_id: string;
  created_at: string;
}

export interface PhotoAlbumPost {
  id: string;
  author_id: string;
  title: string;
  body: string;
  images: string[]; // Supabase Storage URL 배열
  created_at: string;
  updated_at: string;
}

export interface RankSeason {
  id: string;
  rank_type: RankType;
  year: number;
  half: SeasonHalf;
  start_month: number;
  end_month: number;
  /** 승인된 완등마다 점수를 쌓는 시즌. false면 코스당 한 번 (2026년까지) */
  stack_points: boolean;
  /** 실내 코스 점수 계산식. null이면 시즌 점수를 직접 입력 */
  point_formula: PointFormula | null;
  created_at: string;
  updated_at: string;
}

export interface RouteSeasonPoint {
  id: string;
  route_id: string;
  season_id: string;
  rank_point: number;
  created_at: string;
  updated_at: string;
}

export interface OutdoorRouteSeasonPoint {
  id: string;
  route_id: string;
  season_id: string;
  rank_point: number;
  created_at: string;
  updated_at: string;
}

export interface Challenge {
  id: string;
  title: string;
  description: string;
  message: string;
  kind: "praise" | "tease";
  condition: ChallengeCondition;
  badge_key: string | null;
  publish_at: string | null; // null = 비공개
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface ChallengeAchievement {
  profile_id: string;
  challenge_id: string;
  achieved_at: string;
}

export interface MemberNotice {
  id: string;
  profile_id: string;
  kind: "approved" | "rejected";
  payload: Record<string, unknown>;
  seen_at: string | null;
  created_at: string;
}

// Supabase 제네릭 타입 (테이블명 매핑)
export interface Database {
  public: {
    Tables: {
      profiles: { Row: Profile; Insert: Omit<Profile, "id" | "created_at" | "updated_at">; Update: Partial<Profile> };
      routes: { Row: Route; Insert: Omit<Route, "id" | "created_at" | "updated_at">; Update: Partial<Route> };
      outdoor_routes: { Row: OutdoorRoute; Insert: Omit<OutdoorRoute, "id" | "created_at" | "updated_at">; Update: Partial<OutdoorRoute> };
      exercise_logs: { Row: ExerciseLog; Insert: Omit<ExerciseLog, "id" | "created_at" | "updated_at" | "season_id"> & { season_id?: string }; Update: Partial<ExerciseLog> };
      outdoor_exercise_logs: { Row: OutdoorExerciseLog; Insert: Omit<OutdoorExerciseLog, "id" | "created_at" | "updated_at" | "season_id"> & { season_id?: string }; Update: Partial<OutdoorExerciseLog> };
      challenges: { Row: Challenge; Insert: Omit<Challenge, "id" | "created_at" | "updated_at">; Update: Partial<Challenge> };
      challenge_achievements: { Row: ChallengeAchievement; Insert: Omit<ChallengeAchievement, "achieved_at">; Update: Partial<ChallengeAchievement> };
      member_notices: { Row: MemberNotice; Insert: Omit<MemberNotice, "id" | "created_at" | "seen_at">; Update: Partial<MemberNotice> };
      attendances: { Row: Attendance; Insert: Omit<Attendance, "id" | "created_at">; Update: Partial<Attendance> };
      daily_reservations: { Row: DailyReservation; Insert: Omit<DailyReservation, "id" | "created_at" | "updated_at">; Update: Partial<DailyReservation> };
      free_board_posts: { Row: FreeBoardPost; Insert: Omit<FreeBoardPost, "id" | "created_at" | "updated_at">; Update: Partial<FreeBoardPost> };
      notices: { Row: Notice; Insert: Omit<Notice, "id" | "created_at" | "updated_at">; Update: Partial<Notice> };
      notice_comments: { Row: NoticeComment; Insert: Omit<NoticeComment, "id" | "created_at">; Update: Partial<NoticeComment> };
      member_vehicles: { Row: MemberVehicle; Insert: Omit<MemberVehicle, "id" | "created_at" | "updated_at">; Update: Partial<MemberVehicle> };
      notice_dispatches: { Row: NoticeDispatch; Insert: Omit<NoticeDispatch, "id" | "created_at">; Update: Partial<NoticeDispatch> };
      dispatch_passengers: { Row: DispatchPassenger; Insert: Omit<DispatchPassenger, "id" | "created_at">; Update: Partial<DispatchPassenger> };
      photo_album_posts: { Row: PhotoAlbumPost; Insert: Omit<PhotoAlbumPost, "id" | "created_at" | "updated_at">; Update: Partial<PhotoAlbumPost> };
      rank_seasons: { Row: RankSeason; Insert: Omit<RankSeason, "id" | "created_at" | "updated_at" | "stack_points" | "point_formula">; Update: Partial<RankSeason> };
      route_season_points: { Row: RouteSeasonPoint; Insert: Omit<RouteSeasonPoint, "id" | "created_at" | "updated_at">; Update: Partial<RouteSeasonPoint> };
      outdoor_route_season_points: { Row: OutdoorRouteSeasonPoint; Insert: Omit<OutdoorRouteSeasonPoint, "id" | "created_at" | "updated_at">; Update: Partial<OutdoorRouteSeasonPoint> };
    };
  };
}

// 화면 표시용 라벨
export const OUTDOOR_LOCATION_LABELS: Record<OutdoorLocation, string> = {
  ilsan: "일산",
  munhak: "문학",
};

export const HOLD_COLOR_LABELS: Record<HoldColor, string> = {
  red: "빨강",
  orange: "주황",
  yellow: "노랑",
  green: "초록",
  blue: "파랑",
  indigo: "남색",
  violet: "보라",
  white: "흰색",
  black: "검정",
  pink: "분홍",
  gray: "회색",
  mint: "민트",
};

export const OUTDOOR_LOCATIONS: OutdoorLocation[] = ["ilsan", "munhak"];
export const HOLD_COLORS: HoldColor[] = ["red", "orange", "yellow", "green", "blue", "indigo", "violet", "white", "black", "pink", "gray", "mint"];

export const WALL_TYPE_LABELS: Record<WallType, string> = {
  vertical: "직벽",
  slight_overhang: "약오버벽",
  overhang: "오버벽",
  extreme_overhang: "극오버",
};

export const OUTDOOR_WALL_TYPE_LABELS: Record<OutdoorWallType, string> = {
  vertical: "직벽",
  left_overhang: "좌측오버행",
  right_overhang: "우측오버행",
  center_overhang: "중앙오버행",
};

export const OUTDOOR_WALL_TYPES: OutdoorWallType[] = ["vertical", "left_overhang", "right_overhang", "center_overhang"];

export const GRADE_VALUES: GradeValue[] = ["5.9", "10", "11", "12", "13"];
export const GRADE_DETAILS: GradeDetail[] = ["a", "b", "c", "d"];

export function formatGrade(gradeValue: GradeValue, gradeDetail: GradeDetail): string {
  return `${gradeValue}${gradeDetail}`;
}

export const RANK_TYPE_LABELS: Record<RankType, string> = {
  indoor: "실내",
  outdoor: "외벽",
};

export const SEASON_HALF_LABELS: Record<SeasonHalf, string> = {
  spring: "Summer",
  winter: "Winter",
};

export const SEASON_MONTHS: number[] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
