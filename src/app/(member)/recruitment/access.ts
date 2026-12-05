import { notFound } from "next/navigation";
import type { MemberRole } from "@/lib/auth/roles";
import { getActiveMembership, requireUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

// 모집 화면 입구: 학생회 구성원이거나, 구성원이 아니어도 어떤 공고의 열람자로 지정된 사람.
// 무엇을 보고 고칠지는 DB(RLS·함수)가 다시 검사한다. role이 null이면 외부 열람자다
export async function requireRecruitmentAccess(
  nextPath: string,
): Promise<{ role: MemberRole | null; termId: string | null }> {
  await requireUser(nextPath);
  const membership = await getActiveMembership();
  if (membership) return { role: membership.role, termId: membership.termId };
  const supabase = await createClient();
  const { count } = await supabase
    .from("recruitment_viewers")
    .select("recruitment_id", { count: "exact", head: true });
  if (!count) notFound();
  return { role: null, termId: null };
}
