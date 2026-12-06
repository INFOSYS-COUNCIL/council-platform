import type { MemberRole } from "@/lib/auth/roles";

// 관리 화면 목록과 들어올 수 있는 Role (기획서 1.3, 부록 C.2·C.3).
// 메뉴 표시와 page의 requireMember()가 같은 값을 쓰도록 여기 한곳에 둔다.
// 메뉴에서 숨기는 것은 편의이고, 실제 권한은 RPC와 RLS가 다시 검사한다.
// group: 관리 메뉴 첫 줄에 보이는 묶음 이름. 같은 묶음의 화면은 둘째 줄 탭으로 오간다.
export const ADMIN_ROUTES = {
  members: {
    href: "/admin/members",
    label: "학생회 명단",
    group: "학생회 관리",
    roles: ["EXECUTIVE", "DIRECTOR"],
  },
  // 학생회 여부와 상관없이 로그인한 모든 계정. 전화번호 등이 있어 회장단만
  accounts: {
    href: "/admin/accounts",
    label: "전체 계정",
    group: "학생회 관리",
    roles: ["EXECUTIVE"],
  },
  approvedAccounts: {
    href: "/admin/approved-accounts",
    label: "학생회 등록",
    group: "학생회 관리",
    roles: ["EXECUTIVE", "DIRECTOR"],
    // 모집 합격자는 자동으로 들어오므로 탭에서는 숨기고, 학생회 명단의 '직접 등록' 버튼으로만 연다(예외용)
    hideTab: true,
  },
  term: {
    href: "/admin/term",
    label: "기수 관리",
    group: "학생회 관리",
    roles: ["EXECUTIVE"],
  },
  settings: {
    href: "/admin/settings",
    label: "학생회 설정",
    group: "사이트 설정",
    roles: ["EXECUTIVE"],
  },
  departments: {
    href: "/admin/departments",
    label: "부서",
    group: "사이트 설정",
    roles: ["EXECUTIVE"],
  },
  positions: {
    href: "/admin/positions",
    label: "직책",
    group: "사이트 설정",
    roles: ["EXECUTIVE"],
  },
  links: {
    href: "/admin/links",
    label: "바로가기 설정",
    group: "사이트 설정",
    roles: ["EXECUTIVE"],
  },
  templates: {
    href: "/admin/templates",
    label: "회의록 양식",
    group: "회의록 양식",
    roles: ["EXECUTIVE"],
  },
} as const satisfies Record<
  string,
  { href: string; label: string; group: string; roles: readonly MemberRole[]; hideTab?: boolean }
>;

export type AdminRoute = (typeof ADMIN_ROUTES)[keyof typeof ADMIN_ROUTES];

// 관리 메뉴가 하나라도 있는 Role
export const ADMIN_ROLES: readonly MemberRole[] = ["EXECUTIVE", "DIRECTOR"];

// 이 Role이 들어갈 수 있는 관리 화면 (메뉴 순서대로)
export function adminRoutesFor(role: MemberRole): AdminRoute[] {
  return Object.values(ADMIN_ROUTES).filter((route) =>
    (route.roles as readonly MemberRole[]).includes(role),
  );
}
