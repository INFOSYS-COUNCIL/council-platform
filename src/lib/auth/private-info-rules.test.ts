import { describe, expect, it } from "vitest";
import { privateInfoErrors } from "./private-info-rules";

const form = (values: Record<string, string>) => {
  const data = new FormData();
  for (const [name, value] of Object.entries(values)) data.set(name, value);
  return data;
};
const ok = { full_name: "홍길동", student_no: "0000000000", phone: "010-0000-0000", consent: "on", phone_consent: "on" };

describe("가입 정보 검사", () => {
  it("맞게 적으면 오류가 없다", () => {
    expect(privateInfoErrors(form(ok))).toEqual({});
  });
  it("전화번호는 비워 둘 수 있고, 그러면 전화번호 동의도 필요 없다", () => {
    expect(privateInfoErrors(form({ ...ok, phone: "", phone_consent: "" }))).toEqual({});
  });
  it("빈 폼은 칸마다 오류를 알린다", () => {
    expect(Object.keys(privateInfoErrors(form({})))).toEqual(["full_name", "student_no", "consent"]);
  });
  it.each([
    ["full_name", "가".repeat(31)],
    ["student_no", "123456789"],
    ["student_no", "12345678901"],
    ["phone", "011-0000-0000"],
    ["phone", "010-0000-000"],
    ["consent", "off"],
    ["phone_consent", "off"],
  ])("%s가 %s이면 그 칸만 오류다", (field, value) => {
    expect(Object.keys(privateInfoErrors(form({ ...ok, [field]: value })))).toEqual([field]);
  });
});
