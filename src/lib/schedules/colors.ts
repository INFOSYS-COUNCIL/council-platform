// 일정 색(구분용). DB의 schedules_color_check와 같은 값이어야 한다.
// Tailwind가 class를 찾을 수 있도록 class 이름을 그대로 적는다.
// usage: 어떤 일정에 이 색을 쓰는지(일정 화면의 "색 기준" 도움말과 색 고르기 칸에 보인다).
export const SCHEDULE_COLORS = {
  coral: { usage: "학생회 주최·공동 주최 행사 (연말 세미나, 수시모임, 미리배움터, 새로배움터, 개강파티, 정시템 해커톤, 에미반정 같은 연합 행사)", label: "코랄", dot: "bg-coral-500", chip: "bg-coral-100 text-coral-900 dark:bg-coral-900/50 dark:text-coral-200" },
  amber: { usage: "학교·외부가 정한 마감 (교비 신청 마감, 학교 제출 기한). 담당자가 있는 마감은 업무로 만든다", label: "노랑", dot: "bg-amber-400", chip: "bg-amber-100 text-amber-900 dark:bg-amber-900/50 dark:text-amber-200" },
  green: { usage: "학교·외부 기관이 주최하는 행사 (애국한양제, 라치오스, 입학식)", label: "초록", dot: "bg-green-500", chip: "bg-green-100 text-green-900 dark:bg-green-900/50 dark:text-green-200" },
  teal: { usage: "정기회의 (방중 국장단 정기회의)", label: "청록", dot: "bg-teal-500", chip: "bg-teal-100 text-teal-900 dark:bg-teal-900/50 dark:text-teal-200" },
  blue: { usage: "학사 일정 (개강, 수강신청, 시험)", label: "파랑", dot: "bg-sky-500", chip: "bg-sky-100 text-sky-900 dark:bg-sky-900/50 dark:text-sky-200" },
  violet: { usage: "그 밖의 회의 (회장단·국별 회의, 연합 회의)", label: "보라", dot: "bg-violet-500", chip: "bg-violet-100 text-violet-900 dark:bg-violet-900/50 dark:text-violet-200" },
  pink: { usage: "홍보물 보고·검토 자리 (홍보 디자인 중간 보고). 카드뉴스·공지글 제작은 업무로 만든다", label: "분홍", dot: "bg-pink-500", chip: "bg-pink-100 text-pink-900 dark:bg-pink-900/50 dark:text-pink-200" },
  orange: { usage: "기타 (다른 기준 어디에도 맞지 않는 일정)", label: "주황", dot: "bg-orange-500", chip: "bg-orange-100 text-orange-900 dark:bg-orange-900/50 dark:text-orange-200" },
} as const;

export type ScheduleColor = keyof typeof SCHEDULE_COLORS;

export function scheduleColor(value: string | null | undefined) {
  return SCHEDULE_COLORS[(value ?? "coral") as ScheduleColor] ?? SCHEDULE_COLORS.coral;
}
