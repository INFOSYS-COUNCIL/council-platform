import "server-only";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import type { MemberRole } from "./roles";
import { isStudentView } from "./student-view";

// 페이지와 Server Action에서 로그인·소속을 확인하는 공용 함수.
// 화면 접근을 정리하는 용도이며, 실제 데이터 권한은 DB의 RLS가 검사한다.
// 쿠키를 읽으므로 이 함수를 부르는 컴포넌트는 <Suspense> 안에 둔다.

export type { MemberRole };

export type ActiveMembership = {
  id: string;
  termId: string;
  role: MemberRole;
  departmentId: string | null;
  positionId: string | null;
  // 차기 회장단(다음 기수 회장단으로 등록돼 인수인계 중). 지금 기수 회장단 권한을 쓰되 기수 넘기기는 못 한다(DB와 같은 규칙)
  successor?: boolean;
};

type ServerClient = Awaited<ReturnType<typeof createClient>>;

// 한 요청 안에서 여러 번 불러도 JWT 검증은 한 번만 한다.
export const getCurrentUserId = cache(async (): Promise<string | null> => {
  // getClaims()는 토큰 만료를 현재 시각으로 확인한다. 미리 렌더링하지 않고 요청 때 실행하게 한다.
  await connection();
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  return data?.claims.sub ?? null;
});

// ACTIVE 기수의 활성 소속. 없으면 null(일반 학생).
// 로그인 콜백처럼 방금 세션을 만든 클라이언트를 써야 할 때는 이 함수를 직접 부른다.
export async function findActiveMembership(
  supabase: ServerClient,
  userId: string,
): Promise<ActiveMembership | null> {
  const { data, error } = await supabase
    .from("memberships")
    .select("id, term_id, role, department_id, position_id, term:terms(status)")
    .eq("user_id", userId)
    .eq("is_active", true);

  if (error) {
    throw new Error("소속 정보를 불러오지 못했습니다.", { cause: error });
  }

  const row = data.find((m) => m.term?.status === "ACTIVE");
  const next = data.find(
    (m) => m.term?.status === "DRAFT" && m.role === "EXECUTIVE",
  );
  if (row)
    return {
      id: row.id,
      termId: row.term_id,
      role: next ? "EXECUTIVE" : row.role,
      departmentId: row.department_id,
      positionId: row.position_id,
      successor: !!next && row.role !== "EXECUTIVE",
    };
  if (!next) return null;
  // 지금 기수 소속이 없는 차기 회장단: 지금 기수 회장단처럼(부서·직책 없음)
  const { data: active } = await supabase
    .from("terms")
    .select("id")
    .eq("status", "ACTIVE")
    .maybeSingle();
  if (!active) return null;
  return {
    id: next.id,
    termId: active.id,
    role: "EXECUTIVE",
    departmentId: null,
    positionId: null,
    successor: true,
  };
}

// 실제 소속. 학생 화면 미리보기 중에도 회장단으로 돌려준다(미리보기 띠·전환에만 쓴다)
export const getRealMembership = cache(
  async (): Promise<ActiveMembership | null> => {
    const userId = await getCurrentUserId();
    if (!userId) return null;
    return findActiveMembership(await createClient(), userId);
  },
);

// 화면에서 쓰는 소속. 회장단이 "학생 화면 보기"를 켜면 일반 학생처럼 null을 돌려줘
// 학생회 전용 화면은 학생과 똑같이 막히고, 메뉴·버튼도 학생에게 보이는 대로 나온다(DB 권한은 그대로)
export const getActiveMembership = cache(
  async (): Promise<ActiveMembership | null> => {
    const m = await getRealMembership();
    return m && (await isStudentView(m.role)) ? null : m;
  },
);

// 로그인하지 않았으면 로그인 화면으로 보낸다. nextPath는 로그인 뒤 돌아올 경로다.
export async function requireUser(nextPath: string): Promise<string> {
  const userId = await getCurrentUserId();
  if (!userId) {
    redirect(`/login?next=${encodeURIComponent(nextPath)}`);
  }
  return userId;
}

// 학생회 구성원 전용 화면. roles를 주면 그 Role만 들어올 수 있다.
// 권한이 없으면 화면이 있다는 사실도 숨기기 위해 "찾을 수 없음"으로 보여 준다(기획서 부록 C.2).
export async function requireMember(
  nextPath: string,
  roles?: readonly MemberRole[],
): Promise<ActiveMembership> {
  await requireUser(nextPath);

  const membership = await getActiveMembership();
  if (!membership || (roles && !roles.includes(membership.role))) {
    notFound();
  }
  return membership;
}

// 모집 열람자로 지정됐는지. 자기 지정만 RLS로 보인다
export async function isRecruitmentViewer(): Promise<boolean> {
  const supabase = await createClient();
  const { count } = await supabase
    .from("recruitment_viewers")
    .select("recruitment_id", { count: "exact", head: true });
  return !!count;
}
