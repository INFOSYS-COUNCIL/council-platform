import Link from "next/link";
import { Suspense, type CSSProperties } from "react";
import { RequirePrivateInfo } from "@/components/account/require-private-info";
import { OrgChart } from "@/components/org/org-chart";
import { SectionPager } from "@/components/section-pager";
import { StudentNav } from "./(member)/student-nav";
import { Icon } from "@/components/ui/icon";
import {
  FOCUS_RING,
  LinkButton,
  SecondaryLinkButton,
} from "@/components/ui/link-button";
import { getActiveMembership, getCurrentUserId } from "@/lib/auth/session";
import { getPublicOrgChart } from "@/lib/org/public-chart";
import { getCouncilProfile } from "@/lib/site";

// 유리 원 위치·크기(시안 그대로). size 외 값은 막·반사광 두께와 흐림 정도
type BubbleSpec = {
  size: number;
  pos: CSSProperties;
  film: number;
  soft: number;
  hi: number;
  lo: number;
  sp: number;
  specks?: [string, string][];
};
const BUBBLES: BubbleSpec[] = [
  {
    size: 680,
    pos: { right: -80, top: 110 },
    film: 14,
    soft: 4,
    hi: 12,
    lo: 6,
    sp: 6,
    specks: [
      ["30%", "32%"],
      ["44%", "46%"],
    ],
  },
  {
    size: 150,
    pos: { right: 530, top: 640 },
    film: 5,
    soft: 1.5,
    hi: 4,
    lo: 2,
    sp: 3,
    specks: [["34%", "30%"]],
  },
  {
    size: 56,
    pos: { right: 590, top: 132 },
    film: 3,
    soft: 1,
    hi: 2,
    lo: 1,
    sp: 2,
  },
  {
    size: 92,
    pos: { right: 40, top: 58 },
    film: 4,
    soft: 1.4,
    hi: 4,
    lo: 2,
    sp: 2,
    specks: [["32%", "30%"]],
  },
  {
    size: 110,
    pos: { right: 250, top: 770 },
    film: 5,
    soft: 1.6,
    hi: 4,
    lo: 2,
    sp: 2,
    specks: [["33%", "30%"]],
  },
  {
    size: 36,
    pos: { right: 470, top: 596 },
    film: 2,
    soft: 0.8,
    hi: 2,
    lo: 1,
    sp: 2,
  },
  {
    size: 26,
    pos: { right: 700, top: 268 },
    film: 2,
    soft: 0.8,
    hi: 2,
    lo: 1,
    sp: 2,
  },
  {
    size: 64,
    pos: { right: 700, top: 470 },
    film: 3,
    soft: 0.9,
    hi: 2,
    lo: 1,
    sp: 2,
    specks: [["34%", "30%"]],
  },
  {
    size: 44,
    pos: { left: "3%", top: 118 },
    film: 2,
    soft: 0.8,
    hi: 2,
    lo: 1,
    sp: 2,
  },
  {
    size: 30,
    pos: { left: "38%", top: 800 },
    film: 2,
    soft: 0.8,
    hi: 2,
    lo: 1,
    sp: 2,
  },
];

function Bubble({
  size,
  pos,
  film,
  soft,
  hi,
  lo,
  sp,
  specks = [],
}: BubbleSpec) {
  const vars = {
    "--film": `${film}px`,
    "--soft": `${soft}px`,
    "--hi": `${hi}px`,
    "--lo": `${lo}px`,
    "--sp": `${sp}px`,
  } as CSSProperties;
  return (
    <div
      aria-hidden="true"
      className="gaon-bubble"
      style={{
        ...pos,
        width: size,
        height: size,
        backgroundColor: "rgba(255,255,255,0.14)",
      }}
    >
      <span className="gaon-film" style={vars} />
      <span className="gaon-hi" style={vars} />
      <span className="gaon-lo" style={vars} />
      {specks.map(([left, top]) => (
        <span
          key={left + top}
          className="gaon-speck"
          style={{ ...vars, left, top }}
        />
      ))}
    </div>
  );
}

