import { describe, expect, it } from "vitest";
import { addMonths, countByDay, groupByDay, isCalendarDate, monthGrid, sundayOf, timeBlocks, timeLabel, weekBars, weekDays } from "./week";

describe("isCalendarDate", () => {
  it.each(["2026-11-15", "2028-02-29"])("실제 날짜 %s를 받는다", (value) => {
    expect(isCalendarDate(value)).toBe(true);
  });
  it.each([undefined, ["2026-11-15"], "2026-13-01", "2026-02-29", "2026-11-31", "2026-00-00", "2026-1-1"])("잘못된 날짜 %s를 거른다", (value) => {
    expect(isCalendarDate(value)).toBe(false);
  });
});

describe("sundayOf / weekDays", () => {
  it("일요일은 그대로, 다른 요일은 그 주의 일요일로", () => {
    expect(sundayOf("2026-11-15")).toBe("2026-11-15"); // 일
    expect(sundayOf("2026-11-09")).toBe("2026-11-08"); // 월
    expect(sundayOf("2026-01-01")).toBe("2025-12-28"); // 해 넘김
  });

  it("일~토 7일", () => {
    expect(weekDays("2026-11-08")).toEqual([
      "2026-11-08", "2026-11-09", "2026-11-10", "2026-11-11", "2026-11-12", "2026-11-13", "2026-11-14",
    ]);
  });
});

describe("groupByDay", () => {
  const allDay = { is_all_day: true, start_date: "2026-11-10", end_date: "2026-11-11", starts_at: null, ends_at: null };
  // 한국 시간 11/11 23:00 ~ 11/12 01:00 (UTC로는 같은 날 14:00~16:00)
  const night = { is_all_day: false, start_date: null, end_date: null, starts_at: "2026-11-11T14:00:00Z", ends_at: "2026-11-11T16:00:00Z" };

  it("여러 날에 걸친 일정은 걸친 날마다 나오고, 시간 일정은 한국 날짜로 나눈다", () => {
    const days = groupByDay([night, allDay], weekDays("2026-11-09"));
    expect(days.get("2026-11-09")).toEqual([]);
    expect(days.get("2026-11-10")).toEqual([allDay]);
    expect(days.get("2026-11-11")).toEqual([allDay, night]); // 종일 먼저
    expect(days.get("2026-11-12")).toEqual([night]);
  });

  it("시간 표시는 한국 시각", () => {
    expect(timeLabel(night)).toBe("23:00–01:00");
    expect(timeLabel(allDay)).toBe("종일");
  });
});

describe("monthGrid / addMonths", () => {
  it("그 달 1일이 든 주의 일요일부터 42일", () => {
    const grid = monthGrid("2026-11"); // 11/1은 일요일
    expect(grid).toHaveLength(42);
    expect(grid[0]).toBe("2026-11-01");
    expect(grid[41]).toBe("2026-12-12");
  });

  it("해를 넘겨 달을 옮긴다", () => {
    expect(addMonths("2026-12", 1)).toBe("2027-01");
    expect(addMonths("2026-01", -1)).toBe("2025-12");
  });
});

describe("weekBars", () => {
  const range = (start_date: string, end_date: string) => ({ is_all_day: true, start_date, end_date, starts_at: null, ends_at: null });
  const week = weekDays("2026-11-09"); // 11/9(월) ~ 11/15(일)

  it("하루 일정은 막대가 아니고, 여러 날 일정은 그 주 안에서 이어진 칸 수만큼", () => {
    const { bars, lanes } = weekBars([range("2026-11-10", "2026-11-10"), range("2026-11-11", "2026-11-13")], week);
    expect(lanes).toBe(1);
    expect(bars).toMatchObject([{ col: 2, span: 3, lane: 0, fromPrev: false, toNext: false }]);
  });

  it("겹치는 기간은 다른 줄에, 겹치지 않으면 같은 줄을 다시 쓴다", () => {
    const a = range("2026-11-09", "2026-11-11");
    const b = range("2026-11-10", "2026-11-12");
    const c = range("2026-11-13", "2026-11-14");
    const { bars, lanes } = weekBars([c, b, a], week);
    expect(lanes).toBe(2);
    expect(bars.find((x) => x.item === a)?.lane).toBe(0);
    expect(bars.find((x) => x.item === b)?.lane).toBe(1);
    expect(bars.find((x) => x.item === c)?.lane).toBe(0);
  });

  it("주를 넘는 일정은 이번 주 끝까지 잘라 놓고 이어짐을 표시한다", () => {
    const { bars } = weekBars([range("2026-11-05", "2026-11-20")], week);
    expect(bars).toMatchObject([{ col: 0, span: 7, fromPrev: true, toNext: true }]);
  });
});

describe("countByDay", () => {
  it("걸친 날마다 세고 범위 밖은 빼며 달을 넘는다", () => {
    const trip = { is_all_day: true, start_date: "2026-11-29", end_date: "2026-12-02", starts_at: null, ends_at: null };
    const one = { ...trip, start_date: "2026-12-01", end_date: "2026-12-01" };
    expect(Object.fromEntries(countByDay([trip, one], "2026-11-30", "2026-12-31"))).toEqual({
      "2026-11-30": 1,
      "2026-12-01": 2,
      "2026-12-02": 1,
    });
  });
});

describe("timeBlocks", () => {
  // 한국 시각으로 적는다
  const at = (from: string, to: string) => ({
    is_all_day: false,
    start_date: null,
    end_date: null,
    starts_at: new Date(`${from}:00+09:00`).toISOString(),
    ends_at: new Date(`${to}:00+09:00`).toISOString(),
  });
  const shape = (list: ReturnType<typeof at>[], day: string) =>
    timeBlocks(list, day).map(({ start, end, lane, lanes }) => [start, end, lane, lanes]);

  it("겹치면 나란히 놓고, 이어지기만 하면 나누지 않는다", () => {
    expect(
      shape(
        [at("2026-12-03T10:00", "2026-12-03T11:00"), at("2026-12-03T10:30", "2026-12-03T12:00"), at("2026-12-03T12:00", "2026-12-03T13:00")],
        "2026-12-03",
      ),
    ).toEqual([
      [600, 660, 0, 2],
      [630, 720, 1, 2],
      [720, 780, 0, 1],
    ]);
  });
  it("자정을 넘는 일정은 그날 몫만, 0시 정각에 끝나면 다음 날엔 놓지 않는다", () => {
    const night = at("2026-12-03T23:00", "2026-12-04T01:00");
    expect(shape([night], "2026-12-03")).toEqual([[1380, 1440, 0, 1]]);
    expect(shape([night], "2026-12-04")).toEqual([[0, 60, 0, 1]]);
    expect(shape([at("2026-12-03T22:00", "2026-12-04T00:00")], "2026-12-04")).toEqual([]);
  });
  it("짧은 일정은 30분 자리를 주고, 종일 일정은 넣지 않는다", () => {
    const allDay = { is_all_day: true, start_date: "2026-12-03", end_date: "2026-12-03", starts_at: null, ends_at: null };
    expect(shape([at("2026-12-03T09:00", "2026-12-03T09:00")], "2026-12-03")).toEqual([[540, 570, 0, 1]]);
    expect(timeBlocks([allDay], "2026-12-03")).toEqual([]);
  });
});
