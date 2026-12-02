import { redirect } from "next/navigation";

// 예전 학생 홈 주소. 학생도 메인 화면을 홈으로 쓴다
export default function StudentHome() {
  redirect("/");
}
