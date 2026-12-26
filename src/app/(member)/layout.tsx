import { PageTransition } from "@/components/page-transition";
import { Suspense, type ReactNode } from "react";
import { ADMIN_ROLES, ADMIN_ROUTES } from "@/lib/admin/routes";
import {
  getActiveMembership,
  getCurrentUserId,
  getRealMembership,
  isRecruitmentViewer,
} from "@/lib/auth/session";
import { ROLE_LABELS, type MemberRole } from "@/lib/auth/roles";
import { getCouncilProfile } from "@/lib/site";
import { createClient } from "@/lib/supabase/server";
import { RequirePrivateInfo } from "@/components/account/require-private-info";
import { Sidebar, type NavGroup, type NavIcon } from "./sidebar";
import { StudentNav } from "./student-nav";

// roles: 이 Role에게만 보인다(없으면 memberOnly만 본다)
// finance: 재무 담당 부서 구성원과 회장단에게만 보인다
// reviewer: 회장단이 아닌 지원서 검토자(국장, 모집 열람자)에게만 보인다
type NavItem = {
  href: string;
  label: string;
  icon: NavIcon;
  memberOnly: boolean;
  roles?: readonly MemberRole[];
  finance?: boolean;
  reviewer?: boolean;
  also?: readonly string[];
};

// 관리 화면 묶음(사용자 관리·조직 관리)의 모든 주소. 그 묶음 메뉴가 현재로 표시되게 한다
const adminGroup = (group: string) =>
  Object.values(ADMIN_ROUTES)
    .filter((r) => r.group === group)
    .map((r) => r.href);

// 학생회 구성원 화면의 공통 틀(왼쪽 사이드바). 공용 파일이므로 리드가 관리한다.
// 로그인·권한 확인은 여기서 하지 않는다. 레이아웃은 같은 그룹 안에서 이동할 때
// 다시 실행되지 않으므로, 각 page에서 requireMember()를 부른다.
// 새 기능 화면이 생기면 리드가 NAV_GROUPS에 추가한다(아직 없는 주소는 넣지 않는다).
// memberOnly: 학생회 구성원에게만 보인다. 일반 학생은 건의와 내 계정만 쓴다.
const NAV_GROUPS = [
  {
    label: "업무 공간",
    items: [
      { href: "/dashboard", label: "대시보드", icon: "home", memberOnly: true },
      { href: "/tasks", label: "업무", icon: "tasks", memberOnly: true },
      {
        href: "/team-tasks",
        label: "업무 현황",
        icon: "chart",
        memberOnly: true,
        roles: ["EXECUTIVE", "DIRECTOR"],
      },
      { href: "/schedule", label: "일정", icon: "calendar", memberOnly: true },
      {
        href: "/finance",
        label: "재무국 업무",
        icon: "wallet",
        memberOnly: true,
        finance: true,
      },
      { href: "/guides", label: "가이드라인", icon: "book", memberOnly: true },
      {
        href: "/recruitment",
        label: "지원서 검토",
        icon: "user",
        memberOnly: true,
        reviewer: true,
      },
    ],
  },
  {
    label: "기록",
    items: [
      {
        href: "/meetings",
        label: "회의록",
        icon: "doc",
        memberOnly: true,
        also: ["/admin/templates"],
      },
      { href: "/pages", label: "페이지", icon: "pages", memberOnly: true },
      { href: "/cards", label: "카드뉴스", icon: "image", memberOnly: true },
      { href: "/photos", label: "갤러리", icon: "image", memberOnly: false },
    ],
  },
  {
    label: "건의",
    items: [
      {
        href: "/council/suggestions",
        label: "받은 건의 처리",
        icon: "inbox",
        memberOnly: true,
        roles: ["EXECUTIVE", "DIRECTOR"],
      },
      {
        href: "/suggestions",
        label: "내 건의",
        icon: "chat",
        memberOnly: false,
      },
      {
        href: "/suggestions/public",
        label: "모두의 건의",
        icon: "globe",
        memberOnly: false,
      },
    ],
  },
  {
    // 회장단만 쓰는 기능
    label: "회장단",
    items: [
      {
        href: "/recruitment",
        label: "학생회 모집",
        icon: "user",
        memberOnly: true,
        roles: ["EXECUTIVE"],
      },
      {
        href: "/admin/members",
        label: "학생회 관리",
        icon: "user",
        memberOnly: true,
        roles: ["EXECUTIVE"],
        also: adminGroup("학생회 관리"),
      },
      {
        href: "/admin/settings",
        label: "사이트 설정",
        icon: "settings",
        memberOnly: true,
        roles: ["EXECUTIVE"],
        also: adminGroup("사이트 설정"),
      },
    ],
  },
] as const satisfies readonly { label: string; items: readonly NavItem[] }[];

export default function MemberLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense
      fallback={
        <p role="status" className="p-6 text-sm text-muted">
          화면을 불러오는 중…
        </p>
      }
    >
      <RequirePrivateInfo />
      <MemberShell>{children}</MemberShell>
    </Suspense>
  );
}

