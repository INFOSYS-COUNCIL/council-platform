import { redirect } from "next/navigation";

// 학생회 연락망은 학생회 명단 화면으로 합쳤다. 옛 주소로 오면 그리로 보낸다
export default function Page() {
  redirect("/admin/members");
}
