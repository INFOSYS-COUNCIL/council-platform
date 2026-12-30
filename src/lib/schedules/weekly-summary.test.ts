import { describe, expect, it } from "vitest";
import { weeklySummary } from "./weekly-summary";

const task = (title: string, due_date: string | null, names: (string | null)[] = []) => ({
  title,
  due_date,
  department: { name: "사무국" },
  assignees: names.map((display_name) => ({ profile: { display_name } })),
});
const schedule = (title: string, over = {}) => ({
  title,
  location: null,
  audience: "COUNCIL",
  event_id: null,
  department_ids: [] as string[],
  is_all_day: true,
  start_date: "2026-12-31",
  end_date: "2026-12-31",
  starts_at: null,
  ends_at: null,
  ...over,
});
const base = { sunday: "2026-12-27", today: "2026-12-30", tasks: [], schedules: [], departmentId: null };

describe("weeklySummary", () => {
  it("지난 마감·이번 주 마감·일정을 날짜순으로 나눠 쓴다", () => {
    const text = weeklySummary({
      ...base,
      tasks: [
        task("포스터", "2027-01-02"),
        task("오늘 마감", "2026-12-30", ["홍길동", "김학생"]),
        task("답사", "2026-12-28", [null]),
        task("다음 주 것", "2027-01-03"),
        task("마감 없음", null),
      ],
      schedules: [
        schedule("합숙", { end_date: "2027-01-01" }),
        schedule("정기회의", {
          is_all_day: false, start_date: null, end_date: null, location: "학생회실",
          starts_at: "2026-12-30T10:00:00Z", ends_at: "2026-12-30T11:00:00Z",
        }),
      ],
    });
    expect(text).toBe(`[학생회 주간 요약] 12/27(일) ~ 1/2(토)

■ 마감 지난 업무 1건
- 답사 / 사무국 / 이름 미등록 / 12/28(월)까지

■ 이번 주 마감 2건
- 오늘 마감 / 사무국 / 홍길동, 김학생 / 12/30(수)까지
- 포스터 / 사무국 / 담당자 없음 / 1/2(토)까지

■ 이번 주 일정 2건
- 12/30(수) 19:00 정기회의 (학생회실)
- 12/31(목)~1/1(금) 합숙`);
  });

  it("공개 범위가 좁은 일정은 빼고, 국장에게는 자기 국 일정만 더한다", () => {
    const schedules = [
      schedule("회장단 회의", { audience: "EXECUTIVE" }),
      schedule("국장 회의", { audience: "DIRECTOR" }),
      schedule("행사 일정", { event_id: "e" }),
      schedule("우리 국", { audience: "DEPARTMENT", department_ids: ["a"] }),
      schedule("다른 국", { audience: "DEPARTMENT", department_ids: ["b"] }),
    ];
    expect(weeklySummary({ ...base, schedules })).toContain("마감 업무와 일정이 없습니다.");
    const mine = weeklySummary({ ...base, schedules, departmentId: "a" });
    expect(mine).toContain("이번 주 일정 1건\n- 12/31(목) 우리 국");
  });

  it("다음 주를 열면 다음 주 마감을 싣는다", () => {
    const text = weeklySummary({
      ...base,
      sunday: "2027-01-03",
      tasks: [task("이번 주 것", "2027-01-01"), task("다음 주 것", "2027-01-04")],
    });
    expect(text).toContain("■ 다음 주 마감 1건\n- 다음 주 것");
    expect(text).not.toContain("이번 주 것");
  });
});
