import { expect, it } from "vitest";
import { ACADEMIC_CALENDAR } from "./academic-calendar";
import { groupByDay } from "./schedules/week";

it("학사일정은 겹치는 id 없이 시작일 순서이고 끝이 시작보다 앞서지 않는다", () => {
  const starts = ACADEMIC_CALENDAR.map((e) => e.start_date);
  expect(starts).toEqual([...starts].sort());
  expect(ACADEMIC_CALENDAR.every((e) => e.start_date <= e.end_date)).toBe(true);
  expect(new Set(ACADEMIC_CALENDAR.map((e) => e.id)).size).toBe(starts.length);
});

it("달력에서 기간의 첫날과 끝날에 모두 보인다", () => {
  const days = groupByDay(ACADEMIC_CALENDAR, ["2027-02-10", "2027-02-16"]);
  for (const items of days.values())
    expect(items.map((e) => e.title)).toContain("2027학년도 1학기 수강신청기간");
});
