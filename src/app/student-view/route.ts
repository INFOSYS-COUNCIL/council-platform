import { NextResponse } from "next/server";
import { homePathFor } from "@/lib/auth/home";
import { getRealMembership } from "@/lib/auth/session";
import { STUDENT_VIEW_COOKIE } from "@/lib/auth/student-view";

// /student-view: 학생회 구성원이 학생 페이지로 간다(메인 화면). /student-view?off: 학생회 페이지(대시보드)로 돌아간다.
// 화면 틀이 바뀌어 새로 불러오는 링크(<a>)로만 연다. 학생회 구성원이 아니면 쿠키를 지우고 자기 홈으로 보낸다.
export async function GET(request: Request) {
  const url = new URL(request.url);
  const membership = await getRealMembership();
  const on = !url.searchParams.has("off") && !!membership;
  const res = NextResponse.redirect(new URL(on ? "/" : homePathFor(!!membership), url));
  if (on) {
    res.cookies.set(STUDENT_VIEW_COOKIE, "1", { httpOnly: true, sameSite: "lax", path: "/", secure: url.protocol === "https:" });
  } else {
    res.cookies.delete(STUDENT_VIEW_COOKIE);
  }
  return res;
}
