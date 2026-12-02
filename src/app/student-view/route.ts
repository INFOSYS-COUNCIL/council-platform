import { NextResponse } from "next/server";
import { homePathFor } from "@/lib/auth/home";
import { getRealMembership } from "@/lib/auth/session";
import { STUDENT_VIEW_COOKIE } from "@/lib/auth/student-view";

// /student-view: 회장단이 학생 화면 미리보기를 켜고 메인 화면으로 간다. /student-view?off: 끄고 학생회 화면으로 돌아간다.
// 메뉴 링크는 미리 불러오지 않는다(prefetch={false}). 회장단이 아니면 쿠키를 지우고 자기 홈으로 보낸다.
export async function GET(request: Request) {
  const url = new URL(request.url);
  const membership = await getRealMembership();
  const on = !url.searchParams.has("off") && membership?.role === "EXECUTIVE";
  const res = NextResponse.redirect(new URL(on ? "/" : homePathFor(!!membership), url));
  if (on) {
    res.cookies.set(STUDENT_VIEW_COOKIE, "1", { httpOnly: true, sameSite: "lax", path: "/", secure: url.protocol === "https:" });
  } else {
    res.cookies.delete(STUDENT_VIEW_COOKIE);
  }
  return res;
}
