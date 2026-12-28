/**
 * 코스별 완등 장면. 그림은 public/gamification/scenes 에 있다.
 * {키}-bg.webp: 배경, {키}-f.webp / {키}-m.webp: 캐릭터 동작을 가로로 이어 붙인 그림
 * 위치와 크기는 390x636 배경 기준이고 시안 화면에서 잰 값이다.
 */
export interface SceneArt {
  caption: string;
  /** 동작 수 */
  frames: number;
  /** 동작 한 칸의 크기 */
  cell: [number, number];
  /** 배경 위에서 캐릭터의 폭, 가운데 x, 발끝 y */
  width: number;
  x: number;
  y: number;
  /** 그림이 완성 동작부터 놓여 있어 거꾸로 재생한다 */
  reverse?: boolean;
  /** 이 y 아래는 상이나 냄비에 가려 보이지 않는다 */
  hideBelow?: number;
}

export const STAGE = { width: 390, height: 636 } as const;

export const SCENES: Record<string, SceneArt> = {
  missed: { caption: "", frames: 2, cell: [228, 248], width: 205, x: 232, y: 555 },
  s01: { caption: "걸음마 졸업! 다음은 뛰어볼까요?", frames: 4, cell: [180, 260], width: 207, x: 202, y: 590 },
  s02: { caption: "상대 돌, 판 밖으로 퇴장", frames: 2, cell: [224, 256], width: 202, x: 112, y: 515 },
  s03: { caption: "한번 붙으면 안 떨어지는 사람", frames: 4, cell: [224, 260], width: 235, x: 190, y: 480 },
  s04: { caption: "심판 전원 만점입니다!", frames: 2, cell: [192, 264], width: 192, x: 192, y: 480 },
  s05: { caption: "뒤도 안 돌아보고 완등", frames: 4, cell: [228, 260], width: 262, x: 200, y: 565 },
  s06: { caption: "땀으로 수영해도 되겠어요", frames: 2, cell: [172, 264], width: 189, x: 180, y: 570, reverse: true },
  s07: { caption: "홀드 1+1 행사 중", frames: 2, cell: [220, 264], width: 275, x: 168, y: 550, reverse: true },
  s08: { caption: "딱 걸렸습니다", frames: 2, cell: [180, 264], width: 207, x: 182, y: 545, reverse: true },
  s09: { caption: "몸은 떨어져도 손은 붙어 있어요", frames: 2, cell: [172, 260], width: 241, x: 230, y: 540, reverse: true },
  s10: { caption: "맵다! 그래도 한 입 더", frames: 2, cell: [188, 264], width: 179, x: 202, y: 535, reverse: true, hideBelow: 455 },
  s11: { caption: "별 하나, 내가 땄다", frames: 2, cell: [224, 264], width: 202, x: 188, y: 445, reverse: true },
  s12: { caption: "다시 태어난 기분!", frames: 2, cell: [200, 264], width: 210, x: 218, y: 475, reverse: true },
  s13: { caption: "이번엔 날개까지 달았어요", frames: 2, cell: [228, 260], width: 308, x: 192, y: 485, reverse: true },
  s14: { caption: "정상에서 알 하나 낳고 갑니다", frames: 2, cell: [192, 264], width: 202, x: 152, y: 565, reverse: true },
  s15: { caption: "한 손이면 충분하죠", frames: 2, cell: [116, 256], width: 168, x: 228, y: 535 },
  s16: { caption: "길은 몰라도 정상은 알아요", frames: 2, cell: [180, 264], width: 216, x: 232, y: 570 },
  s17: { caption: "데굴데굴, 접시에 안착", frames: 2, cell: [192, 256], width: 192, x: 195, y: 520 },
  s18: { caption: "지팡이는 필요 없어요", frames: 2, cell: [228, 264], width: 239, x: 215, y: 500, reverse: true },
  s19: { caption: "오늘은 두 팔 높이, 만세!", frames: 2, cell: [176, 264], width: 211, x: 202, y: 550, reverse: true },
  s20: { caption: "아이고~ 하다가 I GO!", frames: 4, cell: [172, 260], width: 189, x: 215, y: 515 },
  s21: { caption: "어무이~~ (어무이~ 어무이~)", frames: 4, cell: [148, 264], width: 163, x: 215, y: 560 },
  s22: { caption: "이 틈을 통과했다고요?", frames: 2, cell: [204, 260], width: 204, x: 232, y: 585 },
  s23: { caption: "돌돌 말려서 완등", frames: 2, cell: [192, 256], width: 230, x: 188, y: 580 },
  s24: { caption: "시상대 맨 위는 역시 다르네요", frames: 4, cell: [196, 260], width: 216, x: 212, y: 435 },
  s25: { caption: "길이 없으면 만들면 되죠", frames: 4, cell: [156, 260], width: 148, x: 270, y: 545 },
  s26: { caption: "세 그릇 뚝딱, 배 두둑", frames: 2, cell: [200, 264], width: 180, x: 195, y: 455, reverse: true, hideBelow: 415 },
  s27: { caption: "갓 쪄낸 완등입니다", frames: 2, cell: [208, 256], width: 270, x: 192, y: 540 },
  s28: { caption: "휴, 하나도 안 밟았다", frames: 4, cell: [180, 260], width: 180, x: 210, y: 555 },
  s29: { caption: "마음은 고요하게, 두 손은 위로", frames: 2, cell: [180, 264], width: 198, x: 165, y: 555 },
  s30: { caption: "노란 발판은 안 밟았어요", frames: 2, cell: [224, 256], width: 166, x: 170, y: 531 },
  s31: { caption: "꿈을 먹고 무럭무럭 자랐어요", frames: 2, cell: [184, 264], width: 267, x: 195, y: 595 },
  s32: { caption: "밑을 보지 마세요", frames: 4, cell: [216, 260], width: 194, x: 198, y: 455 },
  s33: { caption: "아부지 등은 정상보다 높다", frames: 4, cell: [128, 264], width: 154, x: 210, y: 575 },
  s34: { caption: "작다고 얕보지 마세요", frames: 2, cell: [228, 256], width: 228, x: 175, y: 570 },
  s35: { caption: "끄아아아! 완등!", frames: 2, cell: [196, 264], width: 235, x: 198, y: 525, reverse: true },
  s36: { caption: "겉은 바삭, 속은 완등", frames: 2, cell: [184, 264], width: 202, x: 212, y: 550 },
  s37: { caption: "아 맞다! 나 완등했지", frames: 2, cell: [168, 264], width: 210, x: 208, y: 565 },
  s38: { caption: "고오오올! 완등입니다!", frames: 2, cell: [228, 264], width: 262, x: 202, y: 595 },
  s39: { caption: "오늘은 여기까지. 수고했어요", frames: 1, cell: [224, 184], width: 392, x: 195, y: 550 },
  s40: { caption: "가슴이 웅장해진다", frames: 4, cell: [144, 264], width: 194, x: 218, y: 560 },
  s41: { caption: "무럭무럭 자라는 중", frames: 2, cell: [172, 264], width: 189, x: 190, y: 545, reverse: true },
  s42: { caption: "무지개까지 직접 그렸어요", frames: 2, cell: [212, 264], width: 244, x: 198, y: 600 },
  s43: { caption: "이 벽, 졸업했습니다!", frames: 2, cell: [164, 264], width: 172, x: 188, y: 570 },
  s44: { caption: "센터의 전설, 하늘로 이륙", frames: 2, cell: [176, 256], width: 194, x: 235, y: 450 },
  s45: { caption: "이게 바로 180홀드의 힘", frames: 2, cell: [184, 264], width: 212, x: 215, y: 570 },
  s46: { caption: "오늘부터 제가 저승사자입니다", frames: 3, cell: [188, 264], width: 226, x: 185, y: 560 },
};