export default function Home() {
  return (
    <>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-50 focus:rounded-md focus:bg-surface focus:px-3 focus:py-2"
      >
        본문 바로가기
      </a>
      {/* 로그인 여부를 알기 전에는 폰 탭에 갤러리를 둔다(로그인 상태와 같은 모양) */}
      <Suspense fallback={<StudentNav loggedIn overlay end={<span />} />}>
        <HomeNav />
      </Suspense>
      <SectionPager className="pb-[calc(3.5rem+env(safe-area-inset-bottom))] sm:pb-0 h-svh overflow-y-auto overscroll-y-contain [overflow-anchor:none]">
        <section className="home-hero relative isolate flex min-h-svh flex-col overflow-hidden bg-background">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 overflow-hidden"
          >
            {BUBBLES.map((bubble, index) => (
              <Bubble key={index} {...bubble} />
            ))}
          </div>
          <Suspense fallback={null}>
            <RequirePrivateInfo />
          </Suspense>
          <div className="relative z-10 mx-auto grid w-full max-w-6xl flex-1 items-center gap-6 px-5 py-6 sm:px-8 md:grid-cols-[1.1fr_1fr]">
            <div className="space-y-7">
              <Suspense
                fallback={
                  <h1 className="text-5xl font-semibold tracking-tight">
                    학생회
                  </h1>
                }
              >
                <Hero />
              </Suspense>
              <p className="max-w-lg text-base leading-relaxed text-muted sm:text-lg">
                학과 생활의 의견을 나누고, 학생회의 처리 과정과 활동을 한곳에서
                확인하세요.
              </p>
              <div className="flex flex-wrap gap-3">
                <LinkButton href="/suggestions/new">건의하기</LinkButton>
                <SecondaryLinkButton href="/photos">
                  갤러리 보기
                </SecondaryLinkButton>
              </div>
              <Link
                href="/suggestions/public"
                className="inline-flex min-h-11 items-center text-sm font-medium text-accent hover:underline"
              >
                모두의 건의 확인하기 →
              </Link>
            </div>
          </div>
        </section>
        <section
          id="suggest"
          aria-labelledby="suggest-title"
          className="flex min-h-svh items-center bg-surface px-5 py-16 sm:px-8"
        >
          <div className="mx-auto w-full max-w-6xl space-y-10">
            <div className="max-w-2xl space-y-4">
              <p className="text-sm font-semibold text-accent">
                건의하기 이용 안내
              </p>
              <h2
                id="suggest-title"
                className="text-3xl font-semibold tracking-tight sm:text-4xl"
              >
                학과 생활에 필요한 변화를 제안하세요.
              </h2>
              <p className="text-sm leading-relaxed text-muted">
                작성자 이름은 회장·부회장만 볼 수 있습니다. 다른 학생에게는
                공개되지 않습니다.
              </p>
            </div>
            <ol className="grid gap-5 md:grid-cols-3">
              {[
                [
                  "학교 계정으로 로그인",
                  "@hanyang.ac.kr Google 계정으로 시작하세요.",
                ],
                [
                  "의견 남기기",
                  "학과 생활에서 불편한 점이나 바라는 점을 남겨주세요.",
                ],
                [
                  "처리 상태와 답변 확인",
                  "접수부터 답변 완료까지 내 건의에서 확인할 수 있어요.",
                ],
              ].map(([title, description], i) => (
                <li key={title} className="workspace-panel space-y-4 p-6">
                  <span className="grid size-9 place-items-center rounded-lg bg-accent-soft text-sm font-semibold text-accent">
                    0{i + 1}
                  </span>
                  <h3 className="font-semibold">{title}</h3>
                  <p className="text-sm leading-relaxed text-muted">
                    {description}
                  </p>
                </li>
              ))}
            </ol>
            <div className="flex flex-wrap gap-3">
              <LinkButton href="/suggestions/new">지금 건의하기</LinkButton>
              <SecondaryLinkButton href="/suggestions">
                내 건의 보기
              </SecondaryLinkButton>
            </div>
          </div>
        </section>
        <section
          id="org"
          aria-labelledby="org-title"
          className="flex min-h-svh items-center px-5 py-16 sm:px-8"
        >
          <div className="mx-auto w-full max-w-5xl space-y-9">
            <Suspense
              fallback={
                <h2
                  id="org-title"
                  className="text-center text-3xl font-semibold tracking-tight"
                >
                  조직도
                </h2>
              }
            >
              <OrgTitle />
            </Suspense>
            <Suspense
              fallback={
                <p role="status" className="text-center text-sm text-muted">
                  불러오는 중…
                </p>
              }
            >
              <PublicOrg />
            </Suspense>
          </div>
        </section>
      </SectionPager>
    </>
  );
}
async function Hero() {
  const [profile, chart] = await Promise.all([
    getCouncilProfile(),
    getPublicOrgChart().catch(() => null),
  ]);
  return (
    <div className="space-y-5">
      <p className="text-sm font-medium text-accent">
        한양대학교 정보시스템학과{" "}
        {profile.generation ? `제${profile.generation}대 ` : ""}학생회
      </p>
      <h1 className="font-[family-name:var(--font-council-display)] text-[clamp(96px,12vw,176px)] leading-[1.08] font-black tracking-[-0.065em]">
        {profile.name}
      </h1>
      {(chart?.executives.length ?? 0) > 0 && (
        <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
          {chart!.executives.map((p, i) => (
            <span key={i}>
              {p.position && `${p.position} `}
              <span className="font-medium text-foreground">{p.name}</span>
            </span>
          ))}
        </p>
      )}
    </div>
  );
}
// 조직도 제목: "제N대 정보시스템학과 학생회" / "<학생회 이름> 조직도"
async function OrgTitle() {
  const profile = await getCouncilProfile();
  return (
    <div className="space-y-2 text-center">
      <p className="text-sm font-semibold text-accent">
        {profile.generation ? `제${profile.generation}대 ` : ""}정보시스템학과
        학생회
      </p>
      <h2 id="org-title" className="text-3xl font-semibold tracking-tight">
        {profile.name} 조직도
      </h2>
    </div>
  );
}
async function PublicOrg() {
  const chart = await getPublicOrgChart().catch(() => null);
  return chart ? (
    <OrgChart {...chart} />
  ) : (
    <p className="text-center text-sm text-muted">
      조직도를 불러오지 못했습니다.
    </p>
  );
}
async function HomeNav() {
  const userId = await getCurrentUserId();
  return (
    <StudentNav
      loggedIn={!!userId}
      overlay
      end={
        <Suspense fallback={null}>
          <AccountButton />
        </Suspense>
      }
    />
  );
}
// 위쪽 메뉴 맨 오른쪽: 학생회 구성원에게는 학생회 페이지, 그 밖에는 내 계정·로그인
async function AccountButton() {
  const userId = await getCurrentUserId();
  const membership = userId ? await getActiveMembership() : null;
  // 학생회 구성원에게만 학생회 페이지 버튼(학생 페이지 보기 중이면 일반 학생처럼 숨기고, 오른쪽 아래 돌아가기 버튼을 쓴다)
  if (userId && membership) {
    return (
      <a
        href="/student-view?off"
        className={`text-action text-action-primary my-2 inline-flex min-h-10 shrink-0 items-center gap-2 px-3 text-sm font-semibold ${FOCUS_RING}`}
      >
        <Icon name="settings" />
        학생회 페이지
      </a>
    );
  }
  return (
    <Link
      href={userId ? "/me" : "/login"}
      className={`flex min-h-14 shrink-0 items-center gap-2 px-3 text-sm text-muted hover:text-foreground ${FOCUS_RING}`}
    >
      <Icon name="user" />
      {userId ? "내 계정" : "로그인"}
    </Link>
  );
}