async function MemberShell({ children }: { children: ReactNode }) {
  const [membership, profile, userId] = await Promise.all([
    getActiveMembership(),
    getCouncilProfile(),
    getCurrentUserId(),
  ]);
  // 학생회 구성원이 "학생 페이지"로 오면 getActiveMembership이 null이라 일반 학생과 같은 틀이 나온다(돌아가기 버튼은 루트 레이아웃)
  const reviewer = !membership && !!userId && (await isRecruitmentViewer());
  if (!membership)
    return (
      <div className="student-shell flex min-h-full flex-1 flex-col">
        <a href="#main" className="sr-only focus:not-sr-only focus:p-4">
          본문 바로가기
        </a>
        <StudentNav
          loggedIn={!!userId}
          reviewer={reviewer}
          bell={!!userId && !(await getRealMembership())}
        />
        <main
          id="main"
          className="mx-auto w-full max-w-6xl flex-1 px-4 pt-6 pb-24 sm:px-6 sm:py-6"
        >
          <PageTransition>{children}</PageTransition>
        </main>
      </div>
    );
  return (
    <div className="workspace flex min-h-full flex-1 flex-col md:flex-row">
      {/* 넓은 화면 오른쪽의 배경 장식(빛 번짐·고리·구름). coral 색은 회장단이 고른 대표 색상을 따른다. 자체 그림이 있는 테마에서는 숨긴다 */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-y-0 right-0 -z-10 w-[30vw] overflow-hidden max-xl:hidden in-data-[theme=maple]:hidden in-data-[theme=rift]:hidden"
      >
        <div className="absolute -top-24 -right-24 size-96 rounded-full bg-gradient-to-br from-coral-400/35 to-coral-200/20 blur-2xl dark:from-coral-700/20 dark:to-coral-700/10" />
        <div className="absolute top-1/3 -right-40 size-[28rem] rounded-full border-[3rem] border-coral-200/40 dark:border-coral-700/15" />
        <div className="absolute -right-16 bottom-10 size-72 rounded-full bg-gradient-to-tr from-coral-200/40 to-coral-300/30 blur-xl dark:from-coral-700/15 dark:to-coral-700/15" />
        <div className="absolute right-24 bottom-1/3 h-10 w-56 rounded-full bg-white/60 dark:bg-zinc-800/30" />
        <div className="absolute top-40 right-40 h-6 w-40 rounded-full bg-white/50 dark:bg-zinc-800/25" />
      </div>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-surface focus:px-4 focus:py-2 focus:text-zinc-900"
      >
        본문 바로가기
      </a>
      <MemberSidebar
        membership={membership}
        platformName={profile.name}
        logoUrl={profile.logoUrl}
      />
      <main id="main" className="min-w-0 flex-1">
        <div className="mx-auto w-full max-w-[1440px] px-4 py-6 sm:px-6 sm:py-6 lg:px-6">
          <PageTransition>{children}</PageTransition>
        </div>
      </main>
    </div>
  );
}

// 메뉴는 표시용이며, 접근 확인은 각 page의 requireMember()·requireUser()가 한다.
// 관리 메뉴는 관리 화면이 있는 Role(회장단·국장)에게만 보인다.
async function MemberSidebar({
  membership,
  platformName,
  logoUrl,
}: {
  membership: NonNullable<Awaited<ReturnType<typeof getActiveMembership>>>;
  platformName: string;
  logoUrl: string;
}) {
  const financeDept = membership
    ? await financeDepartmentId(membership.termId)
    : null;
  const isFinance =
    !!membership &&
    (membership.role === "EXECUTIVE" ||
      (!!financeDept && membership.departmentId === financeDept));
  // 국장은 자기 국 지망자를, 열람자는 지정된 공고를 검토한다(회장단은 회장단 메뉴의 모집 관리로 간다)
  const isReviewer =
    membership.role === "DIRECTOR" ||
    (membership.role === "MEMBER" && (await isRecruitmentViewer()));
  const groups = NAV_GROUPS.map((group) => ({
    label: group.label,
    items: group.items
      .filter(
        (item) =>
          (membership || !item.memberOnly) &&
          (!("roles" in item) ||
            (membership &&
              (item.roles as readonly MemberRole[]).includes(membership.role))),
      )
      .filter((item) => !("finance" in item) || isFinance)
      .filter((item) => !("reviewer" in item) || isReviewer)
      .map((item) => ({
        href: item.href,
        label: item.label,
        icon: item.icon,
        also: "also" in item ? item.also : undefined,
      })),
  })).filter((group) => group.items.length > 0);

  const footer: NavGroup["items"][number][] = [];
  // 회장단은 회장단 메뉴에서 들어간다. 국장도 관리 화면 일부를 쓴다
  if (
    membership.role !== "EXECUTIVE" &&
    ADMIN_ROLES.includes(membership.role)
  ) {
    footer.push({ href: "/admin", label: "관리", icon: "settings" });
  }
  // 학생 페이지와 학생회 페이지는 입구가 다르다. 학생회 구성원은 여기서 학생 페이지로 건너간다
  footer.push({
    href: "/student-view",
    label: "학생 페이지",
    icon: "globe",
    reload: true,
  });
  footer.push({ href: "/me", label: "내 계정", icon: "user" });

  return (
    <Sidebar
      groups={groups}
      footer={footer}
      roleLabel={
        membership.successor ? "차기 회장단" : ROLE_LABELS[membership.role]
      }
      platformName={platformName}
      logoUrl={logoUrl}
    />
  );
}

// 이 기수의 재무 담당 부서(없으면 null). 메뉴 표시용이며 화면·DB가 다시 검사한다
async function financeDepartmentId(termId: string): Promise<string | null> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("departments")
    .select("id")
    .eq("term_id", termId)
    .eq("is_finance", true)
    .eq("is_active", true)
    .maybeSingle();
  return data?.id ?? null;
}
