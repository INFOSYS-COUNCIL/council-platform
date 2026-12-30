import { describe, expect, it } from "vitest";
import { deadlineLabel, interviewStage, recruitmentPhase, sortRecruitments } from "./recruitment";

const base = {
  status: "PUBLISHED" as const,
  starts_at: "2026-12-01T00:00:00+09:00",
  ends_at: "2026-12-10T00:00:00+09:00",
  results_published_at: null,
  ended_at: null,
};

describe("recruitmentPhase", () => {
  it("기간과 결과 공개로 단계를 정한다", () => {
    expect(recruitmentPhase(base, new Date("2026-11-30T00:00:00+09:00"))).toBe("UPCOMING");
    expect(recruitmentPhase(base, new Date("2026-12-05T00:00:00+09:00"))).toBe("OPEN");
    expect(recruitmentPhase(base, new Date("2026-12-10T00:00:00+09:00"))).toBe("CLOSED");
    expect(
      recruitmentPhase({ ...base, results_published_at: "2026-12-11T00:00:00Z" }, new Date("2026-12-11T00:00:00Z")),
    ).toBe("RESULTS");
    expect(
      recruitmentPhase({ ...base, results_published_at: "2026-12-11T00:00:00Z" }, new Date("2026-12-10T00:00:00Z")),
    ).toBe("SCHEDULED");
    expect(
      recruitmentPhase({ ...base, results_published_at: "2026-12-11T00:00:00Z", ended_at: "2026-12-12T00:00:00Z" }),
    ).toBe("ENDED");
    expect(recruitmentPhase({ ...base, status: "DRAFT" })).toBe("DRAFT");
    expect(recruitmentPhase({ ...base, status: "CANCELED" })).toBe("CANCELED");
  });
});

describe("interviewStage", () => {
  it("결과가 면접 완료 표시보다 앞선다", () => {
    expect(interviewStage("PASSED", null)).toBe("PASSED");
    expect(interviewStage("FAILED", "2026-12-05T00:00:00Z")).toBe("FAILED");
  });
  it("결과가 없으면 완료 표시로 나눈다", () => {
    expect(interviewStage(null, "2026-12-05T00:00:00Z")).toBe("DONE");
    expect(interviewStage(undefined, null)).toBe("BEFORE");
  });
});

describe("sortRecruitments", () => {
  it("접수 중 → 접수 예정 → 마감 → 결과 공개 순, 접수 중은 마감 가까운 순", () => {
    const now = new Date("2026-12-05T12:00:00+09:00");
    const list = [
      { ...base, id: "results", results_published_at: "2026-11-20T00:00:00Z" },
      { ...base, id: "closed", ends_at: "2026-12-04T00:00:00+09:00" },
      { ...base, id: "open-late", ends_at: "2026-12-20T00:00:00+09:00" },
      { ...base, id: "upcoming", starts_at: "2026-12-07T00:00:00+09:00" },
      { ...base, id: "open-soon", ends_at: "2026-12-06T00:00:00+09:00" },
    ];
    expect(sortRecruitments(list, now).map((r) => r.id)).toEqual(["open-soon", "open-late", "upcoming", "closed", "results"]);
  });
});

describe("deadlineLabel", () => {
  it("서울 날짜로 D-n, 당일이면 시각", () => {
    const now = new Date("2026-12-05T23:30:00+09:00");
    expect(deadlineLabel("2026-12-08T00:10:00+09:00", now)).toBe("마감 D-3");
    expect(deadlineLabel("2026-12-06T00:10:00+09:00", now)).toBe("마감 D-1");
    expect(deadlineLabel("2026-12-05T23:59:00+09:00", now)).toBe("오늘 23:59 마감");
  });
});
