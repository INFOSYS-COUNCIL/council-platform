import { describe, expect, it } from "vitest";
import { interviewStage, recruitmentPhase } from "./recruitment";

const base = {
  status: "PUBLISHED" as const,
  starts_at: "2026-12-01T00:00:00+09:00",
  ends_at: "2026-12-10T00:00:00+09:00",
  results_published_at: null,
};

describe("recruitmentPhase", () => {
  it("기간과 결과 공개로 단계를 정한다", () => {
    expect(recruitmentPhase(base, new Date("2026-11-30T00:00:00+09:00"))).toBe("UPCOMING");
    expect(recruitmentPhase(base, new Date("2026-12-05T00:00:00+09:00"))).toBe("OPEN");
    expect(recruitmentPhase(base, new Date("2026-12-10T00:00:00+09:00"))).toBe("CLOSED");
    expect(recruitmentPhase({ ...base, results_published_at: "2026-12-11T00:00:00Z" })).toBe("RESULTS");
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
