import { CouncilLogo } from "@/components/ui/council-logo";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { GoogleLoginButton } from "./google-login-button";
import { LoginError } from "./login-error";
import { safeNextPath } from "@/lib/auth/redirect";
import { FOCUS_RING } from "@/components/ui/link-button";
import { getCouncilProfile } from "@/lib/site";

export const metadata: Metadata = {
  title: "로그인",
};

export default function LoginPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <main className="relative isolate flex min-h-screen flex-1 flex-col overflow-hidden">
      <div
        aria-hidden="true"
        className="brand-gradient absolute inset-0 -z-10 opacity-10"
      />
      <div className="flex flex-1 items-center justify-center px-4 py-6">
        <div className="workspace-panel w-full rounded-2xl! max-w-sm space-y-6 p-6">
          <div className="space-y-2">
            <Suspense fallback={null}>
              <Logo />
            </Suspense>
            <h1 className="text-xl font-semibold tracking-tight">
              <Suspense fallback="학생회">
                <PlatformName />
              </Suspense>{" "}
              로그인
            </h1>
            <p className="text-sm text-zinc-600 dark:text-zinc-400">
              학교 Google 계정(@hanyang.ac.kr)으로만 로그인할 수 있습니다.
            </p>
          </div>

          <Suspense fallback={null}>
            <LoginError searchParams={searchParams} />
          </Suspense>

          <Suspense fallback={<p role="status">로그인 버튼을 불러오는 중…</p>}>
            <LoginButtonWithNext searchParams={searchParams} />
          </Suspense>
          <Link
            href="/privacy"
            className={`inline-flex min-h-12 items-center text-sm text-muted underline ${FOCUS_RING}`}
          >
            개인정보처리방침
          </Link>
        </div>
      </div>
    </main>
  );
}

async function LoginButtonWithNext({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const next = (await searchParams).next;
  const path = typeof next === "string" ? safeNextPath(next, "") : "";
  return <GoogleLoginButton next={path || undefined} />;
}

async function PlatformName() {
  return (await getCouncilProfile()).name;
}

async function Logo() {
  return <CouncilLogo src={(await getCouncilProfile()).logoUrl} />;
}
