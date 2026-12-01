import { describe, expect, it } from "vitest";
import { parseTaskListParams, taskListHref } from "./list-params";

describe("parseTaskListParams", () => {
  it("모르는 값은 기본값으로 둔다", () => {
    expect(
      parseTaskListParams({ tab: "x", status: "NOPE", page: "-3" }, false),
    ).toEqual({
      tab: "mine",
      status: null,
      page: 1,
      q: "",
      sort: "status",
      due: "all",
    });
  });

  it("국장·국원은 전체 탭을 쓸 수 없고, 소속 국·공유받은 탭은 없다", () => {
    expect(parseTaskListParams({ tab: "all" }, false).tab).toBe("mine");
    expect(parseTaskListParams({ tab: "all" }, true).tab).toBe("all");
    expect(parseTaskListParams({ tab: "dept" }, false).tab).toBe("mine");
    expect(parseTaskListParams({ tab: "shared" }, false).tab).toBe("mine");
  });

  it("상태와 쪽 번호를 읽는다", () => {
    expect(
      parseTaskListParams({ status: "DONE", page: ["3", "4"] }, false),
    ).toMatchObject({
      status: "DONE",
      page: 3,
    });
  });
});

describe("taskListHref", () => {
  const base = {
    tab: "archived",
    status: "TODO",
    page: 3,
    q: "",
    sort: "status",
    due: "all",
  } as const;

  it("쪽만 바꾸면 다른 조건은 그대로 둔다", () => {
    expect(taskListHref(base, { page: 4 })).toBe(
      "/tasks?tab=archived&status=TODO&page=4",
    );
  });

  it("탭이나 상태를 바꾸면 1쪽으로 간다", () => {
    expect(taskListHref(base, { status: null })).toBe("/tasks?tab=archived");
    expect(taskListHref(base, { tab: "mine" })).toBe("/tasks?status=TODO");
  });
  it("검색·정렬·마감 조건을 보존하고 조건이 바뀌면 첫 쪽으로 간다", () => {
    const current = parseTaskListParams(
      { q: "  회의  ", sort: "due", due: "today", page: "3" },
      true,
    );
    expect(taskListHref(current, { page: 4 })).toBe(
      "/tasks?q=%ED%9A%8C%EC%9D%98&sort=due&due=today&page=4",
    );
    expect(taskListHref(current, { q: "검토" })).not.toContain("page=");
    expect(
      parseTaskListParams(
        { q: "a".repeat(100), sort: "bad", due: "bad" },
        false,
      ),
    ).toMatchObject({ q: "a".repeat(80), sort: "status", due: "all" });
  });
});
