import "server-only";
import { cookies } from "next/headers";
import type { MemberRole } from "./roles";

// 학생회 구성원이 학생 페이지를 쓰는 상태(쿠키). 학생과 같은 화면·메뉴를 보고 학생회 전용 화면은 막힌다.
// 화면만 바꾸고 DB 권한은 그대로다. 학생회 구성원도 학생이라 건의를 남기고 과 활동을 본다.
export const STUDENT_VIEW_COOKIE = "student_view";

export async function isStudentView(role: MemberRole | null | undefined): Promise<boolean> {
  return !!role && (await cookies()).get(STUDENT_VIEW_COOKIE)?.value === "1";
}
