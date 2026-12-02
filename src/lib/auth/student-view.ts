import "server-only";
import { cookies } from "next/headers";
import type { MemberRole } from "./roles";

// 회장단이 일반 학생 화면을 미리 보는 상태(쿠키). 화면 모양만 바꾸고 권한·데이터는 그대로다
export const STUDENT_VIEW_COOKIE = "student_view";

export async function isStudentView(role: MemberRole | null | undefined): Promise<boolean> {
  return role === "EXECUTIVE" && (await cookies()).get(STUDENT_VIEW_COOKIE)?.value === "1";
}
