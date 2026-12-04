import { redirect } from "next/navigation";
import { getMyPrivateInfo } from "@/lib/auth/private-info";

// 로그인했는데 이름·학번·전화번호를 아직 넣지 않았으면(또는 동의 문구가 바뀌었으면) 입력 화면으로 보낸다.
// 학생·학생회 화면 틀과 첫 화면에 넣는다. 아무것도 그리지 않는다.
export async function RequirePrivateInfo() {
  if ((await getMyPrivateInfo()) === "missing") redirect("/welcome");
  return null;
}
