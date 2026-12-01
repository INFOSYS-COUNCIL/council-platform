import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Alert } from "@/components/ui/alert";
import { Icon } from "@/components/ui/icon";
import { SuggestionStatusBadge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { LinkButton, SecondaryLinkButton } from "@/components/ui/link-button";
import { getActiveMembership, requireUser } from "@/lib/auth/session";
import { formatDateTime, todayInSeoul } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "학생 홈" };

export default function StudentHome() {
  return (
    <Suspense
      fallback={
        <p role="status" className="text-sm text-muted">
          학생 홈을 불러오는 중…
        </p>
      }
    >
      <StudentContent />
    </Suspense>
  );
}

async function StudentContent() {
  const userId = await requireUser("/student");
  if (await getActiveMembership()) redirect("/dashboard");
  const supabase = await createClient();
  const { data, error, count } = await supabase
    .from("suggestions")
    .select(
      "id,title,status,created_at,author:suggestion_authors!inner(author_user_id)",
      { count: "exact" },
    )
    .eq("author.author_user_id", userId)
    .order("created_at", { ascending: false })
    .limit(5);
  const recent = data ?? [];
  const today = todayInSeoul();
  return (
    <div className="space-y-8">
      <section className="space-y-5 py-4 sm:py-8">
        <p className="text-sm font-semibold text-accent">학생 홈</p>
        <h1 className="text-3xl leading-tight font-semibold tracking-tight sm:text-4xl">
          더 나은 학과 생활,
          <br />
          함께 만들어가요.
        </h1>
        <p className="max-w-lg text-sm leading-relaxed text-muted">
          건의를 남기고 학생회의 답변을 확인하세요.
          <br />
          내가 남긴 의견과 학과의 활동을 한곳에서 볼 수 있어요.
        </p>
        <div className="flex flex-wrap gap-3">
          <LinkButton href="/suggestions/new" icon="external">
            건의하기
          </LinkButton>
          <SecondaryLinkButton href="/suggestions" icon="chat">
            내 건의 보기{!error && count !== null ? ` · ${count}` : ""}
          </SecondaryLinkButton>
        </div>
      </section>
      <div className="grid gap-4 sm:grid-cols-2">
        <Link
          href="/suggestions/public"
          className="workspace-panel workspace-row flex items-center gap-4 p-5"
        >
          <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent">
            <Icon name="globe" className="size-5" />
          </span>
          <span className="flex-1">
            <span className="block font-semibold">모두의 건의</span>
            <span className="mt-1 block text-sm text-muted">
              공개된 의견과 공식 답변을 확인해요.
            </span>
          </span>
          <Icon name="arrow-right" />
        </Link>
        <Link
          href="/photos"
          className="workspace-panel workspace-row flex items-center gap-4 p-5"
        >
          <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent">
            <Icon name="image" className="size-5" />
          </span>
          <span className="flex-1">
            <span className="block font-semibold">과 활동</span>
            <span className="mt-1 block text-sm text-muted">
              함께한 행사와 순간을 만나보세요.
            </span>
          </span>
          <Icon name="arrow-right" />
        </Link>
      </div>
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">최근 내 건의</h2>
          <Link
            href="/suggestions"
            className="text-sm font-medium text-accent hover:underline"
          >
            전체 보기
          </Link>
        </div>
        {error ? (
          <Alert>건의를 불러오지 못했습니다. 다시 시도해 주세요.</Alert>
        ) : recent.length === 0 ? (
          <EmptyState
            title="아직 남긴 건의가 없습니다."
            description="학과 생활의 불편함이나 개선 아이디어를 전해주세요."
            action={
              <LinkButton href="/suggestions/new" icon="external">
                첫 건의 작성
              </LinkButton>
            }
          />
        ) : (
          <ul className="workspace-list">
            {recent.map((item) => (
              <li key={item.id}>
                <Link
                  href={`/suggestions/${item.id}`}
                  className="workspace-row flex min-h-20 items-center justify-between gap-4 px-5 py-4"
                >
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold">
                      {item.title}
                    </span>
                    <span className="mt-1 block text-xs text-muted">
                      {formatDateTime(item.created_at, today)}
                    </span>
                  </span>
                  <SuggestionStatusBadge status={item.status} />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
      <p className="flex items-start gap-2 text-xs leading-relaxed text-muted">
        <Icon name="user" />
        건의 작성자 정보는 회장단만 볼 수 있습니다.
      </p>
    </div>
  );
}
