import { describe, expect, it } from "vitest";
import { ACADEMIC_CALENDAR, splitAcademicCalendar } from "./academic-calendar";

describe("학사일정", () => {
  it("시작일 순서이고 끝이 시작보다 앞서지 않는다", () => {
    const starts = ACADEMIC_CALENDAR.map((e) => e.start);
    expect(starts).toEqual([...starts].sort());
    expect(ACADEMIC_CALENDAR.every((e) => e.start <= e.end)).toBe(true);
  });
  it("끝나는 날까지는 남은 일정이고, 다음 날부터 지난 일정이다", () => {
    const events = [{ start: "2027-01-04", end: "2027-01-08", title: "신청" }];
    expect(splitAcademicCalendar("2027-01-08", events).upcoming).toHaveLength(1);
    expect(splitAcademicCalendar("2027-01-09", events).past).toEqual([{ month: "2027-01", items: events }]);
  });
});
