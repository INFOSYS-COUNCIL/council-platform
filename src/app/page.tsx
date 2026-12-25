import Link from "next/link";
import { Suspense } from "react";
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
import {
  getActiveMembership,
  getCurrentUserId,
  getRealMembership,
  isRecruitmentViewer,
} from "@/lib/auth/session";
import { getPublicOrgChart } from "@/lib/org/public-chart";
import { getCouncilProfile } from "@/lib/site";

// 첫 화면 아래쪽 바로가기. 굵은 선으로 위 소개와 나눈다
const HERO_LINK = `flex min-h-16 items-center justify-between gap-4 border-t-2 border-foreground font-semibold hover:text-accent ${FOCUS_RING}`;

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
        <section className="flex min-h-svh flex-col pb-[calc(3.5rem+env(safe-area-inset-bottom))] sm:pt-14 sm:pb-0">
          <Suspense fallback={null}>
            <RequirePrivateInfo />
          </Suspense>
          <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-5 sm:px-8">
            <div className="my-auto space-y-8 py-12">
              <Suspense
                fallback={
                  <h1 className="text-[clamp(3rem,6vw,4.5rem)] leading-tight font-bold tracking-[-0.03em]">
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
              <LinkButton
                href="/suggestions/new"
                className="min-h-12 rounded-lg! px-5"
              >
                건의하기
              </LinkButton>
            </div>
            <div className="grid sm:grid-cols-2 sm:gap-x-8 sm:pb-8">
              <Link href="/photos" className={HERO_LINK}>
                갤러리 보기 <span aria-hidden="true">→</span>
              </Link>
              <Link href="/suggestions/public" className={HERO_LINK}>
                모두의 건의 확인하기 <span aria-hidden="true">→</span>
              </Link>
            </div>
          </div>
        </section>
        <section
          id="suggest"
          aria-labelledby="suggest-title"
          className="flex min-h-svh items-center bg-surface py-20"
        >
          <div className="mx-auto w-full max-w-6xl space-y-12 px-5 sm:px-8">
            <div className="max-w-2xl space-y-4">
              <p className="text-sm font-medium text-muted">
                건의하기 이용 안내
              </p>
              <h2
                id="suggest-title"
                className="text-3xl font-bold tracking-[-0.03em] sm:text-4xl"
              >
                학과 생활에 필요한 변화를 제안하세요.
              </h2>
              <p className="text-sm leading-relaxed text-muted">
                작성자 이름은 회장·부회장만 볼 수 있습니다. 다른 학생에게는
                공개되지 않습니다.
              </p>
            </div>
            <ol className="grid gap-8 md:grid-cols-3">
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
                <li key={title} className="space-y-3 border-t-2 border-foreground pt-5">
                  <span className="block text-sm font-medium text-muted tabular-nums">
                    0{i + 1}
                  </span>
                  <h3 className="text-lg font-semibold">{title}</h3>
                  <p className="text-sm leading-relaxed text-muted">
                    {description}
                  </p>
                </li>
              ))}
            </ol>
            <div className="flex flex-wrap gap-3">
              <LinkButton href="/suggestions/new" className="rounded-lg! px-5">
                지금 건의하기
              </LinkButton>
              <SecondaryLinkButton
                href="/suggestions"
                className="rounded-lg! px-5"
              >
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
      <p className="text-sm font-medium text-muted">
        한양대학교 정보시스템학과{" "}
        {profile.generation ? `제${profile.generation}대 ` : ""}학생회
      </p>
      <h1 className="text-[clamp(3rem,6vw,4.5rem)] leading-tight font-bold tracking-[-0.03em]">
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
  const reviewer =
    !!userId && !(await getActiveMembership()) && (await isRecruitmentViewer());
  return (
    <StudentNav
      loggedIn={!!userId}
      reviewer={reviewer}
      bell={!!userId && !(await getRealMembership())}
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
        className={`text-action text-action-primary my-2 inline-flex rounded-lg! min-h-10 shrink-0 items-center gap-2 px-3 text-sm font-semibold ${FOCUS_RING}`}
      >
        <Icon name="settings" />
        학생회 페이지
      </a>
    );
  }
  return (
    <Link
      href={userId ? "/me" : "/login"}
      className={`flex min-h-14 shrink-0 items-center gap-2 border-b-2 border-transparent px-3 text-sm text-muted hover:text-foreground ${FOCUS_RING}`}
    >
      <span className="sm:hidden">
        <Icon name="user" />
      </span>
      {userId ? "내 계정" : "로그인"}
    </Link>
  );
}
