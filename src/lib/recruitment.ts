import type { BadgeTone } from "@/components/ui/badge";
import { todayInSeoul } from "@/lib/dates";

// 모집 공고의 지금 단계. DB에는 상태(작성 중·게시·취소)와 기간·결과 공개 시각만 있고, 단계는 그것으로 계산한다
export type RecruitmentRow = {
  status: "DRAFT" | "PUBLISHED" | "CANCELED";
  starts_at: string;
  ends_at: string;
  results_published_at: string | null;
  ended_at: string | null;
};

// SCHEDULED: 면접을 끝내고 결과 공개 시각을 정했지만 아직 그 시각 전 / ENDED: 결과 공개 뒤 회장단이 모집을 완전히 마감함
export type RecruitmentPhase = "DRAFT" | "UPCOMING" | "OPEN" | "CLOSED" | "SCHEDULED" | "RESULTS" | "ENDED" | "CANCELED";

export function recruitmentPhase(r: RecruitmentRow, now: Date = new Date()): RecruitmentPhase {
  if (r.status === "DRAFT" || r.status === "CANCELED") return r.status;
  if (r.ended_at) return "ENDED";
  if (r.results_published_at) return now < new Date(r.results_published_at) ? "SCHEDULED" : "RESULTS";
  if (now < new Date(r.starts_at)) return "UPCOMING";
  if (now < new Date(r.ends_at)) return "OPEN";
  return "CLOSED";
}

// 학생 목록 순서: 지금 지원할 수 있는 공고가 맨 위. 접수 중(마감 가까운 순) → 접수 예정(시작 가까운 순) → 마감 → 결과 공개(최근 순)
const PHASE_ORDER: RecruitmentPhase[] = ["OPEN", "UPCOMING", "CLOSED", "SCHEDULED", "RESULTS", "ENDED", "DRAFT", "CANCELED"];
export function sortRecruitments<T extends RecruitmentRow>(list: T[], now: Date = new Date()): T[] {
  const key = (r: T) => {
    const phase = recruitmentPhase(r, now);
    const t = new Date(phase === "UPCOMING" ? r.starts_at : r.ends_at).getTime();
    return [PHASE_ORDER.indexOf(phase), phase === "OPEN" || phase === "UPCOMING" ? t : -t];
  };
  return [...list].sort((a, b) => {
    const [pa, ta] = key(a);
    const [pb, tb] = key(b);
    return pa - pb || ta - tb;
  });
}

// 접수 중 공고의 마감 안내(서울 날짜 기준). 오늘이면 시각까지, 아니면 D-n
export function deadlineLabel(endsAt: string, now: Date = new Date()): string {
  const end = new Date(endsAt);
  const days = Math.round((Date.parse(todayInSeoul(end)) - Date.parse(todayInSeoul(now))) / 86_400_000);
  if (days > 0) return `마감 D-${days}`;
  const time = new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(end);
  return `오늘 ${time} 마감`;
}

export const PHASE_LABELS: Record<RecruitmentPhase, string> = {
  DRAFT: "작성 중",
  UPCOMING: "접수 예정",
  OPEN: "접수 중",
  CLOSED: "마감",
  SCHEDULED: "결과 공개 예정",
  RESULTS: "결과 공개",
  ENDED: "종료",
  CANCELED: "취소",
};

export const PHASE_TONES: Record<RecruitmentPhase, BadgeTone> = {
  DRAFT: "neutral",
  UPCOMING: "info",
  OPEN: "success",
  CLOSED: "warning",
  SCHEDULED: "info",
  RESULTS: "info",
  ENDED: "neutral",
  CANCELED: "danger",
};

export const QUESTION_KIND_LABELS = {
  SHORT: "짧은 글",
  LONG: "긴 글",
  LINK: "링크",
  SINGLE: "객관식",
  MULTI: "체크박스",
} as const;

export const isChoiceKind = (kind: string) => kind === "SINGLE" || kind === "MULTI";

// 면접 보드 칸: 결과가 있으면 합격·불합격, 없으면 면접 완료 표시로 나눈다
export type InterviewStage = "BEFORE" | "DONE" | "PASSED" | "FAILED";
export const INTERVIEW_STAGES: readonly { stage: InterviewStage; label: string }[] = [
  { stage: "BEFORE", label: "면접 전" },
  { stage: "DONE", label: "면접 완료" },
  { stage: "PASSED", label: "합격" },
  { stage: "FAILED", label: "불합격" },
];

export function interviewStage(result: "PASSED" | "FAILED" | null | undefined, doneAt: string | null | undefined): InterviewStage {
  if (result) return result;
  return doneAt ? "DONE" : "BEFORE";
}
