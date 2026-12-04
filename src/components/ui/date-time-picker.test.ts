import { describe, expect, it } from "vitest";
import { parseTime, plusHour, timeLabelKo } from "./date-time-picker";

describe("timeLabelKo", () => {
  it("24시간 시각을 오전·오후로", () => {
    expect(timeLabelKo("00:30")).toBe("오전 12:30");
    expect(timeLabelKo("09:00")).toBe("오전 9:00");
    expect(timeLabelKo("12:00")).toBe("오후 12:00");
    expect(timeLabelKo("13:30")).toBe("오후 1:30");
  });
});

describe("plusHour", () => {
  it("한 시간 뒤, 자정을 넘기면 그날 23:30", () => {
    expect(plusHour("2026-11-10T10:30")).toBe("2026-11-10T11:30");
    expect(plusHour("2026-11-10T23:00")).toBe("2026-11-10T23:30");
  });
});

describe("parseTime", () => {
  it("여러 적는 방식을 24시간으로", () => {
    expect(parseTime("16:45")).toBe("16:45");
    expect(parseTime("1645")).toBe("16:45");
    expect(parseTime("930")).toBe("09:30");
    expect(parseTime("오후 4:45")).toBe("16:45");
    expect(parseTime("오후 4시 45분")).toBe("16:45");
    expect(parseTime("오전 12:10")).toBe("00:10");
    expect(parseTime("오후 12:00")).toBe("12:00");
    expect(parseTime("4:45 pm")).toBe("16:45");
    expect(parseTime("9")).toBe("09:00");
  });
  it("못 읽는 값은 null", () => {
    expect(parseTime("abc")).toBeNull();
    expect(parseTime("25:00")).toBeNull();
    expect(parseTime("10:60")).toBeNull();
    expect(parseTime("오후 13:00")).toBeNull();
    expect(parseTime("1:2:3")).toBeNull();
  });
});
