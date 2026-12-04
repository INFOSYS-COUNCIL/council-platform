import type { BadgeTone } from "@/components/ui/badge";

// 모집 공고의 지금 단계. DB에는 상태(작성 중·게시·취소)와 기간·결과 공개 시각만 있고, 단계는 그것으로 계산한다
export type RecruitmentRow = {
  status: "DRAFT" | "PUBLISHED" | "CANCELED";
  starts_at: string;
  ends_at: string;
  results_published_at: string | null;
};

export type RecruitmentPhase = "DRAFT" | "UPCOMING" | "OPEN" | "CLOSED" | "RESULTS" | "CANCELED";

export function recruitmentPhase(r: RecruitmentRow, now: Date = new Date()): RecruitmentPhase {
  if (r.status === "DRAFT" || r.status === "CANCELED") return r.status;
  if (r.results_published_at) return "RESULTS";
  if (now < new Date(r.starts_at)) return "UPCOMING";
  if (now < new Date(r.ends_at)) return "OPEN";
  return "CLOSED";
}

export const PHASE_LABELS: Record<RecruitmentPhase, string> = {
  DRAFT: "작성 중",
  UPCOMING: "접수 예정",
  OPEN: "접수 중",
  CLOSED: "마감",
  RESULTS: "결과 공개",
  CANCELED: "취소",
};

export const PHASE_TONES: Record<RecruitmentPhase, BadgeTone> = {
  DRAFT: "neutral",
  UPCOMING: "info",
  OPEN: "success",
  CLOSED: "warning",
  RESULTS: "info",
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
